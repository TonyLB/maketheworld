import { sceneFixture } from '../../positions/ludicCache/sceneFixtures'
import { CommandAttempt } from '../commandAttempt'
import { isCommandAttemptData } from '../commandAttempt/adjudicate'
import { actingCharacterRef, currentHostRef } from '../enrich/objectManipulation/plan/planStep'
import { PERSIST1_ACTS, PERSIST1_CANNOT_RECORD } from './persist1ReplayTestFixtures'
import { lowerPersistReading, netMoves, NO_ACTION_INFO } from './persistLowering'
import { persistSceneOf, type PersistReading, type PersistScene } from './tryToPersistNode'

const sceneOfFixture = (name: string): Promise<PersistScene> => {
    const { roomId, actorId, graphs, names, exits } = sceneFixture(name)
    return persistSceneOf({ roomId, actorId, graphs, names, ...(exits !== undefined ? { exits } : {}) })
}

const act = (id: string) => PERSIST1_ACTS.find((entry) => entry.id === id)!

/** A thing as the lowering spans it: keyed by its handle, named by the scene. */
const span = (scene: PersistScene, handle: string, id: string) => {
    const name = scene.scene.things[handle]!.name!
    return { referentType: 'objectSpan', span: name, stableRefKey: handle, groundedId: id, shortName: name }
}

const attemptOf = (scene: PersistScene, reading: PersistReading): CommandAttempt => {
    const lowered = lowerPersistReading(scene, reading, 'the command')
    if (!('attempt' in lowered)) {
        throw new Error(`expected an attempt, got ${JSON.stringify(lowered)}`)
    }
    return lowered.attempt
}

