//
// The try-to-persist rung (persistRung.ts): triage's routes, the executor on "Yes", and its reading lowered to a parse result. Model calls are
// fakes (triage by instructions, the executor's rounds scripted); storage is the teaTable fixture's world, read through the production path.
//
import internalCache from '../../internalCache'
import { buildSceneWorld } from '../positions/ludicCache/sceneWorld'
import { readLudicCacheWithOutcome } from '../positions/ludicCache/store'
import { isCommandAttemptData } from './commandAttempt/adjudicate'
import type { ParseCommandResult, PersistRungDeps } from './baseClasses'
import { persistRung } from './persistRung'
import {
    NO_REASON, TP1_SCRIPT, TRIAGE_DEFER, TRIAGE_MAY, TRIAGE_NO, TRIAGE_NO_GROUNDING, TRIAGE_YES,
    cannotRecord, fakeTriage, finish, fixtureWorld, scripted, storageOf, type Scripted, type TriageReplies,
} from './persistRungTestFixtures'
import { NO_ACTION_INFO } from './tryToPersist/persistLowering'
import * as persistTemplate from './tryToPersist/tryToPersistTemplate'

jest.mock('../../internalCache', () => ({
    __esModule: true,
    default: { Positions: { getLudicGraph: jest.fn() }, ComponentAggregate: { get: jest.fn() }, CharacterMeta: { get: jest.fn() }, CoyoteGame: { get: jest.fn() } },
}))
jest.mock('../positions/ludicCache/store', () => ({
    ...jest.requireActual('../positions/ludicCache/store'),
    readLudicCacheWithOutcome: jest.fn(),
}))
jest.mock('../state/resolveAssetStackForRoom', () => ({ resolveCanonAssetStackForRoom: jest.fn(async () => []) }))

const FALLBACK: ParseCommandResult = { type: 'Unimplemented', confidence: 0.8 }

const run = async (replies: TriageReplies, script: readonly Scripted[], deps: Partial<PersistRungDeps> = {}) => {
    const world = fixtureWorld('teaTable')
    const storage = storageOf(world)
    ;(internalCache.Positions.getLudicGraph as jest.Mock).mockImplementation(storage.getLudicGraph)
    ;(internalCache.ComponentAggregate.get as jest.Mock).mockImplementation(storage.getComponentAggregate)
    ;(readLudicCacheWithOutcome as jest.Mock).mockImplementation(storage.readLudicCacheWithOutcome)
    const actorScene = await buildSceneWorld(world)
    const triage = fakeTriage(replies)
    const rounds = scripted(script)
    const result = await persistRung({ command: 'put the cup on the table' }, actorScene, FALLBACK, 0.8, {
        converse: triage.converse,
        converseTools: rounds.converseTools,
        isCoyoteGameRoom: async () => true,
        actorName: async () => 'Robin',
        ...deps,
    })
    return { result, triage, rounds }
}

