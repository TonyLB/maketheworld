//
// A model call that can be given tools. The model asks for a tool, our code runs it and answers, and the loop goes on until the model
// ends its turn, the round cap is reached, or a round fails. One round is one model call, injected: Bedrock's
// (`bedrockToolLoopRound.ts`) in production, a fake in tests, and, in the graph library, a call counted against the run's one budget.
//
// Every failure in a tool call, the loop's own check or the handler's, goes back to the model as an error result it can recover from,
// never a throw: models do hallucinate tool calls (Nova's tool-use guidance says so), and the caller is the one who validates them.
//
// The loop owns the tools' state. It starts from the caller's `initial`, each handler is a pure step from the state and its input to its
// answer and the next state, and the loop threads the state through the calls in the order they were made, so no handler keeps state of
// its own (a caller's `rank` may reorder a round's calls; the answers still go back in the order made). A refused call leaves the
// state as it was. The state after each call is in the trace, and the last is the loop's `endState`.
//

import type { ContentBlock, Message, TokenUsage, ToolResultBlock, ToolResultContentBlock } from '@aws-sdk/client-bedrock-runtime'

/**
 * A tool's input schema, in the subset of JSON Schema Nova reads: an object at the top level with only `type`, `properties` and
 * `required` there. Nested property schemas are free JSON Schema.
 */
export type ToolInputSchema = { type: 'object'; properties: Record<string, unknown>; required?: string[] }

/** What the model is told about a tool: its name, what it does and returns (with its boundary conditions), and its input. */
export type ToolSpec = { name: string; description: string; inputSchema: ToolInputSchema }

/** A tool's answer to one call: text or a JSON object for the model to read, or the reason the call failed. */
export type ToolAnswer = { text: string } | { json: Record<string, unknown> } | { error: string }

/**
 * One call's step: an answer for the model with the state the call leaves, or the reason it was refused, which leaves the state as it was.
 * A tool whose state may be `undefined` (one with none) may leave `state` out, which leaves the state as it was.
 */
export type ToolStep<State> =
    | (({ text: string } | { json: Record<string, unknown> }) & (undefined extends State ? { state?: State } : { state: State }))
    | { error: string }

/**
 * Runs one call of a tool, from the state the calls before it left, on input the loop has checked has the schema's required fields. Pure:
 * everything it reads is its arguments, everything it changes is the state it returns. A throw is answered as an error.
 */
export type ToolHandler<State> = (state: State, input: Record<string, unknown>) => ToolStep<State> | Promise<ToolStep<State>>

/** A tool: what the model is told, and its handler. A tool with no state has `State` `undefined`. */
export type LoopTool<State = undefined> = { spec: ToolSpec; handle: ToolHandler<State> }

/** What one round sends: the conversation so far, and the tools on offer. */
export type ToolLoopRoundCall = { messages: Message[]; tools: ToolSpec[] }

/** What one round gives back: the model's content blocks as sent, its stop reason, and Bedrock's usage and latency where reported. */
export type ToolLoopRoundReply = { content: ContentBlock[]; stopReason: string; usage?: TokenUsage; latencyMs?: number }

/** One model call of the loop; a failed call (a timeout, a `ModelErrorException`, a refused budget) is an `error`. */
export type ToolLoopRound = (call: ToolLoopRoundCall) => Promise<ToolLoopRoundReply | { error: string }>

/** One tool call the model asked for. `input` is as the model sent it, unchecked. */
export type ToolCall = { toolUseId: string; name: string; input: unknown }

/** The answer sent back to one tool call (an `error` answer went back with `status: 'error'`), and the state the call left, where it wasn't refused. */
export type ToolCallResult<State = unknown> = { toolUseId: string; answer: ToolAnswer; state?: State }

