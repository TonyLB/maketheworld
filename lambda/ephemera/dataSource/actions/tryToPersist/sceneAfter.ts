//
// The scene after a list of moves: the moves dry-run in the world, reading only the shards they reach (`dryRunInWorld`), and the graphs they
// leave folded through the production path, named with the starting scene's handles so a thing keeps its handle across the moves. Pure in
// effect: it writes nothing, and the world stays as it was. `sceneOf` and `sceneAfter` are the tools' only folds (persistWorld.ts says what
// each kind of world folds from).
//
import type { EphemeraMembershipHostId } from '@tonylb/mtw-interfaces/ts/ephemeraPositionAdjacency'

import type { EphemeraLudicGraph } from '../../positions/ludicGraph'
import type { SceneHandleTable, SceneModel } from '../../positions/ludicCache/sceneModel'
import type { ProposedMove } from '../../positions/manipulation/proposedMoves'
import { constraintsAsFacts } from '../sceneProse/composition/constraintsAsFacts'
import { renderComposedScene } from '../sceneProse/composition/sceneRenderer'
import { viewedSceneModel } from '../sceneProse/viewedSceneModel'
import { actorCacheOfWorld, dryRunInWorld, type PersistWorld } from './persistWorld'

export type SceneAfter =
    | { verdict: 'legal'; graphs: ReadonlyMap<EphemeraMembershipHostId, EphemeraLudicGraph>; scene: SceneModel }
    | { verdict: 'refused'; move: ProposedMove; reason: string }

/** The scene as the world stands, with its handle table: the one the tools' handles come from. */
export const sceneOf = async (world: PersistWorld, handleSeed?: SceneHandleTable) => (
    (await actorCacheOfWorld(world)).scene({ exits: world.exits, ...(handleSeed !== undefined ? { handleSeed } : {}) })
)

/** The moves' dry run and, where legal, the graphs it read or changed and the scene after the moves, named with `handles`. */
export const sceneAfter = async (world: PersistWorld, moves: readonly ProposedMove[], handles: SceneHandleTable): Promise<SceneAfter> => {
    const outcome = await dryRunInWorld(world, moves)
    if (outcome.verdict === 'refused') {
        return outcome
    }
    const scene = (await actorCacheOfWorld(world, outcome.graphs)).scene({ exits: world.exits, handleSeed: handles }).scene
    return { verdict: 'legal', graphs: outcome.graphs, scene }
}

/** The scene in the explicit render (`constraintsAsFacts`): what the prompt shows, and what an accepted move answers with. */
export const explicitSceneText = (scene: SceneModel): string => renderComposedScene(constraintsAsFacts, viewedSceneModel(scene))
