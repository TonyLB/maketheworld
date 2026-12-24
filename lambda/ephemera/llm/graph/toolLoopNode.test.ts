import type { ContentBlock } from '@aws-sdk/client-bedrock-runtime'
import type { LoopTool } from '../toolLoop'
import { codeNode, list, listed, promptNode, toolLoopNode, type Converse, type ConverseTools, type ConverseToolsCall, type OutputOf, type ToolLoopOutput } from './nodes'
import { outcomeOf, runTemplate, type Candidate, type RunResult, type SlotOutcome } from './run'
import { slotId } from './slotsFor'
import { defineTemplate } from './template'

// A tool-loop prompt node in a small template: the node places things on a shelf with a `place` tool whose handler reads the scene from
// its starting state, an
// input the render does not show, and a reader downstream reads its end state. The fake round places the command's words one a round,
// then ends its turn.

type Roles = { scene: readonly string[]; command: string; note: string }
/** The tools' state: the scene, picked out of the inputs by `initial`, and what is on the shelf. */
type Shelf = { scene: readonly string[]; shelf: string[] }
type PlaceInputs = { scene: readonly string[]; command: string; note: string }

const config = { model: 'NovaMicro' as const, temperature: 0, maxTokens: 100, maxRounds: 4, topK: 1 }

const placeTool: LoopTool<Shelf> = {
    spec: {
        name: 'place',
        description: 'Place a thing on the shelf.',
        inputSchema: { type: 'object', properties: { thing: { type: 'string' } }, required: ['thing'] },
    },
    handle: ({ scene, shelf }, { thing }) => (typeof thing === 'string' && scene.includes(thing)
        ? { text: `${thing} is on the shelf.`, state: { scene, shelf: [...shelf, thing] } }
        : { error: `There is no ${String(thing)} in the scene.` }),
}

const placeNode = (version = 1) => toolLoopNode({
    config,
    render: ({ command }: PlaceInputs) => `PLACE ${command}`,
    tools: { version, initial: ({ scene }: PlaceInputs): Shelf => ({ scene, shelf: [] }), tools: [placeTool] },
})
const readShelf = codeNode({ version: 1, run: ({ placed }: { placed: ToolLoopOutput<undefined, Shelf> }) => ({ value: placed.endState.shelf.join(',') }) })

const templateOf = (place = placeNode()) => defineTemplate<Roles>()({
    place: { node: place, inputs: { scene: { root: 'scene' }, command: { root: 'command' }, note: { root: 'note' } } },
    readShelf: { node: readShelf, inputs: { placed: { node: 'place' } } },
})
const template = templateOf()

const combinations = {
    'T-1': { scene: ['cup', 'saucer'], command: 'cup saucer', note: 'first' },
    'T-2': { scene: ['cup'], command: 'spoon cup', note: 'second' },
}

const textOf = (content: ContentBlock[] | undefined): string => (content ?? []).map((block) => block.text ?? '').join('')

/** The fake round: places the command's words one a round, then ends its turn; counts its rounds. */
const fakeRounds = () => {
    const calls: ConverseToolsCall[] = []
    const converseTools: ConverseTools = async (call) => {
        calls.push(call)
        const words = textOf(call.messages[0].content).split(' ').slice(1)
        const made = call.messages.filter(({ role }) => role === 'assistant').length
        if (made < words.length) {
            return {
                content: [{ text: `placing ${words[made]}` }, { toolUse: { toolUseId: `t${made}`, name: 'place', input: { thing: words[made] } } }],
                stopReason: 'tool_use',
                usage: { inputTokens: 10, outputTokens: 2, totalTokens: 12 },
            }
        }
        return { content: [{ text: 'done' }], stopReason: 'end_turn', usage: { inputTokens: 10, outputTokens: 1, totalTokens: 11 } }
    }
    return { calls, converseTools }
}

