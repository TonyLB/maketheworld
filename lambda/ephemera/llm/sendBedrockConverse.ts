//
// The one Bedrock Runtime Converse call every Converse helper here goes through: it builds the request, applies the timeout, and maps
// errors, and it returns the raw response. `invokeBedrockConverseText` reads text out of it; the tool loop's Bedrock round reads tool
// calls out of it.
//

import {
    BedrockRuntimeClient,
    ConverseCommand,
    type ConverseCommandInput,
    type ConverseCommandOutput,
    type Message,
    type ToolConfiguration,
} from '@aws-sdk/client-bedrock-runtime'

export type NovaReasoningEffort = 'low' | 'medium' | 'high'

export type SendBedrockConverseParams = {
    modelId: string;
    messages: Message[];
    maxTokens: number;
    temperature: number;
    timeoutMs: number;
    client?: BedrockRuntimeClient;
    /** When true, sends model-specific extended-reasoning request fields (Amazon Nova today). Default false. */
    extendedThinking?: boolean;
    /** Used with `extendedThinking` for Nova only; defaults to `medium`. */
    reasoningEffort?: NovaReasoningEffort;
    /** System instructions, sent as Converse's `system: [{ text }]`. Absent, the request carries no `system` key. */
    system?: string;
    /** The tools the model may call, sent as Converse's `toolConfig`. Absent, the request carries no `toolConfig` key. */
    toolConfig?: ToolConfiguration;
    /**
     * Nova's top-k sampling, sent as `additionalModelRequestFields: { inferenceConfig: { topK } }` beside any extended-thinking fields.
     * Nova's tool-use guidance asks for greedy decoding: temperature 0 and `topK: 1`. Absent, no top-k is sent.
     */
    topK?: number;
}

export type SendBedrockConverseResult =
    | { success: true; response: ConverseCommandOutput }
    | { success: false; errorMessage: string }

let defaultClient: BedrockRuntimeClient | undefined

const getDefaultClient = (): BedrockRuntimeClient => {
    if (!defaultClient) {
        const region = process.env.AWS_REGION
        defaultClient = new BedrockRuntimeClient(region ? { region } : {})
    }
    return defaultClient
}

/** Heuristic: Amazon Nova model ids used with Converse (e.g. Coyote hypothesis). */
export function isAmazonNovaConverseModelId(modelId: string): boolean {
    const id = modelId.toLowerCase()
    return id.includes('amazon.nova') || id.includes('.nova-') || id.includes('nova-lite') || id.includes('nova-pro')
}

const novaExtendedThinkingRequestFields = (effort: NovaReasoningEffort): Record<string, unknown> => ({
    reasoningConfig: {
        type: 'enabled',
        maxReasoningEffort: effort,
    },
})

/** The model-specific request fields: extended thinking's and top-k's, merged; undefined when neither is asked for. */
const additionalModelRequestFields = (
    { extendedThinking, reasoningEffort, topK }: { extendedThinking: boolean; reasoningEffort: NovaReasoningEffort; topK?: number }
): Record<string, unknown> | undefined => {
    const fields = {
        ...(extendedThinking ? novaExtendedThinkingRequestFields(reasoningEffort) : {}),
        ...(topK === undefined ? {} : { inferenceConfig: { topK } }),
    }
    return Object.keys(fields).length === 0 ? undefined : fields
}

/**
 * Sends one Converse request with the given messages and settings, and returns Bedrock's response, or the reason there is none.
 * Uses the Lambda region when constructing a default client.
 */
export async function sendBedrockConverse(params: SendBedrockConverseParams): Promise<SendBedrockConverseResult> {
    const {
        modelId,
        messages,
        maxTokens,
        temperature,
        timeoutMs,
        client: clientOpt,
        extendedThinking = false,
        reasoningEffort = 'medium',
        system,
        toolConfig,
        topK,
    } = params

    if (extendedThinking && !isAmazonNovaConverseModelId(modelId)) {
        return {
            success: false,
            errorMessage: `extendedThinking is not supported for modelId "${modelId}" (only Amazon Nova Converse models in this build)`,
        }
    }

    const client = clientOpt ?? getDefaultClient()

    const input: ConverseCommandInput = {
        modelId,
        messages,
        inferenceConfig: {
            maxTokens,
            temperature,
        },
    }
    if (system !== undefined) {
        input.system = [{ text: system }]
    }
    if (toolConfig !== undefined) {
        input.toolConfig = toolConfig
    }
    const additional = additionalModelRequestFields({ extendedThinking, reasoningEffort, topK })
    if (additional !== undefined) {
        input.additionalModelRequestFields = additional as ConverseCommandInput['additionalModelRequestFields']
    }

    const abortController = new AbortController()
    const timeoutId = setTimeout(() => abortController.abort(), timeoutMs)
    try {
        const response = await client.send(new ConverseCommand(input), { abortSignal: abortController.signal })
        return { success: true, response }
    } catch (err) {
        const message = err instanceof Error ? err.message : String(err)
        const isTimeout = err instanceof Error && err.name === 'AbortError'
        return {
            success: false,
            errorMessage: isTimeout ? `Bedrock request timed out after ${timeoutMs}ms` : message,
        }
    } finally {
        clearTimeout(timeoutId)
    }
}
