//
// The try-to-persist rung: the ladder's top for a `Command` no deterministic rung and no Acme order reads,
// in a Coyote Game room only. Triage screens the command; on "Yes" (or "something may follow") the try-to-persist executor carries
// out triage's grounding's plan (the step restated by handle, the player's words its intent) with the persist tools, and its reading is lowered to a parse result the handler already answers: an attempt for commit, an `Info`,
// or an Abstain. "No" is an `Error` with the branch's reason; "Defer", or a join with an arm missing, is an Abstain.
//
// The handler offers the rung the actor's cache only while it is enabled (`PERSIST_RUNG_ENABLED`, `index.ts`); without it, and outside a
// Coyote Game room, the rung returns the result the ladder had before it (the fast path's Abstain or `Unimplemented`).
//
import type { EphemeraCharacterId } from '@tonylb/mtw-interfaces/ts/baseClasses'
import internalCache from '../../internalCache'
import { outcomeOf, runTemplate, type ConverseCost, type RunResult, type SlotOutcome } from '../../llm/graph'
import { isCoyoteGameRoom } from '../coyoteGame/utilities/isCoyoteGameRoom'
import type {
    ActorSceneReads, ParseCommandAbstainResult, ParseCommandConfidence, ParseCommandInput, ParseCommandResult, PersistRungDeps,
} from './baseClasses'
import type { TriageBranchVerdict } from './triage/branch'
import type { TriageGrounding } from './triage/grounding'
import type { Joined } from './triage/join'
import { triageTemplate } from './triage/template'
import { lowerPersistReading } from './tryToPersist/persistLowering'
import { persistSceneFromCache } from './tryToPersist/tryToPersistNode'
import { executePersist } from './tryToPersist/tryToPersistTemplate'

const COMMAND = 'command'

/** The triage nodes whose outcomes the rung reads: the join, the branch's verdict (for a "No" reason), the grounding, and the three calls' costs. */
const TRIAGE_TERMINALS = ['join', 'readBranch', 'buildGrounding', 'branch', 'grounding', 'reach'] as const

const doneOutput = <T>(outcome: SlotOutcome | undefined): T | undefined => (outcome?.status === 'done' ? outcome.output as T : undefined)

const costOf = (outcome: SlotOutcome | undefined): ConverseCost | undefined => (
    outcome !== undefined && 'cost' in outcome ? outcome.cost : undefined
)

/** Several costs as one: wall time and tokens summed. */
const summed = (costs: readonly (ConverseCost | undefined)[]): { ms: number; inputTokens: number; outputTokens: number } => costs.reduce<{ ms: number; inputTokens: number; outputTokens: number }>(
    (total, cost) => ({
        ms: total.ms + (cost?.ms ?? 0),
        inputTokens: total.inputTokens + (cost?.inputTokens ?? 0),
        outputTokens: total.outputTokens + (cost?.outputTokens ?? 0),
    }),
    { ms: 0, inputTokens: 0, outputTokens: 0 },
)

type TriageRead = { joined?: Joined; branch?: TriageBranchVerdict; grounding?: TriageGrounding; costs: (ConverseCost | undefined)[]; problems: string[] }

const readTriage = (result: RunResult): TriageRead => {
    if ('refusals' in result) {
        return { costs: [], problems: result.refusals }
    }
    const outcome = (node: typeof TRIAGE_TERMINALS[number]) => outcomeOf(result, COMMAND, node)
    const join = outcome('join')
    const joined = doneOutput<Joined>(join)
    const branch = doneOutput<TriageBranchVerdict>(outcome('readBranch'))
    const grounding = doneOutput<TriageGrounding>(outcome('buildGrounding'))
    return {
        ...(joined === undefined ? {} : { joined }),
        ...(branch === undefined ? {} : { branch }),
        ...(grounding === undefined ? {} : { grounding }),
        costs: (['branch', 'grounding', 'reach'] as const).map((node) => costOf(outcome(node))),
        problems: join?.status === 'refused' ? join.problems : [],
    }
}

const defaultActorName = async (characterId: EphemeraCharacterId): Promise<string | undefined> => (await internalCache.CharacterMeta.get(characterId))?.Name

