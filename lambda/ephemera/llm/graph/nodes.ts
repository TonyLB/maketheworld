//
// The graph library's node types (llm/graph/AGENT.md): two node types, prompt and code, and one wrapper, list. A prompt node renders its
// inputs and makes one model call, or, given tools, runs a tool loop (`toolLoopNode`); its reader is a separate code node. A code node is a deterministic transform. A list node runs its body
// once per element of one input list, and its output is the whole list, each element naming the input element it came from (`of`).
//
import type { Message, ToolChoice } from '@aws-sdk/client-bedrock-runtime'
import { canonicalJson, shortHash } from './canonical'
import type { NovaModel } from '../novaModel'
import { MachineEnding, segmentsOfCall, type PromptMachine } from '../promptMachine'
import { runToolLoop, type LoopTool, type ToolCall, type ToolLoopCost, type ToolLoopResult, type ToolLoopRoundReply, type ToolLoopRoundTrace, type ToolSpec } from '../toolLoop'

/** What a node gives: its value, or every problem that refused it. A refusal is an output, not a crash. */
export type NodeResult<T> = { value: T } | { problems: string[] }

/** A list element's identity, as the node that produced the list declares it, carried unchanged through every list computed from it. */
export type Of = Readonly<Record<string, unknown>>

/** One element of a list: its identity, and its value; or absent, where a list node's predicate skipped it or its input was absent. */
export type ListElement<T> = { of: Of; value: T } | { of: Of; absent: true }

/** A list as nodes pass it: elements in order, each naming the input element it came from. */
export type Listed<T> = readonly ListElement<T>[]

/** A list from plain items, each with the identity its producer declares: how a code node starts a list (`braces` over a parse). */
export const listed = <T>(items: readonly T[], identity: (item: T, index: number) => Of): Listed<T> =>
    items.map((item, index) => ({ of: identity(item, index), value: item }))

/** A list mapped element by element, keeping each element's `of` and its absence. */
export const mapListed = <T, U>(list: Listed<T>, map: (value: T, of: Of) => U): Listed<U> =>
    list.map((element) => ('absent' in element ? element : { of: element.of, value: map(element.value, element.of) }))

/** Whether two lists line up: the same `of` at every position. */
export const listsAlign = (a: Listed<unknown>, b: Listed<unknown>): boolean =>
    a.length === b.length && a.every((element, index) => canonicalJson(element.of) === canonicalJson(b[index].of))

/** Where two lists stop lining up, for a refusal a reader can act on. */
const misalignment = (a: Listed<unknown>, b: Listed<unknown>): string => {
    const index = a.findIndex((element, at) => at >= b.length || canonicalJson(element.of) !== canonicalJson(b[at].of))
    return index === -1 || index >= b.length
        ? `the two lists do not line up: ${a.length} elements against ${b.length}`
        : `the two lists do not line up: element ${index} is ${canonicalJson(a[index].of)} against ${canonicalJson(b[index].of)}`
}

/**
 * Two lists read together, position by position, paired by `of`; refused where they do not line up. **The rule for nodes:** a node that
 * reads two lists together pairs them with this (or `zipWithItems`), never by index alone. In production the lists come from one live
 * chain and always line up; in a calibration run that holds one list to a golden while what it came from varies, this is the check that
 * refuses the row whose lists no longer match (the pairing check in `slotsFor` only warns).
 */
export const zipListed = <A, B, U>(
    a: Listed<A>, b: Listed<B>, zip: (a: ListElement<A>, b: ListElement<B>) => U,
): NodeResult<U[]> => (
    listsAlign(a, b)
        ? { value: a.map((element, index) => zip(element, b[index])) }
        : { problems: [misalignment(a, b)] }
)

/**
 * A list read beside the plain items it came from (`buildGrounding` reading the parse's braces beside the fold's list), paired by `of`:
 * the items are given the identity their list's producer declares (the same `identity` it passed to `listed`), and zipped as `zipListed`
 * does, refused where they do not line up.
 */
