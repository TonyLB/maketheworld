//
// The graph executor (llm/graph/AGENT.md): `slotsFor`'s plan executed in order, per combination, each output labelled by its slot key. A
// node that refuses blocks what reads it in that combination only (unless it reads it on an optional port); other combinations run whole. The same code runs production and the
// harness: production passes nothing but the roots and gets the terminals; the harness's calibration setting returns every slot with
// what it consumed, and its candidates are recorded prompt outputs, reused where the render check finds them fresh. Recording is
// the local side's, never this module's; a prompt's render lives only during the run, for the readers downstream, and is dropped from
// what the run returns.
//
import { CachePointType, type ContentBlock } from '@aws-sdk/client-bedrock-runtime'
import { bedrockToolLoopRound } from '../bedrockToolLoopRound'
import { invokeBedrockConverseText, type InvokeBedrockConverseTextSuccess } from '../invokeBedrockConverseText'
import { novaModelToBedrockModelId } from '../novaModel'
import type { ToolLoopRoundTrace } from '../toolLoop'
import { canonicalJson, configHash } from './canonical'
import {
    callPrompt, callToolLoop, promptOutputMatches, recordedPromptOutput, renderPrompt, shownPromptOutput,
    type AnyBodyNode, type Converse, type ConverseCost, type ConverseTools, type ListCall, type ListElement, type Listed, type NodeResult, type Of, type PromptConfigBase, type PromptOutput,
    type RecordedPromptOutput, type ToolLoopConfig, type ToolLoopNode,
} from './nodes'
import { slotId, slotsFor, type NodeId, type PlannedSlot, type Role, type RunRequest, type SlotKey, type Unpaired } from './slotsFor'
import type { Template } from './template'

/**
 * What a slot's output was computed from, port by port, for the consumed-input check. `missing` is an optional port's input that
 * was blocked, so it read nothing; a refused input is an entry, since a refusal is an output.
 */
export type ConsumedRef =
    | { entry: SlotKey; observedAt: string }
    | { missing: SlotKey }
    | { golden: NodeId; version: number }
    | { named: NodeId; name: string }
    | { root: Role; element: string; version: string }

/** A recorded prompt output offered for reuse: the slot's entry, its output and when it was observed. */
export type Candidate = { observedAt: string; output: unknown }

/** What a run did for a slot that ran: a new model call, a recorded reply reused, or a code node run (code nodes always run). */
export type Origin = 'new' | 'reused' | 'code'

/** What a slot that ran carries beside its output: what it read, when, under which configuration and code version, and its calls' cost. */
export type Provenance = {
    origin: Origin
    observedAt: string
    consumed: Record<string, ConsumedRef>
    configHash: string
    codeVersion?: number
    cost?: ConverseCost
}

/** A render a dry run gives: the text the model would now be shown and its hash; for a list prompt, the element it is for. */
export type PromptRender = { of?: Of; render: string; renderHash: string }

/**
 * A tool loop's rounds as they happened, for diagnosis: what the model said and asked for, the answers and the state after each call;
 * for a list prompt, the element it is for. It rides on the slot's outcome and is never recorded nor read downstream.
 */
export type SlotTrace = { of?: Of; trace: ToolLoopRoundTrace[] }

/**
 * What became of one slot: its output, its refusal, stale (a dry run's prompt slot that would need a call, with the renders that would be
 * sent: one, or a list prompt's changed elements'), or blocked by the slots it reads that refused, were blocked, or were stale. A dry run's
 * fresh prompt slot carries its renders too (each element's, for a list), the text its recorded reply was sent, since none is recorded.
 * A tool-loop slot whose loop ran carries its traces, done or refused (a reused output has none).
 */
export type SlotOutcome =
    | ({ key: SlotKey; status: 'done'; output: unknown; renders?: PromptRender[]; traces?: SlotTrace[] } & Provenance)
    | ({ key: SlotKey; status: 'refused'; problems: string[]; traces?: SlotTrace[] } & Provenance)
    | { key: SlotKey; status: 'stale'; renders: PromptRender[] }
    | { key: SlotKey; status: 'blocked'; by: SlotKey[] }

