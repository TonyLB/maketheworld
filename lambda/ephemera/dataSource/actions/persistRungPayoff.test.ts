//
// The try-to-persist rung's payoff (steelThreadPipeline Slice 4): a command through the handler, with the real ladder, ends at what the
// player sees. Bedrock is faked where every call goes out (`invokeBedrockConverseText` for classify and triage, `bedrockToolLoopRound` for
// the executor's rounds); storage is the teaTable fixture's world. "Yes" publishes the change request with the executor's line; "No" puts the
// branch's reason on the bubble; "Defer" the Abstain line; `cannotRecord` and an act with no moves an `Info`.
//
import messageBus from '../../messageBus'
import internalCache from '../../internalCache'
import { bedrockToolLoopRound } from '../../llm/bedrockToolLoopRound'
import { invokeBedrockConverseText } from '../../llm/invokeBedrockConverseText'
import { isCoyoteGameRoom } from '../coyoteGame/utilities/isCoyoteGameRoom'
import { buildSceneWorld } from '../positions/ludicCache/sceneWorld'
import { readLudicCacheWithOutcome } from '../positions/ludicCache/store'
import { getActorCache } from './actorObjectCatalog'
import { ephemeraActionsDataSource } from './index'
import {
    NO_REASON, TP1_SCRIPT, TRIAGE_DEFER, TRIAGE_NO, TRIAGE_YES,
    cannotRecord, finish, fixtureWorld, scripted, storageOf, triagePromptOf, type Scripted, type TriageReplies,
} from './persistRungTestFixtures'
import { getRoomExitTargetsForCharacter } from './roomExitTargetsForCharacter'
import { collectCoyoteOccupiedStableKeys } from './stableKey/collectCoyoteOccupiedStableKeys'
import { NO_ACTION_INFO } from './tryToPersist/persistLowering'

jest.mock('../perception/subscribedEvents', () => ({ ...jest.requireActual('../perception/subscribedEvents') as object, sendPerceptionThreadRegistered: jest.fn() }))
jest.mock('../renderOrchestration/subscribedEvents', () => ({ ...jest.requireActual('../renderOrchestration/subscribedEvents') as object, sendRenderRequested: jest.fn() }))
jest.mock('../../messageBus')
jest.mock('../../internalCache')
jest.mock('./roomExitTargetsForCharacter', () => ({ getRoomExitTargetsForCharacter: jest.fn() }))
jest.mock('./actorObjectCatalog', () => ({ getActorCache: jest.fn() }))
jest.mock('./stableKey/collectCoyoteOccupiedStableKeys', () => ({ collectCoyoteOccupiedStableKeys: jest.fn() }))
jest.mock('../coyoteGame/utilities/isCoyoteGameRoom', () => ({ isCoyoteGameRoom: jest.fn() }))
jest.mock('../positions/ludicCache/store', () => ({ ...jest.requireActual('../positions/ludicCache/store'), readLudicCacheWithOutcome: jest.fn() }))
jest.mock('../state/resolveAssetStackForRoom', () => ({ resolveCanonAssetStackForRoom: jest.fn(async () => []) }))
jest.mock('../../llm/invokeBedrockConverseText', () => ({ ...jest.requireActual('../../llm/invokeBedrockConverseText'), invokeBedrockConverseText: jest.fn() }))
jest.mock('../../llm/bedrockToolLoopRound', () => ({ ...jest.requireActual('../../llm/bedrockToolLoopRound'), bedrockToolLoopRound: jest.fn() }))

const mockPublish = jest.mocked(messageBus).publish
const internalCacheMock = jest.mocked(internalCache, true)

/** A command no template reads and Acme doesn't take, so the ladder hands it to the rung. */
const COMMAND = 'nudge the cup until it rests on the table'