type RunArgs = { candidates?: Record<string, Candidate>; dryRun?: boolean; maxCalls?: number; converse?: Converse; scene?: readonly string[]; note?: string; terminals?: string[] }
const run = (options: RunArgs = {}, using: Parameters<typeof runTemplate>[0] = template) => {
    const rounds = fakeRounds()
    const result = runTemplate(using, { terminals: options.terminals ?? ['readShelf'], combinations: ['T-1'] }, {
        combinations: { 'T-1': {
            ...combinations['T-1'], ...(options.scene === undefined ? {} : { scene: options.scene }), ...(options.note === undefined ? {} : { note: options.note }),
        } },
        calibration: true,
        converseTools: rounds.converseTools,
        converse: options.converse ?? (async () => ({ error: 'no single calls in this template' })),
        now: () => 'now',
        ...(options.candidates === undefined ? {} : { candidates: options.candidates }),
        ...(options.dryRun === undefined ? {} : { dryRun: options.dryRun }),
        ...(options.maxCalls === undefined ? {} : { maxCalls: options.maxCalls }),
    })
    return { rounds, result }
}

const outcome = (result: RunResult, node: string, combination = 'T-1'): SlotOutcome =>
    outcomeOf(result as Extract<RunResult, { outcomes: unknown }>, combination, node) as SlotOutcome

/** The `place` slot's recorded output from a first run, offered back as a candidate. */
const recorded = async (): Promise<Record<string, Candidate>> => {
    const { result } = run()
    const done = outcome(await result, 'place')
    return { [slotId(done.key)]: { observedAt: 'then', output: (done as { output: unknown }).output } }
}

describe('a tool-loop prompt node in a template', () => {
    it('types its output with the end state of its tools (`OutputOf`)', () => {
        const output: OutputOf<ReturnType<typeof placeNode>> = {
            reply: 'done', render: 'PLACE cup', delivery: 'user', renderHash: 'h', form: undefined, model: 'NovaMicro', temperature: 0,
            endState: { scene: ['cup'], shelf: ['cup'] }, stop: 'endTurn', rounds: 2,
        }
        expect(output.endState.shelf).toEqual(['cup'])
    })

    it('runs the loop through `converseTools` with the node\'s settings, and a reader downstream reads its end state', async () => {
        const { rounds, result } = run()
        expect(outcome(await result, 'readShelf')).toMatchObject({ status: 'done', output: 'cup,saucer' })
        expect(rounds.calls).toHaveLength(3)
        expect(rounds.calls[0]).toMatchObject({ model: 'NovaMicro', temperature: 0, maxTokens: 100, topK: 1, tools: [{ name: 'place' }] })
        expect(rounds.calls[0].messages).toEqual([{ role: 'user', content: [{ text: 'PLACE cup saucer' }] }])
    })

    it('records the reply raw, the end state, how it stopped and its rounds, with no render and no trace; its cost summed over the rounds', async () => {
        const { result } = run()
        const place = outcome(await result, 'place') as Extract<SlotOutcome, { status: 'done' }>
        expect(place.output).toEqual({
            reply: 'done', delivery: 'user', renderHash: expect.any(String), form: undefined, model: 'NovaMicro', temperature: 0,
            endState: { scene: ['cup', 'saucer'], shelf: ['cup', 'saucer'] }, stop: 'endTurn', rounds: 3,
        })
        expect(place).toMatchObject({ origin: 'new', cost: { inputTokens: 30, outputTokens: 5 } })
    })

    it('carries the trace on the slot\'s outcome, beside the output: each round\'s calls, answers and the state after each', async () => {
        const { result } = run()
        const place = outcome(await result, 'place') as Extract<SlotOutcome, { status: 'done' }>
        expect(place.traces).toHaveLength(1)
        expect(place.traces?.[0].trace).toMatchObject([
            { text: 'placing cup', calls: [{ name: 'place', input: { thing: 'cup' } }], results: [{ answer: { text: 'cup is on the shelf.' }, state: { shelf: ['cup'] } }] },
            { results: [{ state: { shelf: ['cup', 'saucer'] } }] },
            { text: 'done', stopReason: 'end_turn', results: [] },
        ])
        expect(outcome(await result, 'readShelf')).not.toHaveProperty('traces')
    })

    it('answers a handler\'s error to the model and goes on, the error in the trace and the state unchanged by it', async () => {
        const rounds = fakeRounds()
        const result = await runTemplate(template, { terminals: ['readShelf'], combinations: ['T-2'] }, {
            combinations, calibration: true, converseTools: rounds.converseTools, now: () => 'now',
        })
        const place = outcome(result, 'place', 'T-2') as Extract<SlotOutcome, { status: 'done' }>
        expect(place.traces?.[0].trace[0]).toMatchObject({ results: [{ answer: { error: 'There is no spoon in the scene.' } }] })
        expect(place.output).toMatchObject({ endState: { shelf: ['cup'] }, stop: 'endTurn' })
    })

    it('records a loop stopped at the round cap as an output, not a refusal', async () => {
        const capped = templateOf(toolLoopNode({ ...placeNode(), config: { ...config, maxRounds: 1 } }))
        const { result } = run({}, capped)
        expect((outcome(await result, 'place') as { output: unknown }).output).toMatchObject({ stop: 'roundCap', rounds: 1, endState: { shelf: ['cup'] } })
    })

    it('passes the tools\' `done` and `rank` to the loop: a loop its `done` stopped is recorded with stop done', async () => {
        const base = placeNode()
        const ranked: string[] = []
        const stopped = templateOf(toolLoopNode({
            ...base,
            tools: { ...base.tools, done: ({ shelf }: Shelf) => shelf.length >= 1, rank: ({ name }) => { ranked.push(name); return 0 } },
        }))
        const { rounds, result } = run({}, stopped)
        expect((outcome(await result, 'place') as { output: unknown }).output).toMatchObject({ stop: 'done', rounds: 1, endState: { shelf: ['cup'] } })
        expect(rounds.calls).toHaveLength(1)
        expect(ranked).toEqual(['place'])
    })

    it('refuses the slot where the loop refuses its settings, naming the problem', async () => {
        const refused = templateOf(toolLoopNode({ ...placeNode(), config: { ...config, maxRounds: 0 } }))
        const { rounds, result } = run({}, refused)
        expect(outcome(await result, 'place')).toMatchObject({ status: 'refused', problems: [expect.stringMatching(/^tool loop: .*maxRounds/)] })
        expect(rounds.calls).toHaveLength(0)
        expect(outcome(await result, 'readShelf')).toMatchObject({ status: 'blocked' })
    })
})

