import type { ContentBlock, Message } from '@aws-sdk/client-bedrock-runtime'
import { runToolLoop, toolSpecProblems, type LoopTool, type ToolLoopRound, type ToolLoopRoundCall, type ToolLoopRoundReply } from './toolLoop'

const start: Message[] = [{ role: 'user', content: [{ text: 'Put the cup on the shelf.' }] }]

const moveSpec = {
    name: 'move',
    description: 'Moves a thing to a place. Returns the new listing, or an error if either handle is not in the scene.',
    inputSchema: {
        type: 'object' as const,
        properties: { thing: { type: 'string' }, to: { type: 'string' } },
        required: ['thing', 'to'],
    },
}

/** A move tool over a tiny world, recording what it was asked to do. */
const moveTool = (): LoopTool & { moves: Record<string, unknown>[] } => {
    const moves: Record<string, unknown>[] = []
    return {
        moves,
        spec: moveSpec,
        handle: (input) => {
            if (input.thing === '[cup9]') {
                return { error: '[cup9] is not here' }
            }
            moves.push(input)
            return { text: `${input.thing} is now on ${input.to}` }
        },
    }
}

const toolUse = (toolUseId: string, input: unknown, name = 'move'): ContentBlock => ({ toolUse: { toolUseId, name, input: input as never } })
const reply = (content: ContentBlock[], stopReason: string, extra: Partial<ToolLoopRoundReply> = {}): ToolLoopRoundReply => ({ content, stopReason, ...extra })

/** A fake round giving the replies in order, recording a copy of each call. */
const scripted = (...replies: (ToolLoopRoundReply | { error: string })[]) => {
    const calls: ToolLoopRoundCall[] = []
    const round: ToolLoopRound = async (call) => {
        calls.push(structuredClone(call))
        const next = replies[calls.length - 1]
        if (next === undefined) {
            throw new Error('the fake round ran out of replies')
        }
        return next
    }
    return { round, calls }
}

