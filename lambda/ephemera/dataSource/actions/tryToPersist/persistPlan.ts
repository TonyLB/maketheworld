//
// Persist's own plan class (tryToPersist/AGENT.md, "The plan as persist sees it"): a plan that can be classified. Each step without
// sub-steps, and each consequence (the lastingSplit plan, Slice 3c), may carry its `durability`, `durable` or `transient` (actionPlan.ts,
// `StepDurability`), the field persist owns on the shared plan. Other
// pieces use `Plan`, whose merge is the common change language; this class's merge takes that language and one more entry,
// `{"classify": <path>, "durability": "durable" | "transient"}`, which sets a leaf's or a consequence's durability. The common merge is not touched: the `classify`
// entries are split off, the rest goes to `Plan`'s merge as it is, and the durabilities are set on what it gives. A plan is taken in as this
// class where a pipeline needs to classify it (`PersistPlan.from`), keeping its merge hooks, so a template's hooks, attached where it
// takes its plan in, ride on through.
//
// **The attempt's marks** (calibration AGENT.md, The action plan, "A plan class's local data"): the class also holds how persist's attempt has accounted for each
// step and consequence, its `persisted` (actionPlan.ts, `Persisted`), inline as `durability` is. The checklist loops write it through the
// class's own methods, by path (`withPersisted`), never through the merge, which is the binders' way of writing; the loop turns the
// model's ids into paths at its edge (criteriaStateTools.ts, `EntryChecklist`). `durability` crosses a piece's boundary; `persisted` is
// local to the attempt, and `withoutLocal()` is the plan without it. Both ride in `toJSON` and through `from`.
//
// **The nodes this reaches:** the lasting split's `classify` (its merge) and the three checklist loops (the plan checklist, paired moves,
// the lasting split: the marks). A change that alters what either gives bumps those nodes' versions by hand (`classify`'s in template.ts;
// the loops' `tools.version`, guarded by `checklistGuards.test.ts`).
//
import type { SceneHandle } from '../../positions/ludicCache/sceneModel'
import {
    type ActionPlan, type ActionPlanData, type ConsequenceItem, isExpanded, type MergeOptions, type Persisted, Plan, type PlannedStep, type PlanView, STEP_DURABILITIES,
    type StepDurability, type StepItem, type StepNode,
} from '../actionPlan/actionPlan'
import { runHooks, type StepRebuildHook } from '../actionPlan/mergeHooks'
import { labelledProblem } from '../actionPlan/planBinder'
import { persistPlanEntries, type PersistPlanEntry, type PersistPlanIds } from './persistPlanView'

/**
 * What a classifiable plan's merge takes: the common options, with `classifies` where the author may set durabilities; or `classifies` alone,
 * for a block that only classifies, which has no author for the common language.
 */
export type ClassifyingMergeOptions = (MergeOptions & { classifies?: boolean }) | { classifies: true }

/** A plan that can be classified: its merge takes `classify` entries beside the common language, and what it makes stays classifiable. */
export interface PersistActionPlan extends ActionPlan {
    view(view: PlanView): PersistActionPlan
    merge(block: unknown, handles: readonly SceneHandle[], options: ClassifyingMergeOptions): { plan: PersistActionPlan } | { problems: string[] }
    mergeAt(target: string, block: unknown, handles: readonly SceneHandle[], options: ClassifyingMergeOptions): { plan: PersistActionPlan } | { problems: string[] }
}

declare const classified: unique symbol

/**
 * A plan whose every step without sub-steps, and every consequence, has its `durability`. A step's being a leaf is its shape, not its type, so this is the plan
 * refined by a check rather than by its fields: found by `isClassifiedPlan`, or made by `PersistPlan.classified`. The mark is the
 * type's alone; a plan read across a node's edge is checked again.
 */
export type ClassifiedPlan = PersistActionPlan & { readonly [classified]: true }

/** What takes a verdict: every step with no sub-steps, then its consequences, and the consequences of a step with sub-steps, depth first. */
const classifiable = (plan: Pick<ActionPlan, 'allSteps'> | ActionPlanData): { path: string; durability?: StepDurability }[] =>
    ('allSteps' in plan ? plan.allSteps() : Plan.from(plan).allSteps()).flatMap((step) => [
        ...(isExpanded(step) ? [] : [step]),
        ...step.items.filter((item): item is ConsequenceItem => item.kind === 'consequence'),
    ])

/** Whether every step with no sub-steps, and every consequence, has its `durability`: the plan is classified. It narrows the plan in the form it was given, class or plain data. */
export const isClassifiedPlan = <Given extends ActionPlanData>(plan: Given): plan is Given & { readonly [classified]: true } =>
    classifiable(plan).every(({ durability }) => durability !== undefined)

/** The steps without sub-steps, and the consequences, that have no `durability`, as a problem: none when the plan is classified. */
export const unclassifiedProblems = (plan: ActionPlan): string[] => {
    const left = classifiable(plan).filter(({ durability }) => durability === undefined).map(({ path }) => path)
    return left.length === 0 ? [] : [`no verdict for ${left.join(', ')}`]
}