describe('lowerPersistReading', () => {
    let teaTable: PersistScene
    let hammerHeld: PersistScene

    beforeAll(async () => {
        teaTable = await sceneOfFixture('teaTable')
        hammerHeld = await sceneOfFixture('teaTableHammerHeld')
    })

    describe('persist1\'s acts', () => {
        it('TP-1: the cup from the saucer onto the table, one persist attempt with one line', () => {
            const attempt = attemptOf(teaTable, act('TP-1').reading)
            expect(attempt.kind).toBe('persist')
            expect(attempt.words).toBe('the command')
            expect(attempt.result.status).toBe('succeeded')
            const [action] = attempt.actions()
            expect(attempt.actions()).toHaveLength(1)
            expect(action.desiredResult).toEqual({
                kind: 'change',
                primitive: 'transferMembership',
                object: span(teaTable, 'cup1', 'OBJECT#Cup'),
                from: span(teaTable, 'saucer1', 'OBJECT#Saucer'),
                to: span(teaTable, 'table1', 'OBJECT#Table'),
                containment: 'On',
            })
            expect(attempt.referents().map(({ refKey, id }) => [refKey, id])).toEqual([
                ['cup1', 'OBJECT#Cup'], ['saucer1', 'OBJECT#Saucer'], ['table1', 'OBJECT#Table'],
            ])
            expect(attempt.narrationUnits()).toEqual([{
                covers: [action.id],
                variants: [{ audience: { refs: ['actor', 'cup1'], phase: 'before' }, parts: [{ text: 'Robin moved the cup from the saucer to the table.' }] }],
            }])
        })

        it('TP-6: two moves to the actor, the cup from the saucer the first move takes, under one line', () => {
            const attempt = attemptOf(teaTable, act('TP-6').reading)
            expect(attempt.actions().map(({ desiredResult }) => desiredResult)).toEqual([
                { kind: 'change', primitive: 'transferMembership', object: span(teaTable, 'saucer1', 'OBJECT#Saucer'), from: span(teaTable, 'table1', 'OBJECT#Table'), to: actingCharacterRef },
                { kind: 'change', primitive: 'transferMembership', object: span(teaTable, 'cup1', 'OBJECT#Cup'), from: span(teaTable, 'saucer1', 'OBJECT#Saucer'), to: actingCharacterRef },
            ])
            const [unit] = attempt.narrationUnits()
            expect(unit.covers).toEqual(attempt.actions().map(({ id }) => id))
            expect(unit.variants[0].audience.refs).toEqual(['actor', 'saucer1', 'cup1'])
        })

        it('TP-7: to the floor is the actor\'s room, with no kind', () => {
            const [action] = attemptOf(teaTable, act('TP-7').reading).actions()
            expect(action.desiredResult).toEqual({
                kind: 'change', primitive: 'transferMembership', object: span(teaTable, 'cup1', 'OBJECT#Cup'), from: span(teaTable, 'saucer1', 'OBJECT#Saucer'), to: currentHostRef(actingCharacterRef),
            })
        })

        it('TP-10 and TP-11: from the actor\'s hands onto the table, and to the floor', () => {
            const [onTable] = attemptOf(hammerHeld, act('TP-10').reading).actions()
            expect(onTable.desiredResult).toEqual({
                kind: 'change', primitive: 'transferMembership', object: span(hammerHeld, 'hammer1', 'OBJECT#Hammer'), from: actingCharacterRef, to: span(hammerHeld, 'table1', 'OBJECT#Table'), containment: 'On',
            })
            const [dropped] = attemptOf(hammerHeld, act('TP-11').reading).actions()
            expect(dropped.desiredResult).toEqual({
                kind: 'change', primitive: 'transferMembership', object: span(hammerHeld, 'hammer1', 'OBJECT#Hammer'), from: actingCharacterRef, to: currentHostRef(actingCharacterRef),
            })
        })

        it.each(PERSIST1_ACTS)('$id crosses the bus unchanged and passes its guard', async ({ fixture, reading }) => {
            const data = attemptOf(await sceneOfFixture(fixture), reading).toJSON()
            const crossed = JSON.parse(JSON.stringify(data))
            expect(isCommandAttemptData(crossed)).toBe(true)
            expect(CommandAttempt.fromJSON(crossed).toJSON()).toEqual(data)
        })
    })

    describe('what is not committed', () => {
        it.each(PERSIST1_CANNOT_RECORD)('$id: cannotRecord is an Info line with its reason, as written', ({ reading }) => {
            expect(lowerPersistReading(teaTable, reading, 'the command')).toEqual({ info: reading.reason })
        })

        it('an act with no moves is the no-action Info line', () => {
            expect(lowerPersistReading(teaTable, { kind: 'act', moves: [], narration: 'Robin looks at the cup.' }, 'the command')).toEqual({ info: NO_ACTION_INFO })
        })

        it('a loop that never ended is not understood', () => {
            expect(lowerPersistReading(teaTable, { kind: 'unfinished', stop: 'roundCap' }, 'the command')).toEqual({ abstain: 'persist unfinished: roundCap' })
        })
    })

    describe('net moves', () => {
        it('a thing moved twice is one move, from its first place to its last, with its last kind', () => {
            expect(netMoves([
                { moved: 'OBJECT#Cup', from: 'OBJECT#Saucer', to: 'OBJECT#Table', hostingKind: 'On' },
                { moved: 'OBJECT#Saucer', from: 'OBJECT#Table', to: 'CHARACTER#Actor' },
                { moved: 'OBJECT#Cup', from: 'OBJECT#Table', to: 'CHARACTER#Actor' },
            ])).toEqual([
                { moved: 'OBJECT#Cup', from: 'OBJECT#Saucer', to: 'CHARACTER#Actor' },
                { moved: 'OBJECT#Saucer', from: 'OBJECT#Table', to: 'CHARACTER#Actor' },
            ])
        })

        it('a thing moved back where it began is dropped, and an act left with nothing is the no-action line', () => {
            const reading: PersistReading = {
                kind: 'act',
                moves: [
                    { moved: 'OBJECT#Cup', from: 'OBJECT#Saucer', to: 'OBJECT#Table', hostingKind: 'On' },
                    { moved: 'OBJECT#Cup', from: 'OBJECT#Table', to: 'OBJECT#Saucer', hostingKind: 'In' },
                ],
                narration: 'Robin lifts the cup and sets it back in the saucer.',
            }
            expect(netMoves(reading.moves)).toEqual([])
            expect(lowerPersistReading(teaTable, reading, 'the command')).toEqual({ info: NO_ACTION_INFO })
        })
    })
})