/** A node's configuration for a run: its base (absent, the node's built-in one) and its named variants. */
export type NodeConfigurations = { base?: unknown; variants?: Readonly<Record<string, unknown>> }

export type RunOptions = {
    /** Each combination's root inputs, by role. */
    combinations: Readonly<Record<string, Readonly<Record<Role, unknown>>>>
    /** Each combination's corpus elements, by role, for what a slot consumed: which element, at which version. */
    elements?: Readonly<Record<string, Readonly<Record<Role, { element: string; version: string }>>>>
    /** The values of pinned outputs, by combination and node. */
    pinned?: Readonly<Record<string, Readonly<Record<NodeId, unknown>>>>
    /** The versions of pinned goldens, by combination and node. */
    pinVersions?: Readonly<Record<string, Readonly<Record<NodeId, number>>>>
    /** Configurations that override the nodes' built-in ones: what an arm's `config/` holds. */
    configurations?: Readonly<Record<NodeId, NodeConfigurations>>
    /** Recorded prompt outputs, by slot id (`slotId`): reused where their render still matches. */
    candidates?: Readonly<Record<string, Candidate>>
    /** Render and compare, with model calls off: a prompt slot is reused where fresh, and `stale` where it would need a call. */
    dryRun?: boolean
    /** Return every slot, with what it consumed (the calibration setting); otherwise the terminals' alone, as production runs. */
    calibration?: boolean
    /**
     * The most model calls the run may make, a tool loop's rounds included; a call past it refuses its slot. Lists and loops make the count
     * unknowable before the run.
     */
    maxCalls?: number
    /**
     * A sample's cold-start marker (the durabilityFanOut plan's DF-3): where given, each call of a segmented render carries
     * `[trial <marker>:<combination>]` at the head of its first segment, so every trial and every combination writes its prompt cache
     * afresh. Sent in the call only: renders, their hashes and outputs are unchanged. The harness sends it only with a sample.
     */
    cacheMarker?: string
    /** The model call; Bedrock by default. */
    converse?: Converse
    /** A tool loop's round; Bedrock by default. */
    converseTools?: ConverseTools
    /** The time an output is observed at; now by default. */
    now?: () => string
}

/** The plan, each combination's outcomes (every slot's, or the terminals'), and the pins the pairing check reported (`slotsFor`). */
export type RunResult = { refusals: string[] } | { slots: PlannedSlot[]; unpaired: Unpaired[]; outcomes: Record<string, SlotOutcome[]> }

const CONVERSE_TIMEOUT_MS = 60_000

/** The user message's content: the prompt as one text block, or its segments as text blocks with a cache point between each two (DF-1). */
export const converseContent = (prompt: string, segments?: readonly string[]): ContentBlock[] => (
    segments === undefined
        ? [{ text: prompt }]
        : segments.flatMap((text, index): ContentBlock[] => (index === 0 ? [{ text }] : [{ cachePoint: { type: CachePointType.DEFAULT } }, { text }]))
)

/** A call's cost from its result: the wall time given, and Bedrock's latency and tokens where it reported them, the cache's included. */
export const converseCost = (result: Pick<InvokeBedrockConverseTextSuccess, 'latencyMs' | 'usage'>, ms: number): ConverseCost => {
    const { latencyMs, usage } = result
    const field = <K extends keyof ConverseCost>(key: K, value: number | undefined) => (value === undefined ? {} : { [key]: value })
    return {
        ms,
        ...field('latencyMs', latencyMs),
        ...field('inputTokens', usage?.inputTokens),
        ...field('outputTokens', usage?.outputTokens),
        ...field('cacheReadInputTokens', usage?.cacheReadInputTokens),
        ...field('cacheWriteInputTokens', usage?.cacheWriteInputTokens),
    }
}