export const zipWithItems = <T, B, U>(
    items: readonly T[], identity: (item: T, index: number) => Of, list: Listed<B>, zip: (item: T, element: ListElement<B>) => U,
): NodeResult<U[]> => zipListed(listed(items, identity), list, (element, paired) => zip((element as { value: T }).value, paired))

/** A render built as two strings: the system instructions, and the user message. */
export type RenderedParts = { system: string; user: string }

/**
 * A render built as the user message's segments, a cache point between each two (the user, 2026-12-28):
 * sent as text blocks with a `cachePoint` between, under user delivery. Its text is the segments joined with no separator, so each segment
 * carries its own blank lines and the text is exactly the blocks'. A tool-loop node refuses it.
 */
export type RenderedSegments = { segments: readonly string[] }

/** What a prompt node's `render` gives: the user message alone, the system and user parts, or the user message in cached segments. */
export type Rendered = string | RenderedParts | RenderedSegments

/** What every prompt node's configuration holds, beside its own texts and options. */
export type PromptConfigBase = { model: NovaModel; temperature: number; maxTokens: number }

/** The temperature a prompt node runs at unless its configuration says otherwise. */
export const DEFAULT_TEMPERATURE = 0.1

/**
 * A prompt node's output as recorded: the raw reply, never edited; how it was delivered; the hash of what the model was shown (delivery
 * included), which identifies the prompt, and which a candidate carries to the lambda; the reply-form variant its configuration
 * teaches (the tag a reader dispatches on); and the model and temperature it ran with. The text sent is not recorded: it is rebuilt from
 * the inputs and configuration, and `renderHash` says whether a rebuild is what was sent.
 */
export type RecordedPromptOutput<Form = undefined> = {
    reply: string
    delivery: 'user' | 'system'
    renderHash: string
    form: Form
    model: NovaModel
    temperature: number
}

/**
 * A prompt node's output during a run, as the nodes downstream read it: the recorded output with the render it was sent, joined as one
 * text. The run builds every prompt's render, for its call or for the render check of a recorded reply, so a reader that checks quotes
 * against what the model was shown has it; `recordedOutput` drops it before the output leaves the run.
 */
export type PromptOutput<Form = undefined> = RecordedPromptOutput<Form> & {
    render: string
    /**
     * Where the node names its instructions (`instructions`): the render without them, as `render` returned it (its joined text, under
     * system delivery). What a downstream node reads of what was shown, where the instructions are no part of it.
     */
    body?: string
}

/** A prompt output as recorded: its render (and body) dropped; a tool loop's fields kept. */
export const recordedPromptOutput = <Output extends PromptOutput<unknown>>(output: Output): Omit<Output, 'render' | 'body'> => {
    const { render: _render, body: _body, ...recorded } = output
    return recorded
}

/** A recorded prompt output with its render put back, from this run's render of it (the render check found them the same). */
export const shownPromptOutput = <Form>(recorded: RecordedPromptOutput<Form>, rendered: RenderedPrompt): PromptOutput<Form> => ({
    ...recorded,
    render: rendered.render,
    ...(rendered.body === undefined ? {} : { body: rendered.body }),
})

/**
 * A prompt node: its built-in configuration, how it renders its inputs, and the reply form its configuration teaches, where it has one.
 * Where it names its instructions, they are sent before the render, as calibration's piece probe sends a draft: before the text under
 * user delivery, before its system part under system delivery, a blank line between; and the output keeps the render alone as `body`
 * for the run.
 */
export type PromptNode<Inputs, Config extends PromptConfigBase, Form> = {
    kind: 'prompt'
    config: Config
    render: (inputs: Inputs, config: Config) => Rendered | Promise<Rendered>
    form?: (config: Config) => Form
    instructions?: (config: Config) => string
    /**
     * Where present, the node runs a tool loop instead of one call (`toolLoopNode`): today's loop over a conversation (`PromptTools`, its
     * configuration a `ToolLoopConfig`), or a prompt machine (`MachineTools`, its configuration a `ToolLoopConfigBase`).
     */
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    tools?: PromptTools<Inputs, Config, any, any> | MachineTools<Inputs, Config, any, any, any>
}