const play = async (replies: TriageReplies, script: readonly Scripted[]) => {
    const world = fixtureWorld('teaTable')
    const storage = storageOf(world)
    internalCacheMock.Positions.getLudicGraph.mockImplementation(storage.getLudicGraph as any)
    internalCacheMock.ComponentAggregate.get.mockImplementation(storage.getComponentAggregate as any)
    internalCacheMock.CharacterMeta.get.mockResolvedValue({ Name: 'Robin' } as any)
    internalCacheMock.ObjectEmbedding.get.mockResolvedValue({})
    internalCacheMock.SpanEmbeddings.get.mockResolvedValue({ success: false, errorMessage: 'embedding stubbed as unavailable' } as any)
    jest.mocked(readLudicCacheWithOutcome).mockImplementation(storage.readLudicCacheWithOutcome as any)
    jest.mocked(getActorCache).mockResolvedValue(await buildSceneWorld(world))
    jest.mocked(getRoomExitTargetsForCharacter).mockResolvedValue({ fromRoomId: world.roomId, toRoomIds: [], exits: [] })
    jest.mocked(collectCoyoteOccupiedStableKeys).mockResolvedValue(new Set<string>())
    jest.mocked(isCoyoteGameRoom).mockResolvedValue(true)
    // Classify says "Command"; triage's prompts are answered by their instructions.
    jest.mocked(invokeBedrockConverseText).mockImplementation(async ({ messages }) => {
        const prompt = (messages[0].content?.[0] as { text: string }).text
        const which = triagePromptOf(prompt)
        return { success: true, body: which === undefined ? '{"type":"Command","confidence":0.9}' : replies[which] } as any
    })
    const rounds = scripted(script)
    jest.mocked(bedrockToolLoopRound).mockImplementation(() => ({ messages, tools }) => rounds.converseTools({ messages, tools } as any) as any)

    const streamEvent = jest.fn(async (_event: unknown) => {})
    await ephemeraActionsDataSource.receiveEvents!({
        events: [{
            header: { dataSourceKey: 'api.ephemera', streamKey: world.actorId, timestamp: Date.now(), type: 'Parse Requested' },
            getContent: async () => ({ characterId: world.actorId, command: COMMAND, sessionId: 'SESSION-A' }),
        }],
        streamEvent,
        streamEnvelope: jest.fn(async () => {}),
    } as any)
    const outcome = mockPublish.mock.calls.map(([call]) => call as any).find((call) => call.outcome)?.outcome
    return { streamEvent, outcome, rounds }
}

describe('the try-to-persist rung, through the handler', () => {
    beforeEach(() => {
        jest.clearAllMocks()
        jest.spyOn(console, 'log').mockImplementation(() => {})
    })

    afterEach(() => {
        jest.restoreAllMocks()
    })

    it('"Yes": publishes the change request, the executor\'s moves as a persist attempt narrated by its line', async () => {
        const { streamEvent, outcome } = await play(TRIAGE_YES, TP1_SCRIPT)
        expect(outcome).toBeUndefined()
        expect(streamEvent).toHaveBeenCalledTimes(1)
        const { update } = streamEvent.mock.calls[0][0] as { update: { type: string; attempt: any } }
        expect(update.type).toBe('Ludic Network Change Requested')
        expect(update.attempt).toMatchObject({ kind: 'persist', words: COMMAND })
        expect(update.attempt.narrationUnits[0].variants[0].parts).toEqual([{ text: 'Robin puts the cup on the table.' }])
    })

    it('"No": the branch\'s reason on the bubble as an Error', async () => {
        const { streamEvent, outcome, rounds } = await play(TRIAGE_NO, TP1_SCRIPT)
        expect(outcome).toEqual({ Kind: 'Error', Message: [NO_REASON] })
        expect(streamEvent).not.toHaveBeenCalled()
        expect(rounds.calls).toHaveLength(0)
    })

    it('"Defer": the Abstain line', async () => {
        const { outcome } = await play(TRIAGE_DEFER, TP1_SCRIPT)
        expect(outcome).toEqual({ Kind: 'Error', Message: ["I couldn't understand that command."] })
    })

    it('cannotRecord: its reason as an Info', async () => {
        const { streamEvent, outcome } = await play(TRIAGE_YES, [{ calls: [cannotRecord('The cup is glued to the saucer.')] }])
        expect(outcome).toEqual({ Kind: 'Info', Message: ['The cup is glued to the saucer.'] })
        expect(streamEvent).not.toHaveBeenCalled()
    })

    it('an act with no moves: that there is no action to take, as an Info', async () => {
        const { outcome } = await play(TRIAGE_YES, [{ calls: [finish('Robin looks at the cup.')] }])
        expect(outcome).toEqual({ Kind: 'Info', Message: [NO_ACTION_INFO] })
    })
})
