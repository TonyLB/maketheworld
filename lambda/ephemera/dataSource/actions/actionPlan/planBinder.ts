//
// Plan binders, one family (calibration AGENT.md, "The action plan", "Plan binders"): each binds one piece to the action plan. It frames
// the plan for the piece (what the piece sees of it), and turns the piece's answer, loose and shaped by meaning as a model's reply is,
// into checked changes to the plan, which the plan's own merge writes. A binder is a black box to its consumers (AGENT.architecture.
// codeOrganization.md, "A family is made a class in order to get a capable black box"): a code node asks it to `write` an answer onto a
// plan, a prompt node's reader asks for its `contract`, a render for its `planText`, a configuration names it by `name` and `version`,
// and the piece registry reads its `view` and `merges`. The family's six questions (what it reads and takes off first, what the answer
// may name, what must hold after, what it hands on, beside what it sees and may write) are each member's checklist, protected on the
// abstract base, which runs them: read, merge, check, hand on, stopping at the first problems. `StageContract` itself stays the graph
// library's shape, shared by stages that never touch the plan.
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

/** A binder as its consumers see it. `Answer` is what it reads (a model's reply, for most); `Output` what it hands on, the plan among it. */
export interface PlanBinder<Input extends BinderInput<Options>, Answer, Output, Options extends object = MergeOptions> {
    /** Its name, as a configuration names it. */
    readonly name: string
    /** Bumped by hand when its code changes what it gives. */
    readonly version: number
    /** What it sees of the plan. */
    readonly view: PlanView
    /** What it may write, and as which author: options its plan's merge takes. */
    readonly merges: Options
    /** The plan as its prompt shows it: the plan in its view, rendered. */
    planText(plan: ActionPlan): string
    /** The answer written onto the plan it was shown, or the first problems that refused it. */
    write(answer: Answer, shown: StageShown<Input>): StageParse<Output>
}

/** A binder whose answer is a model's reply: it gives the stage contract a prompt node's reader parses with. */
export interface ReplyPlanBinder<Input extends BinderInput<Options>, Output, Options extends object = MergeOptions> extends PlanBinder<Input, string, Output, Options> {
    readonly contract: StageContract<Input, Output>
}

/** A merge problem in the answer's terms: a change's own prefix (`change 2: `) replaced by its label, where the read gave labels. */
export const labelledProblem = (problem: string, labels: readonly string[]): string =>
    problem.replace(/^change (\d+): /, (prefix, index: string) => labels[Number(index) - 1] ?? prefix)

/**
 * The family's base: the six questions each member answers, protected, and the write that runs them. `Read` is what a member makes of its
 * answer. A member overrides the questions, never `write`.
 */
export abstract class AbstractPlanBinder<Input extends BinderInput<Options>, Answer, Read extends BinderRead, Output, Options extends object = MergeOptions>
implements PlanBinder<Input, Answer, Output, Options> {
    abstract readonly name: string
    abstract readonly version: number
    abstract readonly view: PlanView
    abstract readonly merges: Options

    /** How its prompt renders the plan, beside its view: none by default. */
    protected get planRender(): PlanRenderOptions {
        return {}
    }

    planText(plan: ActionPlan): string {
        return renderPlanForGenerator(plan.view(this.view), this.planRender)
    }

    /** Its answer read: the block to merge and what it took off first, or every problem with the answer's form. */
    protected abstract read(answer: Answer, shown: StageShown<Input>): StageParse<Read>
    /** What the answer may name. */
    protected abstract nameable(read: Read, shown: StageShown<Input>): Nameable
    /** What must hold of the merged plan, as problems. */
    protected abstract holdsAfter(merged: ActionPlan, read: Read, shown: StageShown<Input>): string[]
    /** What it hands on: the merged plan, and anything it read beside it. */
    protected abstract handOn(merged: ActionPlan, read: Read, shown: StageShown<Input>): Output

    /**
     * The answer read, its block bracketed and merged at the target (`mergeAt`), or into the whole plan where there is none (`merge`),
     * under its options and the call's rules; the merged plan checked; and its output. The first problems found refuse it.
     */
    write(answer: Answer, shown: StageShown<Input>): StageParse<Output> {
        const read = this.read(answer, shown)
        if ('problems' in read) {
            return read
        }
        const { plan, target } = shown.input
        const { bracketed, handles, rules } = this.nameable(read.value, shown)
        const options: Options = rules === undefined ? this.merges : { ...this.merges, rules }
        const block = bracketChanges(read.value.block, bracketed)
        const merged = target === undefined ? plan.merge(block, handles, options) : plan.mergeAt(target, block, handles, options)
        if ('problems' in merged) {
            const { labels } = read.value
            return labels === undefined ? merged : { problems: merged.problems.map((problem) => labelledProblem(problem, labels)) }
        }
        const after = this.holdsAfter(merged.plan, read.value, shown)
        if (after.length > 0) {
            return { problems: after }
        }
        return { value: this.handOn(merged.plan, read.value, shown) }
    }
}

/** The base of a binder whose answer is a model's reply: its contract is its name, and its write as the parse. */
export abstract class AbstractReplyBinder<Input extends BinderInput<Options>, Read extends BinderRead, Output, Options extends object = MergeOptions>
    extends AbstractPlanBinder<Input, string, Read, Output, Options>
    implements ReplyPlanBinder<Input, Output, Options> {
    get contract(): StageContract<Input, Output> {
        return { name: this.name, parse: (reply, shown) => this.write(reply, shown) }
    }
}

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
