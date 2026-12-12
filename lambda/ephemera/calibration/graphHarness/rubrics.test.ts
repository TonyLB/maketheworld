import { byHand, genericRubrics, oneOf, perHandle } from './rubrics'

describe('the generic rubrics', () => {
    it('oneOf: right where the value is one of the values, compared as canonical JSON', () => {
        expect(oneOf({ values: ['Yes', 'Defer'] }, 'Defer')).toEqual({ outcome: 'right' })
        expect(oneOf({ values: ['Yes'] }, 'No')).toEqual({ outcome: 'wrong' })
        expect(oneOf({ values: [{ b: 2, a: 1 }] }, { a: 1, b: 2 })).toEqual({ outcome: 'right' })
    })

    it('perHandle: right where every listed handle was judged with an accepted verdict; an unlisted handle tallied in the note', () => {
        const params = { verdicts: { teapot1: ['yes'], cup1: ['yes', 'maybe'] } }
        expect(perHandle(params, [{ handle: 'teapot1', verdict: 'yes' }, { handle: 'cup1', verdict: 'maybe' }])).toEqual({ outcome: 'right' })
        expect(perHandle(params, [{ handle: 'teapot1', verdict: 'yes' }, { handle: 'cup1', verdict: 'maybe' }, { handle: 'kettle1', verdict: 'no' }]))
            .toEqual({ outcome: 'right', note: 'tallied: kettle1 no' })
        expect(perHandle(params, [{ handle: 'teapot1', verdict: 'no' }])).toEqual({ outcome: 'wrong', note: 'teapot1 no, accepted yes; cup1 not judged' })
        expect(perHandle(params, 'yes')).toEqual({ outcome: 'wrong', note: 'not a list of things judged' })
    })

    it('byHand: never derived, so always ungraded', () => {
        expect(byHand({}, 'anything')).toEqual({ outcome: 'ungraded' })
    })

    it('are registered by the names expectations give them', () => {
        expect(Object.keys(genericRubrics)).toEqual(['oneOf', 'perHandle', 'byHand'])
    })
})
