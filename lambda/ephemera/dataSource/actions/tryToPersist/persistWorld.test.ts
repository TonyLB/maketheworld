//
// The persist tools on a stored world (persistWorld.ts): a fixture world read through the production path. Storage is mocked from the
// fixture (the graph memo and component aggregate from its payloads, the room's stored row folded from them as `buildSceneWorld` folds it),
// so a stored world and the fixture's own world must answer alike, byte for byte.
//
import type { EphemeraObjectId } from '@tonylb/mtw-interfaces/ts/baseClasses'
import type { EphemeraMembershipHostId } from '@tonylb/mtw-interfaces/ts/ephemeraPositionAdjacency'

import internalCache from '../../../internalCache'
import { buildLudicCache } from '../../positions/ludicCache/fold'
import { sceneFixture } from '../../positions/ludicCache/sceneFixtures'
import { buildSceneWorld, worldDeps, type SceneWorld } from '../../positions/ludicCache/sceneWorld'
import { readLudicCacheWithOutcome } from '../../positions/ludicCache/store'
import { PERSIST1_REPLAY, replayCase } from './persist1ReplayTestFixtures'
import type { PersistToolsState } from './persistTools'
import { dryRunInWorld, type StoredSceneWorld } from './persistWorld'
import { explicitSceneText, sceneAfter, sceneOf } from './sceneAfter'
import { persistSceneFromCache, persistSceneOf } from './tryToPersistNode'

jest.mock('../../../internalCache', () => ({
    __esModule: true,
    default: { Positions: { getLudicGraph: jest.fn() }, ComponentAggregate: { get: jest.fn() } },
}))
jest.mock('../../positions/ludicCache/store', () => ({
    ...jest.requireActual('../../positions/ludicCache/store'),
    readLudicCacheWithOutcome: jest.fn(),
}))
jest.mock('../../state/resolveAssetStackForRoom', () => ({ resolveCanonAssetStackForRoom: jest.fn(async () => []) }))

const fixtureWorld = (name: string): SceneWorld => {
    const { roomId, actorId, graphs, names, exits } = sceneFixture(name)
    return { roomId, actorId, graphs, names, ...(exits !== undefined ? { exits } : {}) }
}

const storedWorldOf = ({ roomId, actorId, exits }: SceneWorld): StoredSceneWorld => ({ roomId, actorId, ...(exits !== undefined ? { exits } : {}) })

/** Storage, as the fixture's world: the graph memo, the names, and the room's stored row. */
const storeFixture = (world: SceneWorld): void => {
    const deps = worldDeps(world, 'The stored fixture')
    ;(internalCache.Positions.getLudicGraph as jest.Mock).mockImplementation(deps.getLudicGraph)
    ;(internalCache.ComponentAggregate.get as jest.Mock).mockImplementation(deps.getComponentAggregate)
    ;(readLudicCacheWithOutcome as jest.Mock).mockImplementation(async (roomId) => ({ cache: (await buildLudicCache(roomId, [], deps)).cache, outcome: 'hit' }))
}

const startOf = async (world: SceneWorld | StoredSceneWorld): Promise<PersistToolsState> => ({ world, handles: (await sceneOf(world)).handles, moves: [] })

describe('the persist tools on a stored world', () => {
    beforeEach(() => {
        jest.spyOn(console, 'log').mockImplementation(() => {})
        jest.clearAllMocks()
    })

    afterEach(() => {
        jest.restoreAllMocks()
    })

    it.each(PERSIST1_REPLAY.map((replay) => [replay.id, replay] as const))('%s answers as on the fixture\'s own world', async (_id, replay) => {
        const world = fixtureWorld(replay.fixture)
        storeFixture(world)
        expect(await replayCase(await startOf(storedWorldOf(world)), replay)).toEqual(await replayCase(await startOf(world), replay))
    })

    it('builds the scene from the command\'s actor cache as from the stored world', async () => {
        const world = fixtureWorld('teaTable')
        storeFixture(world)
        const fromCache = persistSceneFromCache(await buildSceneWorld(world), world.exits)
        expect(fromCache).toEqual(await persistSceneOf(storedWorldOf(world)))
        const fromFixture = await persistSceneOf(world)
        expect(fromCache.handles).toEqual(fromFixture.handles)
        expect(explicitSceneText(fromCache.scene)).toBe(explicitSceneText(fromFixture.scene))
    })

    it('refolds to the stored row\'s scene when no move has been made', async () => {
        const world = storedWorldOf(fixtureWorld('teaTable'))
        storeFixture(fixtureWorld('teaTable'))
        const { scene, handles } = await sceneOf(world)
        const after = await sceneAfter(world, [], handles)
        expect(after.verdict === 'legal' && explicitSceneText(after.scene)).toBe(explicitSceneText(scene))
    })

    it('reads from storage only the shards the moves reach', async () => {
        const world = fixtureWorld('teaTable')
        storeFixture(world)
        const cup = 'OBJECT#Cup' as EphemeraObjectId
        const [saucer, table] = ['OBJECT#Saucer', 'OBJECT#Table'] as EphemeraMembershipHostId[]
        await dryRunInWorld(storedWorldOf(world), [{ moved: cup, from: saucer, to: table, hostingKind: 'On' }])
        const read = (internalCache.Positions.getLudicGraph as jest.Mock).mock.calls.map(([hostId]) => hostId)
        expect(read).toEqual(expect.arrayContaining([cup, saucer, table]))
        expect(read).not.toContain('OBJECT#Teapot')
    })

    it('refuses the glued teapot: boundary edges are refused, with no repair', async () => {
        const world = fixtureWorld('teaTable')
        storeFixture(world)
        const replay = PERSIST1_REPLAY.find(({ id }) => id === 'TP-4')!
        const { replies, moves } = await replayCase(await startOf(storedWorldOf(world)), replay)
        expect(moves).toEqual([])
        expect(replies[0]).toMatch(/^error: \[teapot1\] cannot be moved/)
    })
})
