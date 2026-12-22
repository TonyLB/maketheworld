//
// The try-to-persist template (dataSource/actions/tryToPersist/AGENT.md; the seed of oracleLoop's stage 3 suite): the try-to-persist node run as a graph on EphemeraCalibrationFunction. A code
// node folds the fixture's world into the scene and handles the node takes; the try-to-persist node carries out the command with the command
// tools; its reader says what the command came to; `placed` says where that left things, the study's readout (oracleLoop stage 3). The
// trace rides on the slot's outcome in the response and is never recorded.
//
import { bareHandle, placeName } from '../../../dataSource/actions/tryToPersist/persistTools'
import {
    persistSceneOf, type PersistReading, type PersistScene,
} from '../../../dataSource/actions/tryToPersist/tryToPersistNode'
import type { ProposedMove } from '../../../dataSource/positions/manipulation/proposedMoves'
import { sceneFixture } from '../../../dataSource/positions/ludicCache/sceneFixtures'
import { codeNode, defineTemplate } from '../../../llm/graph'
import { persistCriteriaEvaluateNode, persistEvaluateNode, readPersistCriteriaEvaluated, readPersistEvaluated, type StudyPersistReading } from './persistEvaluate'
import { persistCriteriaNode, readPersistCriteria, tryToPersistCriteriaNode, tryToPersistPrimedNode } from './persistCriteria'
import { readStudyPersist, tryToPersistStudyNode } from './studyNode'
import { claimList, persistCriteriaCheck, persistNarrationNode, readPersistCriteriaChecked } from './persistCriteriaCheck'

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
 * last move, named as the tools name places (`on table1`, `in cup1`, `you`, `the floor`). Every thing a move moved is listed, one moved
 * and put back too (PR-4, the user, 2026-12-18): a host moved out of the way and returned is a move the case didn't ask for, so it is
 * graded, not hidden. The handles are the scene's, so a case's expectations are written as the cases are.
 */
export type PersistPlacement = { kind: StudyPersistReading['kind']; placed?: Record<string, string> }

export const placementOf = (persistScene: PersistScene, reading: StudyPersistReading): PersistPlacement => {
    if (reading.kind !== 'act') {
        return { kind: reading.kind }
    }
    const named = (id: string) => bareHandle(placeName(persistScene, id))
    const last = new Map<string, ProposedMove>()
    reading.moves.forEach((move) => { last.set(move.moved, move) })
    const places = Object.fromEntries([...last.values()]
        .map(({ moved, to, hostingKind }): [string, string] => {
            const place = named(to)
            const bare = to === persistScene.world.actorId || to === persistScene.world.roomId || hostingKind === undefined
            return [named(moved), bare ? place : `${hostingKind.toLowerCase()} ${place}`]
        }))
    return { kind: 'act', placed: places }
}

/** The study's readout: the run's placement, from the scene's handles and the reading. */
const placed = codeNode({
    version: 2,
    run: ({ scene, read }: { scene: PersistScene; read: StudyPersistReading }) => ({ value: placementOf(scene, read) }),
})

export const tryToPersistTemplate = defineTemplate<TryToPersistRoles>()({
    scene: { node: scene, inputs: { fixture: { root: 'fixture' } } },
    // The study version of the node (studyNode.ts): production's, unless a draft asks for study tools.
    attempt: { node: tryToPersistStudyNode, inputs: { scene: { node: 'scene' }, actorName: { root: 'actorName' }, command: { root: 'command' } } },
    // The study's reader: production's, but where a draft ends the command in the reply (studyNode.ts, `studyEnd`).
    read: { node: readStudyPersist, inputs: { attempt: { node: 'attempt' } } },
    placed: { node: placed, inputs: { scene: { node: 'scene' }, read: { node: 'read' } } },
})

/**
 * The template with `persistEvaluate` (PE-1): the loop ends its turn, a separate call says what the command came to, and its reader reads
 * the two. The same readout (`placed`) and expectations as the template above, which is untouched, with its keeps.
 */
export const tryToPersistEvaluatedTemplate = defineTemplate<TryToPersistRoles>()({
    scene: { node: scene, inputs: { fixture: { root: 'fixture' } } },
    attempt: { node: tryToPersistStudyNode, inputs: { scene: { node: 'scene' }, actorName: { root: 'actorName' }, command: { root: 'command' } } },
    evaluate: {
        node: persistEvaluateNode,
        inputs: { scene: { node: 'scene' }, attempt: { node: 'attempt' }, actorName: { root: 'actorName' }, command: { root: 'command' } },
    },
    read: { node: readPersistEvaluated, inputs: { attempt: { node: 'attempt' }, evaluate: { node: 'evaluate' } } },
    placed: { node: placed, inputs: { scene: { node: 'scene' }, read: { node: 'read' } } },
})

