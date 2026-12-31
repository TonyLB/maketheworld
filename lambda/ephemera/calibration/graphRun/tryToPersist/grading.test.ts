import { persistSceneOf, type PersistReading, type PersistScene } from '../../../dataSource/actions/tryToPersist/tryToPersistNode'
import { sceneFixture } from '../../../dataSource/positions/ludicCache/sceneFixtures'
import type { ProposedMove } from '../../../dataSource/positions/manipulation/proposedMoves'
import { tryToPersistCases } from './corpus'
import { TRY_TO_PERSIST_VARIANTS } from './corpusPlans'
import { tryToPersistExpectations } from './expectations'
import { persistEnd } from './rubrics'
import { placementOf } from './template'

// How the study grades (oracleLoop stage 3): `placed` names where a run left things in the scene's handles, `persistEnd` judges it.

const teaTable = async (): Promise<PersistScene> => {
    const { roomId, actorId, graphs, names } = sceneFixture('teaTable')
    return persistSceneOf({ roomId, actorId, graphs, names })
}

const idOf = (scene: PersistScene, handle: string): string => {
    const found = scene.handles.find((entry) => entry.handle === handle)
    if (found === undefined) {
        throw new Error(`no ${handle} in the scene`)
    }
    return found.id
}

const act = (moves: ProposedMove[]): PersistReading => ({ kind: 'act', moves, narration: 'Robin does it.' })

describe('placementOf', () => {
    it('names a move by the scene\'s handles and the hosting kind', async () => {
        const scene = await teaTable()
        const move = { moved: idOf(scene, 'cup1'), from: idOf(scene, 'saucer1'), to: idOf(scene, 'table1'), hostingKind: 'On' } as ProposedMove
        expect(placementOf(scene, act([move]))).toEqual({ kind: 'act', placed: { cup1: 'on table1' } })
    })

    it('keeps a thing\'s last move, naming you and the floor without a kind (run 1\'s TP-6)', async () => {
        const scene = await teaTable()
        const saucer = idOf(scene, 'saucer1')
        const moves = [
            { moved: saucer, from: idOf(scene, 'table1'), to: scene.world.actorId },
            { moved: saucer, from: scene.world.actorId, to: scene.world.roomId },
        ] as ProposedMove[]
        expect(placementOf(scene, act(moves))).toEqual({ kind: 'act', placed: { saucer1: 'the floor' } })
    })

    it('lists a thing moved and put back, where it was put (PR-4)', async () => {
        const scene = await teaTable()
        const [cup, saucer] = [idOf(scene, 'cup1'), idOf(scene, 'saucer1')]
        const moves = [
            { moved: cup, from: saucer, to: scene.world.actorId },
            { moved: cup, from: scene.world.actorId, to: saucer, hostingKind: 'On' },
        ] as ProposedMove[]
        expect(placementOf(scene, act(moves))).toEqual({ kind: 'act', placed: { cup1: 'on saucer1' } })
    })

    it('gives only the kind for an end with no moves to read', async () => {
        const scene = await teaTable()
        expect(placementOf(scene, { kind: 'cannotRecord', reason: 'It is glued.' })).toEqual({ kind: 'cannotRecord' })
        expect(placementOf(scene, { kind: 'unfinished', stop: 'roundCap' })).toEqual({ kind: 'unfinished' })
    })
})

describe('persistEnd', () => {
    const tp2 = { kind: 'act', placed: { saucer1: ['on cup1'], cup1: ['on table1', 'on teapot1'] } }

    it('is right on an exact end, an accepted alternative, and a matching kind', () => {
        expect(persistEnd(tp2, { kind: 'act', placed: { saucer1: 'on cup1', cup1: 'on teapot1' } })).toEqual({ outcome: 'right' })
        expect(persistEnd({ kind: 'act', placed: {} }, { kind: 'act', placed: {} })).toEqual({ outcome: 'right' })
        expect(persistEnd({ kind: 'cannotRecord' }, { kind: 'cannotRecord' })).toEqual({ outcome: 'right' })
    })

    it('is wrong on another kind, a wrong place, a listed thing not moved, or a thing moved that is not listed', () => {
        expect(persistEnd(tp2, { kind: 'cannotRecord' })).toEqual({ outcome: 'wrong', note: 'ended cannotRecord, accepted act' })
        expect(persistEnd({ kind: 'act', placed: { cup1: ['you'] } }, { kind: 'act', placed: { saucer1: 'the floor' } })).toEqual({
            outcome: 'wrong', note: 'cup1 not moved, accepted you; saucer1 moved (the floor), not listed',
        })
        expect(persistEnd(tp2, { kind: 'act', placed: { saucer1: 'on cup1', cup1: 'in teapot1' } })).toEqual({
            outcome: 'wrong', note: 'cup1 in teapot1, accepted on table1 or on teapot1',
        })
    })
})

describe('the study\'s expectations', () => {
    it('grade every case and variant on `placed` and read each by hand', () => {
        const ids = tryToPersistExpectations.filter(({ node }) => node === undefined || node === 'placed').map(({ id }) => id).sort()
        const cases = [...Object.keys(tryToPersistCases), ...Object.keys(TRY_TO_PERSIST_VARIANTS)]
        expect(ids).toEqual(cases.flatMap((id) => [`${id}:byHand`, `${id}:placed`]).sort())
        expect(tryToPersistExpectations.filter(({ node }) => node === 'placed').every(({ rubric }) => rubric.name === 'persistEnd')).toBe(true)
    })
})
