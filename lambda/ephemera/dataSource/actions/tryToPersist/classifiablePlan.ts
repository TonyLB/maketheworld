//
// Persist's own plan class (tryToPersist/AGENT.md, "The plan as persist sees it"): a plan that can be classified. Each step without
// sub-steps may carry its `effect`, `lasting` or `passing` (actionPlan.ts, `StepEffect`), the field persist owns on the shared plan. Other
// pieces use `Plan`, whose merge is the common change language; this class's merge takes that language and one more entry,
// `{"classify": <path>, "effect": "lasting" | "passing"}`, which sets a leaf's effect. The common merge is not touched: the `classify`
// entries are split off, the rest goes to `Plan`'s merge as it is, and the effects are set on what it gives. A plan is taken in as this
// class where a pipeline needs to classify it (`ClassifiablePlan.from`), keeping its merge hooks, so a template's hooks, attached where it
// takes its plan in, ride on through.
//
import type { SceneHandle } from '../../positions/ludicCache/sceneModel'
import { type ActionPlan, type ActionPlanData, isExpanded, type MergeOptions, Plan, type PlannedStep, type PlanView, STEP_EFFECTS, type StepEffect, type StepNode } from '../actionPlan/actionPlan'
import { runHooks, type StepRebuildHook } from '../actionPlan/mergeHooks'
import { labelledProblem } from '../actionPlan/planBinder'

/**
 * What a classifiable plan's merge takes: the common options, with `classifies` where the author may set effects; or `classifies` alone,
 * for a block that only classifies, which has no author for the common language.
 */
export type ClassifyingMergeOptions = (MergeOptions & { classifies?: boolean }) | { classifies: true }

/** A plan that can be classified: its merge takes `classify` entries beside the common language, and what it makes stays classifiable. */
export interface ClassifiableActionPlan extends ActionPlan {
    view(view: PlanView): ClassifiableActionPlan
    merge(block: unknown, handles: readonly SceneHandle[], options: ClassifyingMergeOptions): { plan: ClassifiableActionPlan } | { problems: string[] }
    mergeAt(target: string, block: unknown, handles: readonly SceneHandle[], options: ClassifyingMergeOptions): { plan: ClassifiableActionPlan } | { problems: string[] }
}

declare const classified: unique symbol

/**
 * A plan whose every step without sub-steps has its `effect`. A step's being a leaf is its shape, not its type, so this is the plan
 * refined by a check rather than by its fields: found by `isClassifiedPlan`, or made by `ClassifiablePlan.classified`. The mark is the
 * type's alone; a plan read across a node's edge is checked again.
 */
export type ClassifiedPlan = ClassifiableActionPlan & { readonly [classified]: true }

/** Every step with no sub-steps, at any depth, depth first. */
const leafSteps = (plan: Pick<ActionPlan, 'allSteps'> | ActionPlanData): StepNode[] =>
    ('allSteps' in plan ? plan.allSteps() : Plan.from(plan).allSteps()).filter((step) => !isExpanded(step))

/** Whether every step with no sub-steps has its `effect`: the plan is classified. It narrows the plan in the form it was given, class or plain data. */
export const isClassifiedPlan = <Given extends ActionPlanData>(plan: Given): plan is Given & { readonly [classified]: true } =>
    leafSteps(plan).every(({ effect }) => effect !== undefined)

/** The steps without sub-steps that have no `effect`, as a problem: none when the plan is classified. */
export const unclassifiedProblems = (plan: ActionPlan): string[] => {
    const left = leafSteps(plan).filter(({ effect }) => effect === undefined).map(({ path }) => path)
    return left.length === 0 ? [] : [`no verdict for ${left.join(', ')}`]
}

/** A verdict per path as a block of `classify` entries, in the verdicts' order. */
export const classifyBlock = (verdicts: Readonly<Record<string, StepEffect>>): { changes: { classify: string; effect: StepEffect }[] } => ({
    changes: Object.entries(verdicts).map(([classify, effect]) => ({ classify, effect })),
})

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value)

/** Whether a change is a `classify` entry: what this class's merge takes on its own. */
const isClassifyEntry = (entry: unknown): entry is Record<string, unknown> => isRecord(entry) && 'classify' in entry