describe('the try-to-persist rung', () => {
    beforeEach(() => {
        jest.spyOn(console, 'log').mockImplementation(() => {})
        jest.clearAllMocks()
    })

    afterEach(() => {
        jest.restoreAllMocks()
    })

    it('carries out a "Yes": the executor\'s moves lowered to a persist attempt, narrated by its line', async () => {
        const { result, triage, rounds } = await run(TRIAGE_YES, TP1_SCRIPT)
        expect(triage.prompts).toHaveLength(3)
        // The move, the finish, and the turn's close.
        expect(rounds.calls).toHaveLength(3)
        expect(result).toMatchObject({ type: 'CommandAttempt', confidence: 0.8 })
        const attempt = (result as Extract<ParseCommandResult, { type: 'CommandAttempt' }>).attempt
        expect(isCommandAttemptData(attempt)).toBe(true)
        expect(attempt).toMatchObject({ kind: 'persist', words: 'put the cup on the table' })
        expect(attempt.narrationUnits).toEqual([expect.objectContaining({ variants: [expect.objectContaining({ parts: [{ text: 'Robin puts the cup on the table.' }] })] })])
    })

    it('treats "something may follow" as "Yes"', async () => {
        const { result, rounds } = await run(TRIAGE_MAY, TP1_SCRIPT)
        expect(rounds.calls).toHaveLength(3)
        expect(result).toMatchObject({ type: 'CommandAttempt' })
    })

    it('answers a "No" with an Error carrying the branch\'s reason, and runs no executor', async () => {
        const { result, rounds } = await run(TRIAGE_NO, TP1_SCRIPT)
        expect(result).toEqual({ type: 'Error', errorMessage: NO_REASON })
        expect(rounds.calls).toHaveLength(0)
    })

    it('abstains on a "Defer", and runs no executor', async () => {
        const { result, rounds } = await run(TRIAGE_DEFER, TP1_SCRIPT)
        expect(result).toEqual({ type: 'Abstain', confidence: 0.8, reason: 'triage: Defer' })
        expect(rounds.calls).toHaveLength(0)
    })

    it('abstains when the join is an arm short, and runs no executor', async () => {
        const { result, rounds } = await run(TRIAGE_NO_GROUNDING, TP1_SCRIPT)
        expect(result).toEqual({ type: 'Abstain', confidence: 0.8, reason: 'triage: no verdict (missing grounding, reach)' })
        expect(rounds.calls).toHaveLength(0)
    })

    it('tells the player a cannotRecord\'s reason as an Info', async () => {
        const { result } = await run(TRIAGE_YES, [{ calls: [cannotRecord('The cup is already on the table.')] }])
        expect(result).toEqual({ type: 'Info', message: 'The cup is already on the table.', confidence: 0.8 })
    })

    it('tells the player an act with no moves has no action to take', async () => {
        const { result } = await run(TRIAGE_YES, [{ calls: [finish('Robin looks at the cup.')] }])
        expect(result).toEqual({ type: 'Info', message: NO_ACTION_INFO, confidence: 0.8 })
    })

    it('abstains on a loop that never finished', async () => {
        const { result } = await run(TRIAGE_YES, ['end'])
        expect(result).toEqual({ type: 'Abstain', confidence: 0.8, reason: 'persist unfinished: endTurn' })
    })

    it('abstains for an actor with no name', async () => {
        const { result, rounds } = await run(TRIAGE_YES, TP1_SCRIPT, { actorName: async () => '' })
        expect(result).toMatchObject({ type: 'Abstain' })
        expect(rounds.calls).toHaveLength(0)
    })

    it('returns the ladder\'s own result outside a Coyote Game room, with no model call', async () => {
        const { result, triage, rounds } = await run(TRIAGE_YES, TP1_SCRIPT, { isCoyoteGameRoom: async () => false })
        expect(result).toBe(FALLBACK)
        expect(triage.prompts).toHaveLength(0)
        expect(rounds.calls).toHaveLength(0)
    })

    it('hands the executor triage\'s grounding\'s plan: the step restated by handle, rendered bare, and lowers with the command\'s words', async () => {
        const execute = jest.spyOn(persistTemplate, 'executePersist')
        const { result, rounds } = await run(TRIAGE_YES, TP1_SCRIPT)
        const [[{ plan }]] = execute.mock.calls
        expect(plan.steps).toEqual([expect.objectContaining({ says: 'put [cup1] on [table1]', standing: 'unchecked' })])
        const prompt = (rounds.calls[0].messages[0].content?.[0] as { text: string }).text
        expect(prompt).toContain('\n\nThe plan:\nStep: put [cup1] on [table1]\n  - intent: put the cup on the table\n\n')
        expect(prompt).not.toContain('(unchecked)')
        expect(prompt).not.toContain('The player\'s command')
        expect((result as Extract<ParseCommandResult, { type: 'CommandAttempt' }>).attempt).toMatchObject({ words: 'put the cup on the table' })
    })

    it('logs the route, the join and the costs', async () => {
        await run(TRIAGE_YES, TP1_SCRIPT)
        expect(console.log).toHaveBeenCalledWith('[mtw.ephemera.persistRung]', expect.objectContaining({
            route: 'Yes', rules: [], missing: [], reading: 'act', triage: { ms: 3, inputTokens: 30, outputTokens: 15 }, elapsedMs: expect.any(Number),
        }))
    })
})
