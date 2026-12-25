//
// The oracle study's rubrics (calibration/graphHarness/AGENT.md, "Studies"): deterministic claims about a
// merged action plan, the part of a cell's look-for code can grade, the rest read by hand. Generic over action plans, so the oracle's later
// hops (`consequences`, `ruleCell`, the trial's stages) grade with them too. The harness never looks inside an output; these do.
//
// A rubric finds its step by position, never by path: a step whose `says` the record revises is given a new path by the merge
// (`revisedPath`), so a path would lose the step exactly when the revision happened. `[0]` is the plan's first step, `[0, 0]` its first
// sub-step.
//
import type { RubricResult, Rubric } from '../graphHarness/rubrics'
import type { ActionPlan, ActionPlanData, BranchConsequence, ConsequenceItem, StepItem, StepNode } from '../../dataSource/actions/actionPlan/actionPlan'

/** A step by position: the plan's step, then a sub-step's index at each depth. */
export type StepAt = readonly number[]

const isPlan = (value: unknown): value is ActionPlan =>
    typeof value === 'object' && value !== null && Array.isArray((value as { steps?: unknown }).steps)

const subStepsOf = (step: Pick<StepNode, 'items'>): StepNode[] => step.items.flatMap((item) => (item.kind === 'step' ? [item] : []))

/** The step at a position, or undefined where the plan has none there. */
export const stepAt = (plan: ActionPlanData, [first, ...rest]: StepAt): StepNode | undefined =>
    rest.reduce<StepNode | undefined>((step, index) => (step === undefined ? undefined : subStepsOf(step)[index]), plan.steps[first])

const handlesIn = (text: string): Set<string> => new Set([...text.matchAll(/\[([^\]]+)\]/g)].map(([, handle]) => handle))

/** Every consequence under a step, at any depth: its own, a possibility's branches', and its sub-steps'. */
const consequencesUnder = (items: readonly StepItem[]): (ConsequenceItem | BranchConsequence)[] => items.flatMap((item) => (
    item.kind === 'consequence' ? [item]
        : item.kind === 'possibility' ? item.branches.flatMap(({ items: branch }) => branch)
            : item.kind === 'step' ? consequencesUnder(item.items)
                : []
))

const intentOf = (step: StepNode): string | undefined => step.items.find((item) => item.kind === 'intent')?.says

const atText = (at: StepAt): string => `step ${at.join('.')}`

/** The rubric's body on the step at `step`; `wrong` where the value is not a plan or has no step there. */
const onStep = (judge: (step: StepNode, params: never) => RubricResult): Rubric => (params, value) => {
    if (!isPlan(value)) {
        return { outcome: 'wrong', note: 'not an action plan' }
    }
    const { step: at } = params as { step: StepAt }
    const step = stepAt(value, at)
    return step === undefined ? { outcome: 'wrong', note: `no ${atText(at)}` } : judge(step, params as never)
}

const verdict = (right: boolean, note: string): RubricResult => ({ outcome: right ? 'right' : 'wrong', note })

/** `subSteps`: the step has at least `atLeast` sub-steps, or none (`none: true`). */
export const subSteps = onStep((step, { atLeast, none }: { atLeast?: number; none?: true }) => {
    const count = subStepsOf(step).length
    return verdict(none === true ? count === 0 : count >= (atLeast ?? 1), `${count} sub-step${count === 1 ? '' : 's'}`)
})

/**
 * `consequences`: no consequence where the params say. With `at: 'first'`, under the step's first sub-step (its own and deeper); else
 * anywhere under the step. With `thing`, only consequences on that handle count.
 */
export const consequences = onStep((step, { at, thing }: { at?: 'first'; thing?: string }) => {
    const scope = at === 'first' ? subStepsOf(step)[0] : step
    if (scope === undefined) {
        return { outcome: 'wrong', note: 'no first sub-step' }
    }
    const found = consequencesUnder(scope.items).filter((consequence) => thing === undefined || consequence.thing === thing)
    return verdict(found.length === 0, found.length === 0 ? 'none' : found.map(({ says }) => says).join('; '))
})

/** `names`: the field (the step's `says`, its intent, or any sub-step's `says`) names every handle, or, with `absent`, none of them. */
export const names = onStep((step, { field, handles, absent }: { field: 'says' | 'intent' | 'subStepSays'; handles: readonly string[]; absent?: true }) => {
    const texts = field === 'says' ? [step.says] : field === 'intent' ? [intentOf(step) ?? ''] : subStepsOf(step).map(({ says }) => says)
    const named = handles.filter((handle) => texts.some((text) => handlesIn(text).has(handle)))
    const right = absent === true ? named.length === 0 : named.length === handles.length
    return verdict(right, `${field}: ${texts.map((text) => JSON.stringify(text)).join(', ') || 'none'}`)
})

/** `revision`: the step's `says` is revised from `from`, the revision in the record's `says` rather than a one-entry `steps`. */
export const revision = onStep((step, { from }: { from: string }) => {
    const count = subStepsOf(step).length
    return verdict(step.says !== from && count !== 1, `says ${JSON.stringify(step.says)}, ${count} sub-step${count === 1 ? '' : 's'}`)
})

/** `answered`: the step's `alreadyAnswers` holds the detail asked for: the record gave the step as the answer. */
export const answered = onStep((step, { detail }: { detail: string }) =>
    verdict((step.alreadyAnswers ?? []).includes(detail), `alreadyAnswers ${JSON.stringify(step.alreadyAnswers ?? [])}`))

/**
 * `proposalKept`: the consequence saying `says` is still on the step, and marked stale exactly when the step's `says` or intent changed
 * from `from` (the revision rule).
 */
export const proposalKept = onStep((step, { says, from }: { says: string; from: { says: string; intent?: string } }) => {
    const kept = step.items.find((item): item is ConsequenceItem => item.kind === 'consequence' && item.says === says)
    if (kept === undefined) {
        return { outcome: 'wrong', note: 'the proposal is gone' }
    }
    const revised = step.says !== from.says || intentOf(step) !== from.intent
    return verdict((kept.stale === true) === revised, `${revised ? 'revised' : 'not revised'}, the proposal ${kept.stale === true ? 'stale' : 'not stale'}`)
})

/** The oracle study's rubrics, by name. */
export const planRubrics: Readonly<Record<string, Rubric>> = { subSteps, consequences, names, revision, answered, proposalKept }