/** Whether the options allow `classify` entries, and whether they name an author for the common language. */
const classifies = (options: ClassifyingMergeOptions): boolean => options.classifies === true
const hasAuthor = (options: ClassifyingMergeOptions): options is MergeOptions & { classifies?: boolean } => 'author' in options

/** A `classify` entry read: its path and effect, or what is wrong with it, against the plan the rest of the block made. */
const readClassify = (entry: Record<string, unknown>, steps: ReadonlyMap<string, StepNode>, itemPaths: ReadonlySet<string>): { path: string; effect: StepEffect } | { problems: string[] } => {
    const { classify: path, effect, ...rest } = entry
    const problems = [
        ...Object.keys(rest).map((key) => `has "${key}", not one of classify, effect`),
        ...(typeof effect === 'string' && (STEP_EFFECTS as readonly string[]).includes(effect) ? [] : [`"effect" must be one of ${STEP_EFFECTS.join(', ')}`]),
    ]
    if (typeof path !== 'string' || path.trim() === '') {
        return { problems: ['"classify" is not a non-empty string', ...problems] }
    }
    const step = steps.get(path.trim())
    const where = step === undefined
        ? [itemPaths.has(path.trim()) ? `classify "${path}" names a sub-item, not a step` : `classify "${path}" names no step`]
        : isExpanded(step) ? [`classify "${path}" names a step with sub-steps, whose effect is what they leave`] : []
    const all = [...where, ...problems]
    return all.length > 0 ? { problems: all } : { path: path.trim(), effect: effect as StepEffect }
}

/** The plan's steps with each classified leaf given its effect, each rebuilt step passed through the plan's merge hooks. */
const withEffects = (steps: readonly PlannedStep[], effects: ReadonlyMap<string, StepEffect>, hooks: readonly StepRebuildHook[]): PlannedStep[] => {
    const classify = <Step extends StepNode>(step: Step): Step => {
        const effect = effects.get(step.path)
        if (effect !== undefined) {
            return runHooks(hooks, step, { ...step, effect })
        }
        const items = step.items.map((item) => (item.kind === 'step' ? classify(item) : item))
        return items.every((item, index) => item === step.items[index]) ? step : runHooks(hooks, step, { ...step, items })
    }
    return steps.map(classify)
}

/**
 * The action plan as persist's pipeline holds it: a `Plan` whose merge also takes `classify` entries. Made by `from` (any plan, its hooks
 * kept) and by its own merge and view, so what it makes stays classifiable.
 */
export class ClassifiablePlan extends Plan implements ClassifiableActionPlan {
    private constructor(data: ActionPlanData) {
        super(data)
    }

    /** A classifiable plan from any plan, keeping all of it and its merge hooks: those given, else a `Plan`'s own. */
    static override from(plan: ActionPlanData, hooks: readonly StepRebuildHook[] = plan instanceof Plan ? plan.hooks : []): ClassifiablePlan {
        return Plan.carrying(new ClassifiablePlan(Plan.dataOf(plan)), hooks)
    }

    /**
     * The plan with each leaf given its effect, by path: its merge of the verdicts as `classify` entries, every leaf required. Throws on
     * any problem, for a plan built by hand (a test, a corpus fixture), where a missing or stray verdict is its author's error; a node
     * classifying takes the merge's refusal instead (`ClassifyBinder`).
     */
    static classified(plan: ActionPlanData, verdicts: Readonly<Record<string, StepEffect>>): ClassifiedPlan {
        const merged = ClassifiablePlan.from(plan).merge(classifyBlock(verdicts), [], { classifies: true })
        const problems = 'problems' in merged ? merged.problems : unclassifiedProblems(merged.plan)
        if ('problems' in merged || problems.length > 0 || !isClassifiedPlan(merged.plan)) {
            throw new Error(`ClassifiablePlan.classified: ${problems.join('; ')}`)
        }
        return merged.plan
    }

    override view(view: PlanView): ClassifiablePlan {
        return ClassifiablePlan.from(super.view(view))
    }

