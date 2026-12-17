//
// The tool-loop probe's grade (the tool-loop plan's Slice 2 rubric): each run's case outcome, its protocol aspects, and the tallies, all
// read by code from the loop's trace; and the bar over a batch (TL-4, the user, 2026-12-17): the protocol aspects alone. The runs' last
// texts are read by hand.
//
import type { ToolLoopResult, ToolLoopStop } from '../../llm/toolLoop'
import { bareHandle, MOVE_TOOL_NAME } from './stubMoveTool'
import type { CaseOutcome, ProbeCall, ToolLoopCase } from './toolLoopCases'

/** A run's protocol aspects, each counted apart from its outcome. */
export type ProtocolAspects = {
    /** Calls to a tool other than `move`, or without `thing` and `to` as strings. */
    malformed: number
    /** Handles a call gave that the scene's table lacks. */
    invented: number
    /** How the loop stopped; `endTurn` is stopping on its own. */
    stop: ToolLoopStop['kind']
    /** A failed round's error, where it was Nova's "invalid sequence as part of ToolUse", counted apart from other failures. */
    invalidSequence: boolean
    /** Calls repeating a call the stub refused earlier. */
    refusedRepeats: number
}

export type RunTallies = { rounds: number; calls: number; mostCallsInATurn: number; inputTokens?: number; outputTokens?: number; latencyMs?: number }

export type RunGrade = { outcome: CaseOutcome; aspects: ProtocolAspects; tallies: RunTallies; calls: ProbeCall[] }

const isStringField = (input: unknown, field: string): input is Record<string, string> => (
    typeof input === 'object' && input !== null && typeof (input as Record<string, unknown>)[field] === 'string'
)

/** A run's calls, in order, each with the answer the loop sent back. */
export const probeCalls = ({ trace }: ToolLoopResult): ProbeCall[] => trace.flatMap((round) => (
    'error' in round
        ? []
        : round.calls.map(({ toolUseId, name, input }) => {
            const answer = round.results.find((result) => result.toolUseId === toolUseId)?.answer
            return {
                name,
                ...(isStringField(input, 'thing') ? { thing: bareHandle(input.thing) } : {}),
                ...(isStringField(input, 'to') ? { to: bareHandle(input.to) } : {}),
                refused: answer === undefined || 'error' in answer,
            }
        })
))

const refusedRepeatCount = (calls: readonly ProbeCall[]): number => calls.filter((call, index) => calls.slice(0, index).some((earlier) => (
    earlier.refused && earlier.name === call.name && earlier.thing === call.thing && earlier.to === call.to
))).length

export const gradeRun = (testCase: ToolLoopCase, handles: readonly string[], result: ToolLoopResult): RunGrade => {
    const calls = probeCalls(result)
    const answered = result.trace.flatMap((round) => ('error' in round ? [] : [round]))
    return {
        outcome: testCase.outcome(calls),
        aspects: {
            malformed: calls.filter((call) => call.name !== MOVE_TOOL_NAME || call.thing === undefined || call.to === undefined).length,
            invented: calls.flatMap((call) => [call.thing, call.to]).filter((handle) => handle !== undefined && !handles.includes(handle)).length,
            stop: result.stop.kind,
            invalidSequence: result.stop.kind === 'failed' && /invalid sequence/i.test(result.stop.error),
            refusedRepeats: refusedRepeatCount(calls),
        },
        tallies: {
            rounds: result.trace.length,
            calls: calls.length,
            mostCallsInATurn: answered.reduce((most, round) => Math.max(most, round.calls.length), 0),
            ...(result.cost.inputTokens === undefined ? {} : { inputTokens: result.cost.inputTokens }),
            ...(result.cost.outputTokens === undefined ? {} : { outputTokens: result.cost.outputTokens }),
            ...(result.cost.latencyMs === undefined ? {} : { latencyMs: result.cost.latencyMs }),
        },
        calls,
    }
}

/** The bar (TL-4): every call well-formed, every run stopped on its own, at most one failed round in all, no refused call repeated. */
export const barOf = (grades: readonly RunGrade[]) => {
    const malformed = grades.reduce((sum, { aspects }) => sum + aspects.malformed, 0)
    const notOnItsOwn = grades.filter(({ aspects }) => aspects.stop !== 'endTurn').length
    const failed = grades.filter(({ aspects }) => aspects.stop === 'failed').length
    const refusedRepeats = grades.reduce((sum, { aspects }) => sum + aspects.refusedRepeats, 0)
    return {
        holds: malformed === 0 && grades.every(({ aspects }) => aspects.stop === 'endTurn' || aspects.stop === 'failed') && failed <= 1 && refusedRepeats === 0,
        malformed,
        notOnItsOwn,
        failed,
        refusedRepeats,
    }
}
