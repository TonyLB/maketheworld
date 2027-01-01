import { CachePointType } from '@aws-sdk/client-bedrock-runtime'
import type { SendBedrockConverseParams } from '../../llm/sendBedrockConverse'
import { CONVERSE_PROBE_CALL_CAP, converseContent, handleConverseProbe, prepareConverseProbe } from './handleConverseProbe'

const move = { name: 'move', description: 'Moves a thing.', inputSchema: { type: 'object' as const, properties: { thing: { type: 'string' } } } }
const look = { name: 'look', description: 'Looks.', inputSchema: { type: 'object' as const, properties: {} } }

const call = (extra: Record<string, unknown> = {}) => ({ label: 'a', content: ['Rules.', { cachePoint: true }, 'Move the cup.'], tools: [move], ...extra })

const errorOf = (event: Record<string, unknown>) => prepareConverseProbe({ type: 'ConverseProbe', ...event })

describe('prepareConverseProbe', () => {
    it('takes a call with its defaults', () => {
        expect(errorOf({ calls: [call()] })).toEqual({ calls: [call()], model: 'NovaMicro', temperature: 0, topK: 1, maxTokens: 512 })
    })

    it('refuses no calls, too many, or two with one label', () => {
        expect(errorOf({ calls: [] })).toContain('1 to')
        expect(errorOf({ calls: Array.from({ length: CONVERSE_PROBE_CALL_CAP + 1 }, (_, i) => call({ label: `c${i}` })) })).toContain('1 to')
        expect(errorOf({ calls: [call(), call()] })).toBe('each call needs its own label')
    })

    it('refuses content that starts with a cache point, or doubles one', () => {
        expect(errorOf({ calls: [call({ content: [{ cachePoint: true }, 'x'] })] })).toContain('must start with text')
        expect(errorOf({ calls: [call({ content: ['x', { cachePoint: true }, { cachePoint: true }, 'y'] })] })).toContain('not another cache point')
        expect(errorOf({ calls: [call({ content: ['x', { cachePoint: false }] })] })).toContain('strings or')
    })

    it('refuses a toolChoice without tools, or naming a tool the call lacks', () => {
        expect(errorOf({ calls: [call({ tools: [], toolChoice: 'any' })] })).toContain('needs tools')
        expect(errorOf({ calls: [call({ toolChoice: { tool: 'look' } })] })).toContain('not one of its tools')
        expect(errorOf({ calls: [call({ toolChoice: 'sometimes' })] })).toContain('must be "auto"')
    })

    it('refuses a tool schema Nova does not read', () => {
        expect(errorOf({ calls: [call({ tools: [{ ...move, inputSchema: { type: 'string', properties: {} } }] })] })).toContain('"object"')
    })
})

describe('converseContent', () => {
    it('sends each string as text and each cache point as the default one', () => {
        expect(converseContent(['a', { cachePoint: true }, 'b'])).toEqual([{ text: 'a' }, { cachePoint: { type: CachePointType.DEFAULT } }, { text: 'b' }])
    })
})

describe('handleConverseProbe', () => {
    it('sends the calls in order, each its own user turn with its tools and choice, and answers with each reply and its usage', async () => {
        const sent: SendBedrockConverseParams[] = []
        const send = jest.fn(async (params: SendBedrockConverseParams) => {
            sent.push(params)
            return {
                success: true as const,
                response: {
                    stopReason: 'tool_use',
                    output: { message: { role: 'assistant' as const, content: [{ toolUse: { toolUseId: 't1', name: 'move', input: { thing: 'cup' } } }] } },
                    usage: { inputTokens: 10, outputTokens: 5, totalTokens: 15, cacheReadInputTokens: 1100 },
                    metrics: { latencyMs: 300 },
                    $metadata: {},
                },
            }
        })
        const response = await handleConverseProbe({
            type: 'ConverseProbe',
            calls: [call({ toolChoice: 'any' }), call({ label: 'b', tools: [move, look], toolChoice: { tool: 'look' } }), call({ label: 'c', tools: [] })],
        }, { send: send as never })
        expect(response.statusCode).toBe(200)
        expect(sent.map(({ toolConfig }) => toolConfig?.toolChoice)).toEqual([{ any: {} }, { tool: { name: 'look' } }, undefined])
        expect(sent[1].toolConfig?.tools?.map((tool) => tool.toolSpec?.name)).toEqual(['move', 'look'])
        expect('toolConfig' in sent[2]).toBe(false)
        expect(sent[0].messages).toEqual([{ role: 'user', content: converseContent(call().content as never) }])
        const body = JSON.parse(response.body)
        expect(body.calls.map(({ label }: { label: string }) => label)).toEqual(['a', 'b', 'c'])
        expect(body.calls[0]).toMatchObject({ stopReason: 'tool_use', usage: { cacheReadInputTokens: 1100 }, latencyMs: 300 })
    })

    it('answers a failed call with its error and goes on', async () => {
        const send = jest.fn()
            .mockResolvedValueOnce({ success: false, errorMessage: 'throttled' })
            .mockResolvedValueOnce({ success: true, response: { stopReason: 'end_turn', output: { message: { role: 'assistant', content: [] } }, $metadata: {} } })
        const response = await handleConverseProbe({ type: 'ConverseProbe', calls: [call(), call({ label: 'b' })] }, { send })
        const body = JSON.parse(response.body)
        expect(body.calls[0]).toMatchObject({ label: 'a', error: 'throttled' })
        expect(body.calls[1]).toMatchObject({ label: 'b', stopReason: 'end_turn' })
    })

    it('refuses a bad payload with a 400 before any call', async () => {
        const send = jest.fn()
        const response = await handleConverseProbe({ type: 'ConverseProbe', calls: 'none' }, { send })
        expect(response.statusCode).toBe(400)
        expect(send).not.toHaveBeenCalled()
    })
})