/** The Bedrock model call, through `invokeBedrockConverseText`, with its cost. */
export const bedrockConverse: Converse = async ({ model, prompt, segments, system, temperature, maxTokens }) => {
    const start = Date.now()
    const result = await invokeBedrockConverseText({
        modelId: novaModelToBedrockModelId(model),
        messages: [{ role: 'user', content: converseContent(prompt, segments) }],
        maxTokens,
        temperature,
        timeoutMs: CONVERSE_TIMEOUT_MS,
        ...(system === undefined ? {} : { system }),
    })
    const ms = Date.now() - start
    if (!result.success) {
        return { error: result.errorMessage, cost: { ms } }
    }
    return { reply: result.body, cost: converseCost(result, ms) }
}

/** A tool loop's round on Bedrock, through `bedrockToolLoopRound`. */
export const bedrockConverseTools: ConverseTools = ({ model, temperature, maxTokens, topK, system, messages, tools }) => bedrockToolLoopRound({
    modelId: novaModelToBedrockModelId(model),
    maxTokens,
    temperature,
    timeoutMs: CONVERSE_TIMEOUT_MS,
    ...(topK === undefined ? {} : { topK }),
    ...(system === undefined ? {} : { system }),
})({ messages, tools })

/** Several calls' cost as one: wall time, latency and tokens (the cache's among them) summed. A list adds its own `wallMs`. */
export const sumCost = (costs: readonly (ConverseCost | undefined)[]): ConverseCost | undefined => {
    const present = costs.filter((cost): cost is ConverseCost => cost !== undefined)
    if (present.length === 0) {
        return undefined
    }
    const total = (field: keyof ConverseCost) => {
        const values = present.flatMap((cost) => (cost[field] === undefined ? [] : [cost[field] as number]))
        return values.length === 0 ? {} : { [field]: values.reduce((sum, value) => sum + value, 0) }
    }
    return {
        ms: 0, ...total('ms'), ...total('latencyMs'), ...total('inputTokens'), ...total('outputTokens'), ...total('cacheReadInputTokens'), ...total('cacheWriteInputTokens'),
    } as ConverseCost
}

/**
 * One body run: its result, or `stale` (a dry run's prompt that would need a call); whether a recorded reply was reused; what it cost; in a
 * dry run, a prompt's render, fresh or stale.
 */
type BodyRun = { result: NodeResult<unknown> | 'stale'; reused: boolean; cost?: ConverseCost; renders?: PromptRender[]; traces?: SlotTrace[] }

type RunContext = { converse: Converse; converseTools: ConverseTools; dryRun: boolean; cacheMarker?: string }

/** One list element's run: absent (or skipped by `when`), or its body's run. */
type ElementRun = { of: ListElement<unknown>['of']; absent: true } | ({ of: ListElement<unknown>['of']; startMs: number; endMs: number } & BodyRun)

const runBody = async (body: AnyBodyNode, inputs: unknown, config: unknown, candidate: unknown, context: RunContext, marker?: string): Promise<BodyRun> => {
    try {
        if (body.kind === 'code') {
            return { result: await body.run(inputs, config), reused: false }
        }
        const promptConfig = config as PromptConfigBase
        const rendered = await renderPrompt(body, inputs, promptConfig)
        const renders = context.dryRun ? { renders: [{ render: rendered.render, renderHash: rendered.renderHash }] } : {}
        if (candidate !== undefined && promptOutputMatches(candidate, rendered, promptConfig)) {
            return { result: { value: shownPromptOutput(candidate as RecordedPromptOutput<unknown>, rendered) }, reused: true, ...renders }
        }
        if (context.dryRun) {
            return { result: 'stale', reused: false, ...renders }
        }
        if (body.tools !== undefined) {
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            const looped = await callToolLoop(body as ToolLoopNode<any, ToolLoopConfig, any, unknown>, rendered, inputs, config as ToolLoopConfig, context.converseTools)
            return { result: looped.result, reused: false, cost: looped.cost, traces: [{ trace: looped.trace }] }
        }
        const called = await callPrompt(body, rendered, promptConfig, context.converse, marker)
        return { result: called.result, reused: false, ...(called.cost === undefined ? {} : { cost: called.cost }) }
    } catch (error) {
        return { result: { problems: [`threw: ${error instanceof Error ? error.message : String(error)}`] }, reused: false }
    }
}

