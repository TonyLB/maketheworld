//
// The try-to-persist template (dataSource/actions/tryToPersist/AGENT.md; the seed of oracleLoop's stage 3 suite): the try-to-persist node run as a graph on EphemeraCalibrationFunction. A code
// node folds the fixture's world into the scene and handles the node takes; the try-to-persist node carries out the command with the command
// tools; its reader says what the command came to. The trace rides on the slot's outcome in the response and is never recorded.
//
import { tryToPersistNode, persistSceneOf, readPersist } from '../../../dataSource/actions/tryToPersist/tryToPersistNode'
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

export const tryToPersistTemplate = defineTemplate<TryToPersistRoles>()({
    scene: { node: scene, inputs: { fixture: { root: 'fixture' } } },
    attempt: { node: tryToPersistNode, inputs: { scene: { node: 'scene' }, actorName: { root: 'actorName' }, command: { root: 'command' } } },
    read: { node: readPersist, inputs: { attempt: { node: 'attempt' } } },
})
