//
// The graph executor (llm/graph/AGENT.md): `slotsFor`'s plan executed in order, per combination, each output labelled by its slot key. A
// node that refuses blocks what reads it in that combination only (unless it reads it on an optional port); other combinations run whole. The same code runs production and the
// harness (GH-6): production passes nothing but the roots and gets the terminals; the harness's calibration setting returns every slot with
// what it consumed, and its candidates are recorded prompt outputs, reused where the render check finds them fresh (GH-4). Recording is
// the local side's, never this module's; a prompt's render lives only during the run, for the readers downstream, and is dropped from
// what the run returns.
//
import { invokeBedrockConverseText } from '../invokeBedrockConverseText'
import { novaModelToBedrockModelId } from '../novaModel'
import { canonicalJson, configHash } from './canonical'
import {
    callPrompt, promptOutputMatches, recordedPromptOutput, renderPrompt, shownPromptOutput,
    type AnyBodyNode, type Converse, type ConverseCost, type ListElement, type Listed, type NodeResult, type Of, type PromptConfigBase, type PromptOutput,
    type RecordedPromptOutput,
} from './nodes'
import { slotId, slotsFor, type NodeId, type PlannedSlot, type Role, type RunRequest, type SlotKey, type Unpaired } from './slotsFor'
import type { Template } from './template'

/**
 * What a slot's output was computed from, port by port, for the consumed-input check (GH-4). `missing` is an optional port's input that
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
 * What became of one slot: its output, its refusal, stale (a dry run's prompt slot that would need a call, with the renders that would be
 * sent: one, or a list prompt's changed elements'), or blocked by the slots it reads that refused, were blocked, or were stale. A dry run's
 * fresh prompt slot carries its renders too (each element's, for a list), the text its recorded reply was sent, since none is recorded.
 */
export type SlotOutcome =
    | ({ key: SlotKey; status: 'done'; output: unknown; renders?: PromptRender[] } & Provenance)
    | ({ key: SlotKey; status: 'refused'; problems: string[] } & Provenance)
    | { key: SlotKey; status: 'stale'; renders: PromptRender[] }
    | { key: SlotKey; status: 'blocked'; by: SlotKey[] }

/** A node's configuration for a run: its base (absent, the node's built-in one) and its named variants (GH-9). */
export type NodeConfigurations = { base?: unknown; variants?: Readonly<Record<string, unknown>> }

export type RunOptions = {
    /** Each combination's root inputs, by role (GH-11). */
    combinations: Readonly<Record<string, Readonly<Record<Role, unknown>>>>
    /** Each combination's corpus elements, by role, for what a slot consumed: which element, at which version. */
    elements?: Readonly<Record<string, Readonly<Record<Role, { element: string; version: string }>>>>
    /** The values of pinned outputs, by combination and node. */
    pinned?: Readonly<Record<string, Readonly<Record<NodeId, unknown>>>>
    /** The versions of pinned goldens, by combination and node. */
    pinVersions?: Readonly<Record<string, Readonly<Record<NodeId, number>>>>
    /** Configurations that override the nodes' built-in ones: what an arm's `config/` holds. */
    configurations?: Readonly<Record<NodeId, NodeConfigurations>>
    /** Recorded prompt outputs, by slot id (`slotId`): reused where their render still matches (GH-6). */
    candidates?: Readonly<Record<string, Candidate>>
    /** Render and compare, with model calls off: a prompt slot is reused where fresh, and `stale` where it would need a call. */
    dryRun?: boolean
    /** Return every slot, with what it consumed (GH-6's calibration setting); otherwise the terminals' alone, as production runs. */
    calibration?: boolean
    /** The most model calls the run may make; a call past it refuses its slot. Lists make the count unknowable before the run. */
    maxCalls?: number
    /** The model call; Bedrock by default. */
    converse?: Converse
    /** The time an output is observed at; now by default. */
    now?: () => string
}

/** The plan, each combination's outcomes (every slot's, or the terminals'), and the pins the pairing check reported (`slotsFor`). */
export type RunResult = { refusals: string[] } | { slots: PlannedSlot[]; unpaired: Unpaired[]; outcomes: Record<string, SlotOutcome[]> }

const CONVERSE_TIMEOUT_MS = 60_000

/** The Bedrock model call, through `invokeBedrockConverseText`, with its cost. */
export const bedrockConverse: Converse = async ({ model, prompt, system, temperature, maxTokens }) => {
    const start = Date.now()
    const result = await invokeBedrockConverseText({
        modelId: novaModelToBedrockModelId(model),
        messages: [{ role: 'user', content: [{ text: prompt }] }],
        maxTokens,
        temperature,
        timeoutMs: CONVERSE_TIMEOUT_MS,
        ...(system === undefined ? {} : { system }),
    })
    const ms = Date.now() - start
    if (!result.success) {
        return { error: result.errorMessage, cost: { ms } }
    }
    return {
        reply: result.body,
        cost: {
            ms,
            ...(result.latencyMs === undefined ? {} : { latencyMs: result.latencyMs }),
            ...(result.usage?.inputTokens === undefined ? {} : { inputTokens: result.usage.inputTokens }),
            ...(result.usage?.outputTokens === undefined ? {} : { outputTokens: result.usage.outputTokens }),
        },
    }
}

