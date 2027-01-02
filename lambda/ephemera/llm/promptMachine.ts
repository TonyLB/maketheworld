//
// A prompt machine: a model loop as a constant definition of node blueprints and a chooser, driven by `runToolLoop` (toolLoop.ts).
//
// A node is immutable: a blueprint and three arguments, the initial input (never changed), the history (the replies taken in so far,
// each with its calls' results) and the state, the history's projection, carried from node to node so a handler runs once per call. It
// has two steps, each giving a new node and leaving the old one as it was:
//   1. `withReply(reply)` takes a model reply in: the blueprint runs its calls with the node's own tools, so a call's tool is checked
//      against the node whose prompt the model answered. It gives a `RepliedNode`, the midway point, which has no `render()`.
//   2. `advance()` adds the reply to the history as one group and asks the machine's chooser which blueprint the result calls for: a
//      `MachineNode` to render the next call from, or a `MachineEnding`, which stops the driver with no model call.
// The three types make "a node with a reply is never rendered" and "an ending makes no model call" the compiler's checks.
//
// The history is what crosses boundaries, never a node: any node is rebuilt from the initial input and the history (`rebuild`), the
// handlers folded over it. A blueprint is never recorded: it is the chooser's reading of the history.
//
// Production-safe: no calibration imports. Only types come from toolLoop.ts, which imports this file's values.
//

import { CachePointType, type ContentBlock, type Message, type ToolChoice } from '@aws-sdk/client-bedrock-runtime'
import type { LoopTool, ToolCall, ToolCallResult, ToolLoopRoundCall, ToolLoopStop, ToolSpec, ToolStep } from './toolLoop'

/** What a node sends: its messages, its blueprint's tools, and the blueprint's `toolChoice` where it sets one. One round's call. */
export type MachineCall = ToolLoopRoundCall

/** A model reply as a node takes it in: its content blocks as sent, its stop reason, and its text, reasoning and tool calls read from them. */
export type MachineReply = { content: ContentBlock[]; stopReason: string; text: string; reasoning?: string; calls: ToolCall[] }

/**
 * One reply taken in: the reply, each call's result in the order made (the answer, and the state the call left where it wasn't
 * refused), and the state after the whole reply. The state is the projection of the history up to it, written only by taking a reply in.
 */
export type TakenReply<State> = { reply: MachineReply; results: ToolCallResult<State>[]; state: State }

/** What a node is, beside its blueprint: the initial input, the replies taken in so far, and the state they leave. */
export type NodeArguments<Initial, State> = { initial: Initial; history: readonly TakenReply<State>[]; state: State }

// --- The call's content ---

/** Text segments as one message's content blocks, a cache point between each two. */
export const segmentedContent = (segments: readonly string[]): ContentBlock[] => segments.flatMap((text, index): ContentBlock[] => (
    index === 0 ? [{ text }] : [{ cachePoint: { type: CachePointType.DEFAULT } }, { text }]
))

/** One user turn of text segments, a cache point between each two: a fresh call's whole conversation. */
export const userTurn = (segments: readonly string[]): Message => ({ role: 'user', content: segmentedContent(segments) })

/**
 * A call's one user turn read back as its text segments, split at its cache points. Undefined where the call is not one user turn of
 * text and cache points.
 */
export const segmentsOfCall = ({ messages }: MachineCall): string[] | undefined => {
    const [message, ...rest] = messages
    if (message === undefined || rest.length > 0 || message.role !== 'user') {
        return undefined
    }
    const segments: string[] = ['']
    for (const block of message.content ?? []) {
        if (block.text !== undefined) {
            segments[segments.length - 1] += block.text
        } else if (block.cachePoint !== undefined) {
            segments.push('')
        } else {
            return undefined
        }
    }
    return segments
}

/** A call's text, its messages' text blocks joined: what the model was shown, for reading. */
export const callText = ({ messages }: MachineCall): string => messages
    .flatMap(({ content }) => content ?? [])
    .flatMap((block) => (block.text === undefined ? [] : [block.text]))
    .join('')

// --- Tools and calls ---

