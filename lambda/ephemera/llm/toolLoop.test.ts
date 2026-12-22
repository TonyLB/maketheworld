import type { ContentBlock, Message } from '@aws-sdk/client-bedrock-runtime'
import { renamedTool, runToolLoop, shownName, toolSpecProblems, type LoopTool, type ToolLoopRound, type ToolLoopRoundCall, type ToolLoopRoundReply } from './toolLoop'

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

type Moves = Record<string, unknown>[]

/** A move tool over a tiny world whose state is the moves made so far: each call a pure step from it. */
const moveTool = (): LoopTool<Moves> => ({
    spec: moveSpec,
    handle: (moves, input) => (
        input.thing === '[cup9]'
            ? { error: '[cup9] is not here' }
            : { text: `${input.thing} is now on ${input.to}`, state: [...moves, input] }
    ),
})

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
    it('answers the first turn\'s end with a reminder, once, and stops at the second', async () => {
        const { round, calls } = scripted(
            reply([{ text: 'All done.' }], 'end_turn'),
            reply([{ text: 'Still done.' }], 'end_turn'),
        )
        const result = await runToolLoop({ messages: start, tools: [moveTool()], initial: [], maxRounds: 4, round, remind: () => 'End with a tool.' })
        expect(result.stop).toEqual({ kind: 'endTurn' })
        expect(calls[1].messages).toEqual([...start, { role: 'assistant', content: [{ text: 'All done.' }] }, { role: 'user', content: [{ text: 'End with a tool.' }] }])
        expect(calls).toHaveLength(2)
    })

    it('sends no reminder where remind gives none, and counts a reminded round against the cap', async () => {
        const none = scripted(reply([{ text: 'Done.' }], 'end_turn'))
        expect((await runToolLoop({ messages: start, tools: [moveTool()], initial: [], maxRounds: 4, round: none.round, remind: () => undefined })).stop).toEqual({ kind: 'endTurn' })
        expect(none.calls).toHaveLength(1)
        const capped = scripted(reply([{ text: 'Done.' }], 'end_turn'))
        expect((await runToolLoop({ messages: start, tools: [moveTool()], initial: [], maxRounds: 1, round: capped.round, remind: () => 'End with a tool.' })).stop).toEqual({ kind: 'roundCap', maxRounds: 1 })
    })

    it('ends after one round when the model calls no tool', async () => {
        const { round, calls } = scripted(reply([{ text: 'Nothing to do.' }], 'end_turn', { usage: { inputTokens: 10, outputTokens: 3, totalTokens: 13 }, latencyMs: 200 }))
        const tool = moveTool()
        const result = await runToolLoop({ messages: start, tools: [tool], initial: [], maxRounds: 4, round })
        expect(result).toMatchObject({
            text: 'Nothing to do.',
            stop: { kind: 'endTurn' },
            trace: [{ text: 'Nothing to do.', stopReason: 'end_turn', calls: [], results: [] }],
            cost: { inputTokens: 10, outputTokens: 3, latencyMs: 200 },
        })
        expect(calls).toHaveLength(1)
        expect(result.endState).toEqual([])
    })

    it('answers one call, sends the result back, and ends; the messages each round sees are exact', async () => {
        const first = [{ text: '<thinking>Move the cup.</thinking>' }, toolUse('t1', { thing: '[cup1]', to: '[shelf1]' })]
        const { round, calls } = scripted(
            reply(first, 'tool_use', { usage: { inputTokens: 10, outputTokens: 5, totalTokens: 15 }, latencyMs: 100 }),
            reply([{ text: 'Done.' }], 'end_turn', { usage: { inputTokens: 30, outputTokens: 2, totalTokens: 32 }, latencyMs: 50 }),
        )
        const tool = moveTool()
        const result = await runToolLoop({ messages: start, tools: [tool], initial: [], maxRounds: 4, round })

        expect(result.stop).toEqual({ kind: 'endTurn' })
        expect(result.text).toBe('Done.')
        expect(result.cost).toMatchObject({ inputTokens: 40, outputTokens: 7, latencyMs: 150 })
        expect(result.endState).toEqual([{ thing: '[cup1]', to: '[shelf1]' }])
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
        const result = await runToolLoop({ messages: start, tools: [tool], initial: [], maxRounds: 4, round })
        expect(result.endState).toEqual([{ thing: '[saucer1]', to: '[table1]' }, { thing: '[cup1]', to: '[shelf1]' }])
        expect(calls[1].messages.slice(-1)).toEqual([{
            role: 'user',
            content: [
                { toolResult: { toolUseId: 'a', content: [{ text: '[saucer1] is now on [table1]' }] } },
                { toolResult: { toolUseId: 'b', content: [{ text: '[cup1] is now on [shelf1]' }] } },
            ],
        }])
    })

    it('runs a round\'s calls by rank, answering them in the order made, each result with the state its call left', async () => {
        // `check` reads the moves made so far: given first, ranked after `move`, it sees the move made in its round.
        const check: LoopTool<Moves> = {
            spec: { name: 'check', description: 'Counts the moves.', inputSchema: { type: 'object', properties: {} } },
            handle: (moves) => ({ text: `${moves.length} moves`, state: moves }),
        }
        const { round, calls } = scripted(
            reply([toolUse('c', {}, 'check'), toolUse('m', { thing: '[cup1]', to: '[shelf1]' })], 'tool_use'),
            reply([{ text: 'Done.' }], 'end_turn'),
        )
        const result = await runToolLoop({
            messages: start, tools: [moveTool(), check], initial: [], maxRounds: 4, round, rank: ({ name }) => (name === 'check' ? 1 : 0),
        })
        expect(calls[1].messages.slice(-1)).toEqual([{
            role: 'user',
            content: [
                { toolResult: { toolUseId: 'c', content: [{ text: '1 moves' }] } },
                { toolResult: { toolUseId: 'm', content: [{ text: '[cup1] is now on [shelf1]' }] } },
            ],
        }])
        expect(result.trace[0]).toMatchObject({ results: [{ toolUseId: 'c', state: [{ thing: '[cup1]', to: '[shelf1]' }] }, { toolUseId: 'm' }] })
        const unranked = scripted(
            reply([toolUse('c', {}, 'check'), toolUse('m', { thing: '[cup1]', to: '[shelf1]' })], 'tool_use'),
            reply([{ text: 'Done.' }], 'end_turn'),
        )
        await runToolLoop({ messages: start, tools: [moveTool(), check], initial: [], maxRounds: 4, round: unranked.round })
        expect(unranked.calls[1].messages.slice(-1)[0].content?.[0]).toEqual({ toolResult: { toolUseId: 'c', content: [{ text: '0 moves' }] } })
    })

    it('stops once done says the state needs no more, after the round is answered, with no further call', async () => {
        const { round, calls } = scripted(
            reply([toolUse('a', { thing: '[cup1]', to: '[shelf1]' })], 'tool_use'),
            reply([toolUse('b', { thing: '[saucer1]', to: '[shelf1]' })], 'tool_use'),
        )
        const result = await runToolLoop({ messages: start, tools: [moveTool()], initial: [], maxRounds: 4, round, done: (moves) => moves.length >= 1 })
        expect(result.stop).toEqual({ kind: 'done' })
        expect(calls).toHaveLength(1)
        expect(result.endState).toEqual([{ thing: '[cup1]', to: '[shelf1]' }])
        expect(result.trace).toHaveLength(1)
        expect(result.trace[0]).toMatchObject({ results: [{ toolUseId: 'a', answer: { text: '[cup1] is now on [shelf1]' } }] })
        const never = scripted(reply([toolUse('a', { thing: '[cup1]', to: '[shelf1]' })], 'tool_use'), reply([{ text: 'Done.' }], 'end_turn'))
        const going = await runToolLoop({ messages: start, tools: [moveTool()], initial: [], maxRounds: 4, round: never.round, done: () => false })
        expect(going.stop).toEqual({ kind: 'endTurn' })
        expect(never.calls).toHaveLength(2)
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
        const result = await runToolLoop({ messages: start, tools: [tool], initial: [], maxRounds: 4, round })
        expect(result.stop).toEqual({ kind: 'endTurn' })
        expect(calls[1].messages.slice(-1)[0].content).toEqual([{ toolResult: { toolUseId: 't1', content: [{ text: '[cup9] is not here' }], status: 'error' } }])
        expect(result.trace[0]).toMatchObject({ results: [{ toolUseId: 't1', answer: { error: '[cup9] is not here' } }] })
        expect(result.endState).toEqual([{ thing: '[cup1]', to: '[shelf1]' }])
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
        const result = await runToolLoop({ messages: start, tools: [tool], initial: [], maxRounds: 4, round })
        expect(result.endState).toEqual([])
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
        const result = await runToolLoop({ messages: start, tools: [tool], initial: [], maxRounds: 2, round })
        expect(result.stop).toEqual({ kind: 'roundCap', maxRounds: 2 })
        expect(calls).toHaveLength(2)
        expect(result.trace).toHaveLength(2)
        expect(result.endState).toHaveLength(2)
    })

    it('stops on a failed round, keeping the trace up to it and the last answered text', async () => {
        const { round } = scripted(
            reply([{ text: '<thinking>Move it.</thinking>' }, toolUse('t1', { thing: '[cup1]', to: '[shelf1]' })], 'tool_use', { usage: { inputTokens: 10, outputTokens: 5, totalTokens: 15 } }),
            { error: 'ModelErrorException: invalid sequence as part of ToolUse' },
        )
        const result = await runToolLoop({ messages: start, tools: [moveTool()], initial: [], maxRounds: 4, round })
        expect(result.stop).toEqual({ kind: 'failed', error: 'ModelErrorException: invalid sequence as part of ToolUse' })
        expect(result.text).toBe('<thinking>Move it.</thinking>')
        expect(result.trace).toHaveLength(2)
        expect(result.trace[1]).toMatchObject({ error: 'ModelErrorException: invalid sequence as part of ToolUse' })
        expect(result.cost).toMatchObject({ inputTokens: 10, outputTokens: 5 })
    })

    it('names any other stop reason, and runs no tool on it', async () => {
        const { round } = scripted(reply([{ text: 'Move the' }, toolUse('t1', { thing: '[cup1]', to: '[shelf1]' })], 'max_tokens'))
        const tool = moveTool()
        const result = await runToolLoop({ messages: start, tools: [tool], initial: [], maxRounds: 4, round })
        expect(result.stop).toEqual({ kind: 'otherStop', stopReason: 'max_tokens' })
        expect(result.endState).toEqual([])
    })

    it('fails, running no handler, when a tool-use reply holds a call it cannot answer or none', async () => {
        const tool = moveTool()
        const noId = scripted(reply([toolUse('t1', { thing: '[cup1]', to: '[shelf1]' }), { toolUse: { toolUseId: undefined, name: 'move', input: {} } }], 'tool_use'))
        const withoutId = await runToolLoop({ messages: start, tools: [tool], initial: [], maxRounds: 4, round: noId.round })
        expect(withoutId.stop).toEqual({ kind: 'failed', error: 'the reply holds 1 tool call(s) without a toolUseId, which cannot be answered' })
        expect(withoutId.endState).toEqual([])
        const none = scripted(reply([{ text: 'I will move it.' }], 'tool_use'))
        expect((await runToolLoop({ messages: start, tools: [tool], initial: [], maxRounds: 4, round: none.round })).stop).toEqual({
            kind: 'failed', error: 'the reply stopped for a tool call but holds none',
        })
    })

    it('keeps reasoning content apart from the text', async () => {
        const { round } = scripted(reply([{ reasoningContent: { reasoningText: { text: 'hmm' } } }, { text: 'Done.' }], 'end_turn'))
        const result = await runToolLoop({ messages: start, tools: [moveTool()], initial: [], maxRounds: 4, round })
        expect(result).toMatchObject({ text: 'Done.', reasoning: 'hmm' })
    })

    it('refuses before any call a schema outside Nova\'s subset, repeated tool names, or a bad round cap', async () => {
        const { round, calls } = scripted()
        const wide: LoopTool<Moves> = {
            spec: { ...moveSpec, name: 'wide', inputSchema: { ...moveSpec.inputSchema, additionalProperties: false } as never },
            handle: (moves) => ({ text: '', state: moves }),
        }
        const result = await runToolLoop({ messages: start, tools: [moveTool(), moveTool(), wide], initial: [], maxRounds: 0, round })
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
            endState: [],
            trace: [],
            cost: { ms: 0 },
        })
    })
})

