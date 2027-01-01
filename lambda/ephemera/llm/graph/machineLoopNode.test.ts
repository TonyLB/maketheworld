import type { ContentBlock, Message } from '@aws-sdk/client-bedrock-runtime'
import { MachineNodeBlueprint, PromptMachine, userTurn, type MachineEndingBlueprint, type NodeArguments } from '../promptMachine'
import type { LoopTool } from '../toolLoop'
import { codeNode, toolLoopNode, type ConverseTools, type ConverseToolsCall, type OutputOf, type ToolLoopConfigBase, type ToolLoopOutput } from './nodes'
import { outcomeOf, runTemplate, type Candidate, type RunResult, type SlotOutcome } from './run'
import { slotId } from './slotsFor'
import { defineTemplate } from './template'

// A tool-loop node over a prompt machine, in a small template. The machine places a command's words on a shelf, one fresh call a word:
// `place` offers `place`; after a refused call, `retry` offers `place` and `skip`. It ends `placed` once every word is on the shelf,
// `unplaceable` after three replies, or never where the configuration says `endless`. Each call's render is a shared segment, a cache
// point, and the words still to place; the fake round places the first of them.

type Roles = { scene: readonly string[]; command: string; note: string }
type PlaceInputs = { scene: readonly string[]; command: string; note: string }
type ShelfInitial = { scene: readonly string[]; words: readonly string[] }
/** The tools' state: the scene, from the initial input, and what is on the shelf. */
type Shelf = { scene: readonly string[]; shelf: readonly string[] }
type Args = NodeArguments<ShelfInitial, Shelf>
type MachineConfig = ToolLoopConfigBase & { skipWording: string; endless?: boolean }

const config: MachineConfig = { model: 'NovaMicro', temperature: 0, maxTokens: 100, topK: 1, skipWording: 'Skip a word.' }

const placeTool: LoopTool<Shelf> = {
    spec: { name: 'place', description: 'Place a thing on the shelf.', inputSchema: { type: 'object', properties: { thing: { type: 'string' } }, required: ['thing'] } },
    handle: ({ scene, shelf }, { thing }) => (typeof thing === 'string' && scene.includes(thing)
        ? { text: `${thing} is on the shelf.`, state: { scene, shelf: [...shelf, thing] } }
        : { error: `There is no ${String(thing)} in the scene.` }),
}

const remaining = ({ initial, state }: Args): string[] => initial.words.filter((word) => !state.shelf.includes(word))

class PlaceBlueprint extends MachineNodeBlueprint<ShelfInitial, Shelf> {
    readonly id: string = 'place'
    readonly tools: readonly LoopTool<Shelf>[] = [placeTool]
    override readonly toolChoice = { any: {} }
    protected messages(node: Args): Message[] {
        return [userTurn(['RULES\n\n', `PLACE ${remaining(node).join(' ')}`])]
    }
}

class RetryBlueprint extends PlaceBlueprint {
    override readonly id = 'retry'
    override readonly tools: readonly LoopTool<Shelf>[]
    constructor(skipWording: string) {
        super()
        this.tools = [placeTool, { spec: { name: 'skip', description: skipWording, inputSchema: { type: 'object', properties: {} } }, handle: (state) => ({ text: 'skipped', state }) }]
    }
}

const ended = (ending: string): MachineEndingBlueprint<ShelfInitial, Shelf> => ({ id: ending, stop: () => ({ kind: 'ended', ending }) })

class ShelfMachine extends PromptMachine<ShelfInitial, Shelf> {
    protected readonly blueprints: readonly MachineNodeBlueprint<ShelfInitial, Shelf>[]
    protected readonly endings = [ended('placed'), ended('unplaceable')]
    constructor(private readonly settings: MachineConfig) {
        super()
        this.blueprints = [new PlaceBlueprint(), new RetryBlueprint(settings.skipWording)]
    }
    protected initialState({ scene }: ShelfInitial): Shelf {
        return { scene, shelf: [] }
    }
    protected choose(node: Args): string {
        if (this.settings.endless) {
            return 'place'
        }
        if (remaining(node).length === 0) {
            return 'placed'
        }
        if (node.history.length >= 3) {
            return 'unplaceable'
        }
        return node.history.some(({ results }) => results.some(({ answer }) => 'error' in answer)) ? 'retry' : 'place'
    }
}