const SCHEMA_TOP_LEVEL_KEYS = ['type', 'properties', 'required']

/** Why a tool's spec is outside what Nova reads, or none. */
export const toolSpecProblems = ({ name, inputSchema }: ToolSpec): string[] => {
    const schema = inputSchema as unknown as Record<string, unknown>
    const strayKeys = Object.keys(schema).filter((key) => !SCHEMA_TOP_LEVEL_KEYS.includes(key))
    return [
        ...(schema.type === 'object' ? [] : [`tool "${name}": the schema's top-level type must be "object"`]),
        ...(typeof schema.properties === 'object' && schema.properties !== null ? [] : [`tool "${name}": the schema has no properties object`]),
        ...(strayKeys.length === 0 ? [] : [`tool "${name}": the schema's top level holds keys Nova does not read (${strayKeys.join(', ')})`]),
    ]
}

/** Why one tool set is refused: a spec outside Nova's subset, or two tools under one name. */
export const toolSetProblems = <State>(tools: readonly LoopTool<State>[]): string[] => {
    const names = tools.map(({ spec }) => spec.name)
    const repeated = names.filter((name, index) => names.indexOf(name) !== index)
    return [
        ...tools.flatMap(({ spec }) => toolSpecProblems(spec)),
        ...(repeated.length === 0 ? [] : [`tool names repeat (${[...new Set(repeated)].join(', ')})`]),
    ]
}

const isInputObject = (input: unknown): input is Record<string, unknown> => (
    typeof input === 'object' && input !== null && !Array.isArray(input)
)

/** Steps one tool call from the state: the loop's check (a known tool, the required fields present), then the handler, whose throw is an error. */
export const stepCall = async <State>(tools: readonly LoopTool<State>[], state: State, { name, input }: ToolCall): Promise<ToolStep<State>> => {
    const tool = tools.find(({ spec }) => spec.name === name)
    if (tool === undefined) {
        return { error: `There is no tool named "${name}". The tools are: ${tools.map(({ spec }) => spec.name).join(', ')}.` }
    }
    if (!isInputObject(input)) {
        return { error: `The input to "${name}" must be an object.` }
    }
    const missing = (tool.spec.inputSchema.required ?? []).filter((field) => input[field] === undefined)
    if (missing.length > 0) {
        return { error: `The input to "${name}" is missing required ${missing.length === 1 ? 'field' : 'fields'}: ${missing.join(', ')}.` }
    }
    try {
        return await tool.handle(state, input)
    } catch (err) {
        return { error: err instanceof Error ? err.message : String(err) }
    }
}

/**
 * Runs calls one at a time, each from the state the one before it left (awaited in turn, never together), in the order `runOrder` gives
 * as indices, or the order made. A refused call leaves the state as it was. The results come back in the order made, each with the state
 * its call left where it wasn't refused.
 */
export const runCalls = async <State>(
    tools: readonly LoopTool<State>[], initial: State, calls: readonly ToolCall[], runOrder: readonly number[] = calls.map((_call, index) => index),
): Promise<{ results: ToolCallResult<State>[]; state: State }> => {
    let state = initial
    const answered = new Map<number, ToolCallResult<State>>()
    for (const index of runOrder) {
        const call = calls[index]
        const step = await stepCall(tools, state, call)
        if ('error' in step) {
            answered.set(index, { toolUseId: call.toolUseId, answer: step })
        } else {
            const { state: given, ...answer } = step as ({ text: string } | { json: Record<string, unknown> }) & { state?: State }
            state = 'state' in step ? given as State : state
            answered.set(index, { toolUseId: call.toolUseId, answer, ...(state === undefined ? {} : { state }) })
        }
    }
    const results = calls.flatMap((_call, index) => { const result = answered.get(index); return result === undefined ? [] : [result] })
    return { results, state }
}

