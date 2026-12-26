//
// Plan binders, one family (calibration AGENT.md, "The action plan", "Plan binders"): each binds one piece to the action plan. It frames
// the plan for the piece (what the piece sees of it), and turns the piece's answer, loose and shaped by meaning as a model's reply is,
// into checked changes to the plan: what it reads and takes off first, what the answer may name, what it may write and as whom, what
// must hold of the plan after, and what it hands on beside the plan. The plan's own merge does the writing; `writeOnto` folds the
// binder's answers around it: read, merge, check, hand on, stopping at the first problems. A binder whose answer is a model's reply gives
// the stage contract a prompt node's reader parses with (`contractOf`); `StageContract` itself stays the graph library's shape, shared by
// stages that never touch the plan.
//
import type { SceneHandle } from '../../positions/ludicCache/sceneModel'
import type { StageContract, StageParse, StageShown } from '../../../llm/stageContract'
import { type ActionPlan, bracketChanges, type MergeOptions, type PlanRenderOptions, type PlanView, renderPlanForGenerator } from './actionPlan'

/**
 * A plan a binder writes onto: one whose merge takes the binder's options. For most binders that is any plan, under `MergeOptions`; a
 * pipeline's own plan class may take more (persist's `ClassifiablePlan`, whose merge also takes `classify` entries).
 */
export type MergingPlan<Options> = ActionPlan & {
    merge(block: unknown, handles: readonly SceneHandle[], options: Options): { plan: ActionPlan } | { problems: string[] }
    mergeAt(target: string, block: unknown, handles: readonly SceneHandle[], options: Options): { plan: ActionPlan } | { problems: string[] }
}

/**
 * What a binder is handed: the plan, and the path of the step it writes at, where its changes are one step's (`mergeAt`); with no target,
 * they are the whole plan's (`merge`).
 */
export type BinderInput<Options = MergeOptions> = { plan: MergingPlan<Options>; target?: string }

/**
 * A binder's answer, read: the change block it merges, before its bare handles are bracketed, and, where the answer was not itself a
 * change block (a step record), each change's label in the answer's terms, so a merge problem is worded as the answer's.
 */
export type BinderRead = { block: Record<string, unknown>; labels?: readonly string[] }

/**
 * What an answer may name: the handles bracketed where it wrote them bare, the handles the merge accepts, and the rules a consequence
 * may name, where the call shows some (added to the binder's own options for this call).
 */
export type Nameable = { bracketed: readonly SceneHandle[]; handles: readonly SceneHandle[]; rules?: readonly string[] }

/** Which member a node runs, by name, and the member's version, so a change to the member moves the node's configuration hash. */
export type BinderIdentity = { name: string; version: number }

/**
 * One piece's binding to the plan. `Answer` is what it reads (a model's reply, for most); `Read` what it makes of it; `Output` what it
 * hands on, the plan among it.
 */
export interface PlanBinder<Input extends BinderInput<Options>, Answer, Read extends BinderRead, Output, Options extends object = MergeOptions> {
    /** Its name, as a configuration names it. */
    readonly name: string
    /** Bumped by hand when its code changes what it gives. */
    readonly version: number
    /** What it sees of the plan. */
    readonly view: PlanView
    /** The plan as its prompt shows it: the plan in its view, rendered. */
    planText(plan: ActionPlan): string
    /** Its answer read: the block to merge and what it took off first, or every problem with the answer's form. */
    read(answer: Answer, shown: StageShown<Input>): StageParse<Read>
    /** What the answer may name. */
    nameable(read: Read, shown: StageShown<Input>): Nameable
    /** What it may write, and as which author: options its plan's merge takes. */
    readonly merges: Options
    /** What must hold of the merged plan, as problems. */
    holdsAfter(merged: ActionPlan, read: Read, shown: StageShown<Input>): string[]
    /** What it hands on: the merged plan, and anything it read beside it. */
    handOn(merged: ActionPlan, read: Read, shown: StageShown<Input>): Output
}

/** The plan as a binder's prompt shows it: in the binder's view, rendered with the given options. */
export const viewedPlanText = (plan: ActionPlan, view: PlanView, options: PlanRenderOptions = {}): string => renderPlanForGenerator(plan.view(view), options)

/** A merge problem in the answer's terms: a change's own prefix (`change 2: `) replaced by its label, where the read gave labels. */
export const labelledProblem = (problem: string, labels: readonly string[]): string =>
    problem.replace(/^change (\d+): /, (prefix, index: string) => labels[Number(index) - 1] ?? prefix)

/**
 * One write: the answer read, its block bracketed and merged at the target (`mergeAt`), or into the whole plan where there is none
 * (`merge`), under the binder's options and the call's rules;
 * the merged plan checked, and the binder's output. The first problems found refuse it.
 */
export const writeOnto = <Input extends BinderInput<Options>, Answer, Read extends BinderRead, Output, Options extends object = MergeOptions>(
    binder: PlanBinder<Input, Answer, Read, Output, Options>, answer: Answer, shown: StageShown<Input>,
): StageParse<Output> => {
    const read = binder.read(answer, shown)
    if ('problems' in read) {
        return read
    }
    const { plan, target } = shown.input
    const { bracketed, handles, rules } = binder.nameable(read.value, shown)
    const options: Options = rules === undefined ? binder.merges : { ...binder.merges, rules }
    const block = bracketChanges(read.value.block, bracketed)
    const merged = target === undefined ? plan.merge(block, handles, options) : plan.mergeAt(target, block, handles, options)
    if ('problems' in merged) {
        const { labels } = read.value
        return labels === undefined ? merged : { problems: merged.problems.map((problem) => labelledProblem(problem, labels)) }
    }
    const after = binder.holdsAfter(merged.plan, read.value, shown)
    if (after.length > 0) {
        return { problems: after }
    }
    return { value: binder.handOn(merged.plan, read.value, shown) }
}

/** The stage contract of a binder whose answer is a model's reply: its name, and its write as the parse. */
export const contractOf = <Input extends BinderInput<Options>, Read extends BinderRead, Output, Options extends object = MergeOptions>(binder: PlanBinder<Input, string, Read, Output, Options>): StageContract<Input, Output> => ({
    name: binder.name,
    parse: (reply, shown) => writeOnto(binder, reply, shown),
})

/** A binder's identity, as a node's built-in configuration names it. */
export const identityOf = ({ name, version }: { name: string; version: number }): BinderIdentity => ({ name, version })

/**
 * The member a configuration names, among a piece's members. Throws on a name none has: a configuration naming no member is a miswired
 * node, which no answer could fix.
 */
export const memberNamed = <Member extends { name: string }>(members: readonly Member[], identity: BinderIdentity): Member => {
    const member = members.find(({ name }) => name === identity.name)
    if (member === undefined) {
        throw new Error(`No binder is named "${identity.name}": the members are ${members.map(({ name }) => name).join(', ')}`)
    }
    return member
}
