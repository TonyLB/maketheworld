/**
 * A scene's world as plain data: the actor, the room, its exits, the graphs as stored payloads, and the components' names. `buildSceneWorld`
 * folds it through the production path (`buildActorLudicCache`, over `buildLudicCache` for the room row and the actor half), with the
 * graphs and names read from the data instead of the store.
 *
 * The scene fixtures are worlds with a name, a description and questions (`sceneFixtures/`), and the persist tools fold a world after
 * their moves (`dataSource/actions/tryToPersist/`). This module imports no fixture, so production code can use it.
 */
import type { EphemeraCharacterId, EphemeraId, EphemeraRoomId } from '@tonylb/mtw-interfaces/ts/baseClasses'
import { isEphemeraConceptId, isEphemeraFeatureId, isEphemeraObjectId, isEphemeraRoomId } from '@tonylb/mtw-interfaces/ts/baseClasses'
import type { EphemeraLudicGraphFieldPayload } from '@tonylb/mtw-interfaces/ts/ephemeraMeta'
import type { EphemeraMembershipHostId } from '@tonylb/mtw-interfaces/ts/ephemeraPositionAdjacency'
import { mergedComponentResult, type ComponentAggregateMergedCache } from '@tonylb/mtw-gateways/ts/assets/components/aggregate'
import type { StandardComponent } from '@tonylb/mtw-wml/ts/standardize/components/baseClasses'
import { StandardConcept } from '@tonylb/mtw-wml/ts/standardize/components/concept'
import { StandardFeature } from '@tonylb/mtw-wml/ts/standardize/components/feature'
import { StandardObject } from '@tonylb/mtw-wml/ts/standardize/components/object'
import { StandardRoom } from '@tonylb/mtw-wml/ts/standardize/components/room'

import { EphemeraLudicGraph } from '../ludicGraph'
import { buildActorLudicCache, type ActorLudicCache } from './actorCache'
import { buildLudicCache, type BuildLudicCacheDeps } from './fold'
import type { SceneExit } from './sceneModel'

/** The reasoning name and gloss each component resolves to. A component with no entry has neither. */
export type SceneWorldNames = Record<string, { shortName?: string; gloss?: string }>

/** A world to fold. Its graphs must hold every host the fold walks to; a missing one is an error in the world. */
export type SceneWorld = {
    roomId: EphemeraRoomId
    actorId: EphemeraCharacterId
    graphs: [EphemeraMembershipHostId, EphemeraLudicGraphFieldPayload][]
    names: SceneWorldNames
    exits?: SceneExit[]
}

const componentOf = (id: string, { shortName, gloss }: SceneWorldNames[string]): StandardComponent | undefined => {
    const fields = { ...(shortName !== undefined ? { shortName } : {}), ...(gloss !== undefined ? { gloss } : {}) }
    if (isEphemeraRoomId(id)) {
        return new StandardRoom({ tag: 'Room', ...fields })
    }
    if (isEphemeraObjectId(id)) {
        return new StandardObject({ tag: 'Object', ...fields })
    }
    if (isEphemeraFeatureId(id)) {
        return new StandardFeature({ tag: 'Feature', ...fields })
    }
    return isEphemeraConceptId(id) ? new StandardConcept({ tag: 'Concept', ...fields }) : undefined
}

/** The fold's reads, from the world: its graphs and its names. `label` names the world in the error for a host it does not hold. */
export const worldDeps = ({ graphs, names }: SceneWorld, label: string): Required<BuildLudicCacheDeps> => {
    const payloads = new Map(graphs)
    return {
        getLudicGraph: async (hostId: EphemeraMembershipHostId) => {
            const payload = payloads.get(hostId)
            if (payload === undefined) {
                throw new Error(`${label} has no graph for ${hostId}`)
            }
            return EphemeraLudicGraph.fromFieldPayload(hostId, payload)
        },
        getComponentAggregate: (async (perspectives) => perspectives.flatMap((perspective) => {
            const entry = names[perspective.universalKey]
            const merged = entry === undefined ? undefined : componentOf(perspective.universalKey, entry)
            return merged === undefined ? [] : [mergedComponentResult({
                universalKey: perspective.universalKey as EphemeraId,
                merged,
                mergeParticipationOrderApplied: perspective.mergeParticipationOrder,
            })]
        })) as ComponentAggregateMergedCache['get'],
    }
}

/** The world's actor's cache, folded through the production path. */
export const buildSceneWorld = async (world: SceneWorld, label = 'The scene world'): Promise<ActorLudicCache> => {
    const buildDeps = worldDeps(world, label)
    return buildActorLudicCache(world.actorId, world.roomId, {
        readLudicCache: async (roomId) => ({ cache: (await buildLudicCache(roomId, [], buildDeps)).cache, outcome: 'hit' }),
        resolveCanonStack: async () => [],
        buildDeps,
    })
}
