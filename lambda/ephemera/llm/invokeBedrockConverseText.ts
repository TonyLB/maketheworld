//
// Bedrock Runtime Converse, text in and aggregated text out: a reader over `sendBedrockConverse`, which owns the request, the
// timeout and the error mapping.
//

import type { TokenUsage } from '@aws-sdk/client-bedrock-runtime'
import { sendBedrockConverse, type NovaReasoningEffort, type SendBedrockConverseParams } from './sendBedrockConverse'

export type { NovaReasoningEffort }

export type InvokeBedrockConverseTextSuccess = {
    success: true;
    body: string;
    reasoningContent?: string;
    usage?: TokenUsage
    /** Bedrock's own latency for the call (`metrics.latencyMs`), where the response gives it: the model's time, apart from the client's wait. */
    latencyMs?: number
}

export type InvokeBedrockConverseTextFailure = {
    success: false;
    errorMessage: string;
}

export type InvokeBedrockConverseTextResult =
    | InvokeBedrockConverseTextSuccess
    | InvokeBedrockConverseTextFailure

/** The text call's settings: the shared core's, without tools or top-k. */
export type InvokeBedrockConverseTextParams = Omit<SendBedrockConverseParams, 'toolConfig' | 'topK'>

function isRecord(v: unknown): v is Record<string, unknown> {
    return typeof v === 'object' && v !== null && !Array.isArray(v)
}

/** Nova-style Converse output block: `reasoningContent.reasoningText.text` */
function extractReasoningSnippetFromContentBlock(block: unknown): string {
    if (!isRecord(block)) return ''
    const rc = block.reasoningContent
    if (!isRecord(rc)) return ''
    const rt = rc.reasoningText
    if (!isRecord(rt)) return ''
    const t = rt.text
    return typeof t === 'string' ? t : ''
}

function extractBodyAndReasoningFromResponse(response: {
    output?: { message?: { content?: unknown[] } };
}): { body: string; reasoningContent?: string } {
    const content = response?.output?.message?.content
    if (!Array.isArray(content)) {
        return { body: '' }
    }

    const textParts: string[] = []
    const reasoningParts: string[] = []

    for (const block of content) {
        if (isRecord(block) && typeof block.text === 'string') {
            textParts.push(block.text)
        }
        const reasoningSnippet = extractReasoningSnippetFromContentBlock(block)
        if (reasoningSnippet.length > 0) {
            reasoningParts.push(reasoningSnippet)
        }
    }

    const body = textParts.join('')
    const reasoningJoined = reasoningParts.join('')
    return reasoningJoined.length > 0
        ? { body, reasoningContent: reasoningJoined }
        : { body }
}

/**
 * Invokes Bedrock Converse with the given messages and inference settings, and returns the reply's text (and reasoning, where the
 * model gave some). Uses the Lambda region when constructing a default client.
 */
export async function invokeBedrockConverseText(
    params: InvokeBedrockConverseTextParams
): Promise<InvokeBedrockConverseTextResult> {
    const sent = await sendBedrockConverse(params)
    if (!sent.success) {
        return sent
    }
    const { response } = sent
    const { body, reasoningContent } = extractBodyAndReasoningFromResponse(response)
    const success: InvokeBedrockConverseTextSuccess = {
        success: true,
        body,
        usage: response.usage,
    }
    if (reasoningContent !== undefined) {
        success.reasoningContent = reasoningContent
    }
    if (response.metrics?.latencyMs !== undefined) {
        success.latencyMs = response.metrics.latencyMs
    }
    return success
}
