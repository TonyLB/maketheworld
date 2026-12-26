import { Plan, type ActionPlan, type MergeOptions, type PlanAuthor, type StepNode } from '../actionPlan/actionPlan'
import { ClassifiablePlan } from './classifiablePlan'
import type { StepRebuildHook } from '../actionPlan/mergeHooks'
import { dropEffectOnRevision } from './effectHook'

const handles = ['table1', 'cup1']
const by = (author: PlanAuthor): MergeOptions => ({ author, adds: ['steps', 'consequence'], restates: true })

const merged = (plan: ActionPlan, changes: unknown[], author: PlanAuthor = 'playByPlay'): ActionPlan => {
    const result = plan.merge({ changes }, handles, by(author))
    if ('problems' in result) {
        throw new Error(result.problems.join('; '))
    }
    return result.plan
}

const effects = (plan: ActionPlan): Record<string, string | undefined> => Object.fromEntries(plan.allSteps().map(({ path, effect }) => [path, effect]))

/** Two steps, the first `pick-up-table1` and the second `tilt-cup1`, classified: the first lasting, the second passing. */
const twoSteps = (hooks: readonly StepRebuildHook[]): ActionPlan => {
    const plan = Plan.of([
        { step: { says: 'pick up [table1]', suppliedBy: 'player' }, items: [{ kind: 'intent', says: 'the table is up' }] },
        { step: { says: 'tilt [cup1]', suppliedBy: 'player' }, items: [] },
    ])
    return ClassifiablePlan.classified(Plan.from(plan, hooks), { 'pick-up-table1': 'lasting', 'tilt-cup1': 'passing' })
}

describe('dropEffectOnRevision (persist\'s merge hook for a step\'s effect)', () => {
    const plan = twoSteps([dropEffectOnRevision])

    it('drops a reworded step\'s effect, and keeps the other steps\'', () => {
        expect(effects(merged(plan, [{ restate: 'step', to: 'pick-up-table1', says: 'lift [table1]' }]))).toEqual({ 'lift-table1': undefined, 'tilt-cup1': 'passing' })
    })

    it('drops the effect of a step given sub-steps, which have none', () => {
        const expanded = merged(plan, [{ add: 'steps', to: 'pick-up-table1', steps: [{ says: 'grip [table1]' }, { says: 'raise [table1]' }] }])
        expect(effects(expanded)).toEqual({ 'pick-up-table1': undefined, 'grip-table1': undefined, 'raise-table1': undefined, 'tilt-cup1': 'passing' })
    })

    it('keeps it where only the step\'s items change', () => {
        expect(effects(merged(plan, [{ add: 'consequence', to: 'tilt-cup1', says: '[cup1] tips' }], 'consequences'))).toEqual({ 'pick-up-table1': 'lasting', 'tilt-cup1': 'passing' })
    })

    it('keeps it on a restatement that leaves the words as they were', () => {
        expect(effects(merged(plan, [{ restate: 'step', to: 'pick-up-table1', says: 'pick up [table1]', intent: '[table1] is held' }]))).toEqual({ 'pick-up-table1': 'lasting', 'tilt-cup1': 'passing' })
    })

    it('keeps a sub-step\'s own when its parent\'s revision marks it stale', () => {
        const proposed = merged(Plan.of([{ step: { says: 'pick up [table1]', suppliedBy: 'player' }, items: [] }]), [{ add: 'steps', to: 'pick-up-table1', steps: [{ says: 'grip [table1]' }, { says: 'raise [table1]' }] }], 'triage')
        const classified = ClassifiablePlan.classified(Plan.from(proposed, [dropEffectOnRevision]), { 'grip-table1': 'passing', 'raise-table1': 'lasting' })
        const revised = merged(classified, [{ restate: 'step', to: 'pick-up-table1', says: 'lift [table1]' }])
        expect(revised.allSteps().filter((step): step is StepNode => step.stale === true).map(({ path, effect }) => [path, effect])).toEqual([['grip-table1', 'passing'], ['raise-table1', 'lasting']])
    })

    it('without the hook, a merge carries the effect as it is, as it did before hooks', () => {
        expect(effects(merged(twoSteps([]), [{ restate: 'step', to: 'pick-up-table1', says: 'lift [table1]' }]))).toEqual({ 'lift-table1': 'lasting', 'tilt-cup1': 'passing' })
    })
})
