//
// Today's tool loop as a prompt machine (promptMachine.ts): one blueprint, `transcript`, whose render is the whole conversation so far
// (the caller's messages, then each reply with its tool results, or the reminder that answered a turn's end), and four endings carrying
// the loop's stops. `runToolLoop`'s conversation form builds one and drives it, so its callers see the loop they always had.
//

import type { Message, ToolResultBlock, ToolResultContentBlock } from '@aws-sdk/client-bedrock-runtime'
import {
    MachineNodeBlueprint, PromptMachine, runCalls, toolSetProblems,
    type MachineEndingBlueprint, type MachineReply, type NodeArguments,
} from './promptMachine'
import type { LoopTool, ToolCall, ToolCallResult } from './toolLoop'

/** The transcript machine's initial input: the conversation to start from, and the tools' state before any call. */
export type TranscriptInitial<State> = { messages: Message[]; state: State }

/** What the transcript machine is built from: `runToolLoop`'s conversation form, without the conversation, the state and the round. */
export type TranscriptSettings<State> = {
    tools: LoopTool<State>[]
    maxRounds: number
    remind?: (state: State) => string | undefined
    rank?: (call: ToolCall) => number
    done?: (state: State) => boolean
}

/** One answer as Converse's `toolResult` block. */
const toolResultBlock = ({ toolUseId, answer }: ToolCallResult<unknown>): { toolResult: ToolResultBlock } => ({
    toolResult: 'error' in answer
        ? { toolUseId, content: [{ text: answer.error }], status: 'error' }
        : { toolUseId, content: ['text' in answer ? { text: answer.text } : { json: answer.json as ToolResultContentBlock.JsonMember['json'] }] },
})

class TranscriptBlueprint<State> extends MachineNodeBlueprint<TranscriptInitial<State>, State> {
    readonly id = 'transcript'

    constructor(private readonly settings: TranscriptSettings<State>) {
        super()
    }

    get tools(): readonly LoopTool<State>[] {
        return this.settings.tools
    }

    /**
     * The conversation so far. Every reply in a renderable node's history went on: one that stopped for tool calls is answered with its
     * results, in the order made; one that ended its turn was answered with the reminder, from the state there.
     */
    protected messages({ initial, history }: NodeArguments<TranscriptInitial<State>, State>): Message[] {
        return [
            ...initial.messages,
            ...history.flatMap(({ reply, results, state }): Message[] => [
                { role: 'assistant', content: reply.content },
                reply.stopReason === 'tool_use'
                    ? { role: 'user', content: results.map(toolResultBlock) }
                    : { role: 'user', content: [{ text: this.settings.remind?.(state) ?? '' }] },
            ]),
        ]
    }

    /** A tool-use reply's calls run sorted by `rank`, lowest first, one rank's in the order made; with none, in the order made. */
    override takeIn(node: NodeArguments<TranscriptInitial<State>, State>, reply: MachineReply) {
        const { rank } = this.settings
        if (reply.stopReason !== 'tool_use' || rank === undefined) {
            return super.takeIn(node, reply)
        }
        const ranks = reply.calls.map(rank)
        const runOrder = reply.calls.map((_call, index) => index).sort((a, b) => (ranks[a] - ranks[b]) || (a - b))
        return runCalls(this.settings.tools, node.state, reply.calls, runOrder)
    }
}

/** Today's tool loop as a machine. */
export class TranscriptMachine<State> extends PromptMachine<TranscriptInitial<State>, State> {
    protected readonly blueprints: readonly MachineNodeBlueprint<TranscriptInitial<State>, State>[]
    protected readonly endings: readonly MachineEndingBlueprint<TranscriptInitial<State>, State>[]
    override readonly tracesNodes = false

    constructor(private readonly settings: TranscriptSettings<State>) {
        super()
        this.blueprints = [new TranscriptBlueprint(settings)]
        this.endings = [
            { id: 'endTurn', stop: () => ({ kind: 'endTurn' }) },
            { id: 'otherStop', stop: ({ history }) => ({ kind: 'otherStop', stopReason: history[history.length - 1].reply.stopReason }) },
            { id: 'done', stop: () => ({ kind: 'done' }) },
            { id: 'roundCap', stop: () => ({ kind: 'roundCap', maxRounds: settings.maxRounds }) },
        ]
    }

    protected initialState({ state }: TranscriptInitial<State>): State {
        return state
    }

    /**
     * A turn's end with no reminder to answer it (one was given already, or `remind` gives none) ends the loop; any other stop but a tool
     * call does too; after tool calls, `done` may end it; otherwise the round cap ends it once `maxRounds` replies are in.
     */
    protected choose({ history, state }: NodeArguments<TranscriptInitial<State>, State>): string {
        const last = history[history.length - 1]
        if (last === undefined) {
            return 'transcript'
        }
        const capped = history.length >= this.settings.maxRounds ? 'roundCap' : 'transcript'
        const { stopReason } = last.reply
        if (stopReason === 'end_turn') {
            // Every earlier turn's end in the history was answered with the reminder: without one, the loop would have ended there.
            const reminded = history.slice(0, -1).some(({ reply }) => reply.stopReason === 'end_turn')
            const reminder = reminded || this.settings.remind === undefined ? undefined : this.settings.remind(state)
            return reminder === undefined ? 'endTurn' : capped
        }
        if (stopReason !== 'tool_use') {
            return 'otherStop'
        }
        if (this.settings.done !== undefined && this.settings.done(state)) {
            return 'done'
        }
        return capped
    }

    /** The round cap's problem, then the tools'. */
    override settingsProblems(): string[] {
        const { maxRounds, tools } = this.settings
        return [
            ...(Number.isInteger(maxRounds) && maxRounds >= 1 ? [] : [`maxRounds must be a whole number of at least 1 (got ${maxRounds})`]),
            ...toolSetProblems(tools),
        ]
    }
}
