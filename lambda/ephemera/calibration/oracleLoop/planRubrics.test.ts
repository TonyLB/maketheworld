import type { ActionPlan, StepItem } from '../../dataSource/actions/actionPlan/actionPlan'
import { answered, consequences, names, proposalKept, revision, stepAt, subSteps } from './planRubrics'

// Small merged plans by hand: one step, its intent, and sub-steps with consequences, as the merge leaves them.

const consequence = (says: string, thing?: string, stale?: true): StepItem => ({
    kind: 'consequence', path: `c-${says.length}`, standing: 'unchecked', says, ...(thing === undefined ? {} : { thing }), ...(stale === undefined ? {} : { stale }),
})
const sub = (says: string, items: StepItem[] = []): StepItem => ({ kind: 'step', path: says.replace(/\W+/g, '-'), standing: 'unchecked', says, suppliedBy: 'system', items })
const intent = (says: string): StepItem => ({ kind: 'intent', path: 'intent', standing: 'unchecked', says })

/** A plan of one step: its path renamed, as a revision leaves it, so the rubrics can't be finding it by path. */
const plan = (says: string, items: StepItem[], extra: { alreadyAnswers?: string[] } = {}): ActionPlan =>
    ({ steps: [{ says, suppliedBy: 'system', path: 'renamed-by-a-revision', standing: 'confirmed', items, ...extra }] }) as unknown as ActionPlan

const lift = plan('pick up [table1]', [
    intent('pick up [table1]'),
    sub('grip [table1] by its edges', [consequence('[teapot1] is moved with the grip', 'teapot1')]),
    sub('lift [table1] straight up', [consequence('[table1] pulls against its chain to [wall1]', 'table1')]),
])
const outcome = (result: { outcome: string }) => result.outcome

describe('the action-plan rubrics', () => {
    it('find a step by position, a sub-step by its index under it, whatever its path', () => {
        expect(stepAt(lift, [0])?.says).toBe('pick up [table1]')
        expect(stepAt(lift, [0, 1])?.says).toBe('lift [table1] straight up')
        expect(stepAt(lift, [0, 2])).toBeUndefined()
        expect(stepAt(lift, [1])).toBeUndefined()
    })

    it('are wrong, with a note, on a value that is not a plan or has no step there', () => {
        expect(subSteps({ step: [0], atLeast: 2 }, ['refused'])).toEqual({ outcome: 'wrong', note: 'not an action plan' })
        expect(subSteps({ step: [0, 5], none: true }, lift)).toEqual({ outcome: 'wrong', note: 'no step 0.5' })
    })

    it('subSteps: at least some, or none', () => {
        expect(subSteps({ step: [0], atLeast: 2 }, lift)).toEqual({ outcome: 'right', note: '2 sub-steps' })
        expect(outcome(subSteps({ step: [0], atLeast: 3 }, lift))).toBe('wrong')
        expect(outcome(subSteps({ step: [0, 0], none: true }, lift))).toBe('right')
        expect(outcome(subSteps({ step: [0], none: true }, lift))).toBe('wrong')
    })

    it('consequences: none under the first sub-step, or none on a thing anywhere, a possibility\'s branches included', () => {
        expect(consequences({ step: [0], at: 'first' }, lift)).toEqual({ outcome: 'wrong', note: '[teapot1] is moved with the grip' })
        expect(outcome(consequences({ step: [0], at: 'first' }, plan('pick up [table1]', [sub('grip [table1]'), sub('lift [table1]')])))).toBe('right')
        expect(outcome(consequences({ step: [0], at: 'first' }, plan('pick up [table1]', [])))).toBe('wrong')
        expect(outcome(consequences({ step: [0], thing: 'table1' }, lift))).toBe('wrong')
        expect(outcome(consequences({ step: [0], thing: 'wall1' }, lift))).toBe('right')
        const branched = plan('pick up [table1]', [{
            kind: 'possibility', path: 'p', standing: 'unchecked', openness: 'execution', says: 'if the grip holds',
            branches: [{ kind: 'maybe', path: 'b', items: [{ kind: 'consequence', path: 'bc', says: '[wall1] cracks', thing: 'wall1' }] }],
        } as StepItem])
        expect(outcome(consequences({ step: [0], thing: 'wall1' }, branched))).toBe('wrong')
    })

    it('names: every handle in the step\'s says, its intent, or any sub-step\'s says; or, with absent, none', () => {
        const poured = plan('pour tea from [teapot1] into [cup1]', [intent('pour tea into cup')])
        expect(outcome(names({ step: [0], field: 'says', handles: ['teapot1', 'cup1'] }, poured))).toBe('right')
        expect(names({ step: [0], field: 'says', handles: ['tea2'] }, poured)).toEqual({ outcome: 'wrong', note: 'says: "pour tea from [teapot1] into [cup1]"' })
        expect(outcome(names({ step: [0], field: 'intent', handles: ['teapot1', 'cup1'] }, poured))).toBe('wrong')
        expect(outcome(names({ step: [0], field: 'subStepSays', handles: ['wall1'], absent: true }, lift))).toBe('right')
        expect(outcome(names({ step: [0], field: 'subStepSays', handles: ['table1'], absent: true }, lift))).toBe('wrong')
    })

    it('revision: the says changed, in the record rather than a one-entry steps', () => {
        expect(outcome(revision({ step: [0], from: 'pour tea into cup' }, plan('pour [tea2] from [teapot1] into [cup1]', [])))).toBe('right')
        expect(outcome(revision({ step: [0], from: 'pour tea into cup' }, plan('pour tea into cup', [])))).toBe('wrong')
        expect(revision({ step: [0], from: 'pour tea into cup' }, plan('pour [tea2] into [cup1]', [sub('tilt [teapot1]')])))
            .toEqual({ outcome: 'wrong', note: 'says "pour [tea2] into [cup1]", 1 sub-step' })
    })

    it('answered: the step\'s alreadyAnswers holds the detail asked for', () => {
        expect(outcome(answered({ step: [0], detail: 'how [table1] is held' }, plan('grip [table1]', [], { alreadyAnswers: ['how [table1] is held'] })))).toBe('right')
        expect(outcome(answered({ step: [0], detail: 'how [table1] is held' }, plan('grip [table1]', [])))).toBe('wrong')
    })

    it('proposalKept: the proposal still on the step, stale exactly when the step was revised', () => {
        const from = { says: 'pick up [table1]', intent: 'pick up [table1]' }
        const kept = (says: string, stale?: true) => plan(says, [intent('pick up [table1]'), consequence('[table1] cannot be lifted', undefined, stale)])
        const params = { step: [0], says: '[table1] cannot be lifted', from }
        expect(outcome(proposalKept(params, kept('pick up [table1]')))).toBe('right')
        expect(outcome(proposalKept(params, kept('pick up [table1]', true)))).toBe('wrong')
        expect(proposalKept(params, kept('grip and lift [table1]', true))).toEqual({ outcome: 'right', note: 'revised, the proposal stale' })
        expect(outcome(proposalKept(params, kept('grip and lift [table1]')))).toBe('wrong')
        expect(proposalKept(params, plan('pick up [table1]', [intent('pick up [table1]')]))).toEqual({ outcome: 'wrong', note: 'the proposal is gone' })
    })
})
