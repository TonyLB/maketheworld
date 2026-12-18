/**
 * Payoff test for lowering (steelThreadPipeline Slice 3): `persist1`'s recorded readings, lowered, are committed by the real
 * `commitAttempt` on the study's fixture worlds, and the one line is delivered. Terminates at the committed graphs and the delivered line.
 * TP-6 is the case of two dependent moves: the cup leaves the saucer the same attempt moves, and commit plans each move alone against
 * live graphs before dry-running the joined steps.
 *
 * Harness: `hostingKindPayoff.integration.test.ts` (the real `commitAttempt` against a mocked `ephemeraDB` leaf, the real reducer over
 * the seeded graphs), seeded from the fixture's graphs instead of hand-built ones.
 */
jest.mock('@tonylb/mtw-utilities/ts/dynamoDB')
const mockGetCurrentTimestamp = jest.fn()
jest.mock('../internalUtils/dateUtil', () => ({
    __esModule: true,
    default: () => mockGetCurrentTimestamp(),
}))
jest.mock('../publishMessage', () => ({
    __esModule: true,
    default: jest.fn().mockResolvedValue(undefined),
}))

import { assetDB, ephemeraDB } from '@tonylb/mtw-utilities/ts/dynamoDB'
import type { EphemeraMembershipHostId } from '@tonylb/mtw-interfaces/ts/ephemeraPositionAdjacency'

import internalCache from '../internalCache'
import messageBus from '../messageBus'
import { CommandAttempt, type CommandAttemptData } from './actions/commandAttempt'
import { lowerPersistReading } from './actions/tryToPersist/persistLowering'
import { PERSIST1_ACTS } from './actions/tryToPersist/persist1ReplayTestFixtures'
import { persistSceneOf, type PersistReading } from './actions/tryToPersist/tryToPersistNode'
import { commitAttempt } from './positions/manipulation/commitAttempt'
import { EphemeraLudicGraph } from './positions/ludicGraph'
import { parentHostsOf } from './positions/ludicGraph/presenceParent'
import { sceneFixture } from './positions/ludicCache/sceneFixtures'

const assetDBMock = jest.mocked(assetDB)
const ephemeraDBMock = jest.mocked(ephemeraDB)

/** Same stand-in as `hostingKindPayoff.integration.test.ts`: runs the real reducer over the seeded graphs. */
const makeTransactWriteMock = (graphsByHost: Record<string, EphemeraLudicGraph>) => (
    jest.fn(async (items: any[]): Promise<void> => {
        const multiKeyItem = items.find((item) => 'MultiKeyUpdate' in item)?.MultiKeyUpdate
        if (!multiKeyItem) {
            return
        }
        const draft: Record<string, any> = {}
        multiKeyItem.Keys.forEach((key: { EphemeraId: string; DataCategory: string }) => {
            const graph = graphsByHost[key.EphemeraId]
            if (!graph) {
                throw new Error(`makeTransactWriteMock: no seeded graph for footprint host ${key.EphemeraId}`)
            }
            draft[`${key.EphemeraId}#${key.DataCategory}`] = {
                EphemeraId: key.EphemeraId,
                DataCategory: key.DataCategory,
                ludicGraph: graph.toStored(),
            }
        })
        multiKeyItem.reducer(draft)
    })
)

