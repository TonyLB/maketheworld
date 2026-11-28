import type { SceneRelation } from '../../../positions/ludicCache/sceneModel'
import { hostedPair, securingShape } from './securingShape'

// The cup sits on the table; the rope sits apart from both.
const HOSTS = new Map([['cup1', new Set(['table1'])]])

const tiedTo = (handle: string): SceneRelation => ({ kind: 'Custom', label: 'tied to', target: { kind: 'thing', handle }, secured: true })

describe('a securing\'s shape', () => {
    it('is a hosted child where the subject sits on the thing it is secured to', () => {
        const shape = securingShape(HOSTS, 'cup1', tiedTo('table1'))
        expect(shape).toEqual({ kind: 'hostedChild', host: 'table1' })
        expect(hostedPair('cup1', shape)).toEqual({ host: 'table1', child: 'cup1' })
    })

    it('is a hosted host where the thing it is secured to sits on the subject', () => {
        const shape = securingShape(HOSTS, 'table1', tiedTo('cup1'))
        expect(shape).toEqual({ kind: 'hostedHost', child: 'cup1' })
        expect(hostedPair('table1', shape)).toEqual({ host: 'table1', child: 'cup1' })
    })

    it('is a pair where neither hosts the other, with no hosted pair', () => {
        const shape = securingShape(HOSTS, 'rope1', tiedTo('table1'))
        expect(shape).toEqual({ kind: 'pair', other: 'table1' })
        expect(hostedPair('rope1', shape)).toBeUndefined()
    })

    it('is untargeted where it is secured to something not shown', () => {
        expect(securingShape(HOSTS, 'rope1', { kind: 'SecuredTo', target: { kind: 'notShown' } })).toEqual({ kind: 'untargeted' })
    })
})
