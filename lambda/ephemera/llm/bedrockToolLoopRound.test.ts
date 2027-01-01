import type { BedrockRuntimeClient, Message } from '@aws-sdk/client-bedrock-runtime'
import { bedrockToolLoopRound } from './bedrockToolLoopRound'
import { sendBedrockConverse } from './sendBedrockConverse'

const messages: Message[] = [{ role: 'user', content: [{ text: 'ping' }] }]
const spec = {
    name: 'move',
    description: 'Moves a thing.',
    inputSchema: { type: 'object' as const, properties: { thing: { type: 'string' } }, required: ['thing'] },
}
const config = { modelId: 'us.amazon.nova-micro-v1:0', maxTokens: 512, temperature: 0, timeoutMs: 5000 }
const sentInput = (send: jest.Mock) => (send.mock.calls[0][0] as { input: Record<string, unknown> }).input

describe('sendBedrockConverse', () => {
    it('sends toolConfig, and top-k beside extended thinking in the model-specific fields', async () => {
        const send = jest.fn().mockResolvedValue({ output: { message: { content: [] } } })
        const client = { send } as unknown as BedrockRuntimeClient
        const toolConfig = { tools: [{ toolSpec: { name: 'move', inputSchema: { json: {} } } }] }
        await sendBedrockConverse({ ...config, messages, client, toolConfig, topK: 1, extendedThinking: true, reasoningEffort: 'low' })
        expect(sentInput(send)).toMatchObject({
            toolConfig,
            additionalModelRequestFields: { reasoningConfig: { type: 'enabled', maxReasoningEffort: 'low' }, inferenceConfig: { topK: 1 } },
        })
    })

    it('sends neither key when neither is asked for', async () => {
        const send = jest.fn().mockResolvedValue({ output: { message: { content: [] } } })
        await sendBedrockConverse({ ...config, messages, client: { send } as unknown as BedrockRuntimeClient })
        expect('toolConfig' in sentInput(send)).toBe(false)
        expect('additionalModelRequestFields' in sentInput(send)).toBe(false)
    })
})

describe('bedrockToolLoopRound', () => {
    it('sends the tools as toolConfig, with toolChoice where set, and reads the reply', async () => {
        const content = [{ text: '<thinking>x</thinking>' }, { toolUse: { toolUseId: 't1', name: 'move', input: { thing: '[cup1]' } } }]
        const send = jest.fn().mockResolvedValue({
            output: { message: { role: 'assistant', content } },
            stopReason: 'tool_use',
            usage: { inputTokens: 5, outputTokens: 7, totalTokens: 12 },
            metrics: { latencyMs: 300 },
        })
        const round = bedrockToolLoopRound({ ...config, topK: 1, toolChoice: { auto: {} }, client: { send } as unknown as BedrockRuntimeClient })
        const result = await round({ messages, tools: [spec] })
        expect(result).toEqual({ content, stopReason: 'tool_use', usage: { inputTokens: 5, outputTokens: 7, totalTokens: 12 }, latencyMs: 300 })
        expect(sentInput(send)).toMatchObject({
            modelId: 'us.amazon.nova-micro-v1:0',
            messages,
            inferenceConfig: { maxTokens: 512, temperature: 0 },
            toolConfig: { tools: [{ toolSpec: { name: 'move', description: 'Moves a thing.', inputSchema: { json: spec.inputSchema } } }], toolChoice: { auto: {} } },
            additionalModelRequestFields: { inferenceConfig: { topK: 1 } },
        })
    })

    it('sends a call\'s own toolChoice in place of the settings\'', async () => {
        const send = jest.fn().mockResolvedValue({ output: { message: { content: [] } }, stopReason: 'tool_use' })
        const round = bedrockToolLoopRound({ ...config, toolChoice: { auto: {} }, client: { send } as unknown as BedrockRuntimeClient })
        await round({ messages, tools: [spec], toolChoice: { any: {} } })
        expect((sentInput(send).toolConfig as Record<string, unknown>).toolChoice).toEqual({ any: {} })
    })

    it('leaves toolChoice out when not set', async () => {
        const send = jest.fn().mockResolvedValue({ output: { message: { content: [] } }, stopReason: 'end_turn' })
        await bedrockToolLoopRound({ ...config, client: { send } as unknown as BedrockRuntimeClient })({ messages, tools: [spec] })
        expect('toolChoice' in (sentInput(send).toolConfig as Record<string, unknown>)).toBe(false)
    })

    it('gives a failed call as an error', async () => {
        const send = jest.fn().mockRejectedValue(Object.assign(new Error('Model produced invalid sequence as part of ToolUse.'), { name: 'ModelErrorException' }))
        const result = await bedrockToolLoopRound({ ...config, client: { send } as unknown as BedrockRuntimeClient })({ messages, tools: [spec] })
        expect(result).toEqual({ error: 'Model produced invalid sequence as part of ToolUse.' })
    })
})
