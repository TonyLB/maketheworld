import { tryToPersistEffects, tryToPersistPlans } from './corpusPlans'
import { leavesOf } from '../durability/template'
import { durabilityCases } from './durabilityCorpus'

describe('the durability corpus (durabilityFanOut Slice 0)', () => {
    it('gives every leaf of every case exactly one verdict, and no verdict to a path that is not a leaf', () => {
        Object.values(durabilityCases).forEach(({ plan, verdicts }) => {
            expect(Object.keys(verdicts).sort()).toEqual(leavesOf(plan).map(({ path }) => path).sort())
        })
    })

    it('holds 70 leaves, 50 durable and 20 transient (the user\'s verdicts, 2026-12-28)', () => {
        const all = Object.values(durabilityCases).flatMap(({ verdicts }) => Object.values(verdicts))
        expect([all.length, all.filter((verdict) => verdict === 'durable').length, all.filter((verdict) => verdict === 'transient').length]).toEqual([70, 50, 20])
    })

    it('covers every try-to-persist plan, the lasting split\'s with their hand verdicts unchanged', () => {
        expect(Object.keys(tryToPersistPlans).every((id) => id in durabilityCases)).toBe(true)
        Object.entries(tryToPersistEffects).forEach(([id, verdicts]) => expect(durabilityCases[id].verdicts).toBe(verdicts))
    })

    it('expands a new case as playByPlay would, its consequences under their steps', () => {
        const fill = durabilityCases['DU-10']
        expect(leavesOf(fill.plan).map(({ says, items }) => [says, items.filter(({ kind }) => kind === 'consequence').map(({ says }) => says)])).toEqual([
            ['pick up [jug1]', []],
            ['tip [jug1] over [basin1]', ['[water1] is in [basin1]']],
            ['set [jug1] upright', []],
            ['put [jug1] back on [shelf1]', []],
        ])
        expect(Object.values(fill.verdicts)).toEqual(['durable', 'transient', 'transient', 'durable'])
    })
})