/**
 * A prompt node's tools: a version bumped by hand whenever a handler's answers or end state could differ (its code is part of what the
 * render check compares); `initial`, which picks the tools' starting state out of the node's inputs (usually one port, the scene; at most
 * a few assembled into one record), pure; and the tools: a fixed list, or one the node's configuration gives (`toolsFor`), so a tool's wording
 * can be configured like a prompt's, while its names, schemas and handlers stay code. The render hash covers the specs as given. A handler reads only its state and its call's input, never the node's
 * inputs: what it needs of them is in the starting state, which is all the render check needs to cover of them. The handlers are pure
 * steps whose state the loop owns (`llm/toolLoop.ts`).
 *
 * `result`, where given, is what of the end state the node outputs and records, in place of the whole state: a state that must carry what
 * the handlers read (a world to fold) need not be the node's output (the moves made). Pure, and not covered by the render hash, since it
 * changes nothing the model is shown or the handlers answer: bump the version when it changes, as for a handler.
 */
export type PromptTools<Inputs, Config, State, Result = never> = {
    version: number
    initial: (inputs: Inputs, config: Config) => State
    tools: LoopTool<State>[] | ((config: Config) => LoopTool<State>[])
    result?: (endState: State) => Result
    /** A reminder for the model's first turn's end, from the state there (`runToolLoop`'s `remind`); bump `version` with it. */
    remind?: (state: State) => string | undefined
    /** The order a round's calls run in, by rank (`runToolLoop`'s `rank`); bump `version` with it. */
    rank?: (call: ToolCall) => number
    /** Whether the state needs no more rounds, asked after each round is answered (`runToolLoop`'s `done`); bump `version` with it. */
    done?: (state: State) => boolean
}

/**
 * A prompt machine's tools (llm/promptMachine.ts): a version bumped by hand whenever a handler's answers, a blueprint's render or the
 * chooser could differ (their code is part of what the render check compares, as a handler's is); `initial`, which picks the machine's
 * initial input out of the node's inputs, pure; the machine its configuration gives, so its wording can be configured; and `result`, as
 * for `PromptTools`. The machine's own cap is its chooser's, covered by the version, so its configuration has no `maxRounds`.
 */
export type MachineTools<Inputs, Config, Initial, State, Result = never> = {
    version: number
    initial: (inputs: Inputs, config: Config) => Initial
    machine: (config: Config) => PromptMachine<Initial, State>
    result?: (endState: State) => Result
}

/** Whether a node's tools are a prompt machine's. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const isMachineTools = <T extends object>(tools: T): tools is Extract<T, { machine: unknown }> => 'machine' in tools

/** A node's tools under a configuration: its fixed list, or the list its configuration gives. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const toolsFor = <Config, State>(tools: PromptTools<any, Config, State, any>, config: Config): LoopTool<State>[] =>
    typeof tools.tools === 'function' ? tools.tools(config) : tools.tools

/** A machine node's configuration: a prompt's, with, for Nova's greedy decoding, `topK` (1, with temperature 0). */
export type ToolLoopConfigBase = PromptConfigBase & { topK?: number }

/** A tool-loop node's configuration: a prompt's, with the most rounds its loop makes and, for Nova's greedy decoding, `topK` (1, with temperature 0). */
export type ToolLoopConfig = ToolLoopConfigBase & { maxRounds: number }

/** A prompt node with tools: it runs a tool loop, and its output carries the loop's end state (or its `result`) and how it stopped (`ToolLoopOutput`). */
export type ToolLoopNode<Inputs, Config extends ToolLoopConfig, Form, State, Result = never> = Omit<PromptNode<Inputs, Config, Form>, 'tools'> & {
    tools: PromptTools<Inputs, Config, State, Result>
}

/**
 * A prompt node whose call is a prompt machine driven by `runToolLoop`. Its `render` is supplied by `toolLoopNode` from the machine's
 * first node, so its slot is an ordinary prompt slot; its blueprints carry their own instructions, so it takes none.
 */