/** A reply's text, reasoning and tool calls, and how many of its tool calls cannot be answered (no `toolUseId` to answer to). */
export const readReply = (content: ContentBlock[], stopReason: string): { reply: MachineReply; unanswerable: number } => {
    const text = content.flatMap((block) => (block.text === undefined ? [] : [block.text])).join('')
    const reasoning = content.flatMap((block) => (block.reasoningContent?.reasoningText?.text === undefined ? [] : [block.reasoningContent.reasoningText.text])).join('')
    const uses = content.flatMap((block) => (block.toolUse === undefined ? [] : [block.toolUse]))
    const calls = uses.flatMap(({ toolUseId, name, input }) => (toolUseId === undefined ? [] : [{ toolUseId, name: name ?? '', input }]))
    return { reply: { content, stopReason, text, ...(reasoning.length === 0 ? {} : { reasoning }), calls }, unanswerable: uses.length - calls.length }
}

// --- The definition ---

/**
 * A kind of node: how its nodes render, which tools they offer, and how they take a reply in. One class per kind; the driver sees only
 * the node types.
 */
export abstract class MachineNodeBlueprint<Initial, State> {
    abstract readonly id: string
    /** The tools its nodes offer; the only tools a reply to one of its nodes can call. */
    abstract readonly tools: readonly LoopTool<State>[]
    /** Where set, sent as the round's `toolChoice` (`any`: a reply must be a tool call). */
    readonly toolChoice?: ToolChoice

    /** The conversation a node of this blueprint sends. */
    protected abstract messages(node: NodeArguments<Initial, State>): Message[] | Promise<Message[]>

    /** The call a node of this blueprint sends: its messages, with the blueprint's tools and `toolChoice`. */
    async call(node: NodeArguments<Initial, State>): Promise<MachineCall> {
        return {
            messages: await this.messages(node),
            tools: this.tools.map(({ spec }) => spec),
            ...(this.toolChoice === undefined ? {} : { toolChoice: this.toolChoice }),
        }
    }

    /**
     * Takes a reply in: runs its calls and gives each call's result and the state after them. By default, a reply that stopped for a tool
     * call has its calls run in the order made; any other has none run.
     */
    takeIn(node: NodeArguments<Initial, State>, reply: MachineReply): Promise<{ results: ToolCallResult<State>[]; state: State }> {
        return reply.stopReason === 'tool_use'
            ? runCalls(this.tools, node.state, reply.calls)
            : Promise.resolve({ results: [], state: node.state })
    }
}

/** A kind of ending: how the run stopped, read from the arguments the chooser picked it on. Makes no call. */
export type MachineEndingBlueprint<Initial, State> = { readonly id: string; stop: (node: NodeArguments<Initial, State>) => ToolLoopStop }

/** One blueprint's tools as sent, for a render hash: every spec a machine could send, and its `toolChoice`. */
export type BlueprintSpecs = { blueprint: string; tools: ToolSpec[]; toolChoice?: ToolChoice }

/**
 * A machine's constant definition: its blueprints and endings, the state before any reply, and the chooser, which reads a node's
 * arguments and names the blueprint or ending they call for.
 */
export abstract class PromptMachine<Initial, State> {
    protected abstract readonly blueprints: readonly MachineNodeBlueprint<Initial, State>[]
    protected abstract readonly endings: readonly MachineEndingBlueprint<Initial, State>[]
    /** The state before any reply, from the initial input. */
    protected abstract initialState(initial: Initial): State
    /** The id of the blueprint or ending these arguments call for. */
    protected abstract choose(node: NodeArguments<Initial, State>): string
    /** Whether the driver's trace names each round's blueprint and render. */
    readonly tracesNodes: boolean = true

    /** The first node: the chooser's pick on the initial input with no history. */
    start(initial: Initial): MachineNode<Initial, State> | MachineEnding<Initial, State> {
        return this.nodeAt({ initial, history: [], state: this.initialState(initial) })
    }

    /** The node these arguments call for, by the chooser. Throws where it names no blueprint or ending: a machine's bug. */
    nodeAt(node: NodeArguments<Initial, State>): MachineNode<Initial, State> | MachineEnding<Initial, State> {
        const id = this.choose(node)
        const blueprint = this.blueprints.find((each) => each.id === id)
        if (blueprint !== undefined) {
            return new MachineNode(this, blueprint, node)
        }
        const ending = this.endings.find((each) => each.id === id)
        if (ending !== undefined) {
            return new MachineEnding(ending.id, ending.stop(node), node)
        }
        throw new Error(`prompt machine: the chooser named "${id}", which is no blueprint or ending`)
    }

