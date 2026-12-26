import { Plan, type MergeOptions } from './actionPlan'
import type { StepRebuildHook } from './mergeHooks'

const options: MergeOptions = { author: 'playByPlay', adds: ['steps', 'consequence'], restates: true }
const handles = ['table1']
const plan = Plan.of([{ step: { says: 'pick up [table1]', suppliedBy: 'player' }, items: [] }])
const reword = { changes: [{ restate: 'step', to: 'pick-up-table1', says: 'lift [table1]' }] }

const mergedPlan = (given: Plan, block: unknown = reword): Plan => {
    const result = given.merge(block, handles, options)
    if ('problems' in result) {
        throw new Error(result.problems.join('; '))
    }
    return result.plan
}

/** A hook that appends its name to a note on the step, so its order shows. */
const noting = (name: string): StepRebuildHook => ({
    name,
    rebuilt: (_before, after) => ({ ...after, note: `${(after as { note?: string }).note ?? ''}${name}` }) as typeof after,
})

describe('merge hooks', () => {
    it('run where the merge rebuilds a step, in the order given', () => {
        const hooked = Plan.from(plan, [noting('a'), noting('b')])
        expect(mergedPlan(hooked).steps[0]).toMatchObject({ path: 'lift-table1', note: 'ab' })
    })

    it('see the step before and after', () => {
        const seen: [string, string][] = []
        const watch: StepRebuildHook = { name: 'watch', rebuilt: (before, after) => { seen.push([before.says, after.says]); return after } }
        mergedPlan(Plan.from(plan, [watch]))
        expect(seen).toEqual([['pick up [table1]', 'lift [table1]']])
    })

    it('throw where a hook changes a field the core owns, naming the hook', () => {
        const rewrites: StepRebuildHook = { name: 'rewrites', rebuilt: (_before, after) => ({ ...after, says: 'something else' }) }
        expect(() => mergedPlan(Plan.from(plan, [rewrites]))).toThrow(/merge hook rewrites changed says of step lift-table1/)
    })

    it('ride on the plan: kept by a merge, a step-scoped merge, a view and `from`, and absent from its JSON', () => {
        const hooks = [noting('a')]
        const hooked = Plan.from(plan, hooks)
        expect(Plan.from(hooked).hooks).toBe(hooks)
        expect(mergedPlan(hooked).hooks).toBe(hooks)
        const atStep = hooked.mergeAt('pick-up-table1', { changes: [{ add: 'consequence', says: '[table1] rises' }] }, handles, options)
        expect('plan' in atStep && atStep.plan.hooks).toBe(hooks)
        expect(hooked.view({ reads: { step: 'all' } }).hooks).toBe(hooks)
        expect(JSON.stringify(hooked)).toBe(JSON.stringify(plan))
        expect(hooked).toEqual(plan)
    })

    it('are none on a plan made by a constructor or from plain data', () => {
        expect(plan.hooks).toEqual([])
        expect(Plan.from(JSON.parse(JSON.stringify(Plan.from(plan, [noting('a')])))).hooks).toEqual([])
    })
})