describe('runToolLoop', () => {
    it('ends after one round when the model calls no tool', async () => {
        const { round, calls } = scripted(reply([{ text: 'Nothing to do.' }], 'end_turn', { usage: { inputTokens: 10, outputTokens: 3, totalTokens: 13 }, latencyMs: 200 }))
        const tool = moveTool()
        const result = await runToolLoop({ messages: start, tools: [tool], maxRounds: 4, round })
        expect(result).toMatchObject({
            text: 'Nothing to do.',
            stop: { kind: 'endTurn' },
            trace: [{ text: 'Nothing to do.', stopReason: 'end_turn', calls: [], results: [] }],
            cost: { inputTokens: 10, outputTokens: 3, latencyMs: 200 },
        })
        expect(calls).toHaveLength(1)
        expect(tool.moves).toEqual([])
    })

    it('answers one call, sends the result back, and ends; the messages each round sees are exact', async () => {
        const first = [{ text: '<thinking>Move the cup.</thinking>' }, toolUse('t1', { thing: '[cup1]', to: '[shelf1]' })]
        const { round, calls } = scripted(
            reply(first, 'tool_use', { usage: { inputTokens: 10, outputTokens: 5, totalTokens: 15 }, latencyMs: 100 }),
            reply([{ text: 'Done.' }], 'end_turn', { usage: { inputTokens: 30, outputTokens: 2, totalTokens: 32 }, latencyMs: 50 }),
        )
        const tool = moveTool()
        const result = await runToolLoop({ messages: start, tools: [tool], maxRounds: 4, round })

        expect(result.stop).toEqual({ kind: 'endTurn' })
        expect(result.text).toBe('Done.')
        expect(result.cost).toMatchObject({ inputTokens: 40, outputTokens: 7, latencyMs: 150 })
        expect(tool.moves).toEqual([{ thing: '[cup1]', to: '[shelf1]' }])
        expect(calls[0]).toEqual({ messages: start, tools: [moveSpec] })
        expect(calls[1]).toEqual({
            messages: [
                ...start,
                { role: 'assistant', content: first },
                { role: 'user', content: [{ toolResult: { toolUseId: 't1', content: [{ text: '[cup1] is now on [shelf1]' }] } }] },
            ],
            tools: [moveSpec],
        })
        expect(result.trace[0]).toMatchObject({
            text: '<thinking>Move the cup.</thinking>',
            stopReason: 'tool_use',
            calls: [{ toolUseId: 't1', name: 'move', input: { thing: '[cup1]', to: '[shelf1]' } }],
            results: [{ toolUseId: 't1', answer: { text: '[cup1] is now on [shelf1]' } }],
        })
    })

    it('answers two calls in one turn in order, in one user turn', async () => {
        const { round, calls } = scripted(
            reply([toolUse('a', { thing: '[saucer1]', to: '[table1]' }), toolUse('b', { thing: '[cup1]', to: '[shelf1]' })], 'tool_use'),
            reply([{ text: 'Done.' }], 'end_turn'),
        )
        const tool = moveTool()
        await runToolLoop({ messages: start, tools: [tool], maxRounds: 4, round })
        expect(tool.moves).toEqual([{ thing: '[saucer1]', to: '[table1]' }, { thing: '[cup1]', to: '[shelf1]' }])
        expect(calls[1].messages.slice(-1)).toEqual([{
            role: 'user',
            content: [
                { toolResult: { toolUseId: 'a', content: [{ text: '[saucer1] is now on [table1]' }] } },
                { toolResult: { toolUseId: 'b', content: [{ text: '[cup1] is now on [shelf1]' }] } },
            ],
        }])
    })

    it('sends a JSON answer as a json block', async () => {
        const tool: LoopTool = { spec: moveSpec, handle: () => ({ json: { listing: ['[cup1] on [shelf1]'] } }) }
        const { round, calls } = scripted(reply([toolUse('t1', { thing: '[cup1]', to: '[shelf1]' })], 'tool_use'), reply([], 'end_turn'))
        await runToolLoop({ messages: start, tools: [tool], maxRounds: 4, round })
        expect(calls[1].messages.slice(-1)[0].content).toEqual([{ toolResult: { toolUseId: 't1', content: [{ json: { listing: ['[cup1] on [shelf1]'] } }] } }])
    })

    it('answers a handler error with status error, and the loop goes on', async () => {
        const { round, calls } = scripted(
            reply([toolUse('t1', { thing: '[cup9]', to: '[shelf1]' })], 'tool_use'),
            reply([toolUse('t2', { thing: '[cup1]', to: '[shelf1]' })], 'tool_use'),
            reply([{ text: 'Done.' }], 'end_turn'),
        )
        const tool = moveTool()
        const result = await runToolLoop({ messages: start, tools: [tool], maxRounds: 4, round })
        expect(result.stop).toEqual({ kind: 'endTurn' })
        expect(calls[1].messages.slice(-1)[0].content).toEqual([{ toolResult: { toolUseId: 't1', content: [{ text: '[cup9] is not here' }], status: 'error' } }])
        expect(result.trace[0]).toMatchObject({ results: [{ toolUseId: 't1', answer: { error: '[cup9] is not here' } }] })
        expect(tool.moves).toEqual([{ thing: '[cup1]', to: '[shelf1]' }])
    })

    it('answers a handler that throws as an error', async () => {
        const tool: LoopTool = { spec: moveSpec, handle: () => { throw new Error('the shelf is gone') } }
        const { round } = scripted(reply([toolUse('t1', { thing: '[cup1]', to: '[shelf1]' })], 'tool_use'), reply([], 'end_turn'))
        const result = await runToolLoop({ messages: start, tools: [tool], maxRounds: 4, round })
        expect(result.trace[0]).toMatchObject({ results: [{ answer: { error: 'the shelf is gone' } }] })
        expect(result.stop).toEqual({ kind: 'endTurn' })
    })

    it('answers an unknown tool, a non-object input and a missing field without calling the handler', async () => {
        const { round } = scripted(
            reply([
                toolUse('a', { thing: '[cup1]' }, 'teleport'),
                toolUse('b', 'cup to shelf'),
                toolUse('c', { thing: '[cup1]' }),
            ], 'tool_use'),
            reply([], 'end_turn'),
        )
        const tool = moveTool()
        const result = await runToolLoop({ messages: start, tools: [tool], maxRounds: 4, round })
        expect(tool.moves).toEqual([])
        expect(result.trace[0]).toMatchObject({
            results: [
                { toolUseId: 'a', answer: { error: 'There is no tool named "teleport". The tools are: move.' } },
                { toolUseId: 'b', answer: { error: 'The input to "move" must be an object.' } },
                { toolUseId: 'c', answer: { error: 'The input to "move" is missing required field: to.' } },
            ],
        })
    })

    it('stops at the round cap, with the last round\'s calls answered', async () => {
        const { round, calls } = scripted(
            reply([toolUse('t1', { thing: '[cup1]', to: '[shelf1]' })], 'tool_use'),
            reply([toolUse('t2', { thing: '[cup1]', to: '[table1]' })], 'tool_use'),
        )
        const tool = moveTool()
        const result = await runToolLoop({ messages: start, tools: [tool], maxRounds: 2, round })
        expect(result.stop).toEqual({ kind: 'roundCap', maxRounds: 2 })
        expect(calls).toHaveLength(2)
        expect(result.trace).toHaveLength(2)
        expect(tool.moves).toHaveLength(2)
    })

    it('stops on a failed round, keeping the trace up to it and the last answered text', async () => {
        const { round } = scripted(
            reply([{ text: '<thinking>Move it.</thinking>' }, toolUse('t1', { thing: '[cup1]', to: '[shelf1]' })], 'tool_use', { usage: { inputTokens: 10, outputTokens: 5, totalTokens: 15 } }),
            { error: 'ModelErrorException: invalid sequence as part of ToolUse' },
        )
        const result = await runToolLoop({ messages: start, tools: [moveTool()], maxRounds: 4, round })
        expect(result.stop).toEqual({ kind: 'failed', error: 'ModelErrorException: invalid sequence as part of ToolUse' })
        expect(result.text).toBe('<thinking>Move it.</thinking>')
        expect(result.trace).toHaveLength(2)
        expect(result.trace[1]).toMatchObject({ error: 'ModelErrorException: invalid sequence as part of ToolUse' })
        expect(result.cost).toMatchObject({ inputTokens: 10, outputTokens: 5 })
    })

    it('names any other stop reason, and runs no tool on it', async () => {
        const { round } = scripted(reply([{ text: 'Move the' }, toolUse('t1', { thing: '[cup1]', to: '[shelf1]' })], 'max_tokens'))
        const tool = moveTool()
        const result = await runToolLoop({ messages: start, tools: [tool], maxRounds: 4, round })
        expect(result.stop).toEqual({ kind: 'otherStop', stopReason: 'max_tokens' })
        expect(tool.moves).toEqual([])
    })

    it('fails, running no handler, when a tool-use reply holds a call it cannot answer or none', async () => {
        const tool = moveTool()
        const noId = scripted(reply([toolUse('t1', { thing: '[cup1]', to: '[shelf1]' }), { toolUse: { toolUseId: undefined, name: 'move', input: {} } }], 'tool_use'))
        expect((await runToolLoop({ messages: start, tools: [tool], maxRounds: 4, round: noId.round })).stop).toEqual({
            kind: 'failed', error: 'the reply holds 1 tool call(s) without a toolUseId, which cannot be answered',
        })
        const none = scripted(reply([{ text: 'I will move it.' }], 'tool_use'))
        expect((await runToolLoop({ messages: start, tools: [tool], maxRounds: 4, round: none.round })).stop).toEqual({
            kind: 'failed', error: 'the reply stopped for a tool call but holds none',
        })
        expect(tool.moves).toEqual([])
    })

    it('keeps reasoning content apart from the text', async () => {
        const { round } = scripted(reply([{ reasoningContent: { reasoningText: { text: 'hmm' } } }, { text: 'Done.' }], 'end_turn'))
        const result = await runToolLoop({ messages: start, tools: [moveTool()], maxRounds: 4, round })
        expect(result).toMatchObject({ text: 'Done.', reasoning: 'hmm' })
    })

    it('refuses before any call a schema outside Nova\'s subset, repeated tool names, or a bad round cap', async () => {
        const { round, calls } = scripted()
        const wide: LoopTool = {
            spec: { ...moveSpec, name: 'wide', inputSchema: { ...moveSpec.inputSchema, additionalProperties: false } as never },
            handle: () => ({ text: '' }),
        }
        const result = await runToolLoop({ messages: start, tools: [moveTool(), moveTool(), wide], maxRounds: 0, round })
        expect(calls).toHaveLength(0)
        expect(result).toEqual({
            text: '',
            stop: {
                kind: 'refused',
                problems: [
                    'maxRounds must be a whole number of at least 1 (got 0)',
                    'tool "wide": the schema\'s top level holds keys Nova does not read (additionalProperties)',
                    'tool names repeat (move)',
                ],
            },
            trace: [],
            cost: { ms: 0 },
        })
    })
})

describe('toolSpecProblems', () => {
    it('accepts the subset and names each departure from it', () => {
        expect(toolSpecProblems(moveSpec)).toEqual([])
        expect(toolSpecProblems({ ...moveSpec, inputSchema: { type: 'array', $schema: 'x' } as never })).toEqual([
            'tool "move": the schema\'s top-level type must be "object"',
            'tool "move": the schema has no properties object',
            'tool "move": the schema\'s top level holds keys Nova does not read ($schema)',
        ])
    })
})
