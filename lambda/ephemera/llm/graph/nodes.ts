//
// The graph library's node types (llm/graph/AGENT.md): two node types, prompt and code, and one wrapper, list. A prompt node renders its
// inputs and makes one model call; its reader is a separate code node. A code node is a deterministic transform. A list node runs its body
// once per element of one input list, and its output is the whole list, each element naming the input element it came from (`of`).
//
import { canonicalJson, shortHash } from './canonical'
import type { NovaModel } from '../novaModel'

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

/** What every prompt node's configuration holds, beside its own texts and options (GH-9). */
export type PromptConfigBase = { model: NovaModel; temperature: number; maxTokens: number }

/** The temperature a prompt node runs at unless its configuration says otherwise (GH-9). */
export const DEFAULT_TEMPERATURE = 0.1

/**
 * A prompt node's output as recorded: the raw reply, never edited; how it was delivered; the hash of what the model was shown (delivery
 * included), which identifies the prompt, and which a candidate carries to the lambda (GH-6); the reply-form variant its configuration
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

/** A prompt output as recorded: its render (and body) dropped. */
export const recordedPromptOutput = <Form>(output: PromptOutput<Form>): RecordedPromptOutput<Form> => {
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
    render: (inputs: Inputs, config: Config) => string | RenderedParts | Promise<string | RenderedParts>
    form?: (config: Config) => Form
    instructions?: (config: Config) => string
}

/**
 * A code node: its code version (GH-9: bumped by hand whenever its output could differ), its built-in configuration, and its transform.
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

/** A list node: its body, the input port whose list it runs over, and an optional predicate that skips an element (marked absent). */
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
type BodyOutput<N> = N extends PromptNode<any, any, infer F> ? PromptOutput<F> : N extends CodeNode<any, infer O, any> ? O : never

/** A node's inputs, by port: a list node's `over` port takes a list of its body's input. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type InputsOf<N> = N extends ListNode<infer B, infer P>
    ? Omit<BodyInputs<B>, P> & { [K in P]: Listed<BodyInputs<B>[P]> }
    : BodyInputs<N>

/** A node's output: a prompt node's `PromptOutput`, a code node's value, a list node's list of its body's. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type OutputOf<N> = N extends ListNode<infer B, any> ? Listed<BodyOutput<B>> : BodyOutput<N>

/** A prompt node. Its inputs are inferred from `render`'s parameter, its form from `form`. */
export const promptNode = <Inputs, Config extends PromptConfigBase, Form = undefined>(
    definition: Omit<PromptNode<Inputs, Config, Form>, 'kind'>,
): PromptNode<Inputs, Config, Form> => ({ kind: 'prompt', ...definition })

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
): ListNode<Body, Over> => (when === undefined ? { kind: 'list', body, over } : { kind: 'list', body, over, when })

/** One model call as the library makes it: user delivery sends `prompt` alone; system delivery sends `system` beside it. */
export type ConverseCall = { model: NovaModel; prompt: string; system?: string; temperature: number; maxTokens: number }

/** What one model call cost: its wall time, and Bedrock's own latency and tokens where it reported them. */
export type ConverseCost = { ms: number; latencyMs?: number; inputTokens?: number; outputTokens?: number }

/** The model call a run makes, injected: Bedrock by default (`run.ts`), a fake in tests. */
export type Converse = (call: ConverseCall) => Promise<({ reply: string } | { error: string }) & { cost?: ConverseCost }>

/** What a render sends: the joined text for reading, and the call's messages. */
export const renderedCall = (rendered: string | RenderedParts): { render: string; delivery: 'user' | 'system'; prompt: string; system?: string } => (
    typeof rendered === 'string'
        ? { render: rendered, delivery: 'user', prompt: rendered }
        : { render: `${rendered.system}\n\n${rendered.user}`, delivery: 'system', prompt: rendered.user, system: rendered.system }
)

/** A render with its instructions before it: before the text, or before the system part, a blank line between (the piece probe's `promptFor`). */
const withInstructions = (instructions: string, rendered: string | RenderedParts): string | RenderedParts => (
    typeof rendered === 'string' ? `${instructions}\n\n${rendered}` : { system: `${instructions}\n\n${rendered.system}`, user: rendered.user }
)

/**
 * A prompt node's render under its configuration: what would be sent, and the hash of what the model would be shown (delivery included);
 * where the node names its instructions, the render without them too (`body`).
 */
export type RenderedPrompt = ReturnType<typeof renderedCall> & { renderHash: string; body?: string }

export const renderPrompt = async <Inputs, Config extends PromptConfigBase, Form>(
    node: PromptNode<Inputs, Config, Form>, inputs: Inputs, config: Config,
): Promise<RenderedPrompt> => {
    const rendered = await node.render(inputs, config)
    const instructions = node.instructions?.(config)
    const sent = renderedCall(instructions === undefined ? rendered : withInstructions(instructions, rendered))
    return {
        ...sent,
        renderHash: shortHash(canonicalJson({ system: sent.system, prompt: sent.prompt })),
        ...(instructions === undefined ? {} : { body: renderedCall(rendered).render }),
    }
}

/**
 * Whether a recorded prompt output is still what this render would give (GH-4's render check): the model would be shown the same text, with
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
    node: PromptNode<Inputs, Config, Form>, rendered: RenderedPrompt, config: Config, converse: Converse,
): Promise<{ result: NodeResult<PromptOutput<Form>>; cost?: ConverseCost }> => {
    const reply = await converse({
        model: config.model,
        prompt: rendered.prompt,
        ...(rendered.system === undefined ? {} : { system: rendered.system }),
        temperature: config.temperature,
        maxTokens: config.maxTokens,
    })
    const cost = reply.cost === undefined ? {} : { cost: reply.cost }
    if ('error' in reply) {
        return { result: { problems: [`model call: ${reply.error}`] }, ...cost }
    }
    return {
        result: {
            value: {
                reply: reply.reply,
                render: rendered.render,
                delivery: rendered.delivery,
                renderHash: rendered.renderHash,
                form: (node.form === undefined ? undefined : node.form(config)) as Form,
                model: config.model,
                temperature: config.temperature,
                ...(rendered.body === undefined ? {} : { body: rendered.body }),
            },
        },
        ...cost,
    }
}

/** A prompt node run once: rendered under its configuration, sent, and its reply kept raw. A failed call refuses the node. */
export const runPromptNode = async <Inputs, Config extends PromptConfigBase, Form>(
    node: PromptNode<Inputs, Config, Form>, inputs: Inputs, config: Config, converse: Converse,
): Promise<NodeResult<PromptOutput<Form>>> => (await callPrompt(node, await renderPrompt(node, inputs, config), config, converse)).result
