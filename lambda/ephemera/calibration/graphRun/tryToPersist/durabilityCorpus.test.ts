import { tryToPersistEffects, tryToPersistPlans } from './corpusPlans'
import { entriesOf, leavesOf } from '../durability/template'
import { durabilityCases } from './durabilityCorpus'

const tally = (kind: 'step' | 'consequence'): [number, number, number] => {
    const all = Object.values(durabilityCases).flatMap(({ plan, verdicts }) => entriesOf(plan).filter((entry) => entry.kind === kind && entry.path in verdicts).map(({ path }) => verdicts[path]))
    return [all.length, all.filter((verdict) => verdict === 'durable').length, all.filter((verdict) => verdict === 'transient').length]
}

describe('the durability corpus', () => {
    it('gives every leaf and every consequence of every case exactly one verdict, and no verdict to any other path', () => {
        Object.values(durabilityCases).forEach(({ plan, verdicts }) => {
            expect(Object.keys(verdicts).sort()).toEqual(entriesOf(plan).map(({ path }) => path).sort())
        })
    })

    it('holds 70 leaves, 53 durable and 17 transient (the user\'s verdicts, 2026-12-28, revised 2026-12-29; TP-19.pbp\'s tilt and turn upright 2026-12-30)', () => {
        expect(tally('step')).toEqual([70, 53, 17])
    })

    it('holds 24 consequences, 14 durable and 10 transient (the user\'s verdicts, 2026-12-29; DU-16\'s flare and TP-9.deferred\'s split 2026-12-30)', () => {
        expect(tally('consequence')).toEqual([24, 14, 10])
    })

    it('covers every try-to-persist plan, the lasting split\'s with their hand verdicts unchanged', () => {
        expect(Object.keys(tryToPersistPlans).every((id) => id in durabilityCases)).toBe(true)
        Object.entries(tryToPersistEffects).forEach(([id, verdicts]) => expect(durabilityCases[id].verdicts).toMatchObject(verdicts))
    })

    it('expands a new case as playByPlay would, its consequences under their steps, each with its verdict', () => {
        const fill = durabilityCases['DU-10']
        expect(leavesOf(fill.plan).map(({ says, items }) => [says, items.filter(({ kind }) => kind === 'consequence').map(({ says }) => says)])).toEqual([
            ['pick up [jug1]', []],
            ['tip [jug1] over [basin1]', ['[water1] is in [basin1]', '[water1] splashes onto [floor1]']],
            ['set [jug1] upright', []],
            ['put [jug1] back on [shelf1]', []],
        ])
        expect(fill.verdicts).toEqual({
            'pick-up-jug1': 'durable',
            'tip-jug1-over': 'durable',
            'tip-jug1-over.water1-in-basin1': 'durable',
            'tip-jug1-over.water1-splashes-floor1': 'durable',
            'set-jug1-upright': 'durable',
            'put-jug1-back': 'durable',
        })
    })

    it('gives a try-to-persist plan\'s consequences their verdicts by wording', () => {
        expect(durabilityCases['TP-2.expanded'].verdicts).toMatchObject({ 'take-cup1-saucer1.tea1-stays-in': 'durable' })
        expect(durabilityCases['TP-9.deferred'].verdicts).toMatchObject({ 'pour-tea2-teapot1.tea2-in-cup1': 'durable' })
        expect(durabilityCases['TP-9.deferred'].verdicts).toMatchObject({ 'pour-tea2-teapot1.teapot1-stays-glued': 'durable', 'pour-tea2-teapot1.teapot1-tilted-where': 'durable' })
    })
})
