//
// The Converse probe's event (calibration/AGENT.md, "Converse probe"): a few raw Converse calls, sent one after another, each a single
// user turn of text and cache points with its own tools and `toolChoice`, and each answered with the reply's blocks, its stop reason and
// its usage (cache reads and writes included). It asks what the model and Bedrock do with a request, not how well a prompt does: whether
// `toolChoice` is honoured, whether two calls with one prefix and different tools share a cache. Nothing is graded and no tool is run.
// Read-only: Bedrock alone.
//
import { CachePointType, type ContentBlock, type Tool, type ToolChoice, type ToolInputSchema } from '@aws-sdk/client-bedrock-runtime'
import { isNovaModel, novaModelToBedrockModelId, type NovaModel } from '../../llm/novaModel'
import { sendBedrockConverse, type SendBedrockConverseParams } from '../../llm/sendBedrockConverse'
import { toolSpecProblems, type ToolSpec } from '../../llm/toolLoop'
import { calibrationJsonResponse } from '../calibrationResponse'

/** One item of a call's user turn: text, or a cache point closing the text before it. */
export type ConverseProbeItem = string | { cachePoint: true }

export type ConverseProbeChoice = 'auto' | 'any' | { tool: string }

export type ConverseProbeCall = { label: string; content: ConverseProbeItem[]; tools: ToolSpec[]; toolChoice?: ConverseProbeChoice }

export type ConverseProbeEvent = {
    type: 'ConverseProbe'
    /** Sent in order, each after the one before has answered. */
    calls?: unknown
    /** Default `NovaMicro`. */
    model?: unknown
    /** Default 0, with `topK` 1: Nova's greedy decoding for tool use. */
    temperature?: unknown
    topK?: unknown
    /** Default 512. */
    maxTokens?: unknown
}

export type ConverseProbeDeps = { send?: (params: SendBedrockConverseParams) => ReturnType<typeof sendBedrockConverse> }

/** A call waits at most this long; calls go one after another inside the Lambda's 120 s. */
export const CONVERSE_PROBE_TIMEOUT_MS = 15_000
/** The most calls one event sends, so a batch fits the timeout. */
export const CONVERSE_PROBE_CALL_CAP = 6
const MAX_TOKENS_CAP = 2048

export type PreparedConverseProbe = { calls: ConverseProbeCall[]; model: NovaModel; temperature: number; topK: number; maxTokens: number }

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value)

const isCachePoint = (item: unknown): item is { cachePoint: true } => isRecord(item) && item.cachePoint === true && Object.keys(item).length === 1

/** Why a call's user turn can't be sent, or none: text first, and no cache point beside another. */
const contentProblems = (label: string, content: unknown): string[] => {
    if (!Array.isArray(content) || content.length === 0) {
        return [`call "${label}": content must be a non-empty list of strings and { "cachePoint": true } items`]
    }
    const bad = content.filter((item) => typeof item !== 'string' && !isCachePoint(item))
    if (bad.length > 0) {
        return [`call "${label}": content items must be strings or { "cachePoint": true }`]
    }
    return [
        ...(typeof content[0] === 'string' ? [] : [`call "${label}": content must start with text`]),
        ...(content.some((item, index) => index > 0 && isCachePoint(item) && isCachePoint(content[index - 1]))
            ? [`call "${label}": a cache point must follow text, not another cache point`]
            : []),
    ]
}

const isToolSpec = (value: unknown): value is ToolSpec => (
    isRecord(value) && typeof value.name === 'string' && typeof value.description === 'string' && isRecord(value.inputSchema)
)

const choiceProblems = (label: string, choice: unknown, names: string[]): string[] => {
    if (choice === undefined) {
        return []
    }
    if (names.length === 0) {
        return [`call "${label}": toolChoice needs tools`]
    }
    if (choice === 'auto' || choice === 'any') {
        return []
    }
    if (isRecord(choice) && typeof choice.tool === 'string' && Object.keys(choice).length === 1) {
        return names.includes(choice.tool) ? [] : [`call "${label}": toolChoice names "${choice.tool}", not one of its tools`]
    }
    return [`call "${label}": toolChoice must be "auto", "any" or { "tool": "<name>" }`]
}