/**
 * A list's candidate element for an input element, found by `of`. A list prompt's elements are checked one by one: an element whose render
 * matches reuses its reply, and only the changed ones cost calls (the cost rule); the entry is still the whole list.
 */
const candidateElement = (candidate: unknown, of: ListElement<unknown>['of']): unknown => {
    if (!Array.isArray(candidate)) {
        return undefined
    }
    const found = (candidate as Listed<unknown>).find((element) => canonicalJson(element.of) === canonicalJson(of))
    return found === undefined || 'absent' in found ? undefined : found.value
}

const runSlot = async (template: Template, slot: PlannedSlot, inputs: Record<string, unknown>, config: unknown, candidate: unknown, context: RunContext): Promise<BodyRun> => {
    const { node } = template.nodes[slot.key.node]
    const marker = context.cacheMarker === undefined ? undefined : `[trial ${context.cacheMarker}:${slot.key.combination}]\n\n`
    if (node.kind !== 'list') {
        return runBody(node, inputs, config, candidate, context, marker)
    }
    const elements = inputs[node.over] as Listed<unknown>
    const isPresent = (element: ListElement<unknown>): boolean => !('absent' in element) && (node.when === undefined || node.when(element.value))
    const start = Date.now()
    const runElement = async (element: ListElement<unknown>): Promise<ElementRun> => {
        if (!isPresent(element)) {
            return { of: element.of, absent: true }
        }
        const startMs = Date.now() - start
        const run = await runBody(node.body, { ...inputs, [node.over]: (element as { value: unknown }).value }, config, candidateElement(candidate, element.of), context, marker)
        return { of: element.of, startMs, endMs: Date.now() - start, ...run }
    }
    // Warm-first (DF-2 (i)): the first element present runs alone, so a prompt cache it writes is there for the rest, which then run at once.
    const first = node.order === 'firstThenRest' ? elements.findIndex(isPresent) : -1
    const warmed = first === -1 ? undefined : await runElement(elements[first])
    const others = await Promise.all(elements.map((element, index) => (index === first ? undefined : runElement(element))))
    const runs = others.map((run, index) => (index === first ? warmed as ElementRun : run as ElementRun))
    const wallMs = Date.now() - start
    const summed = sumCost(runs.map((run) => ('cost' in run ? run.cost : undefined)))
    const calls = runs.flatMap((run): ListCall[] => ('cost' in run && run.cost !== undefined ? [{ of: run.of, startMs: run.startMs, endMs: run.endMs, cost: run.cost }] : []))
    const cost = summed === undefined ? undefined : { ...summed, wallMs, calls }
    const withCost = cost === undefined ? {} : { cost }
    const stale = runs.some((run) => 'result' in run && run.result === 'stale')
    const renders = runs.flatMap((run) => ('renders' in run && (!stale || run.result === 'stale') ? (run.renders ?? []).map((render) => ({ of: run.of, ...render })) : []))
    const withRenders = context.dryRun ? { renders } : {}
    const traces = runs.flatMap((run) => ('traces' in run ? (run.traces ?? []).map((trace) => ({ of: run.of, ...trace })) : []))
    const withTraces = traces.length === 0 ? {} : { traces }
    if (stale) {
        return { result: 'stale', reused: false, ...withRenders, ...withCost }
    }
    const problems = runs.flatMap((run) => ('result' in run && run.result !== 'stale' && 'problems' in run.result
        ? run.result.problems.map((problem) => `${canonicalJson(run.of)}: ${problem}`)
        : []))
    if (problems.length > 0) {
        return { result: { problems }, reused: false, ...withCost, ...withTraces }
    }
    const value: Listed<unknown> = runs.map((run) => ('absent' in run ? run : { of: run.of, value: (run.result as { value: unknown }).value }))
    const reused = candidate !== undefined && runs.every((run) => 'absent' in run || run.reused)
        && canonicalJson(recordedOutput(node.body.kind, true, value)) === canonicalJson(candidate)
    return { result: { value }, reused, ...withRenders, ...withCost, ...withTraces }
}