describe('a tool-loop node whose tools give a `result`', () => {
    /** The shelf alone, without the scene the handler reads. */
    const shelvedNode = () => toolLoopNode({ ...placeNode(), tools: { ...placeNode().tools, result: ({ shelf }: Shelf) => ({ shelved: shelf }) } })
    const readShelved = codeNode({ version: 1, run: ({ placed }: { placed: OutputOf<ReturnType<typeof shelvedNode>> }) => ({ value: placed.result.shelved.join(',') }) })
    const shelvedTemplate = defineTemplate<Roles>()({
        place: { node: shelvedNode(), inputs: { scene: { root: 'scene' }, command: { root: 'command' }, note: { root: 'note' } } },
        readShelf: { node: readShelved, inputs: { placed: { node: 'place' } } },
    })

    it('types its output with the result in place of the end state (`OutputOf`)', () => {
        const output: OutputOf<ReturnType<typeof shelvedNode>> = {
            reply: 'done', render: 'PLACE cup', delivery: 'user', renderHash: 'h', form: undefined, model: 'NovaMicro', temperature: 0,
            result: { shelved: ['cup'] }, stop: 'endTurn', rounds: 2,
        }
        // @ts-expect-error the end state is not in the output
        expect(output.endState).toBeUndefined()
        expect(output.result.shelved).toEqual(['cup'])
    })

    it('records the result and no end state, and a reader downstream reads it', async () => {
        const { result } = run({}, shelvedTemplate)
        const place = outcome(await result, 'place') as Extract<SlotOutcome, { status: 'done' }>
        expect(place.output).toEqual({
            reply: 'done', delivery: 'user', renderHash: expect.any(String), form: undefined, model: 'NovaMicro', temperature: 0,
            result: { shelved: ['cup', 'saucer'] }, stop: 'endTurn', rounds: 3,
        })
        expect(outcome(await result, 'readShelf')).toMatchObject({ status: 'done', output: 'cup,saucer' })
    })

    it('keeps the full states in the trace', async () => {
        const { result } = run({}, shelvedTemplate)
        const place = outcome(await result, 'place') as Extract<SlotOutcome, { status: 'done' }>
        expect(place.traces?.[0].trace[1]).toMatchObject({ results: [{ state: { scene: ['cup', 'saucer'], shelf: ['cup', 'saucer'] } }] })
    })

    it('leaves the render hash as it was without the result', async () => {
        const plain = outcome(await run().result, 'place') as { output: { renderHash: string } }
        const shelved = outcome(await run({}, shelvedTemplate).result, 'place') as { output: { renderHash: string } }
        expect(shelved.output.renderHash).toBe(plain.output.renderHash)
    })
})

