import { planFromActions } from '../actionPlan/actionPlan'
import type { TriageGrounding } from './grounding'
import { reachKindOn, readReach, type ReachEntry } from './reach'

const grounded = (...says: string[]): TriageGrounding => ({ plan: planFromActions(says) })

describe('readReach on the live grounding (STP-9)', () => {
    const putCup = grounded('put [cup1] on [table1]')

    it('reads "nothing" when every thing listed as moving is one the grounding names', () => {
        const entries: ReachEntry[] = [{ handle: 'cup1' }, { handle: 'table1' }]
        expect(readReach(entries, putCup)).toEqual({ answer: 'nothing', affects: 'cup1, table1' })
    })

    it('reads "may" when a listed thing is one the grounding doesn\'t name', () => {
        expect(readReach([{ handle: 'cup1' }, { handle: 'saucer1' }], putCup)).toEqual({ answer: 'may', affects: 'cup1, saucer1' })
    })

    it('reads a classed reply by class: inherent and named is nothing, inherent and unnamed or additional is "may", stable is nothing', () => {
        expect(readReach([{ handle: 'cup1', class: 'inherent' }, { handle: 'saucer1', class: 'stable' }], putCup))
            .toEqual({ answer: 'nothing', affects: 'cup1' })
        expect(readReach([{ handle: 'saucer1', class: 'inherent' }], putCup)?.answer).toBe('may')
        expect(readReach([{ handle: 'cup1', class: 'additional' }], putCup)?.answer).toBe('may')
    })

    it('counts every side of an ambiguous reference, and every step, as named', () => {
        const ambiguous = grounded('pick up [cup1 | cup2]', 'put it on [table1]')
        expect(readReach([{ handle: 'cup2' }, { handle: 'table1' }], ambiguous)?.answer).toBe('nothing')
    })

    it('lists nothing as "none"', () => {
        expect(readReach([], putCup)).toEqual({ answer: 'nothing', affects: 'none' })
    })

    it('gives no answer without a grounding', () => {
        expect(readReach([{ handle: 'cup1' }], undefined)).toBeUndefined()
    })
})

describe('reachKindOn', () => {
    it('is the rule alone, on whatever handles the caller says the step names', () => {
        expect(reachKindOn([{ handle: 'cup1' }], ['cup1'])).toBe('nothing')
        expect(reachKindOn([{ handle: 'cup1' }], [])).toBe('may')
        expect(reachKindOn([{ handle: 'cup1', class: 'stable' }], [])).toBe('nothing')
    })
})
