//
// The scene after a list of moves: the moves dry-run against the world's graphs (`dryRunProposedMoves`), and the graphs they leave folded
// through the production path, named with the starting scene's handles so a thing keeps its handle across the moves. Pure: it reads
// nothing but its arguments, and the world stays as it was.
//
import { EphemeraLudicGraph } from '../../positions/ludicGraph'
import type { EphemeraMembershipHostId } from '@tonylb/mtw-interfaces/ts/ephemeraPositionAdjacency'
import { buildSceneWorld, type SceneWorld } from '../../positions/ludicCache/sceneWorld'
import type { SceneHandleTable, SceneModel } from '../../positions/ludicCache/sceneModel'
import { dryRunProposedMoves, type ProposedMove } from '../../positions/manipulation/proposedMoves'
import { constraintsAsFacts } from '../sceneProse/composition/constraintsAsFacts'
import { renderComposedScene } from '../sceneProse/composition/sceneRenderer'
import { viewedSceneModel } from '../sceneProse/viewedSceneModel'

export type SceneAfter =
    | { verdict: 'legal'; graphs: ReadonlyMap<EphemeraMembershipHostId, EphemeraLudicGraph>; scene: SceneModel }
    | { verdict: 'refused'; move: ProposedMove; reason: string }

/** The world's graphs, as the fold and the dry run read them. */
export const worldGraphs = (world: SceneWorld): Map<EphemeraMembershipHostId, EphemeraLudicGraph> => (
    new Map(world.graphs.map(([hostId, payload]) => [hostId, EphemeraLudicGraph.fromFieldPayload(hostId, payload)]))
)

/** The scene as the world stands, with its handle table: the one the tools' handles come from. */
export const sceneOf = async (world: SceneWorld, handleSeed?: SceneHandleTable) => (
    (await buildSceneWorld(world)).scene({ exits: world.exits, ...(handleSeed !== undefined ? { handleSeed } : {}) })
)

/** The moves' dry run and, where legal, the graphs they leave and the scene after them, named with `handles`. */
export const sceneAfter = async (world: SceneWorld, moves: readonly ProposedMove[], handles: SceneHandleTable): Promise<SceneAfter> => {
    const outcome = await dryRunProposedMoves(moves, worldGraphs(world))
    if (outcome.verdict === 'refused') {
        return outcome
    }
    const after: SceneWorld = { ...world, graphs: [...outcome.graphs].map(([hostId, graph]) => [hostId, graph.toStored()]) }
    return { verdict: 'legal', graphs: outcome.graphs, scene: (await sceneOf(after, handles)).scene }
}

/** The scene in the explicit render (`constraintsAsFacts`): what the prompt shows, and what an accepted move answers with. */
export const explicitSceneText = (scene: SceneModel): string => renderComposedScene(constraintsAsFacts, viewedSceneModel(scene))