export type MachineLoopNode<Inputs, Config extends ToolLoopConfigBase, Form, Initial, State, Result = never> = Omit<PromptNode<Inputs, Config, Form>, 'tools' | 'instructions'> & {
    tools: MachineTools<Inputs, Config, Initial, State, Result>
}

/**
 * How a recorded tool loop stopped: the model ended its turn, stopped for another reason, still asked for tools at the round cap, or
 * the tools' `done` stopped it; or a machine's chooser picked one of its endings (`ended`, the ending named in `ending`).
 */
export type ToolLoopStopKind = 'endTurn' | 'otherStop' | 'roundCap' | 'done' | 'ended'

/**
 * What a tool-loop node records beside a prompt's fields (`reply` is the last answered round's text, raw): the end state the handlers
 * built (or, for tools with a `result`, that result in its place), how the loop stopped, and how many rounds it made. The trace is never
 * in it: it rides on the slot's outcome (`SlotOutcome`).
 */
export type ToolLoopFields<State, Result = never> = ([Result] extends [never] ? { endState: State } : { result: Result }) & { stop: ToolLoopStopKind; ending?: string; rounds: number }

export type RecordedToolLoopOutput<Form, State, Result = never> = RecordedPromptOutput<Form> & ToolLoopFields<State, Result>

export type ToolLoopOutput<Form, State, Result = never> = PromptOutput<Form> & ToolLoopFields<State, Result>

/**
 * A code node: its code version (bumped by hand whenever its output could differ), its built-in configuration, and its transform.
 * Its **optional ports** take a missing input as `undefined`: where the slot feeding one refused or was blocked, the node runs anyway (a join
 * that leaves out an arm with no answer). Every other port's missing input blocks it.
 */
export type CodeNode<Inputs, Output, Config> = {
    kind: 'code'
    version: number
    config: Config
    run: (inputs: Inputs, config: Config) => NodeResult<Output> | Promise<NodeResult<Output>>
    optional?: readonly string[]
}

/** Any prompt or code node, its types erased. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type AnyBodyNode = PromptNode<any, any, any> | CodeNode<any, any, any>

/**
 * A list node: its body, the input port whose list it runs over, and an optional predicate that skips an element (marked absent). Its
 * elements run at once. (A warm-first order, the first element alone and then the rest, was tried and retired, 2026-12-29: it
 * saved no cache writes and cost a serial round trip; calibration AGENT.md, "Prompt caching and latency".)
 */
export type ListNode<Body extends AnyBodyNode, Over extends string> = {
    kind: 'list'
    body: Body
    over: Over
    when?: (element: BodyInputs<Body>[Over]) => boolean
}

/** Any node, its types erased. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type AnyNode = AnyBodyNode | ListNode<any, any>

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type BodyInputs<N> = N extends PromptNode<infer I, any, any> ? I : N extends CodeNode<infer I, any, any> ? I : never

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type BodyOutput<N> = N extends ToolLoopNode<any, any, infer F, infer S, infer R> ? ToolLoopOutput<F, S, R>
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    : N extends MachineLoopNode<any, any, infer F, any, infer S, infer R> ? ToolLoopOutput<F, S, R>
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    : N extends PromptNode<any, any, infer F> ? PromptOutput<F> : N extends CodeNode<any, infer O, any> ? O : never

/** A node's inputs, by port: a list node's `over` port takes a list of its body's input. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type InputsOf<N> = N extends ListNode<infer B, infer P>
    ? Omit<BodyInputs<B>, P> & { [K in P]: Listed<BodyInputs<B>[P]> }
    : BodyInputs<N>

/** A node's output: a prompt node's `PromptOutput` (a tool-loop node's `ToolLoopOutput`), a code node's value, a list node's list of its body's. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type OutputOf<N> = N extends ListNode<infer B, any> ? Listed<BodyOutput<B>> : BodyOutput<N>

/** A prompt node. Its inputs are inferred from `render`'s parameter, its form from `form`. */
export const promptNode = <Inputs, Config extends PromptConfigBase, Form = undefined>(
    definition: Omit<PromptNode<Inputs, Config, Form>, 'kind'>,
): PromptNode<Inputs, Config, Form> => ({ kind: 'prompt', ...definition })