/** A round the model answered: what it said, its stop reason, the tool calls it asked for and the answers sent back, its usage. */
export type AnsweredRoundTrace<State = unknown> = {
    ms: number; text: string; reasoning?: string; stopReason: string; calls: ToolCall[]; results: ToolCallResult<State>[]; usage?: TokenUsage; latencyMs?: number
}

/** One round as it happened: its wall time, and either why it failed or what the model said, asked for, and was answered. */
export type ToolLoopRoundTrace<State = unknown> = AnsweredRoundTrace<State> | { ms: number; error: string }

/**
 * How the loop stopped. `endTurn`: the model ended its turn. `otherStop`: any other stop reason but a tool call (`max_tokens`,
 * `malformed_tool_use`, ...), named. `roundCap`: the model still asked for tools after the last round allowed (that round's calls were
 * answered, so the trace and the end state include them). `failed`: a round failed, or its reply could not be answered.
 * `refused`: the loop's settings were refused before any call. `done`: the caller's `done` said, after a round's calls were answered, that
 * the tools' state needs no more rounds (those answers are in the trace and the end state, and were never sent).
 */
export type ToolLoopStop =
    | { kind: 'endTurn' }
    | { kind: 'otherStop'; stopReason: string }
    | { kind: 'roundCap'; maxRounds: number }
    | { kind: 'failed'; error: string }
    | { kind: 'refused'; problems: string[] }
    | { kind: 'done' }

/** A loop's whole cost: its wall time, and Bedrock's latency and tokens summed over the rounds that reported them. */
export type ToolLoopCost = { ms: number; latencyMs?: number; inputTokens?: number; outputTokens?: number }

/**
 * What a loop gives back. `text` and `reasoning` are the last answered round's, unedited (Nova writes a `<thinking>` block before its
 * tool calls; reading or dropping it is the caller's job); empty where no round was answered. `endState` is the state the last call
 * that wasn't refused left: `initial` where none was made.
 */
export type ToolLoopResult<State = undefined> = {
    text: string; reasoning?: string; stop: ToolLoopStop; endState: State; trace: ToolLoopRoundTrace<State>[]; cost: ToolLoopCost
}

export type RunToolLoopParams<State = undefined> = {
    /** The conversation to start from, usually one `user` message. */
    messages: Message[];
    tools: LoopTool<State>[];
    /** The most rounds (model calls) the loop makes. */
    maxRounds: number;
    round: ToolLoopRound;
    /**
     * Asked when the model ends its turn: a reminder to answer it with once, or none. Given one, the loop sends it as the next user turn
     * and goes on (the round counts against `maxRounds`); a second turn's end stops the loop as any does.
     */
    remind?: (state: State) => string | undefined;
    /**
     * The order a round's calls run in: they run sorted by rank, lowest first, calls of one rank in the order made; with none, in the order
     * made. The answers go back in the order made whatever the order run, each with the state its call left.
     */
    rank?: (call: ToolCall) => number;
    /** Asked after a round's calls are answered: where it says the state is done, the loop stops (`done`) with no further call. */
    done?: (state: State) => boolean;
} & (undefined extends State ? { /** The tools' state before any call. */ initial?: State } : { /** The tools' state before any call. */ initial: State })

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

/** Why the loop's settings are refused before any call, or none. */
const settingsProblems = <State>({ tools, maxRounds }: { tools: LoopTool<State>[]; maxRounds: number }): string[] => {
    const names = tools.map(({ spec }) => spec.name)
    const repeated = names.filter((name, index) => names.indexOf(name) !== index)
    return [
        ...(Number.isInteger(maxRounds) && maxRounds >= 1 ? [] : [`maxRounds must be a whole number of at least 1 (got ${maxRounds})`]),
        ...tools.flatMap(({ spec }) => toolSpecProblems(spec)),
        ...(repeated.length === 0 ? [] : [`tool names repeat (${[...new Set(repeated)].join(', ')})`]),
    ]
}

const isInputObject = (input: unknown): input is Record<string, unknown> => (
    typeof input === 'object' && input !== null && !Array.isArray(input)
)