describe('a tool-loop node whose tools its configuration gives', () => {
    type Worded = typeof config & { wording?: string }
    const wordedNode = toolLoopNode({
        config: config as Worded,
        render: ({ command }: PlaceInputs) => `PLACE ${command}`,
        tools: {
            version: 1,
            initial: ({ scene }: PlaceInputs): Shelf => ({ scene, shelf: [] }),
            tools: ({ wording }: Worded) => [wording === undefined ? placeTool : { ...placeTool, spec: { ...placeTool.spec, description: wording } }],
        },
    })
    const wordedTemplate = templateOf(wordedNode as unknown as ReturnType<typeof placeNode>)
    const configured = (wording: string) => ({ place: { base: { ...config, wording } } })
    const runWith = (options: RunArgs & { configurations?: Record<string, unknown> } = {}) => {
        const rounds = fakeRounds()
        const result = runTemplate(wordedTemplate, { terminals: ['readShelf'], combinations: ['T-1'] }, {
            combinations: { 'T-1': combinations['T-1'] },
            calibration: true,
            converseTools: rounds.converseTools,
            converse: async () => ({ error: 'no single calls in this template' }),
            now: () => 'now',
            ...(options.candidates === undefined ? {} : { candidates: options.candidates }),
            ...(options.configurations === undefined ? {} : { configurations: options.configurations as never }),
        })
        return { rounds, result }
    }

    it('renders as the fixed list does where its configuration gives the same tools', async () => {
        const fixed = outcome(await run().result, 'place') as { output: { renderHash: string } }
        const worded = outcome(await runWith().result, 'place') as { output: { renderHash: string } }
        expect(worded.output.renderHash).toBe(fixed.output.renderHash)
    })

    it('sends and hashes the specs its configuration gives, so a configured wording is a new prompt', async () => {
        const { rounds, result } = runWith({ candidates: await recorded(), configurations: configured('Put one thing on the shelf.') })
        expect(outcome(await result, 'place')).toMatchObject({ status: 'done', origin: 'new' })
        expect(rounds.calls[0].tools).toEqual([{ ...placeTool.spec, description: 'Put one thing on the shelf.' }])
    })
})