/** Several calls' cost as one: wall time, latency and tokens summed. */
const sumCost = (costs: readonly (ConverseCost | undefined)[]): ConverseCost | undefined => {
    const present = costs.filter((cost): cost is ConverseCost => cost !== undefined)
    if (present.length === 0) {
        return undefined
    }
    const total = (field: keyof ConverseCost) => {
        const values = present.flatMap((cost) => (cost[field] === undefined ? [] : [cost[field] as number]))
        return values.length === 0 ? {} : { [field]: values.reduce((sum, value) => sum + value, 0) }
    }
    return { ms: 0, ...total('ms'), ...total('latencyMs'), ...total('inputTokens'), ...total('outputTokens') } as ConverseCost
}

/**
 * One body run: its result, or `stale` (a dry run's prompt that would need a call); whether a recorded reply was reused; what it cost; in a
 * dry run, a prompt's render, fresh or stale.
 */
type BodyRun = { result: NodeResult<unknown> | 'stale'; reused: boolean; cost?: ConverseCost; renders?: PromptRender[] }

type RunContext = { converse: Converse; dryRun: boolean }

const runBody = async (body: AnyBodyNode, inputs: unknown, config: unknown, candidate: unknown, context: RunContext): Promise<BodyRun> => {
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
        const called = await callPrompt(body, rendered, promptConfig, context.converse)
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
    if (node.kind !== 'list') {
        return runBody(node, inputs, config, candidate, context)
    }
    const elements = inputs[node.over] as Listed<unknown>
    const runs = await Promise.all(elements.map(async (element): Promise<{ of: ListElement<unknown>['of']; absent: true } | ({ of: ListElement<unknown>['of'] } & BodyRun)> => {
        if ('absent' in element || (node.when !== undefined && !node.when(element.value))) {
            return { of: element.of, absent: true }
        }
        return { of: element.of, ...await runBody(node.body, { ...inputs, [node.over]: element.value }, config, candidateElement(candidate, element.of), context) }
    }))
    const cost = sumCost(runs.map((run) => ('cost' in run ? run.cost : undefined)))
    const withCost = cost === undefined ? {} : { cost }
    const stale = runs.some((run) => 'result' in run && run.result === 'stale')
    const renders = runs.flatMap((run) => ('renders' in run && (!stale || run.result === 'stale') ? (run.renders ?? []).map((render) => ({ of: run.of, ...render })) : []))
    const withRenders = context.dryRun ? { renders } : {}
    if (stale) {
        return { result: 'stale', reused: false, ...withRenders, ...withCost }
    }
    const problems = runs.flatMap((run) => ('result' in run && run.result !== 'stale' && 'problems' in run.result
        ? run.result.problems.map((problem) => `${canonicalJson(run.of)}: ${problem}`)
        : []))
    if (problems.length > 0) {
        return { result: { problems }, reused: false, ...withCost }
    }
    const value: Listed<unknown> = runs.map((run) => ('absent' in run ? run : { of: run.of, value: (run.result as { value: unknown }).value }))
    const reused = candidate !== undefined && runs.every((run) => 'absent' in run || run.reused)
        && canonicalJson(recordedOutput(node.body.kind, true, value)) === canonicalJson(candidate)
    return { result: { value }, reused, ...withRenders, ...withCost }
}

/** A slot's output as it leaves the run: a prompt's (each element's, for a list) with its render dropped (`recordedPromptOutput`). */
export const recordedOutput = (kind: 'prompt' | 'code', list: boolean, output: unknown): unknown => {
    if (kind === 'code') {
        return output
    }
    if (!list) {
        return recordedPromptOutput(output as PromptOutput<unknown>)
    }
    return (output as Listed<PromptOutput<unknown>>).map((element) => ('absent' in element ? element : { of: element.of, value: recordedPromptOutput(element.value) }))
}

/** The configuration a node runs under: its named variant's, where the run names one; else its base, or its built-in one (GH-9). */
export const configurationFor = (template: Template, id: NodeId, variant: string | undefined, configurations: RunOptions['configurations']): unknown => {
    const { node } = template.nodes[id]
    const configured = configurations?.[id]
    if (variant !== undefined) {
        return configured?.variants?.[variant]
    }
    return configured?.base ?? (node.kind === 'list' ? node.body.config : node.config)
}

/** A code node's code version (GH-9), a list's its body's; undefined for a prompt node, whose render check needs none. */
export const codeVersionOf = (template: Template, id: NodeId): number | undefined => {
    const { node } = template.nodes[id]
    const body = node.kind === 'list' ? node.body : node
    return body.kind === 'code' ? body.version : undefined
}

/** A model call wrapped to count: past the cap, a call is refused without being made. */
const capped = (converse: Converse, maxCalls: number | undefined): Converse => {
    let made = 0
    return async (call) => {
        if (maxCalls !== undefined && made >= maxCalls) {
            return { error: `the run's call cap (${maxCalls}) is reached` }
        }
        made += 1
        return converse(call)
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
    const context: RunContext = { converse: capped(options.converse ?? bedrockConverse, options.maxCalls), dryRun: options.dryRun ?? false }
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
            const outcome: SlotOutcome = run.result === 'stale'
                ? { key: slot.key, status: 'stale', renders: run.renders ?? [] }
                : 'problems' in run.result
                    ? { key: slot.key, status: 'refused', problems: run.result.problems, ...provenance }
                    : { key: slot.key, status: 'done', output: run.result.value, ...provenance, ...(run.renders === undefined ? {} : { renders: run.renders }) }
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