const callProblems = (call: unknown, index: number): string[] => {
    if (!isRecord(call)) {
        return [`calls[${index}] must be an object`]
    }
    const label = typeof call.label === 'string' && call.label !== '' ? call.label : `#${index + 1}`
    const tools = call.tools ?? []
    if (!Array.isArray(tools) || !tools.every(isToolSpec)) {
        return [`call "${label}": tools must be a list of { name, description, inputSchema }`]
    }
    const names = tools.map(({ name }) => name)
    return [
        ...(typeof call.label === 'string' && call.label !== '' ? [] : [`calls[${index}] needs a label`]),
        ...contentProblems(label, call.content),
        ...tools.flatMap(toolSpecProblems),
        ...(names.some((name, at) => names.indexOf(name) !== at) ? [`call "${label}": a tool name is repeated`] : []),
        ...choiceProblems(label, call.toolChoice, names),
    ]
}

/** What a payload sends, or a refusal. Makes no call. */
export const prepareConverseProbe = (event: ConverseProbeEvent): PreparedConverseProbe | string => {
    const { calls, model = 'NovaMicro', temperature = 0, topK = 1, maxTokens = 512 } = event
    if (!Array.isArray(calls) || calls.length === 0 || calls.length > CONVERSE_PROBE_CALL_CAP) {
        return `calls must be a list of 1 to ${CONVERSE_PROBE_CALL_CAP} calls`
    }
    const problems = calls.flatMap(callProblems)
    if (problems.length > 0) {
        return problems.join('; ')
    }
    const labels = calls.map((call) => (call as ConverseProbeCall).label)
    if (labels.some((label, at) => labels.indexOf(label) !== at)) {
        return 'each call needs its own label'
    }
    if (!isNovaModel(model)) {
        return 'model must be a NovaModel (NovaMicro, Nova2Lite or NovaMicroInRegion)'
    }
    if (typeof temperature !== 'number' || temperature < 0 || temperature > 1) {
        return 'temperature must be a number from 0 to 1'
    }
    if (typeof topK !== 'number' || !Number.isInteger(topK) || topK < 1) {
        return 'topK must be an integer of at least 1'
    }
    if (typeof maxTokens !== 'number' || !Number.isInteger(maxTokens) || maxTokens < 1 || maxTokens > MAX_TOKENS_CAP) {
        return `maxTokens must be an integer from 1 to ${MAX_TOKENS_CAP}`
    }
    return { calls: calls as ConverseProbeCall[], model, temperature, topK, maxTokens }
}

/** A call's user turn as Converse blocks: each string a text block, each cache point Bedrock's default one. */
export const converseContent = (content: ConverseProbeItem[]): ContentBlock[] => content.map((item): ContentBlock => (
    typeof item === 'string' ? { text: item } : { cachePoint: { type: CachePointType.DEFAULT } }
))

const bedrockChoice = (choice: ConverseProbeChoice): ToolChoice => (
    choice === 'auto' ? { auto: {} } : choice === 'any' ? { any: {} } : { tool: { name: choice.tool } }
)

const bedrockTool = ({ name, description, inputSchema }: ToolSpec): Tool => ({
    toolSpec: { name, description, inputSchema: { json: inputSchema as ToolInputSchema.JsonMember['json'] } },
})

export async function handleConverseProbe(event: ConverseProbeEvent, deps: ConverseProbeDeps = {}) {
    const prepared = prepareConverseProbe(event)
    if (typeof prepared === 'string') {
        return calibrationJsonResponse(400, { error: prepared })
    }
    const { calls, model, temperature, topK, maxTokens } = prepared
    const send = deps.send ?? sendBedrockConverse
    const modelId = novaModelToBedrockModelId(model)
    const answers: Record<string, unknown>[] = []
    for (const { label, content, tools, toolChoice } of calls) {
        const started = Date.now()
        const sent = await send({
            modelId,
            maxTokens,
            temperature,
            topK,
            timeoutMs: CONVERSE_PROBE_TIMEOUT_MS,
            messages: [{ role: 'user', content: converseContent(content) }],
            ...(tools.length === 0 ? {} : {
                toolConfig: { tools: tools.map(bedrockTool), ...(toolChoice === undefined ? {} : { toolChoice: bedrockChoice(toolChoice) }) },
            }),
        })
        const ms = Date.now() - started
        if (!sent.success) {
            answers.push({ label, ms, error: sent.errorMessage })
            continue
        }
        const { response } = sent
        answers.push({
            label,
            ms,
            stopReason: response.stopReason ?? 'unknown',
            content: response.output?.message?.content ?? [],
            ...(response.usage === undefined ? {} : { usage: response.usage }),
            ...(response.metrics?.latencyMs === undefined ? {} : { latencyMs: response.metrics.latencyMs }),
        })
    }
    return calibrationJsonResponse(200, { model, modelId, temperature, topK, maxTokens, calls: answers })
}
