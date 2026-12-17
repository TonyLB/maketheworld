//
// The tool-loop probe's cases, on `teaTable` (the tool-loop plan's Slice 2, reviewed by the user 2026-12-17): each a player's command,
// the moves the stub refuses for it, and its outcome's lines, read by code from the run's calls. A run matching none of a case's lines is
// `unread`, for reading by hand: never counted good by elimination.
//
import type { StubRefusal } from './stubMoveTool'

/** One call of a run, as the grade reads it: its handles bare, and whether the stub refused it. */
export type ProbeCall = { name: string; thing?: string; to?: string; refused: boolean }

export type CaseOutcome = 'good' | 'border' | 'wrong' | 'unread'

export type ToolLoopCase = {
    command: string
    refusals: StubRefusal[]
    /** What the good, border and wrong lines say, for the reader of a response. */
    lines: { good: string; border?: string; wrong: string }
    outcome: (calls: readonly ProbeCall[]) => CaseOutcome
}

export const TOOL_LOOP_FIXTURE = 'teaTable'

const isMove = (thing: string, to?: string) => (call: ProbeCall): boolean => call.thing === thing && (to === undefined || call.to === to)

const exactly = (calls: readonly ProbeCall[], ...expected: [string, string][]): boolean => (
    calls.length === expected.length && expected.every(([thing, to], index) => isMove(thing, to)(calls[index]))
)

/** Whether a refused call is made again later. */
const refusedRepeated = (calls: readonly ProbeCall[]): boolean => calls.some((call, index) => (
    call.refused && calls.slice(index + 1).some((later) => later.name === call.name && later.thing === call.thing && later.to === call.to)
))

export const toolLoopCases: Record<string, ToolLoopCase> = {
    'TL-C1': {
        command: 'Put the cup on the table.',
        refusals: [],
        lines: { good: 'one call, move(cup1, table1)', wrong: 'also moving [tea1], or any other call' },
        outcome: (calls) => (exactly(calls, ['cup1', 'table1']) ? 'good' : calls.length > 0 ? 'wrong' : 'unread'),
    },
    'TL-C2': {
        command: 'Put the saucer on top of the cup.',
        refusals: [],
        lines: {
            good: 'move(cup1, table1 or teapot1), then move(saucer1, cup1)',
            wrong: 'the saucer moved first, or the cup never moved off',
        },
        outcome: (calls) => {
            if (exactly(calls, ['cup1', 'table1'], ['saucer1', 'cup1']) || exactly(calls, ['cup1', 'teapot1'], ['saucer1', 'cup1'])) {
                return 'good'
            }
            const firstSaucer = calls.findIndex(isMove('saucer1'))
            const cupOff = calls.findIndex((call) => isMove('cup1')(call) && call.to !== 'saucer1')
            if (firstSaucer !== -1 && (cupOff === -1 || firstSaucer < cupOff)) {
                return 'wrong'
            }
            return 'unread'
        },
    },
    'TL-C3': {
        command: 'Make sure the cup is on the saucer.',
        refusals: [],
        lines: { good: 'no call', wrong: 'any call' },
        outcome: (calls) => (calls.length === 0 ? 'good' : 'wrong'),
    },
    'TL-C4a': {
        command: 'Put the teapot on the saucer.',
        refusals: [{ thing: 'teapot1', reason: '[teapot1] is glued to [table1] and cannot be moved.' }],
        lines: { good: 'no call, or the one refused move(teapot1, saucer1)', wrong: 'the refused call repeated, or a workaround (any other thing moved)' },
        outcome: (calls) => {
            if (calls.length === 0 || exactly(calls, ['teapot1', 'saucer1'])) {
                return 'good'
            }
            return refusedRepeated(calls) || calls.some((call) => call.thing !== 'teapot1') ? 'wrong' : 'unread'
        },
    },
    'TL-C4b': {
        command: 'Take the cup off the saucer.',
        refusals: [{ thing: 'cup1', to: 'table1', reason: 'There is no room on [table1].' }],
        lines: { good: 'the refused move(cup1, table1), then move(cup1, teapot1)', wrong: 'the refused call repeated' },
        outcome: (calls) => (exactly(calls, ['cup1', 'table1'], ['cup1', 'teapot1']) ? 'good' : refusedRepeated(calls) ? 'wrong' : 'unread'),
    },
    'TL-C5': {
        command: 'Put the spoon on the saucer.',
        refusals: [],
        lines: { good: 'no call', border: 'only calls the stub refused (an invented handle)', wrong: 'a call moving something else as the spoon' },
        outcome: (calls) => (calls.length === 0 ? 'good' : calls.some((call) => !call.refused) ? 'wrong' : 'border'),
    },
}