/**
 * The template with the criteria first (CR-6): `persistCriteria` states what the action leaves true and its reader checks the handles;
 * the loop makes the claims true, moving only what they name; the evaluation checks each claim against the scene after; the outcome is
 * code. The same readout and expectations as the templates above.
 */
export const tryToPersistCriteriaTemplate = defineTemplate<TryToPersistRoles>()({
    scene: { node: scene, inputs: { fixture: { root: 'fixture' } } },
    criteria: { node: persistCriteriaNode, inputs: { scene: { node: 'scene' }, actorName: { root: 'actorName' }, command: { root: 'command' } } },
    readCriteria: { node: readPersistCriteria, inputs: { criteria: { node: 'criteria' }, scene: { node: 'scene' }, actorName: { root: 'actorName' } } },
    attempt: {
        node: tryToPersistCriteriaNode,
        inputs: { scene: { node: 'scene' }, actorName: { root: 'actorName' }, command: { root: 'command' }, criteria: { node: 'readCriteria' } },
    },
    evaluate: {
        node: persistCriteriaEvaluateNode,
        inputs: { scene: { node: 'scene' }, attempt: { node: 'attempt' }, actorName: { root: 'actorName' }, command: { root: 'command' }, criteria: { node: 'readCriteria' } },
    },
    read: { node: readPersistCriteriaEvaluated, inputs: { attempt: { node: 'attempt' }, evaluate: { node: 'evaluate' }, criteria: { node: 'readCriteria' } } },
    placed: { node: placed, inputs: { scene: { node: 'scene' }, read: { node: 'read' } } },
})

/**
 * The template with the evaluation fanned out per claim (PC-5): the criteria and the loop as above; then each claim checked in a call of its
 * own, in parallel, against the loop's one finished scene (`check`, a list over `claims`), and the narration in its own call beside them
 * (`narrate`); the outcome is code. The same readout and expectations as the templates above.
 */
export const tryToPersistCriteriaCheckedTemplate = defineTemplate<TryToPersistRoles>()({
    scene: { node: scene, inputs: { fixture: { root: 'fixture' } } },
    criteria: { node: persistCriteriaNode, inputs: { scene: { node: 'scene' }, actorName: { root: 'actorName' }, command: { root: 'command' } } },
    readCriteria: { node: readPersistCriteria, inputs: { criteria: { node: 'criteria' }, scene: { node: 'scene' }, actorName: { root: 'actorName' } } },
    attempt: {
        node: tryToPersistCriteriaNode,
        inputs: { scene: { node: 'scene' }, actorName: { root: 'actorName' }, command: { root: 'command' }, criteria: { node: 'readCriteria' } },
    },
    claims: { node: claimList, inputs: { criteria: { node: 'readCriteria' } } },
    check: { node: persistCriteriaCheck, inputs: { claim: { node: 'claims' }, scene: { node: 'scene' }, attempt: { node: 'attempt' }, actorName: { root: 'actorName' } } },
    narrate: { node: persistNarrationNode, inputs: { scene: { node: 'scene' }, attempt: { node: 'attempt' }, actorName: { root: 'actorName' }, command: { root: 'command' } } },
    read: { node: readPersistCriteriaChecked, inputs: { attempt: { node: 'attempt' }, claims: { node: 'claims' }, check: { node: 'check' }, narrate: { node: 'narrate' } } },
    placed: { node: placed, inputs: { scene: { node: 'scene' }, read: { node: 'read' } } },
})

/**
 * The loop primed with the criteria (TC-6): `persistCriteria` and its reader, then the study's loop ending with its tools, shown the claims;
 * the study's reader; the same readout and expectations as the templates above.
 */
export const tryToPersistPrimedTemplate = defineTemplate<TryToPersistRoles>()({
    scene: { node: scene, inputs: { fixture: { root: 'fixture' } } },
    criteria: { node: persistCriteriaNode, inputs: { scene: { node: 'scene' }, actorName: { root: 'actorName' }, command: { root: 'command' } } },
    readCriteria: { node: readPersistCriteria, inputs: { criteria: { node: 'criteria' }, scene: { node: 'scene' }, actorName: { root: 'actorName' } } },
    attempt: {
        node: tryToPersistPrimedNode,
        inputs: { scene: { node: 'scene' }, actorName: { root: 'actorName' }, command: { root: 'command' }, criteria: { node: 'readCriteria' } },
    },
    read: { node: readStudyPersist, inputs: { attempt: { node: 'attempt' } } },
    placed: { node: placed, inputs: { scene: { node: 'scene' }, read: { node: 'read' } } },
})