describe('a tool-loop node\'s reuse, dry run and call cap', () => {
    it('reuses a recorded loop whose render matches: no round, no trace, the output read downstream', async () => {
        const { rounds, result } = run({ candidates: await recorded() })
        const place = outcome(await result, 'place')
        expect(place).toMatchObject({ status: 'done', origin: 'reused', observedAt: 'then' })
        expect(place).not.toHaveProperty('traces')
        expect(rounds.calls).toHaveLength(0)
        expect(outcome(await result, 'readShelf')).toMatchObject({ output: 'cup,saucer' })
    })

    it('runs the loop again where the tools\' version, the round cap, topK or the starting state has changed, though the text has not', async () => {
        const candidates = await recorded()
        const bumped = run({ candidates }, templateOf(placeNode(2)))
        expect(outcome((await bumped.result), 'place')).toMatchObject({ origin: 'new' })
        const longer = run({ candidates }, templateOf(toolLoopNode({ ...placeNode(), config: { ...config, maxRounds: 5 } })))
        expect(outcome((await longer.result), 'place')).toMatchObject({ origin: 'new' })
        const wider = run({ candidates }, templateOf(toolLoopNode({ ...placeNode(), config: { ...config, topK: 2 } })))
        expect(outcome((await wider.result), 'place')).toMatchObject({ origin: 'new' })
        const otherScene = run({ candidates, scene: ['cup', 'saucer', 'spoon'] })
        expect(outcome((await otherScene.result), 'place')).toMatchObject({ origin: 'new' })
    })

    it('reuses the loop where only an input neither shown nor in the starting state has changed', async () => {
        const { rounds, result } = run({ candidates: await recorded(), note: 'changed' })
        expect(outcome(await result, 'place')).toMatchObject({ origin: 'reused' })
        expect(rounds.calls).toHaveLength(0)
    })

    it('makes no round in a dry run: a stale loop gives its render and blocks its reader', async () => {
        const { rounds, result } = run({ dryRun: true })
        expect(outcome(await result, 'place')).toMatchObject({ status: 'stale', renders: [{ render: 'PLACE cup saucer' }] })
        expect(outcome(await result, 'readShelf')).toMatchObject({ status: 'blocked' })
        expect(rounds.calls).toHaveLength(0)
    })

    it('counts each round against the run\'s call cap: a loop that passes it mid-way is refused, its trace kept', async () => {
        const { rounds, result } = run({ maxCalls: 2 })
        const place = outcome(await result, 'place') as Extract<SlotOutcome, { status: 'refused' }>
        expect(place.problems).toEqual(['model call: the run\'s call cap (2) is reached'])
        expect(rounds.calls).toHaveLength(2)
        expect(place.traces?.[0].trace).toHaveLength(3)
        expect(place.traces?.[0].trace[2]).toMatchObject({ error: 'the run\'s call cap (2) is reached' })
    })

    it('shares one budget between single calls and rounds', async () => {
        const first = promptNode({ config: { model: 'NovaMicro' as const, temperature: 0, maxTokens: 10 }, render: ({ command }: { command: string }) => command })
        const mixed = defineTemplate<Roles>()({
            first: { node: first, inputs: { command: { root: 'command' } } },
            place: { node: placeNode(), inputs: { scene: { root: 'scene' }, command: { root: 'command' }, note: { root: 'note' } } },
            readShelf: { node: readShelf, inputs: { placed: { node: 'place' } } },
        })
        const { rounds, result } = run({ maxCalls: 3, converse: async () => ({ reply: 'ok' }), terminals: ['first', 'readShelf'] }, mixed)
        expect(outcome(await result, 'first')).toMatchObject({ status: 'done' })
        expect(outcome(await result, 'place')).toMatchObject({ status: 'refused', problems: ['model call: the run\'s call cap (3) is reached'] })
        expect(rounds.calls).toHaveLength(2)
    })
})

describe('a tool-loop node over a list', () => {
    const things = codeNode({ version: 1, run: ({ command }: { command: string }) => ({ value: listed(command.split(','), (each) => ({ key: each })) }) })
    const placeEach = list(placeNode(), 'command')
    const listTemplate = defineTemplate<Roles>()({
        things: { node: things, inputs: { command: { root: 'command' } } },
        placeEach: { node: placeEach, inputs: { scene: { root: 'scene' }, command: { node: 'things' }, note: { root: 'note' } } },
    })

    it('runs a loop per element, each trace named by its element, each output recorded without its render', async () => {
        const rounds = fakeRounds()
        const result = await runTemplate(listTemplate, { terminals: ['placeEach'], combinations: ['T-1'] }, {
            combinations: { 'T-1': { scene: ['cup', 'saucer'], command: 'cup,saucer', note: 'first' } }, calibration: true, converseTools: rounds.converseTools, now: () => 'now',
        })
        const placed = outcome(result, 'placeEach') as Extract<SlotOutcome, { status: 'done' }>
        expect(placed.traces?.map(({ of }) => of)).toEqual([{ key: 'cup' }, { key: 'saucer' }])
        expect(placed.output).toMatchObject([{ of: { key: 'cup' }, value: { endState: { shelf: ['cup'] } } }, { of: { key: 'saucer' }, value: { endState: { shelf: ['saucer'] } } }])
        expect((placed.output as { value: object }[])[0].value).not.toHaveProperty('render')
    })
})