/** Steps one tool call from the state: the loop's check (a known tool, the required fields present), then the handler, whose throw is an error. */
const stepCall = async <State>(tools: LoopTool<State>[], state: State, { name, input }: ToolCall): Promise<ToolStep<State>> => {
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

/** One answer as Converse's `toolResult` block. */
const toolResultBlock = ({ toolUseId, answer }: ToolCallResult<unknown>): { toolResult: ToolResultBlock } => ({
    toolResult: 'error' in answer
        ? { toolUseId, content: [{ text: answer.error }], status: 'error' }
        : { toolUseId, content: ['text' in answer ? { text: answer.text } : { json: answer.json as ToolResultContentBlock.JsonMember['json'] }] },
})

/** A reply's text, reasoning and tool calls, and how many of its tool calls cannot be answered (no `toolUseId` to answer to). */
const readReply = (content: ContentBlock[]): { text: string; reasoning?: string; calls: ToolCall[]; unanswerable: number } => {
    const text = content.flatMap((block) => (block.text === undefined ? [] : [block.text])).join('')
    const reasoning = content.flatMap((block) => (block.reasoningContent?.reasoningText?.text === undefined ? [] : [block.reasoningContent.reasoningText.text])).join('')
    const uses = content.flatMap((block) => (block.toolUse === undefined ? [] : [block.toolUse]))
    const calls = uses.flatMap(({ toolUseId, name, input }) => (toolUseId === undefined ? [] : [{ toolUseId, name: name ?? '', input }]))
    return { text, ...(reasoning.length === 0 ? {} : { reasoning }), calls, unanswerable: uses.length - calls.length }
}

const sumCost = (startedAt: number, trace: ToolLoopRoundTrace<unknown>[]): ToolLoopCost => {
    const total = (read: (round: AnsweredRoundTrace<unknown>) => number | undefined) => {
        const values = trace.flatMap((round) => ('error' in round ? [] : [read(round)])).filter((value): value is number => value !== undefined)
        return values.length === 0 ? undefined : values.reduce((sum, value) => sum + value, 0)
    }
    const latencyMs = total((round) => round.latencyMs)
    const inputTokens = total((round) => round.usage?.inputTokens)
    const outputTokens = total((round) => round.usage?.outputTokens)
    return {
        ms: Date.now() - startedAt,
        ...(latencyMs === undefined ? {} : { latencyMs }),
        ...(inputTokens === undefined ? {} : { inputTokens }),
        ...(outputTokens === undefined ? {} : { outputTokens }),
    }
}

/**
 * Runs a tool loop: sends the conversation, answers each tool call the reply holds (in order, or by `rank`; one `user` turn of results
 * in the order made), and sends again, until the model ends its turn, stops for another reason, a round fails, `done` says the state
 * needs no more, or `maxRounds` rounds are made. Where `remind` gives a reminder at the first turn's end, the loop answers with it and
 * goes on.
 */
export const runToolLoop = async <State = undefined>(params: RunToolLoopParams<State>): Promise<ToolLoopResult<State>> => {
    const startedAt = Date.now()
    const initial = (params as { initial?: State }).initial as State
    const problems = settingsProblems(params)
    if (problems.length > 0) {
        return { text: '', stop: { kind: 'refused', problems }, endState: initial, trace: [], cost: { ms: 0 } }
    }
    const { tools, maxRounds, round, remind, rank, done } = params
    let reminded = false
    const specs = tools.map(({ spec }) => spec)

    let messages = params.messages
    let state = initial
    let trace: ToolLoopRoundTrace<State>[] = []
    let said: { text: string; reasoning?: string } = { text: '' }
    const finish = (stop: ToolLoopStop): ToolLoopResult<State> => ({ ...said, stop, endState: state, trace, cost: sumCost(startedAt, trace) })

    for (let made = 1; made <= maxRounds; made += 1) {
        const roundStart = Date.now()
        const reply = await round({ messages, tools: specs })
        if ('error' in reply) {
            trace = [...trace, { ms: Date.now() - roundStart, error: reply.error }]
            return finish({ kind: 'failed', error: reply.error })
        }
        const { text, reasoning, calls, unanswerable } = readReply(reply.content)
        said = { text, ...(reasoning === undefined ? {} : { reasoning }) }
        const unanswerableProblem = reply.stopReason !== 'tool_use'
            ? undefined
            : unanswerable > 0
                ? `the reply holds ${unanswerable} tool call(s) without a toolUseId, which cannot be answered`
                : calls.length === 0 ? 'the reply stopped for a tool call but holds none' : undefined
        const answered = new Map<number, ToolCallResult<State>>()
        if (reply.stopReason === 'tool_use' && unanswerableProblem === undefined) {
            const indices = calls.map((_call, index) => index)
            const ranks = rank === undefined ? undefined : calls.map(rank)
            const runOrder = ranks === undefined ? indices : [...indices].sort((a, b) => (ranks[a] - ranks[b]) || (a - b))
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
        }
        const results = calls.flatMap((_call, index) => { const result = answered.get(index); return result === undefined ? [] : [result] })
        trace = [...trace, {
            ms: Date.now() - roundStart,
            text,
            ...(reasoning === undefined ? {} : { reasoning }),
            stopReason: reply.stopReason,
            calls,
            results,
            ...(reply.usage === undefined ? {} : { usage: reply.usage }),
            ...(reply.latencyMs === undefined ? {} : { latencyMs: reply.latencyMs }),
        }]
        if (reply.stopReason === 'end_turn') {
            const reminder = reminded || remind === undefined ? undefined : remind(state)
            if (reminder === undefined) {
                return finish({ kind: 'endTurn' })
            }
            reminded = true
            messages = [...messages, { role: 'assistant', content: reply.content }, { role: 'user', content: [{ text: reminder }] }]
            continue
        }
        if (reply.stopReason !== 'tool_use') {
            return finish({ kind: 'otherStop', stopReason: reply.stopReason })
        }
        if (unanswerableProblem !== undefined) {
            return finish({ kind: 'failed', error: unanswerableProblem })
        }
        if (done !== undefined && done(state)) {
            return finish({ kind: 'done' })
        }
        messages = [
            ...messages,
            { role: 'assistant', content: reply.content },
            { role: 'user', content: results.map(toolResultBlock) },
        ]
    }
    return finish({ kind: 'roundCap', maxRounds })
}

// --- A tool's language: its arguments' names (llm/graph/AGENT.md, "Tuning a tool node: its language or its code") ---

/**
 * A map from an argument's path in code to the name the model is shown. A top-level argument's path is its name; an argument inside an
 * array's object items is reached through the array's path, dotted (`changes.thing`: `thing` in each element of `changes`). An argument
 * not in the map keeps its code name.
 */
export type ArgumentNames = Readonly<Record<string, string>>

/** The name the model is shown for the argument at `path` in code: what a tool's own messages and descriptions say. */
export const shownName = (names: ArgumentNames) => (path: string): string => names[path] ?? path.slice(path.lastIndexOf('.') + 1)

/** An object schema's renamable parts: its properties and `required`. */
type ObjectSchema = { properties: Record<string, unknown>; required?: string[] }

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value)

