//
// The world the persist tools start from, and where its graphs are read (AGENT.md beside this file, "The tools"). A `SceneWorld` carries
// every host's graph and the names (a fixture, the `tryToPersist` study); a `StoredSceneWorld` carries only the room, the actor and the
// exits, and reads the rest from storage: the dry run's `ludicGraph` shards one host at a time, the scene before any move from the room's
// stored `ludicCache` row and the actor's fold, the names from the component aggregate. Both are plain data, so the tools' state stays
// one a render hash can cover. Whichever it is, the dry run reads only the shards a move can reach (`dryRunProposedMoves` with a reader).
//
import type { EphemeraCharacterId, EphemeraRoomId } from '@tonylb/mtw-interfaces/ts/baseClasses'
import type { EphemeraMembershipHostId } from '@tonylb/mtw-interfaces/ts/ephemeraPositionAdjacency'

import internalCache from '../../../internalCache'
import { resolveCanonAssetStackForRoom } from '../../state/resolveAssetStackForRoom'
import type { EphemeraLudicGraph } from '../../positions/ludicGraph'
import { ActorLudicCache, buildActorLudicCache } from '../../positions/ludicCache/actorCache'
import { buildLudicCache, defaultLudicCacheDeps, type BuildLudicCacheDeps } from '../../positions/ludicCache/fold'
import type { SceneExit } from '../../positions/ludicCache/sceneModel'
import { worldDeps, type SceneWorld } from '../../positions/ludicCache/sceneWorld'
import { unionLudicCaches } from '../../positions/ludicCache/unionCaches'
import { dryRunProposedMoves, type ProposedMove, type ProposedMovesOutcome } from '../../positions/manipulation/proposedMoves'

/** A world whose graphs and names are in storage: the command's room, its actor, and the room's exits, which no cache holds. */
export type StoredSceneWorld = { roomId: EphemeraRoomId; actorId: EphemeraCharacterId; exits?: SceneExit[] }

export type PersistWorld = SceneWorld | StoredSceneWorld

export const isSceneWorld = (world: PersistWorld): world is SceneWorld => 'graphs' in world

/** Where the world's graphs and names are read: its own payloads, or storage. */
export const persistWorldReads = (world: PersistWorld): Required<BuildLudicCacheDeps> => (
    isSceneWorld(world) ? worldDeps(world, 'The scene world') : defaultLudicCacheDeps()
)

/** The reads with `graphs` laid over them: a host the moves changed is read from `graphs`, any other as before. */
const withGraphs = (reads: Required<BuildLudicCacheDeps>, graphs: ReadonlyMap<EphemeraMembershipHostId, EphemeraLudicGraph>): Required<BuildLudicCacheDeps> => ({
    ...reads,
    getLudicGraph: async (hostId) => graphs.get(hostId) ?? reads.getLudicGraph(hostId),
})

/** The moves' dry run in the world, reading only the shards they reach. */
export const dryRunInWorld = (world: PersistWorld, moves: readonly ProposedMove[]): Promise<ProposedMovesOutcome> => (
    dryRunProposedMoves(moves, new Map(), persistWorldReads(world).getLudicGraph)
)

/** One host's graph as the moves left it: from the dry run's graphs where it read or changed it, else from the world. */
export const graphInWorld = async (
    world: PersistWorld,
    graphs: ReadonlyMap<EphemeraMembershipHostId, EphemeraLudicGraph>,
    hostId: EphemeraMembershipHostId
): Promise<EphemeraLudicGraph> => graphs.get(hostId) ?? persistWorldReads(world).getLudicGraph(hostId)

/** The room walk and the actor half folded fresh over `deps`, and joined as the actor's cache joins them. */
const foldActorCache = async (world: PersistWorld, deps: Required<BuildLudicCacheDeps>, assetStack: readonly string[]): Promise<ActorLudicCache> => {
    const [room, actor] = await Promise.all([buildLudicCache(world.roomId, assetStack, deps), buildLudicCache(world.actorId, assetStack, deps)])
    return new ActorLudicCache(world.actorId, world.roomId, unionLudicCaches(room.cache, actor.cache))
}

/**
 * The actor's cache of the world, after `graphs` where given (the dry run's). A `SceneWorld` is folded whole from its payloads. A stored
 * world before any move is what a command reads (`buildActorLudicCache`: the room's stored row and the actor's fold); after moves, its room
 * and actor are folded fresh over the changed graphs and storage, named with the room's Canon stack. A cache that answers "after these
 * moves" itself is attentionHistory's obligation, to replace that refold here.
 */
export const actorCacheOfWorld = async (world: PersistWorld, graphs?: ReadonlyMap<EphemeraMembershipHostId, EphemeraLudicGraph>): Promise<ActorLudicCache> => {
    const reads = persistWorldReads(world)
    const deps = graphs !== undefined ? withGraphs(reads, graphs) : reads
    if (isSceneWorld(world)) {
        return foldActorCache(world, deps, [])
    }
    if (graphs === undefined) {
        return buildActorLudicCache(world.actorId, world.roomId)
    }
    return foldActorCache(world, deps, await resolveCanonAssetStackForRoom(world.roomId, internalCache))
}