/** A machine node's render: its first node's call, as text or cached segments; empty where the machine starts on an ending. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const firstCallRender = <Inputs, Config>(tools: MachineTools<Inputs, Config, any, any, any>) => async (inputs: Inputs, config: Config): Promise<Rendered> => {
    const first = tools.machine(config).start(tools.initial(inputs, config))
    if (first instanceof MachineEnding) {
        return ''
    }
    const segments = segmentsOfCall(await first.render())
    if (segments === undefined) {
        throw new Error('a machine node\'s first call must be one user turn of text and cache points')
    }
    return segments.length === 1 ? segments[0] : { segments }
}

/**
 * A prompt node with tools. Its inputs are inferred from `render`'s parameter, its form from `form`, its tools' state from `tools.initial`,
 * its result from `tools.result`. Given a machine (`tools.machine`), it takes no `render`: the node renders as its machine's first node,
 * and its inputs are inferred from `tools.initial`.
 */
export function toolLoopNode<Inputs, Config extends ToolLoopConfig, State, Form = undefined, Result = never>(
    definition: Omit<ToolLoopNode<Inputs, Config, Form, State, Result>, 'kind'>,
): ToolLoopNode<Inputs, Config, Form, State, Result>
export function toolLoopNode<Inputs, Config extends ToolLoopConfigBase, Initial, State, Form = undefined, Result = never>(
    definition: Omit<MachineLoopNode<Inputs, Config, Form, Initial, State, Result>, 'kind' | 'render'>,
): MachineLoopNode<Inputs, Config, Form, Initial, State, Result>
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function toolLoopNode(definition: any): any {
    return isMachineTools(definition.tools)
        ? { kind: 'prompt', ...definition, render: firstCallRender(definition.tools) }
        : { kind: 'prompt', ...definition }
}

/**
 * The value type of what a `run` returns, read from its `{ value }` branch alone. Inferring it through `NodeResult<Output>` instead would
 * take `undefined` in too: TypeScript writes a returned `cond ? { value } : { problems }` as a union whose `problems` branch has
 * `value?: undefined`.
 */
type ResultValue<R> = Extract<Awaited<R>, { value: unknown }>['value']

/** The ports of a node's inputs that may be absent: those its `run` declares optional. */
type OptionalPorts<Inputs> = { [P in keyof Inputs]-?: undefined extends Inputs[P] ? P : never }[keyof Inputs] & string

/**
 * A code node. Its inputs and output are inferred from `run`. A node with no configuration leaves `config` out. `optional` names the ports
 * that take a missing input as `undefined`; each must be optional in `run`'s parameter.
 */
export const codeNode = <Inputs, R extends NodeResult<unknown> | Promise<NodeResult<unknown>>, Config = undefined>(
    definition: { version: number; config?: Config; run: (inputs: Inputs, config: Config) => R; optional?: readonly OptionalPorts<Inputs>[] },
): CodeNode<Inputs, ResultValue<R>, Config> => ({
    kind: 'code',
    version: definition.version,
    config: definition.config as Config,
    run: definition.run as CodeNode<Inputs, ResultValue<R>, Config>['run'],
    ...(definition.optional === undefined ? {} : { optional: definition.optional }),
})

/** `list(node)`: the body run once per element of the `over` port's list, the other ports passed whole to each run. */
export const list = <Body extends AnyBodyNode, Over extends Extract<keyof BodyInputs<Body>, string>>(
    body: Body, over: Over, when?: (element: BodyInputs<Body>[Over]) => boolean,
): ListNode<Body, Over> => ({
    kind: 'list', body, over, ...(when === undefined ? {} : { when }),
})

/**
 * One model call as the library makes it: user delivery sends `prompt` alone; system delivery sends `system` beside it. A segmented render
 * gives `segments` beside its joined `prompt`, and they are sent in its place, a cache point between each two.
 */
export type ConverseCall = { model: NovaModel; prompt: string; segments?: readonly string[]; system?: string; temperature: number; maxTokens: number }