const shelfNode = (version = 1, nodeConfig: MachineConfig = config) => toolLoopNode({
    config: nodeConfig,
    tools: {
        version,
        initial: ({ scene, command }: PlaceInputs): ShelfInitial => ({ scene, words: command.split(' ').filter((word) => word !== '') }),
        machine: (given: MachineConfig) => new ShelfMachine(given),
    },
})

const readShelf = codeNode({ version: 1, run: ({ placed }: { placed: ToolLoopOutput<undefined, Shelf> }) => ({ value: placed.endState.shelf.join(',') }) })

const templateOf = (place = shelfNode()) => defineTemplate<Roles>()({
    place: { node: place, inputs: { scene: { root: 'scene' }, command: { root: 'command' }, note: { root: 'note' } } },
    readShelf: { node: readShelf, inputs: { placed: { node: 'place' } } },
})

const combinations = {
    'T-1': { scene: ['cup', 'saucer'], command: 'cup saucer', note: 'first' },
    'T-2': { scene: ['cup'], command: 'spoon cup', note: 'second' },
    'T-3': { scene: ['cup'], command: '', note: 'nothing' },
}

const textOf = (content: ContentBlock[] | undefined): string => (content ?? []).map((block) => block.text ?? '').join('')

/** The fake round: places the first word still to place (or `cup`, where none is); counts its calls. */
const fakeRounds = () => {
    const calls: ConverseToolsCall[] = []
    const converseTools: ConverseTools = async (call) => {
        calls.push(call)
        const [first = 'cup'] = textOf(call.messages[0].content).split('PLACE ')[1].split(' ').filter((word) => word !== '')
        return {
            content: [{ toolUse: { toolUseId: `t${calls.length}`, name: 'place', input: { thing: first } } }],
            stopReason: 'tool_use',
            usage: { inputTokens: 10, outputTokens: 2, totalTokens: 12 },
        }
    }
    return { calls, converseTools }
}

type RunArgs = { candidates?: Record<string, Candidate>; dryRun?: boolean; combination?: keyof typeof combinations; scene?: readonly string[] }
const run = (options: RunArgs = {}, using: Parameters<typeof runTemplate>[0] = templateOf()) => {
    const rounds = fakeRounds()
    const combination = options.combination ?? 'T-1'
    const result = runTemplate(using, { terminals: ['readShelf'], combinations: [combination] }, {
        combinations: { [combination]: { ...combinations[combination], ...(options.scene === undefined ? {} : { scene: options.scene }) } },
        calibration: true,
        converseTools: rounds.converseTools,
        converse: async () => ({ error: 'no single calls in this template' }),
        now: () => 'now',
        ...(options.candidates === undefined ? {} : { candidates: options.candidates }),
        ...(options.dryRun === undefined ? {} : { dryRun: options.dryRun }),
    })
    return { rounds, result, combination }
}

const outcome = (result: RunResult, node: string, combination = 'T-1'): SlotOutcome =>
    outcomeOf(result as Extract<RunResult, { outcomes: unknown }>, combination, node) as SlotOutcome

const recorded = async (): Promise<Record<string, Candidate>> => {
    const done = outcome(await run().result, 'place')
    return { [slotId(done.key)]: { observedAt: 'then', output: (done as { output: unknown }).output } }
}

