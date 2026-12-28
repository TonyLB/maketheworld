import { Plan, type ActionPlan, type MergeOptions, type PlanAuthor, type StepNode } from '../actionPlan/actionPlan'
import { PersistPlan } from './persistPlan'
import type { StepRebuildHook } from '../actionPlan/mergeHooks'
import { dropDurabilityOnRevision } from './durabilityHook'

const handles = ['table1', 'cup1']
const by = (author: PlanAuthor): MergeOptions => ({ author, adds: ['steps', 'consequence'], restates: true })

const merged = (plan: ActionPlan, changes: unknown[], author: PlanAuthor = 'playByPlay'): ActionPlan => {
    const result = plan.merge({ changes }, handles, by(author))
    if ('problems' in result) {
        throw new Error(result.problems.join('; '))
    }
    return result.plan
}

const durabilities = (plan: ActionPlan): Record<string, string | undefined> => Object.fromEntries(plan.allSteps().map(({ path, durability }) => [path, durability]))

/** Two steps, the first `pick-up-table1` and the second `tilt-cup1`, classified: the first durable, the second transient. */
const twoSteps = (hooks: readonly StepRebuildHook[]): ActionPlan => {
    const plan = Plan.of([
        { step: { says: 'pick up [table1]', suppliedBy: 'player' }, items: [{ kind: 'intent', says: 'the table is up' }] },
        { step: { says: 'tilt [cup1]', suppliedBy: 'player' }, items: [] },
    ])
    return PersistPlan.classified(Plan.from(plan, hooks), { 'pick-up-table1': 'durable', 'tilt-cup1': 'transient' })
}

describe('dropDurabilityOnRevision (persist\'s merge hook for a step\'s durability)', () => {
    const plan = twoSteps([dropDurabilityOnRevision])

    it('drops a reworded step\'s durability, and keeps the other steps\'', () => {
        expect(durabilities(merged(plan, [{ restate: 'step', to: 'pick-up-table1', says: 'lift [table1]' }]))).toEqual({ 'lift-table1': undefined, 'tilt-cup1': 'transient' })
    })

    it('drops the durability of a step given sub-steps, which have none', () => {
        const expanded = merged(plan, [{ add: 'steps', to: 'pick-up-table1', steps: [{ says: 'grip [table1]' }, { says: 'raise [table1]' }] }])
        expect(durabilities(expanded)).toEqual({ 'pick-up-table1': undefined, 'grip-table1': undefined, 'raise-table1': undefined, 'tilt-cup1': 'transient' })
    })

    it('keeps it where only the step\'s items change', () => {
        expect(durabilities(merged(plan, [{ add: 'consequence', to: 'tilt-cup1', says: '[cup1] tips' }], 'consequences'))).toEqual({ 'pick-up-table1': 'durable', 'tilt-cup1': 'transient' })
    })

    it('keeps it on a restatement that leaves the words as they were', () => {
        expect(durabilities(merged(plan, [{ restate: 'step', to: 'pick-up-table1', says: 'pick up [table1]', intent: '[table1] is held' }]))).toEqual({ 'pick-up-table1': 'durable', 'tilt-cup1': 'transient' })
    })

    it('keeps a sub-step\'s own when its parent\'s revision marks it stale', () => {
        const proposed = merged(Plan.of([{ step: { says: 'pick up [table1]', suppliedBy: 'player' }, items: [] }]), [{ add: 'steps', to: 'pick-up-table1', steps: [{ says: 'grip [table1]' }, { says: 'raise [table1]' }] }], 'triage')
        const classified = PersistPlan.classified(Plan.from(proposed, [dropDurabilityOnRevision]), { 'grip-table1': 'transient', 'raise-table1': 'durable' })
        const revised = merged(classified, [{ restate: 'step', to: 'pick-up-table1', says: 'lift [table1]' }])
        expect(revised.allSteps().filter((step): step is StepNode => step.stale === true).map(({ path, durability }) => [path, durability])).toEqual([['grip-table1', 'transient'], ['raise-table1', 'durable']])
    })

    it('without the hook, a merge carries the durability as it is, as it did before hooks', () => {
        expect(durabilities(merged(twoSteps([]), [{ restate: 'step', to: 'pick-up-table1', says: 'lift [table1]' }]))).toEqual({ 'lift-table1': 'durable', 'tilt-cup1': 'transient' })
    })
})