const isObjectSchema = (schema: unknown): schema is ObjectSchema => isRecord(schema) && isRecord(schema.properties)

/** An array property's object items, the one nesting the names reach (JSON Schema's `items`; `prefixItems` is not read). */
const objectItemsOf = (schema: unknown): ObjectSchema | undefined => (
    isRecord(schema) && schema.type === 'array' && isObjectSchema(schema.items) ? schema.items : undefined
)

const pathOf = (prefix: string, key: string): string => (prefix === '' ? key : `${prefix}.${key}`)

/** Every argument path an object schema holds, its array items' included. */
const argumentPaths = (object: ObjectSchema, prefix: string): string[] => Object.entries(object.properties).flatMap(([key, schema]) => {
    const path = pathOf(prefix, key)
    const items = objectItemsOf(schema)
    return [path, ...(items === undefined ? [] : argumentPaths(items, path))]
})

/** The object levels of a schema, each with its path prefix, for the check that no level shows one name for two arguments. */
const objectLevels = (object: ObjectSchema, prefix: string): { prefix: string; object: ObjectSchema }[] => [
    { prefix, object },
    ...Object.entries(object.properties).flatMap(([key, schema]) => {
        const items = objectItemsOf(schema)
        return items === undefined ? [] : objectLevels(items, pathOf(prefix, key))
    }),
]