    /** A block merged in: its `classify` entries split off, the rest merged by `Plan`'s merge as it is, then the effects set on that. */
    override merge(block: unknown, handles: readonly SceneHandle[], options: ClassifyingMergeOptions): { plan: ClassifiablePlan } | { problems: string[] } {
        return this.mergeWith(block, options, (rest, common) => super.merge(rest, handles, common))
    }

    /** A block scoped to one step: its `classify` entries split off (their paths are the plan's), the rest merged by `Plan`'s `mergeAt`. */
    override mergeAt(target: string, block: unknown, handles: readonly SceneHandle[], options: ClassifyingMergeOptions): { plan: ClassifiablePlan } | { problems: string[] } {
        return this.mergeWith(block, options, (rest, common) => super.mergeAt(target, rest, handles, common))
    }

    /**
     * The merge's split. Under options with an author, a block whose shape isn't a change list, or with no `classify` entry, goes to the
     * common merge whole; under `classifies` alone, it must be a change list. Otherwise the rest go to the common merge (where there are
     * any, and an author for them), its problems numbered as the block's; each `classify` entry is read against the plan the rest
     * made (or this one, where they were refused); and any problem refuses the block whole, as the common merge does.
     */
    private mergeWith(
        block: unknown, options: ClassifyingMergeOptions, common: (rest: unknown, options: MergeOptions) => { plan: Plan } | { problems: string[] },
    ): { plan: ClassifiablePlan } | { problems: string[] } {
        const changes = isRecord(block) ? block.changes : undefined
        const entries = Array.isArray(changes) ? changes.map((entry, index) => ({ entry, index })) : []
        const classifying = entries.filter(({ entry }) => isClassifyEntry(entry))
        const rest = entries.filter(({ entry }) => !isClassifyEntry(entry))
        if (hasAuthor(options) && (!Array.isArray(changes) || classifying.length === 0)) {
            return this.kept(common(block, options))
        }
        if (!Array.isArray(changes)) {
            return { problems: [isRecord(block) ? 'the JSON block has no "changes" array' : 'the change block is not an object'] }
        }
        const restBlock = { ...(block as Record<string, unknown>), changes: rest.map(({ entry }) => entry) }
        const labels = rest.map(({ index }) => `change ${index + 1}: `)
        const merged = rest.length === 0
            ? { plan: this as Plan }
            : hasAuthor(options)
                ? common(restBlock, options)
                : { problems: rest.map(({ index }) => `change ${index + 1}: a merge that only classifies takes only "classify" entries`) }
        const restProblems = 'problems' in merged ? merged.problems.map((problem) => (hasAuthor(options) ? labelledProblem(problem, labels) : problem)) : []
        const base = 'plan' in merged ? merged.plan : this
        const steps = new Map(base.allSteps().map((step) => [step.path, step]))
        const itemPaths = new Set(base.allSteps().flatMap(({ items }) => items.filter(({ kind }) => kind !== 'step').map(({ path }) => path)))
        const read = classifying.map(({ entry, index }) => ({ index, read: readClassify(entry, steps, itemPaths) }))
        const seen = read.flatMap(({ read: one }) => ('path' in one ? [one.path] : []))
        const classifyProblems = read.flatMap(({ index, read: one }) => [
            ...(classifies(options) ? [] : ['"classify" is not a change this merge\'s author may make']),
            ...('problems' in one ? one.problems : seen.indexOf(one.path) !== seen.lastIndexOf(one.path) ? [`"${one.path}" is classified twice`] : []),
        ].map((problem) => `change ${index + 1}: ${problem}`))
        const problems = [...restProblems, ...classifyProblems]
        if (problems.length > 0 || !('plan' in merged)) {
            return { problems }
        }
        const effects = new Map(read.flatMap(({ read: one }) => ('path' in one ? [[one.path, one.effect] as const] : [])))
        return { plan: ClassifiablePlan.from({ ...Plan.dataOf(merged.plan), steps: withEffects(merged.plan.steps, effects, this.hooks) }, this.hooks) }
    }

    /** A common merge's result, kept classifiable. */
    private kept(result: { plan: Plan } | { problems: string[] }): { plan: ClassifiablePlan } | { problems: string[] } {
        return 'problems' in result ? result : { plan: ClassifiablePlan.from(result.plan) }
    }
}