    /**
     * A node rebuilt from a trace: from the initial input, each recorded reply taken in again and advanced, the handlers folded over the
     * history. Throws where the history continues past an ending.
     */
    async rebuild(initial: Initial, replies: readonly MachineReply[]): Promise<MachineNode<Initial, State> | MachineEnding<Initial, State>> {
        let node = this.start(initial)
        for (const reply of replies) {
            if (node instanceof MachineEnding) {
                throw new Error(`prompt machine: the history continues past the ending "${node.id}"`)
            }
            node = (await node.withReply(reply)).advance()
        }
        return node
    }

    /** Every blueprint's tools as sent, for a render hash. */
    specs(): BlueprintSpecs[] {
        return this.blueprints.map(({ id, tools, toolChoice }) => ({
            blueprint: id, tools: tools.map(({ spec }) => spec), ...(toolChoice === undefined ? {} : { toolChoice }),
        }))
    }

    /** Why the machine is refused before any call: a blueprint's tool set refused, or two blueprints or endings under one id. */
    settingsProblems(): string[] {
        const ids = [...this.blueprints, ...this.endings].map(({ id }) => id)
        const repeated = ids.filter((id, index) => ids.indexOf(id) !== index)
        return [
            ...new Set(this.blueprints.flatMap(({ tools }) => toolSetProblems(tools))),
            ...(repeated.length === 0 ? [] : [`blueprint ids repeat (${[...new Set(repeated)].join(', ')})`]),
        ]
    }
}

// --- The three stages of a node ---

/** A node to prompt from: it renders its call, and takes the model's reply in. */
export class MachineNode<Initial, State> {
    constructor(
        private readonly machine: PromptMachine<Initial, State>,
        readonly blueprint: MachineNodeBlueprint<Initial, State>,
        private readonly node: NodeArguments<Initial, State>,
    ) {}

    get initial(): Initial { return this.node.initial }
    get history(): readonly TakenReply<State>[] { return this.node.history }
    get state(): State { return this.node.state }

    /** The call this node sends. */
    render(): Promise<MachineCall> {
        return this.blueprint.call(this.node)
    }

    /** This node with the reply taken in: its calls run with this node's tools. The history is untouched until `advance`. */
    async withReply(reply: MachineReply): Promise<RepliedNode<Initial, State>> {
        const { results, state } = await this.blueprint.takeIn(this.node, reply)
        return new RepliedNode(this.machine, this.blueprint, this.node, { reply, results, state })
    }
}

/** The midway point: a reply taken in, not yet part of the history. It is never rendered. */
export class RepliedNode<Initial, State> {
    constructor(
        private readonly machine: PromptMachine<Initial, State>,
        readonly blueprint: MachineNodeBlueprint<Initial, State>,
        private readonly node: NodeArguments<Initial, State>,
        readonly taken: TakenReply<State>,
    ) {}

    get initial(): Initial { return this.node.initial }
    get history(): readonly TakenReply<State>[] { return this.node.history }
    /** The reply's calls' results, in the order made. */
    get results(): ToolCallResult<State>[] { return this.taken.results }
    /** The state after the reply. */
    get state(): State { return this.taken.state }

    /** The reply joined to the history as one group, and the node the chooser reads the result as calling for. */
    advance(): MachineNode<Initial, State> | MachineEnding<Initial, State> {
        return this.machine.nodeAt({ initial: this.node.initial, history: [...this.node.history, this.taken], state: this.taken.state })
    }
}

/** An ending: how the run stopped, with what it stopped on. It has no render and no steps. */
export class MachineEnding<Initial, State> {
    constructor(readonly id: string, readonly stop: ToolLoopStop, private readonly node: NodeArguments<Initial, State>) {}

    get initial(): Initial { return this.node.initial }
    get history(): readonly TakenReply<State>[] { return this.node.history }
    get state(): State { return this.node.state }
}