/** A slot's output as it leaves the run: a prompt's (each element's, for a list) with its render dropped (`recordedPromptOutput`); a tool loop's fields kept. */
export const recordedOutput = (kind: 'prompt' | 'code', list: boolean, output: unknown): unknown => {
    if (kind === 'code') {
        return output
    }
    if (!list) {
        return recordedPromptOutput(output as PromptOutput<unknown>)
    }
    return (output as Listed<PromptOutput<unknown>>).map((element) => ('absent' in element ? element : { of: element.of, value: recordedPromptOutput(element.value) }))
}

/** The configuration a node runs under: its named variant's, where the run names one; else its base, or its built-in one. */
export const configurationFor = (template: Template, id: NodeId, variant: string | undefined, configurations: RunOptions['configurations']): unknown => {
    const { node } = template.nodes[id]
    const configured = configurations?.[id]
    if (variant !== undefined) {
        return configured?.variants?.[variant]
    }
    return configured?.base ?? (node.kind === 'list' ? node.body.config : node.config)
}

/** A code node's code version, a list's its body's; undefined for a prompt node, whose render check needs none. */
export const codeVersionOf = (template: Template, id: NodeId): number | undefined => {
    const { node } = template.nodes[id]
    const body = node.kind === 'list' ? node.body : node
    return body.kind === 'code' ? body.version : undefined
}

/**
 * The run's one call budget: each call it wraps, a single prompt's or a tool loop's round, counts against the one cap; past it, a call is
 * refused without being made. One counter for the run, since combinations and list elements run in parallel.
 */
const callBudget = (maxCalls: number | undefined) => {
    let made = 0
    return <Call, Reply>(call: (sent: Call) => Promise<Reply>) => async (sent: Call): Promise<Reply | { error: string }> => {
        if (maxCalls !== undefined && made >= maxCalls) {
            return { error: `the run's call cap (${maxCalls}) is reached` }
        }
        made += 1
        return call(sent)
    }
}

/**
 * A template run to the request's terminals. The refusals instead, where `slotsFor` refuses the request. Code slots always run (the cost
 * rule); a prompt slot reuses its candidate where the render check finds it fresh, and otherwise calls, or in a dry run is `stale`.
 */