describe('persist1\'s acts, lowered and committed (integration)', () => {
    let graphs: Record<string, EphemeraLudicGraph> = {}
    let containers: Record<string, EphemeraMembershipHostId[]> = {}

    /** The fixture's graphs as storage, and each thing's hosts read off its own bindings' parents. */
    const seed = (fixture: string) => {
        graphs = Object.fromEntries(sceneFixture(fixture).graphs.map(([hostId, payload]) => [hostId, EphemeraLudicGraph.fromFieldPayload(hostId, payload)]))
        containers = Object.fromEntries(Object.entries(graphs).map(([hostId, graph]) => [hostId, [...new Set(graph.presenceNodes.flatMap(parentHostsOf))]]))
    }

    beforeEach(() => {
        jest.clearAllMocks()
        let timestamp = 1_000_000_000_000
        mockGetCurrentTimestamp.mockImplementation(() => timestamp++)
        internalCache.clear()
        messageBus.clear()
        assetDBMock.getItems.mockResolvedValue([] as any)
        assetDBMock.query.mockResolvedValue([] as any)
        ephemeraDBMock.getItems.mockResolvedValue([] as any)
        ephemeraDBMock.getItem.mockImplementation(async ({ Key }: any) => {
            const graph = graphs[Key.EphemeraId]
            if (graph && Key.DataCategory === 'LudicCache::Characters') {
                return Object.fromEntries([...graph.characterIds].map((characterId) => [characterId, []]))
            }
            if (graph && ['Meta::Room', 'Meta::Object', 'Meta::Character'].includes(Key.DataCategory)) {
                return { ludicGraph: graph.toStored() }
            }
            return undefined
        })
        ephemeraDBMock.transactWrite.mockImplementation(async (items: any[]) => makeTransactWriteMock(graphs)(items))
        jest.spyOn(internalCache.Positions, 'getMembershipContainers').mockImplementation(async (id) => containers[id] ?? [])
    })

    afterEach(() => {
        jest.restoreAllMocks()
    })

    /** Lowers the reading on the fixture's scene, carries the attempt across the bus as plain data, and commits it. Returns the commit's bus. */
    const lowerAndCommit = async (fixture: string, reading: PersistReading): Promise<jest.Mock> => {
        const { roomId, actorId, graphs: payloads, names, exits } = sceneFixture(fixture)
        const scene = await persistSceneOf({ roomId, actorId, graphs: payloads, names, ...(exits !== undefined ? { exits } : {}) })
        const lowered = lowerPersistReading(scene, reading, 'the command')
        if (!('attempt' in lowered)) {
            throw new Error(`expected an attempt, got ${JSON.stringify(lowered)}`)
        }
        const attempt = CommandAttempt.fromJSON(JSON.parse(JSON.stringify(lowered.attempt.toJSON())) as CommandAttemptData)
        const publish = jest.fn()
        await commitAttempt({ attempt, characterId: actorId, messageBus: { publish } as any, streamEvent: jest.fn().mockResolvedValue(undefined) })
        return publish
    }

    /** Every narration line the post-commit sweep reported, in delivery order. */
    const delivered = (publish: jest.Mock): string[] => publish.mock.calls
        .map((call: any[]) => call[0])
        .filter((message: any) => message?.type === 'PublishMessage' && message?.displayProtocol === 'WorldMessage')
        .sort((a: any, b: any) => a.createdTime - b.createdTime)
        .map((message: any) => message.message.join(''))

    const graphOf = (hostId: string) => internalCache.Positions.getLudicGraph(hostId as EphemeraMembershipHostId)

    it.each(PERSIST1_ACTS)('$id commits in one write and delivers its line', async ({ fixture, reading }) => {
        seed(fixture)
        const publish = await lowerAndCommit(fixture, reading)
        expect(ephemeraDBMock.transactWrite).toHaveBeenCalledTimes(1)
        expect(delivered(publish)).toEqual([reading.narration])
    })

    it('TP-1 leaves the cup on the table and off the saucer', async () => {
        seed('teaTable')
        await lowerAndCommit('teaTable', PERSIST1_ACTS[0].reading)
        expect((await graphOf('OBJECT#Table')).hostingKindOf('OBJECT#Cup')).toBe('On')
        expect((await graphOf('OBJECT#Saucer')).nodeIds.has('OBJECT#Cup')).toBe(false)
    })

    it('TP-6 leaves the saucer and the cup both held, the cup off the saucer', async () => {
        seed('teaTable')
        await lowerAndCommit('teaTable', PERSIST1_ACTS[1].reading)
        const actor = await graphOf('CHARACTER#Actor')
        expect(actor.nodeIds.has('OBJECT#Saucer')).toBe(true)
        expect(actor.nodeIds.has('OBJECT#Cup')).toBe(true)
        expect((await graphOf('OBJECT#Saucer')).nodeIds.has('OBJECT#Cup')).toBe(false)
        expect((await graphOf('OBJECT#Table')).nodeIds.has('OBJECT#Saucer')).toBe(false)
    })

    it('TP-10 leaves the hammer on the table and out of the actor\'s hands', async () => {
        seed('teaTableHammerHeld')
        await lowerAndCommit('teaTableHammerHeld', PERSIST1_ACTS[3].reading)
        expect((await graphOf('OBJECT#Table')).hostingKindOf('OBJECT#Hammer')).toBe('On')
        expect((await graphOf('CHARACTER#Actor')).nodeIds.has('OBJECT#Hammer')).toBe(false)
    })

    it('TP-7 and TP-11 leave the thing in the room', async () => {
        seed('teaTable')
        await lowerAndCommit('teaTable', PERSIST1_ACTS[2].reading)
        expect((await graphOf('ROOM#Parlour')).nodeIds.has('OBJECT#Cup')).toBe(true)
        seed('teaTableHammerHeld')
        internalCache.clear()
        await lowerAndCommit('teaTableHammerHeld', PERSIST1_ACTS[4].reading)
        expect((await graphOf('ROOM#Parlour')).nodeIds.has('OBJECT#Hammer')).toBe(true)
    })
})