/**
 * What one model call cost: its wall time, and Bedrock's own latency and tokens where it reported them, the tokens read from and written to
 * its prompt cache among them. A list's cost sums its elements', and adds `wallMs`, the list's own wall time from its start to its last
 * element's end, which is its latency where the elements run in parallel.
 */
export type ConverseCost = {
    ms: number; latencyMs?: number; inputTokens?: number; outputTokens?: number; cacheReadInputTokens?: number; cacheWriteInputTokens?: number; wallMs?: number
    /**
     * A list's own: each element that made a call, its start and end as offsets from the list's start
     * and its own cost, so which calls hit the cache, how long each took and how they overlapped can be read call by call.
     */
    calls?: readonly ListCall[]
}

/** One list element's call, as its list's cost records it. */
export type ListCall = { of: Of; startMs: number; endMs: number; cost: ConverseCost }

/** The model call a run makes, injected: Bedrock by default (`run.ts`), a fake in tests. */
export type Converse = (call: ConverseCall) => Promise<({ reply: string } | { error: string }) & { cost?: ConverseCost }>

/** One tool-loop round as the library makes it: the node's model settings, the conversation so far, the tools on offer, and a machine node's `toolChoice`. */
export type ConverseToolsCall = {
    model: NovaModel; temperature: number; maxTokens: number; topK?: number; system?: string; messages: Message[]; tools: ToolSpec[]; toolChoice?: ToolChoice
}

/** The tool-loop round a run makes, injected: Bedrock by default (`run.ts`), a fake in tests. Counted against the run's calls as one call. */
export type ConverseTools = (call: ConverseToolsCall) => Promise<ToolLoopRoundReply | { error: string }>

/** What a render sends: the joined text for reading, and the call's messages (a segmented render's segments beside its joined text). */
export const renderedCall = (rendered: Rendered): { render: string; delivery: 'user' | 'system'; prompt: string; segments?: readonly string[]; system?: string } => {
    if (typeof rendered === 'string') {
        return { render: rendered, delivery: 'user', prompt: rendered }
    }
    if ('segments' in rendered) {
        const joined = rendered.segments.join('')
        return { render: joined, delivery: 'user', prompt: joined, segments: rendered.segments }
    }
    return { render: `${rendered.system}\n\n${rendered.user}`, delivery: 'system', prompt: rendered.user, system: rendered.system }
}

/**
 * A render with its instructions before it: before the text, before the system part, or at the head of the first segment, a blank line
 * between (the piece probe's `promptFor`).
 */
const withInstructions = (instructions: string, rendered: Rendered): Rendered => {
    if (typeof rendered === 'string') {
        return `${instructions}\n\n${rendered}`
    }
    if ('segments' in rendered) {
        const [first = '', ...rest] = rendered.segments
        return { segments: [`${instructions}\n\n${first}`, ...rest] }
    }
    return { system: `${instructions}\n\n${rendered.system}`, user: rendered.user }
}

/**
 * A prompt node's render under its configuration: what would be sent, and the hash of what the model would be shown (delivery included);
 * where the node names its instructions, the render without them too (`body`). For a node with tools the hash covers, beside the text,
 * all that can change the loop's course: the tools' specs and version, the round cap, `topK`, and the starting state, the only part of the
 * node's inputs a handler sees, which the text may not show whole (a scene's hidden parts).
 */
export type RenderedPrompt = ReturnType<typeof renderedCall> & { renderHash: string; body?: string }