describe('a tool-loop node over a prompt machine', () => {
    it('types its output with the machine\'s state as its end state, and may name an ending (`OutputOf`)', () => {
        const output: OutputOf<ReturnType<typeof shelfNode>> = {
            reply: '', render: 'RULES', delivery: 'user', renderHash: 'h', form: undefined, model: 'NovaMicro', temperature: 0,
            endState: { scene: ['cup'], shelf: ['cup'] }, stop: 'ended', ending: 'placed', rounds: 1,
        }
        expect(output.endState.shelf).toEqual(['cup'])
    })

    it('drives the machine through `converseTools`: each call its node\'s own render, cache point and toolChoice; a reader reads the end state', async () => {
        const { rounds, result } = run()
        expect(outcome(await result, 'readShelf')).toMatchObject({ status: 'done', output: 'cup,saucer' })
        expect(rounds.calls).toHaveLength(2)
        expect(rounds.calls[0]).toMatchObject({ model: 'NovaMicro', temperature: 0, maxTokens: 100, topK: 1, toolChoice: { any: {} }, tools: [{ name: 'place' }] })
        expect(rounds.calls[0].messages).toEqual([{ role: 'user', content: [{ text: 'RULES\n\n' }, { cachePoint: { type: 'default' } }, { text: 'PLACE cup saucer' }] }])
        expect(textOf(rounds.calls[1].messages[0].content)).toBe('RULES\n\nPLACE saucer')
    })

    it('records how it ended, with the ending named, and carries each round\'s blueprint and render in the trace', async () => {
        const { result } = run({ combination: 'T-2' })
        const place = outcome(await result, 'place', 'T-2') as Extract<SlotOutcome, { status: 'done' }>
        expect(place.output).toEqual({
            reply: '', delivery: 'user', renderHash: expect.any(String), form: undefined, model: 'NovaMicro', temperature: 0,
            endState: { scene: ['cup'], shelf: [] }, stop: 'ended', ending: 'unplaceable', rounds: 3,
        })
        // The fake resends the refused word each time, so the machine's cap ends it.
        expect(place.traces?.[0].trace.map((round) => ('node' in round ? round.node : undefined))).toEqual([
            { blueprint: 'place', render: 'RULES\n\nPLACE spoon cup' },
            { blueprint: 'retry', render: 'RULES\n\nPLACE spoon cup' },
            { blueprint: 'retry', render: 'RULES\n\nPLACE spoon cup' },
        ])
    })

    it('renders as its first node: a dry run shows that call\'s text, and makes no call', async () => {
        const { rounds, result } = run({ dryRun: true })
        expect(outcome(await result, 'place')).toMatchObject({ status: 'stale', renders: [{ render: 'RULES\n\nPLACE cup saucer' }] })
        expect(rounds.calls).toHaveLength(0)
    })

    it('makes no call where the machine starts on an ending, its render empty', async () => {
        const { rounds, result } = run({ combination: 'T-3' })
        expect((outcome(await result, 'place', 'T-3') as { output: unknown }).output).toMatchObject({ stop: 'ended', ending: 'placed', rounds: 0, endState: { scene: ['cup'], shelf: [] } })
        expect(rounds.calls).toHaveLength(0)
    })

    it('reuses a recorded run whose render matches, and runs again where the version, any blueprint\'s specs, topK or the initial input changes', async () => {
        const candidates = await recorded()
        const reused = run({ candidates })
        expect(outcome(await reused.result, 'place')).toMatchObject({ origin: 'reused' })
        expect(reused.rounds.calls).toHaveLength(0)
        expect(outcome(await run({ candidates }, templateOf(shelfNode(2))).result, 'place')).toMatchObject({ origin: 'new' })
        // `skip` is offered only by `retry`, which T-1 never reaches: its wording is still part of what the hash covers.
        expect(outcome(await run({ candidates }, templateOf(shelfNode(1, { ...config, skipWording: 'Pass over a word.' }))).result, 'place')).toMatchObject({ origin: 'new' })
        expect(outcome(await run({ candidates }, templateOf(shelfNode(1, { ...config, topK: 2 }))).result, 'place')).toMatchObject({ origin: 'new' })
        expect(outcome(await run({ candidates, scene: ['cup', 'saucer', 'spoon'] }).result, 'place')).toMatchObject({ origin: 'new' })
    })

    it('refuses the slot at the hard cap, a machine\'s bug, keeping the trace', async () => {
        const { rounds, result } = run({}, templateOf(shelfNode(1, { ...config, endless: true })))
        const place = outcome(await result, 'place') as Extract<SlotOutcome, { status: 'refused' }>
        expect(place.problems).toEqual(['tool loop: hard cap 16 reached'])
        expect(rounds.calls).toHaveLength(16)
        expect(place.traces?.[0].trace).toHaveLength(16)
    })
})
