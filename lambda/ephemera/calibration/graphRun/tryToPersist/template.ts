//
// The try-to-persist template (dataSource/actions/tryToPersist/AGENT.md; the seed of oracleLoop's stage 3 suite): the try-to-persist node run as a graph on EphemeraCalibrationFunction. A code
// node folds the fixture's world into the scene and handles the node takes; the try-to-persist node carries out the command with the command
// tools; its reader says what the command came to; `placed` says where that left things, the study's readout (oracleLoop stage 3). The
// trace rides on the slot's outcome in the response and is never recorded.
//
import { bareHandle, placeName } from '../../../dataSource/actions/tryToPersist/persistTools'
import {
    tryToPersistNode, persistSceneOf, readPersist, type PersistReading, type PersistScene,
} from '../../../dataSource/actions/tryToPersist/tryToPersistNode'
import type { ProposedMove } from '../../../dataSource/positions/manipulation/proposedMoves'
import { sceneFixture } from '../../../dataSource/positions/ludicCache/sceneFixtures'
import { codeNode, defineTemplate } from '../../../llm/graph'

export type TryToPersistRoles = { fixture: string; actorName: string; command: string }

/** The fixture's world, only the fields the tools read, folded into the scene and handles the try-to-persist node takes. */
const scene = codeNode({
    version: 1,
    run: async ({ fixture: name }: { fixture: string }) => {
        const { roomId, actorId, graphs, names, exits } = sceneFixture(name)
        return { value: await persistSceneOf({ roomId, actorId, graphs, names, ...(exits !== undefined ? { exits } : {}) }) }
    },
})

/**
 * Where a run left things, as the study grades it (`expectations.ts`): how it ended and, for an `act`, each moved thing's place after its
 * last move, named as the tools name places (`on table1`, `in cup1`, `you`, `the floor`). A thing its last move returns to where its first
 * move took it from is left out. The handles are the scene's, so a case's expectations are written as the cases are.
 */
export type PersistPlacement = { kind: PersistReading['kind']; placed?: Record<string, string> }

export const placementOf = (persistScene: PersistScene, reading: PersistReading): PersistPlacement => {
    if (reading.kind !== 'act') {
        return { kind: reading.kind }
    }
    const named = (id: string) => bareHandle(placeName(persistScene, id))
    const firstFrom = new Map<string, string>()
    const last = new Map<string, ProposedMove>()
    reading.moves.forEach((move) => {
        if (!firstFrom.has(move.moved)) {
            firstFrom.set(move.moved, move.from)
        }
        last.set(move.moved, move)
    })
    const places = Object.fromEntries([...last.values()]
        .filter(({ moved, to }) => firstFrom.get(moved) !== to)
        .map(({ moved, to, hostingKind }): [string, string] => {
            const place = named(to)
            const bare = to === persistScene.world.actorId || to === persistScene.world.roomId || hostingKind === undefined
            return [named(moved), bare ? place : `${hostingKind.toLowerCase()} ${place}`]
        }))
    return { kind: 'act', placed: places }
}

/** The study's readout: the run's placement, from the scene's handles and the reading. */
const placed = codeNode({
    version: 1,
    run: ({ scene, read }: { scene: PersistScene; read: PersistReading }) => ({ value: placementOf(scene, read) }),
})

export const tryToPersistTemplate = defineTemplate<TryToPersistRoles>()({
    scene: { node: scene, inputs: { fixture: { root: 'fixture' } } },
    attempt: { node: tryToPersistNode, inputs: { scene: { node: 'scene' }, actorName: { root: 'actorName' }, command: { root: 'command' } } },
    read: { node: readPersist, inputs: { attempt: { node: 'attempt' } } },
    placed: { node: placed, inputs: { scene: { node: 'scene' }, read: { node: 'read' } } },
})