/**
 * What of a tool-loop node the render hash covers beside the text. For a machine node, what replay rests on: every call's render is a
 * function of the version, the initial input, the blueprints' specs and the replies, so the hash covers all but the replies; the first
 * call's text, in the render, adds nothing they don't.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const toolsHashed = <Inputs>(tools: PromptTools<Inputs, any, unknown, unknown> | MachineTools<Inputs, any, unknown, unknown, unknown>, inputs: Inputs, config: ToolLoopConfig) => (
    isMachineTools(tools)
        ? { version: tools.version, machine: tools.machine(config).specs(), topK: config.topK, initial: tools.initial(inputs, config) }
        : {
            version: tools.version,
            specs: toolsFor(tools, config).map(({ spec }) => spec),
            maxRounds: config.maxRounds,
            topK: config.topK,
            initial: tools.initial(inputs, config),
        }
)

export const renderPrompt = async <Inputs, Config extends PromptConfigBase, Form>(
    node: PromptNode<Inputs, Config, Form>, inputs: Inputs, config: Config,
): Promise<RenderedPrompt> => {
    const rendered = await node.render(inputs, config)
    if (node.tools !== undefined && !isMachineTools(node.tools) && typeof rendered === 'object' && 'segments' in rendered) {
        throw new Error('a tool-loop node\'s render gives segments: cache points are sent only by a prompt node\'s one call')
    }
    const instructions = node.instructions?.(config)
    const sent = renderedCall(instructions === undefined ? rendered : withInstructions(instructions, rendered))
    const tools = node.tools === undefined ? undefined : toolsHashed(node.tools, inputs, config as unknown as ToolLoopConfig)
    return {
        ...sent,
        // The segments are hashed only where present, so every render without them hashes as it did before they existed.
        renderHash: shortHash(canonicalJson({ system: sent.system, prompt: sent.prompt, ...(sent.segments === undefined ? {} : { segments: sent.segments }), ...(tools === undefined ? {} : { tools }) })),
        ...(instructions === undefined ? {} : { body: renderedCall(rendered).render }),
    }
}

/**
 * Whether a recorded prompt output is still what this render would give (the render check): the model would be shown the same text, with
 * the same model and temperature. A reply can change only if one of those does.
 */
export const promptOutputMatches = (recorded: unknown, rendered: RenderedPrompt, config: PromptConfigBase): boolean => {
    if (typeof recorded !== 'object' || recorded === null) {
        return false
    }
    const { renderHash, model, temperature } = recorded as Partial<RecordedPromptOutput<unknown>>
    return renderHash === rendered.renderHash && model === config.model && temperature === config.temperature
}

/** A rendered prompt sent, its reply kept raw, with what the call cost. A failed call refuses the node. */
export const callPrompt = async <Inputs, Config extends PromptConfigBase, Form>(
    node: PromptNode<Inputs, Config, Form>, rendered: RenderedPrompt, config: Config, converse: Converse, cacheMarker?: string,
): Promise<{ result: NodeResult<PromptOutput<Form>>; cost?: ConverseCost }> => {
    // A sample's cold-start marker (`RunOptions.cacheMarker`): at the head of a segmented render's first segment, in the call only,
    // never in the render or its hash, so the cache the call writes is its own.
    const marked = cacheMarker === undefined || rendered.segments === undefined
        ? rendered
        : { ...rendered, prompt: `${cacheMarker}${rendered.prompt}`, segments: [`${cacheMarker}${rendered.segments[0]}`, ...rendered.segments.slice(1)] }
    const reply = await converse({
        model: config.model,
        prompt: marked.prompt,
        ...(marked.segments === undefined ? {} : { segments: marked.segments }),
        ...(rendered.system === undefined ? {} : { system: rendered.system }),
        temperature: config.temperature,
        maxTokens: config.maxTokens,
    })
    const cost = reply.cost === undefined ? {} : { cost: reply.cost }
    if ('error' in reply) {
        return { result: { problems: [`model call: ${reply.error}`] }, ...cost }
    }
    return { result: { value: promptOutput(node, rendered, config, reply.reply) }, ...cost }
}

/** A prompt output from a reply and the render it answered. */
const promptOutput = <Inputs, Config extends PromptConfigBase, Form>(
    node: Pick<PromptNode<Inputs, Config, Form>, 'form'>, rendered: RenderedPrompt, config: Config, reply: string,
): PromptOutput<Form> => ({
    reply,
    render: rendered.render,
    delivery: rendered.delivery,
    renderHash: rendered.renderHash,
    form: (node.form === undefined ? undefined : node.form(config)) as Form,
    model: config.model,
    temperature: config.temperature,
    ...(rendered.body === undefined ? {} : { body: rendered.body }),
})

