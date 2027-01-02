//
// The tool loop's round on Bedrock: one Converse call through `sendBedrockConverse`, with the loop's tools sent as `toolConfig`.
//

import type { Tool, ToolChoice, ToolInputSchema } from '@aws-sdk/client-bedrock-runtime'
import { sendBedrockConverse, type SendBedrockConverseParams } from './sendBedrockConverse'
import type { ToolLoopRound, ToolSpec } from './toolLoop'

/**
 * A round's settings: the shared core's, but the conversation and tools, which the loop gives each round. `toolChoice` absent leaves
 * the model's default (`auto` for Nova; `any` and `tool` turn Nova's chain of thought off). For Nova's greedy decoding, set
 * `temperature: 0` and `topK: 1`.
 */
export type BedrockToolLoopRoundConfig = Omit<SendBedrockConverseParams, 'messages' | 'toolConfig'> & { toolChoice?: ToolChoice }

const bedrockTool = ({ name, description, inputSchema }: ToolSpec): Tool => ({
    toolSpec: { name, description, inputSchema: { json: inputSchema as ToolInputSchema.JsonMember['json'] } },
})

/** A tool loop round that calls Bedrock with the given settings. A call's own `toolChoice` (a machine node's) is sent in place of the settings'. */
export const bedrockToolLoopRound = ({ toolChoice: configured, ...config }: BedrockToolLoopRoundConfig): ToolLoopRound => async ({ messages, tools, toolChoice: called }) => {
    const toolChoice = called ?? configured
    const sent = await sendBedrockConverse({
        ...config,
        messages,
        toolConfig: { tools: tools.map(bedrockTool), ...(toolChoice === undefined ? {} : { toolChoice }) },
    })
    if (!sent.success) {
        return { error: sent.errorMessage }
    }
    const { response } = sent
    return {
        content: response.output?.message?.content ?? [],
        stopReason: response.stopReason ?? 'unknown',
        ...(response.usage === undefined ? {} : { usage: response.usage }),
        ...(response.metrics?.latencyMs === undefined ? {} : { latencyMs: response.metrics.latencyMs }),
    }
}