describe('the tools\' state, owned by the loop', () => {
    it('threads the state through the calls in order, leaves it as it was on a refusal, and gives the state after each call in the trace', async () => {
        const { round } = scripted(
            reply([toolUse('a', { thing: '[cup1]', to: '[shelf1]' }), toolUse('b', { thing: '[cup9]', to: '[shelf1]' })], 'tool_use'),
            reply([toolUse('c', { thing: '[saucer1]', to: '[shelf1]' })], 'tool_use'),
            reply([{ text: 'Done.' }], 'end_turn'),
        )
        const before = [{ thing: '[pot1]', to: '[table1]' }]
        const result = await runToolLoop({ messages: start, tools: [moveTool()], initial: before, maxRounds: 4, round })
        expect(result.endState).toEqual([...before, { thing: '[cup1]', to: '[shelf1]' }, { thing: '[saucer1]', to: '[shelf1]' }])
        expect(before).toEqual([{ thing: '[pot1]', to: '[table1]' }])
        expect(result.trace[0]).toMatchObject({
            results: [
                { toolUseId: 'a', answer: { text: '[cup1] is now on [shelf1]' }, state: [...before, { thing: '[cup1]', to: '[shelf1]' }] },
                { toolUseId: 'b', answer: { error: '[cup9] is not here' } },
            ],
        })
        expect(result.trace[0]).not.toHaveProperty('results.1.state')
    })

    it('gives the initial state back where no call was made, or the loop was refused', async () => {
        const quiet = scripted(reply([{ text: 'Nothing to do.' }], 'end_turn'))
        expect((await runToolLoop({ messages: start, tools: [moveTool()], initial: [{ thing: 'x' }], maxRounds: 4, round: quiet.round })).endState).toEqual([{ thing: 'x' }])
        const refused = await runToolLoop({ messages: start, tools: [moveTool()], initial: [{ thing: 'x' }], maxRounds: 0, round: quiet.round })
        expect(refused.endState).toEqual([{ thing: 'x' }])
    })

    it('keeps the state when a stateless tool leaves it out', async () => {
        const tool: LoopTool = { spec: moveSpec, handle: () => ({ text: 'ok' }) }
        const { round } = scripted(reply([toolUse('t1', { thing: '[cup1]', to: '[shelf1]' })], 'tool_use'), reply([], 'end_turn'))
        const result = await runToolLoop({ messages: start, tools: [tool], maxRounds: 4, round })
        expect(result.endState).toBeUndefined()
        expect(result.trace[0]).toMatchObject({ results: [{ toolUseId: 't1', answer: { text: 'ok' } }] })
        expect(result.trace[0]).not.toHaveProperty('results.0.state')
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

describe('renamedTool', () => {
    const put: LoopTool<string[]> = {
        spec: {
            name: 'put',
            description: 'Puts a thing somewhere.',
            inputSchema: { type: 'object', properties: { thing: { type: 'string' }, to: { type: 'string' }, how: { type: 'string', enum: ['on', 'in'] } }, required: ['thing', 'to'] },
        },
        handle: (placed, input) => ({ text: 'ok', state: [...placed, JSON.stringify(input)] }),
    }

    it('shows the arguments under their new names, and gives the handler its input under the code names', async () => {
        const renamed = renamedTool(put, { to: 'destination', how: 'onOrIn' })
        expect(renamed.spec.inputSchema).toEqual({
            type: 'object',
            properties: { thing: { type: 'string' }, destination: { type: 'string' }, onOrIn: { type: 'string', enum: ['on', 'in'] } },
            required: ['thing', 'destination'],
        })
        expect(renamed.spec.name).toBe('put')
        expect(await renamed.handle([], { thing: 'cup1', destination: 'table1', onOrIn: 'on' })).toEqual({ text: 'ok', state: ['{"thing":"cup1","to":"table1","how":"on"}'] })
        expect(await renamed.handle([], { thing: 'cup1', to: 'table1' })).toEqual({ text: 'ok', state: ['{"thing":"cup1","to":"table1"}'] })
    })

    it('is the tool itself with no renaming, and refuses a map naming no argument or two arguments under one name', () => {
        expect(renamedTool(put, {})).toBe(put)
        expect(renamedTool(put, { to: 'to' })).toBe(put)
        expect(() => renamedTool(put, { where: 'place' })).toThrow('tool "put" has no argument where')
        expect(() => renamedTool(put, { to: 'thing' })).toThrow('tool "put" would show thing for two arguments')
    })

    it('names an argument for a tool\'s own messages', () => {
        expect(shownName({ how: 'onOrIn' })('how')).toBe('onOrIn')
        expect(shownName({ how: 'onOrIn' })('to')).toBe('to')
        expect(shownName({ 'changes.thing': 'item' })('changes.thing')).toBe('item')
        expect(shownName({})('changes.thing')).toBe('thing')
    })

    describe('inside an array\'s object items', () => {
        const change: LoopTool<unknown[]> = {
            spec: {
                name: 'change',
                description: 'Changes places.',
                inputSchema: {
                    type: 'object',
                    properties: {
                        changes: {
                            type: 'array',
                            description: 'The changes.',
                            items: { type: 'object', properties: { thing: { type: 'string' }, to: { type: 'string' } }, required: ['thing', 'to'] },
                        },
                        note: { type: 'string' },
                    },
                    required: ['changes', 'note'],
                },
            },
            handle: (seen, input) => ({ text: 'ok', state: [...seen, input] }),
        }

        it('shows the items\' arguments under their dotted paths\' names, and maps each element back for the handler', async () => {
            const renamed = renamedTool(change, { changes: 'edits', 'changes.to': 'newPlace' })
            expect(renamed.spec.inputSchema).toEqual({
                type: 'object',
                properties: {
                    edits: {
                        type: 'array',
                        description: 'The changes.',
                        items: { type: 'object', properties: { thing: { type: 'string' }, newPlace: { type: 'string' } }, required: ['thing', 'newPlace'] },
                    },
                    note: { type: 'string' },
                },
                required: ['edits', 'note'],
            })
            expect(await renamed.handle([], { edits: [{ thing: 'cup1', newPlace: 'table1' }, { thing: 'box1', newPlace: 'you', extra: 1 }, 'stray'], note: 'n' }))
                .toEqual({ text: 'ok', state: [{ changes: [{ thing: 'cup1', to: 'table1' }, { thing: 'box1', to: 'you', extra: 1 }, 'stray'], note: 'n' }] })
            expect(await renamed.handle([], { edits: 'not a list', note: 'n' })).toEqual({ text: 'ok', state: [{ changes: 'not a list', note: 'n' }] })
        })

        it('renames an item argument alone, and is the tool itself where every name is its code name', async () => {
            const renamed = renamedTool(change, { 'changes.thing': 'item' })
            expect((renamed.spec.inputSchema.properties.changes as { items: { required: string[] } }).items.required).toEqual(['item', 'to'])
            expect(await renamed.handle([], { changes: [{ item: 'cup1', to: 'you' }], note: 'n' })).toEqual({ text: 'ok', state: [{ changes: [{ thing: 'cup1', to: 'you' }], note: 'n' }] })
            expect(renamedTool(change, { 'changes.thing': 'thing', changes: 'changes' })).toBe(change)
        })

        it('refuses a path the schema lacks, and two arguments at one level under one name', () => {
            expect(() => renamedTool(change, { 'changes.where': 'place' })).toThrow('tool "change" has no argument changes.where')
            expect(() => renamedTool(change, { 'note.thing': 'x' })).toThrow('tool "change" has no argument note.thing')
            expect(() => renamedTool(change, { 'changes.to': 'thing' })).toThrow('tool "change" would show thing for two arguments')
            expect(renamedTool(change, { 'changes.thing': 'note' }).spec.name).toBe('change')
        })
    })
})