/** A verdict per path as a block of `classify` entries, in the verdicts' order. */
export const classifyBlock = (verdicts: Readonly<Record<string, StepDurability>>): { changes: { classify: string; durability: StepDurability }[] } => ({
    changes: Object.entries(verdicts).map(([classify, durability]) => ({ classify, durability })),
})

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value)

/** Whether a change is a `classify` entry: what this class's merge takes on its own. */
const isClassifyEntry = (entry: unknown): entry is Record<string, unknown> => isRecord(entry) && 'classify' in entry

/** Whether the options allow `classify` entries, and whether they name an author for the common language. */
const classifies = (options: ClassifyingMergeOptions): boolean => options.classifies === true
const hasAuthor = (options: ClassifyingMergeOptions): options is MergeOptions & { classifies?: boolean } => 'author' in options

/** A `classify` entry read: its path and durability, or what is wrong with it, against the plan the rest of the block made. */
const readClassify = (
    entry: Record<string, unknown>, steps: ReadonlyMap<string, StepNode>, consequences: ReadonlySet<string>, itemPaths: ReadonlySet<string>,
): { path: string; durability: StepDurability } | { problems: string[] } => {
    const { classify: path, durability, ...rest } = entry
    const problems = [
        ...Object.keys(rest).map((key) => `has "${key}", not one of classify, durability`),
        ...(typeof durability === 'string' && (STEP_DURABILITIES as readonly string[]).includes(durability) ? [] : [`"durability" must be one of ${STEP_DURABILITIES.join(', ')}`]),
    ]
    if (typeof path !== 'string' || path.trim() === '') {
        return { problems: ['"classify" is not a non-empty string', ...problems] }
    }
    const step = steps.get(path.trim())
    const where = consequences.has(path.trim()) ? [] : step === undefined
        ? [itemPaths.has(path.trim()) ? `classify "${path}" names a sub-item, not a step or a consequence` : `classify "${path}" names no step or consequence`]
        : isExpanded(step) ? [`classify "${path}" names a step with sub-steps, whose durability is what they leave`] : []
    const all = [...where, ...problems]
    return all.length > 0 ? { problems: all } : { path: path.trim(), durability: durability as StepDurability }
}

/**
 * The plan's steps with each classified leaf and consequence given its durability, each rebuilt step passed through the plan's merge hooks.
 * A consequence is set within its step's items, so the step is rebuilt around it, its own durability as it was.
 */
const withDurabilities = (steps: readonly PlannedStep[], durabilities: ReadonlyMap<string, StepDurability>, hooks: readonly StepRebuildHook[]): PlannedStep[] => {
    const classify = <Step extends StepNode>(step: Step): Step => {
        const durability = durabilities.get(step.path)
        const items = step.items.map((item): StepItem => {
            if (item.kind === 'step') {
                return classify(item)
            }
            const given = item.kind === 'consequence' ? durabilities.get(item.path) : undefined
            return given === undefined || item.kind !== 'consequence' ? item : { ...item, durability: given }
        })
        const itemsChanged = !items.every((item, index) => item === step.items[index])
        if (durability === undefined && !itemsChanged) {
            return step
        }
        return runHooks(hooks, step, { ...step, ...(durability === undefined ? {} : { durability }), ...(itemsChanged ? { items } : {}) })
    }
    return steps.map(classify)
}

/** A step and its items with the step or consequence at `path` given `persisted`; the same object where `path` is not under it. */
const persistedIn = <Step extends StepNode>(step: Step, path: string, persisted: Persisted): Step => {
    if (step.path === path) {
        return { ...step, persisted }
    }
    const items = step.items.map((item): StepItem => (
        item.kind === 'step' ? persistedIn(item, path, persisted)
            : item.kind === 'consequence' && item.path === path ? { ...item, persisted }
                : item
    ))
    return items.every((item, index) => item === step.items[index]) ? step : { ...step, items }
}

/** A step and its items with no `persisted` anywhere. */
const unpersisted = <Step extends StepNode>(step: Step): Step => {
    const { persisted: _local, ...rest } = step
    return {
        ...rest,
        items: step.items.map((item): StepItem => {
            if (item.kind === 'step') {
                return unpersisted(item)
            }
            if (item.kind === 'consequence') {
                const { persisted: _item, ...kept } = item
                return kept
            }
            return item
        }),
    } as unknown as Step
}

/**
 * The action plan as persist's pipeline holds it: a `Plan` whose merge also takes `classify` entries. Made by `from` (any plan, its hooks
 * kept) and by its own merge and view, so what it makes stays classifiable.
 */
export class PersistPlan extends Plan implements PersistActionPlan {
    private constructor(data: ActionPlanData) {
        super(data)
    }

    /** A classifiable plan from any plan, keeping all of it and its merge hooks: those given, else a `Plan`'s own. */
    static override from(plan: ActionPlanData, hooks: readonly StepRebuildHook[] = plan instanceof Plan ? plan.hooks : []): PersistPlan {
        return Plan.carrying(new PersistPlan(Plan.dataOf(plan)), hooks)
    }