/**
 * A tool-loop node's render run as a loop: the render's user text as the first message (its system text as `system`, under system
 * delivery), the node's tools from the starting state its inputs give, each round made through `converseTools`; or, for a machine node,
 * its machine driven from the initial input its inputs give, each node rendering its own call. Its output is the last answered round's
 * reply, raw, with the end state and how the loop stopped (a machine's ending named in `ending`); its trace is returned beside the result,
 * never in it. A failed loop (a failed round, the run's call cap reached) refuses the node as a failed call does; a refused one (settings
 * or specs the loop refuses) refuses it with the problems; a machine that reached the hard cap, a bug, refuses it too.
 */
export const callToolLoop = async <Inputs, Config extends ToolLoopConfigBase, Form, State, Result = never>(
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    node: ToolLoopNode<Inputs, any, Form, State, Result> | MachineLoopNode<Inputs, any, Form, any, State, Result>,
    rendered: RenderedPrompt, inputs: Inputs, config: Config, converseTools: ConverseTools,
): Promise<{ result: NodeResult<ToolLoopOutput<Form, State, Result>>; cost: ToolLoopCost; trace: ToolLoopRoundTrace<State>[] }> => {
    const settings = {
        model: config.model,
        temperature: config.temperature,
        maxTokens: config.maxTokens,
        ...(config.topK === undefined ? {} : { topK: config.topK }),
    }
    const { tools } = node
    const loop: ToolLoopResult<State> = isMachineTools(tools)
        ? await runToolLoop({
            machine: tools.machine(config),
            initial: tools.initial(inputs, config),
            round: ({ messages, tools: specs, toolChoice }) => converseTools({ ...settings, messages, tools: specs, ...(toolChoice === undefined ? {} : { toolChoice }) }),
        })
        : await runToolLoop<State>({
            messages: [{ role: 'user', content: [{ text: rendered.prompt }] }],
            tools: toolsFor(tools, config),
            initial: tools.initial(inputs, config),
            maxRounds: (config as unknown as ToolLoopConfig).maxRounds,
            ...(tools.remind === undefined ? {} : { remind: tools.remind }),
            ...(tools.rank === undefined ? {} : { rank: tools.rank }),
            ...(tools.done === undefined ? {} : { done: tools.done }),
            round: ({ messages, tools: specs }) => converseTools({
                ...settings,
                ...(rendered.system === undefined ? {} : { system: rendered.system }),
                messages,
                tools: specs,
            }),
        } as Parameters<typeof runToolLoop<State>>[0])
    const { stop, cost, trace } = loop
    if (stop.kind === 'failed') {
        return { result: { problems: [`model call: ${stop.error}`] }, cost, trace }
    }
    if (stop.kind === 'refused') {
        return { result: { problems: stop.problems.map((problem) => `tool loop: ${problem}`) }, cost, trace }
    }
    if (stop.kind === 'hardCap') {
        return { result: { problems: [`tool loop: hard cap ${stop.hardCap} reached`] }, cost, trace }
    }
    // `Result` is `never` exactly when the tools give no `result`, so the field this picks is the one `ToolLoopFields` names.
    return {
        result: {
            value: {
                ...promptOutput(node, rendered, config, loop.text),
                ...(tools.result === undefined ? { endState: loop.endState } : { result: tools.result(loop.endState) }),
                stop: stop.kind,
                ...(stop.kind === 'ended' ? { ending: stop.ending } : {}),
                rounds: trace.length,
            } as unknown as ToolLoopOutput<Form, State, Result>,
        },
        cost,
        trace,
    }
}

/** A prompt node run once: rendered under its configuration, sent, and its reply kept raw. A failed call refuses the node. */
export const runPromptNode = async <Inputs, Config extends PromptConfigBase, Form>(
    node: PromptNode<Inputs, Config, Form>, inputs: Inputs, config: Config, converse: Converse,
): Promise<NodeResult<PromptOutput<Form>>> => (await callPrompt(node, await renderPrompt(node, inputs, config), config, converse)).result