const renamedObject = <O extends ObjectSchema>(object: O, prefix: string, shown: (path: string) => string): O => ({
    ...object,
    properties: Object.fromEntries(Object.entries(object.properties).map(([key, schema]) => {
        const path = pathOf(prefix, key)
        const items = objectItemsOf(schema)
        return [shown(path), items === undefined ? schema : { ...(schema as Record<string, unknown>), items: renamedObject(items, path, shown) }]
    })),
    ...(object.required === undefined ? {} : { required: object.required.map((key) => shown(pathOf(prefix, key))) }),
})

/** A call's input at one object level mapped back to the code names, through array elements; a key no argument shows is passed through. */
const inputInCode = (input: Record<string, unknown>, object: ObjectSchema, prefix: string, shown: (path: string) => string): Record<string, unknown> => {
    const codeOf = Object.fromEntries(Object.keys(object.properties).map((key) => [shown(pathOf(prefix, key)), key]))
    return Object.fromEntries(Object.entries(input).map(([key, value]) => {
        const code = codeOf[key]
        if (code === undefined) {
            return [key, value]
        }
        const items = objectItemsOf(object.properties[code])
        const path = pathOf(prefix, code)
        return [code, items !== undefined && Array.isArray(value)
            ? value.map((element) => (isRecord(element) ? inputInCode(element, items, path, shown) : element))
            : value]
    }))
}

/**
 * A tool whose arguments the model sees under other names: a translation layer between the prompt's interface and the code. Its schema's
 * properties and `required` take the shown names, at the top level and inside an array's object items; a call's input is mapped back to
 * the code names before the handler runs, element by element through an array, so the handler is the tool's own, unchanged. An input key
 * no argument shows is passed through as given. A tool whose own messages or descriptions name an argument builds them with `shownName`
 * from the same map. Throws where the map names a path the schema lacks, or two arguments at one level would share a shown name.
 */
export const renamedTool = <State>(tool: LoopTool<State>, names: ArgumentNames): LoopTool<State> => {
    const { inputSchema } = tool.spec
    const paths = argumentPaths(inputSchema, '')
    const unknown = Object.keys(names).filter((path) => !paths.includes(path))
    if (unknown.length > 0) {
        throw new Error(`renamedTool: tool "${tool.spec.name}" has no argument ${unknown.join(', ')}`)
    }
    const shown = shownName(names)
    const repeated = objectLevels(inputSchema, '').flatMap(({ prefix, object }) => {
        const shownNames = Object.keys(object.properties).map((key) => shown(pathOf(prefix, key)))
        return shownNames.filter((name, index) => shownNames.indexOf(name) !== index)
    })
    if (repeated.length > 0) {
        throw new Error(`renamedTool: tool "${tool.spec.name}" would show ${[...new Set(repeated)].join(', ')} for two arguments`)
    }
    if (Object.keys(names).every((path) => shown(path) === shownName({})(path))) {
        return tool
    }
    return {
        spec: { ...tool.spec, inputSchema: renamedObject(inputSchema, '', shown) },
        handle: (state, input) => tool.handle(state, inputInCode(input, inputSchema, '', shown)),
    }
}