export const runTemplate = async (template: Template, request: RunRequest, options: RunOptions): Promise<RunResult> => {
    const planned = slotsFor(template, request, {
        roles: (combination) => (combination in options.combinations ? Object.keys(options.combinations[combination]) : undefined),
        pin: (combination, pin) => {
            const node = 'golden' in pin ? pin.golden : pin.named
            return options.pinned?.[combination]?.[node] === undefined ? undefined : {}
        },
        variants: Object.fromEntries(Object.entries(options.configurations ?? {}).map(([node, { variants }]) => [node, Object.keys(variants ?? {})])),
    })
    if ('refusals' in planned) {
        return planned
    }
    const capped = callBudget(options.maxCalls)
    const context: RunContext = {
        converse: capped(options.converse ?? bedrockConverse),
        converseTools: capped(options.converseTools ?? bedrockConverseTools),
        dryRun: options.dryRun ?? false,
        ...(options.cacheMarker === undefined ? {} : { cacheMarker: options.cacheMarker }),
    }
    const now = options.now ?? (() => new Date().toISOString())
    const outcomes = await Promise.all(request.combinations.map(async (combination): Promise<[string, SlotOutcome[]]> => {
        const byId = new Map<string, SlotOutcome>()
        const done: SlotOutcome[] = []
        for (const slot of planned.slots.filter(({ key }) => key.combination === combination)) {
            const { node } = template.nodes[slot.key.node]
            const optional: readonly string[] = node.kind === 'code' ? node.optional ?? [] : []
            const read = Object.entries(slot.inputs).map(([port, input]): [string, SlotOutcome | { status: 'done'; output: unknown } | undefined, ConsumedRef | undefined] => {
                if ('slot' in input) {
                    const upstream = byId.get(slotId(input.slot))
                    if (optional.includes(port) && (upstream?.status === 'refused' || upstream?.status === 'blocked')) {
                        return [port, { status: 'done', output: undefined }, upstream.status === 'refused' ? { entry: input.slot, observedAt: upstream.observedAt } : { missing: input.slot }]
                    }
                    return [port, upstream, upstream?.status === 'done' ? { entry: input.slot, observedAt: upstream.observedAt } : undefined]
                }
                if ('root' in input) {
                    const element = options.elements?.[combination]?.[input.root]
                    return [port, { status: 'done', output: options.combinations[combination][input.root] }, element === undefined ? undefined : { root: input.root, ...element }]
                }
                if ('golden' in input) {
                    const version = options.pinVersions?.[combination]?.[input.golden]
                    return [port, { status: 'done', output: options.pinned?.[combination]?.[input.golden] }, version === undefined ? undefined : { golden: input.golden, version }]
                }
                return [port, { status: 'done', output: options.pinned?.[combination]?.[input.named] }, { named: input.named, name: input.name }]
            })
            const by = read.flatMap(([port, outcome]) => (outcome?.status === 'done' ? [] : [(slot.inputs[port] as { slot: SlotKey }).slot]))
            if (by.length > 0) {
                const blocked: SlotOutcome = { key: slot.key, status: 'blocked', by }
                byId.set(slotId(slot.key), blocked)
                done.push(blocked)
                continue
            }
            const config = configurationFor(template, slot.key.node, slot.key.variant, options.configurations)
            const candidate = slot.kind === 'prompt' ? options.candidates?.[slotId(slot.key)] : undefined
            const inputs = Object.fromEntries(read.map(([port, outcome]) => [port, (outcome as { output: unknown }).output]))
            const run = await runSlot(template, slot, inputs, config, candidate?.output, context)
            const codeVersion = codeVersionOf(template, slot.key.node)
            const provenance: Provenance = {
                origin: slot.kind === 'code' ? 'code' : run.reused ? 'reused' : 'new',
                observedAt: run.reused && candidate !== undefined ? candidate.observedAt : now(),
                consumed: Object.fromEntries(read.flatMap(([port, , ref]) => (ref === undefined ? [] : [[port, ref]]))),
                configHash: configHash(config),
                ...(codeVersion === undefined ? {} : { codeVersion }),
                ...(run.cost === undefined ? {} : { cost: run.cost }),
            }
            const traces = run.traces === undefined ? {} : { traces: run.traces as SlotTrace[] }
            const outcome: SlotOutcome = run.result === 'stale'
                ? { key: slot.key, status: 'stale', renders: run.renders ?? [] }
                : 'problems' in run.result
                    ? { key: slot.key, status: 'refused', problems: run.result.problems, ...provenance, ...traces }
                    : { key: slot.key, status: 'done', output: run.result.value, ...provenance, ...(run.renders === undefined ? {} : { renders: run.renders }), ...traces }
            byId.set(slotId(slot.key), outcome)
            done.push(outcome.status === 'done' ? { ...outcome, output: recordedOutput(slot.kind, slot.list, outcome.output) } : outcome)
        }
        return [combination, options.calibration ? done : done.filter(({ key }) => request.terminals.includes(key.node))]
    }))
    return { slots: planned.slots, unpaired: planned.unpaired, outcomes: Object.fromEntries(outcomes) }
}

/** A combination's outcome for a node, the first slot of that node the run returned. */
export const outcomeOf = (result: Extract<RunResult, { outcomes: unknown }>, combination: string, node: NodeId): SlotOutcome | undefined =>
    result.outcomes[combination]?.find(({ key }) => key.node === node)