    /**
     * The plan with each leaf and consequence given its durability, by path: its merge of the verdicts as `classify` entries, every one required. Throws on
     * any problem, for a plan built by hand (a test, a corpus fixture), where a missing or stray verdict is its author's error; a node
     * classifying takes the merge's refusal instead (`ClassifyBinder`).
     */
    static classified(plan: ActionPlanData, verdicts: Readonly<Record<string, StepDurability>>): ClassifiedPlan {
        const merged = PersistPlan.from(plan).merge(classifyBlock(verdicts), [], { classifies: true })
        const problems = 'problems' in merged ? merged.problems : unclassifiedProblems(merged.plan)
        if ('problems' in merged || problems.length > 0 || !isClassifiedPlan(merged.plan)) {
            throw new Error(`PersistPlan.classified: ${problems.join('; ')}`)
        }
        return merged.plan
    }

    /** The fields this class writes on the shared plan that cross a piece's boundary, and those local to the attempt (`withoutLocal`). */
    static readonly crossingFields = ['durability'] as const
    static readonly localFields = ['persisted'] as const

    /** The entries persist answers under an id scheme, in render order (persistPlanView.ts). */
    entries(ids: PersistPlanIds): PersistPlanEntry[] {
        return persistPlanEntries(this, ids)
    }

    /** How the attempt has accounted for the step or consequence at `path`: its `persisted`, none where it has none or nothing has the path. */
    persistedAt(path: string): Persisted | undefined {
        for (const step of this.allSteps()) {
            if (step.path === path) {
                return step.persisted
            }
            const consequence = step.items.find((item) => item.kind === 'consequence' && item.path === path)
            if (consequence !== undefined && consequence.kind === 'consequence') {
                return consequence.persisted
            }
        }
        return undefined
    }

    /**
     * The plan with the step or consequence at `path` accounted for as `persisted`, its hooks kept and none run (a mark rebuilds no step's
     * words). Throws where no step or consequence has the path: the loop turns an id it doesn't know into its own refusal before this.
     */
    withPersisted(path: string, persisted: Persisted): PersistPlan {
        const steps = this.steps.map((step) => persistedIn(step, path, persisted))
        if (steps.every((step, index) => step === this.steps[index])) {
            throw new Error(`PersistPlan.withPersisted: no step or consequence has the path ${path}`)
        }
        return PersistPlan.from({ ...Plan.dataOf(this), steps }, this.hooks)
    }

    /** The plan without its local data (`persisted`), as it would cross a piece's boundary: `durability` and the hooks kept. */
    withoutLocal(): PersistPlan {
        return PersistPlan.from({ ...Plan.dataOf(this), steps: this.steps.map(unpersisted) }, this.hooks)
    }

    override view(view: PlanView): PersistPlan {
        return PersistPlan.from(super.view(view))
    }

    /** A block merged in: its `classify` entries split off, the rest merged by `Plan`'s merge as it is, then the durabilities set on that. */
    override merge(block: unknown, handles: readonly SceneHandle[], options: ClassifyingMergeOptions): { plan: PersistPlan } | { problems: string[] } {
        return this.mergeWith(block, options, (rest, common) => super.merge(rest, handles, common))
    }

    /** A block scoped to one step: its `classify` entries split off (their paths are the plan's), the rest merged by `Plan`'s `mergeAt`. */
    override mergeAt(target: string, block: unknown, handles: readonly SceneHandle[], options: ClassifyingMergeOptions): { plan: PersistPlan } | { problems: string[] } {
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
    ): { plan: PersistPlan } | { problems: string[] } {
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
        const consequences = new Set(base.allSteps().flatMap(({ items }) => items.filter(({ kind }) => kind === 'consequence').map(({ path }) => path)))
        const itemPaths = new Set(base.allSteps().flatMap(({ items }) => items.filter(({ kind }) => kind !== 'step' && kind !== 'consequence').map(({ path }) => path)))
        const read = classifying.map(({ entry, index }) => ({ index, read: readClassify(entry, steps, consequences, itemPaths) }))
        const seen = read.flatMap(({ read: one }) => ('path' in one ? [one.path] : []))
        const classifyProblems = read.flatMap(({ index, read: one }) => [
            ...(classifies(options) ? [] : ['"classify" is not a change this merge\'s author may make']),
            ...('problems' in one ? one.problems : seen.indexOf(one.path) !== seen.lastIndexOf(one.path) ? [`"${one.path}" is classified twice`] : []),
        ].map((problem) => `change ${index + 1}: ${problem}`))
        const problems = [...restProblems, ...classifyProblems]
        if (problems.length > 0 || !('plan' in merged)) {
            return { problems }
        }
        const durabilities = new Map(read.flatMap(({ read: one }) => ('path' in one ? [[one.path, one.durability] as const] : [])))
        return { plan: PersistPlan.from({ ...Plan.dataOf(merged.plan), steps: withDurabilities(merged.plan.steps, durabilities, this.hooks) }, this.hooks) }
    }

    /** A common merge's result, kept classifiable. */
    private kept(result: { plan: Plan } | { problems: string[] }): { plan: PersistPlan } | { problems: string[] } {
        return 'problems' in result ? result : { plan: PersistPlan.from(result.plan) }
    }
}
