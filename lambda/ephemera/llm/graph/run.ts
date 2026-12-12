//
// A whole template run in memory (llm/graph/AGENT.md): `slotsFor`'s plan executed in order, per combination, each output labelled by its
// slot key. A node that refuses blocks what reads it in that combination only; other combinations run whole. Recording, freshness and
// candidates are the target executor's (the graph harness plan's step 4), not this run's.
//
import { invokeBedrockConverseText } from '../invokeBedrockConverseText'
import { novaModelToBedrockModelId } from '../novaModel'
import { canonicalJson } from './canonical'
import { runPromptNode, type AnyBodyNode, type Converse, type ListElement, type Listed, type NodeResult, type PromptConfigBase } from './nodes'
import { slotId, slotsFor, type NodeId, type PlannedSlot, type Role, type RunRequest, type SlotKey, type Unpaired } from './slotsFor'
import type { Template } from './template'

/** What became of one slot: its output, its refusal, or blocked by the slots it reads that refused or were blocked. */
export type SlotOutcome =
    | { key: SlotKey; status: 'done'; output: unknown }
    | { key: SlotKey; status: 'refused'; problems: string[] }
    | { key: SlotKey; status: 'blocked'; by: SlotKey[] }

/** A node's configuration for a run: its base (absent, the node's built-in one) and its named variants (GH-9). */
export type NodeConfigurations = { base?: unknown; variants?: Readonly<Record<string, unknown>> }

export type RunOptions = {
    /** Each combination's root inputs, by role (GH-11). */
    combinations: Readonly<Record<string, Readonly<Record<Role, unknown>>>>
    /** The values of pinned outputs, by combination and node. */
    pinned?: Readonly<Record<string, Readonly<Record<NodeId, unknown>>>>
    /** Configurations that override the nodes' built-in ones: what an arm's `config/` holds. */
    configurations?: Readonly<Record<NodeId, NodeConfigurations>>
    /** The model call; Bedrock by default. */
    converse?: Converse
}

/** The plan, each combination's outcomes, and the pins the pairing check reported (`slotsFor`). */
export type RunResult = { refusals: string[] } | { slots: PlannedSlot[]; unpaired: Unpaired[]; outcomes: Record<string, SlotOutcome[]> }

const CONVERSE_TIMEOUT_MS = 60_000

/** The Bedrock model call, through `invokeBedrockConverseText`. */
export const bedrockConverse: Converse = async ({ model, prompt, system, temperature, maxTokens }) => {
    const result = await invokeBedrockConverseText({
        modelId: novaModelToBedrockModelId(model),
        messages: [{ role: 'user', content: [{ text: prompt }] }],
        maxTokens,
        temperature,
        timeoutMs: CONVERSE_TIMEOUT_MS,
        ...(system === undefined ? {} : { system }),
    })
    return result.success ? { reply: result.body } : { error: result.errorMessage }
}

const runBody = async (body: AnyBodyNode, inputs: unknown, config: unknown, converse: Converse): Promise<NodeResult<unknown>> => {
    try {
        return body.kind === 'prompt' ? await runPromptNode(body, inputs, config as PromptConfigBase, converse) : await body.run(inputs, config)
    } catch (error) {
        return { problems: [`threw: ${error instanceof Error ? error.message : String(error)}`] }
    }
}

const runSlot = async (template: Template, slot: PlannedSlot, inputs: Record<string, unknown>, config: unknown, converse: Converse): Promise<NodeResult<unknown>> => {
    const { node } = template.nodes[slot.key.node]
    if (node.kind !== 'list') {
        return runBody(node, inputs, config, converse)
    }
    const elements = inputs[node.over] as Listed<unknown>
    const results = await Promise.all(elements.map(async (element): Promise<ListElement<unknown> | { of: ListElement<unknown>['of']; problems: string[] }> => {
        if ('absent' in element || (node.when !== undefined && !node.when(element.value))) {
            return { of: element.of, absent: true }
        }
        const result = await runBody(node.body, { ...inputs, [node.over]: element.value }, config, converse)
        return 'problems' in result ? { of: element.of, problems: result.problems } : { of: element.of, value: result.value }
    }))
    const problems = results.flatMap((result) => ('problems' in result ? result.problems.map((problem) => `${canonicalJson(result.of)}: ${problem}`) : []))
    return problems.length > 0 ? { problems } : { value: results as Listed<unknown> }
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

/** A template run in memory to the request's terminals. The refusals instead, where `slotsFor` refuses the request. */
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
    const converse = options.converse ?? bedrockConverse
    const outcomes = await Promise.all(request.combinations.map(async (combination): Promise<[string, SlotOutcome[]]> => {
        const byId = new Map<string, SlotOutcome>()
        const done: SlotOutcome[] = []
        for (const slot of planned.slots.filter(({ key }) => key.combination === combination)) {
            const read = Object.entries(slot.inputs).map(([port, input]) => {
                if ('slot' in input) {
                    return [port, byId.get(slotId(input.slot))] as const
                }
                if ('root' in input) {
                    return [port, { status: 'done', output: options.combinations[combination][input.root] }] as const
                }
                const node = 'golden' in input ? input.golden : input.named
                return [port, { status: 'done', output: options.pinned?.[combination]?.[node] }] as const
            })
            const by = read.flatMap(([port, outcome]) => (outcome?.status === 'done' ? [] : [(slot.inputs[port] as { slot: SlotKey }).slot]))
            const result: NodeResult<unknown> | undefined = by.length > 0
                ? undefined
                : await runSlot(template, slot, Object.fromEntries(read.map(([port, outcome]) => [port, (outcome as { output: unknown }).output])), configurationFor(template, slot.key.node, slot.key.variant, options.configurations), converse)
            const outcome: SlotOutcome = result === undefined
                ? { key: slot.key, status: 'blocked', by }
                : 'problems' in result ? { key: slot.key, status: 'refused', problems: result.problems } : { key: slot.key, status: 'done', output: result.value }
            byId.set(slotId(slot.key), outcome)
            done.push(outcome)
        }
        return [combination, done]
    }))
    return { slots: planned.slots, unpaired: planned.unpaired, outcomes: Object.fromEntries(outcomes) }
}

/** A combination's outcome for a node, the first slot of that node the run planned. */
export const outcomeOf = (result: Extract<RunResult, { outcomes: unknown }>, combination: string, node: NodeId): SlotOutcome | undefined =>
    result.outcomes[combination]?.find(({ key }) => key.node === node)