const abstain = (reason: string, confidence: ParseCommandConfidence): ParseCommandAbstainResult => ({ type: 'Abstain', confidence, reason })

/** What the rung did, for the log line Slice 5's latency check reads. `elapsedMs` is wall-clock time from the rung's start to the
 * line: the model calls, plus the scene fold and the shard reads under the dry run that the summed costs leave out. */
type RungLog = {
    route: string
    rules?: readonly string[]
    missing?: readonly string[]
    reading?: string
    triage: ReturnType<typeof summed>
    executor?: ReturnType<typeof summed>
}

const logFrom = (started: number) => (entry: RungLog): void => {
    console.log('[mtw.ephemera.persistRung]', { ...entry, elapsedMs: Date.now() - started })
}

/**
 * The rung, on a command the ladder below it did not take. `fallback` is what the ladder answered without it, returned where the rung
 * does not apply (no actor scene, or not a Coyote Game room).
 */
export const persistRung = async (
    input: ParseCommandInput,
    actorScene: ActorSceneReads,
    fallback: ParseCommandResult,
    confidence: ParseCommandConfidence,
    deps: PersistRungDeps = {},
): Promise<ParseCommandResult> => {
    const isCoyote = deps.isCoyoteGameRoom ?? isCoyoteGameRoom
    if (!(await isCoyote(actorScene.roomId))) {
        return fallback
    }
    const log = logFrom(Date.now())
    const persistScene = persistSceneFromCache(actorScene)
    const triage = readTriage(await runTemplate(triageTemplate, { terminals: [...TRIAGE_TERMINALS], combinations: [COMMAND] }, {
        combinations: { [COMMAND]: { scene: persistScene.scene, command: input.command } },
        ...(deps.converse === undefined ? {} : { converse: deps.converse }),
    }))
    const triageCost = summed(triage.costs)
    const { joined } = triage
    const verdict = { ...(joined === undefined ? {} : { rules: joined.rules, missing: joined.missing }), triage: triageCost }

    if (joined?.kind === undefined) {
        log({ route: 'noVerdict', ...verdict })
        const why = joined === undefined ? triage.problems.join('; ') || 'no join' : `missing ${joined.missing.join(', ')}`
        return abstain(`triage: no verdict (${why})`, confidence)
    }
    if (joined.kind === 'No') {
        log({ route: 'No', ...verdict })
        const reason = triage.branch?.kind === 'No' ? triage.branch.reason : undefined
        return reason === undefined ? abstain('triage: "No" with no reason', confidence) : { type: 'Error', errorMessage: reason }
    }
    if (joined.kind === 'Defer') {
        log({ route: 'Defer', ...verdict })
        return abstain('triage: Defer', confidence)
    }

    // "Yes", and "something may follow" as "Yes": an executor that records only moves can't act on what may follow.
    const actorName = (await (deps.actorName ?? defaultActorName)(actorScene.actorId))?.trim()
    if (!actorName) {
        log({ route: joined.kind, ...verdict, reading: 'noActorName' })
        return abstain('persist: the actor has no name', confidence)
    }
    // The join gives "Yes" only with every arm read, so the grounding is there; this guards the type.
    if (triage.grounding === undefined) {
        log({ route: joined.kind, ...verdict, reading: 'noGrounding' })
        return abstain('persist: no grounding plan', confidence)
    }
    const execution = await executePersist(
        { scene: persistScene, actorName, plan: triage.grounding.plan },
        deps.converseTools === undefined ? {} : { converseTools: deps.converseTools },
    )
    const executor = summed([execution.cost])
    if ('problems' in execution) {
        log({ route: joined.kind, ...verdict, reading: 'failed', executor })
        return abstain(`persist failed: ${execution.problems.join('; ')}`, confidence)
    }
    log({ route: joined.kind, ...verdict, reading: execution.reading.kind, executor })
    const lowered = lowerPersistReading(persistScene, execution.reading, input.command)
    if ('attempt' in lowered) {
        return { type: 'CommandAttempt', attempt: lowered.attempt.toJSON(), confidence }
    }
    if ('info' in lowered) {
        return { type: 'Info', message: lowered.info, confidence }
    }
    return abstain(lowered.abstain, confidence)
}
