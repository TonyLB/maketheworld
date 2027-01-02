import type { ContentBlock, Message } from '@aws-sdk/client-bedrock-runtime'
import {
    callText, MachineEnding, MachineNode, MachineNodeBlueprint, PromptMachine, RepliedNode, readReply, segmentsOfCall, userTurn,
    type MachineEndingBlueprint, type MachineReply, type NodeArguments,
} from './promptMachine'
import { runToolLoop, type LoopTool, type ToolLoopRound, type ToolLoopRoundCall, type ToolLoopRoundReply } from './toolLoop'

// A small machine: reach a target by adding numbers. `ask` offers `add`; after a refused call, `retry` offers `add` and `giveUp`. It
// ends `reached` at the target, `gaveUp` after a `giveUp`, and `capped` after three replies (unless built without a cap).

type Target = { target: number }
type Sum = number
type Args = NodeArguments<Target, Sum>

const addSpec = {
    name: 'add',
    description: 'Adds a whole number to the sum.',
    inputSchema: { type: 'object' as const, properties: { n: { type: 'number' } }, required: ['n'] },
}
const giveUpSpec = { name: 'giveUp', description: 'Stops trying.', inputSchema: { type: 'object' as const, properties: {} } }

const handled: number[] = []
const addTool: LoopTool<Sum> = {
    spec: addSpec,
    handle: (sum, { n }) => {
        handled.push(n as number)
        return typeof n === 'number' && n >= 0 ? { text: `the sum is ${sum + n}`, state: sum + n } : { error: `${String(n)} is not a whole number` }
    },
}
const giveUpTool: LoopTool<Sum> = { spec: giveUpSpec, handle: (sum) => ({ text: 'given up', state: sum }) }

class AskBlueprint extends MachineNodeBlueprint<Target, Sum> {
    readonly id: string = 'ask'
    readonly tools: readonly LoopTool<Sum>[] = [addTool]
    override readonly toolChoice = { any: {} }
    protected messages({ initial, state }: Args): Message[] {
        return [userTurn(['Add numbers to reach the target.\n\n', `Target ${initial.target}; the sum is ${state}.`])]
    }
}

class RetryBlueprint extends AskBlueprint {
    override readonly id = 'retry'
    override readonly tools = [addTool, giveUpTool]
}

const ended = (ending: string): MachineEndingBlueprint<Target, Sum> => ({ id: ending, stop: () => ({ kind: 'ended', ending }) })

class AddingMachine extends PromptMachine<Target, Sum> {
    protected readonly blueprints: readonly MachineNodeBlueprint<Target, Sum>[]
    protected readonly endings = [ended('reached'), ended('gaveUp'), ended('capped')]
    constructor(private readonly cap: number | undefined = 3, blueprints?: MachineNodeBlueprint<Target, Sum>[], private readonly named?: string) {
        super()
        this.blueprints = blueprints ?? [new AskBlueprint(), new RetryBlueprint()]
    }
    protected initialState(): Sum {
        return 0
    }
    protected choose({ initial, history, state }: Args): string {
        if (this.named !== undefined) {
            return this.named
        }
        if (state >= initial.target) {
            return 'reached'
        }
        if (history.some(({ reply }) => reply.calls.some(({ name }) => name === 'giveUp'))) {
            return 'gaveUp'
        }
        if (this.cap !== undefined && history.length >= this.cap) {
            return 'capped'
        }
        return history.some(({ results }) => results.some(({ answer }) => 'error' in answer)) ? 'retry' : 'ask'
    }
}

const toolUse = (toolUseId: string, input: unknown, name = 'add'): ContentBlock => ({ toolUse: { toolUseId, name, input: input as never } })
const machineReply = (...content: ContentBlock[]): MachineReply => readReply(content, 'tool_use').reply
const roundReply = (content: ContentBlock[], extra: Partial<ToolLoopRoundReply> = {}): ToolLoopRoundReply => ({ content, stopReason: 'tool_use', ...extra })

const started = (target: number, machine = new AddingMachine()): MachineNode<Target, Sum> => {
    const node = machine.start({ target })
    if (!(node instanceof MachineNode)) {
        throw new Error('expected a node to prompt from')
    }
    return node
}

beforeEach(() => {
    handled.length = 0
})

describe('a machine node and its two steps', () => {
    it('starts on the blueprint the chooser reads from the initial input, or on an ending', () => {
        expect(started(5).blueprint.id).toBe('ask')
        const done = new AddingMachine().start({ target: 0 })
        expect(done).toBeInstanceOf(MachineEnding)
        expect((done as MachineEnding<Target, Sum>).stop).toEqual({ kind: 'ended', ending: 'reached' })
    })

    it('renders its call: its messages, its blueprint\'s tools and toolChoice', async () => {
        const call = await started(5).render()
        expect(call).toEqual({
            messages: [{ role: 'user', content: [{ text: 'Add numbers to reach the target.\n\n' }, { cachePoint: { type: 'default' } }, { text: 'Target 5; the sum is 0.' }] }],
            tools: [addSpec],
            toolChoice: { any: {} },
        })
        expect(segmentsOfCall(call)).toEqual(['Add numbers to reach the target.\n\n', 'Target 5; the sum is 0.'])
        expect(callText(call)).toBe('Add numbers to reach the target.\n\nTarget 5; the sum is 0.')
    })

    it('takes a reply in: runs its calls in turn, each handler once, keeping the blueprint and history and leaving the node as it was', async () => {
        const node = started(5)
        const replied = await node.withReply(machineReply(toolUse('a', { n: 1 }), toolUse('b', { n: 2 })))
        expect(replied).toBeInstanceOf(RepliedNode)
        expect(handled).toEqual([1, 2])
        expect(replied.blueprint.id).toBe('ask')
        expect(replied.history).toEqual([])
        expect(replied.state).toBe(3)
        expect(replied.results).toEqual([{ toolUseId: 'a', answer: { text: 'the sum is 1' }, state: 1 }, { toolUseId: 'b', answer: { text: 'the sum is 3' }, state: 3 }])
        expect(node.state).toBe(0)
    })

    it('checks a call against the tools of the node that produced it', async () => {
        const replied = await started(5).withReply(machineReply(toolUse('g', {}, 'giveUp')))
        expect(replied.results).toEqual([{ toolUseId: 'g', answer: { error: 'There is no tool named "giveUp". The tools are: add.' } }])
    })

    it('advances: the reply joins the history as one group, and the chooser picks the next blueprint or an ending', async () => {
        const replied = await started(5).withReply(machineReply(toolUse('a', { n: -1 })))
        const next = replied.advance()
        expect(next).toBeInstanceOf(MachineNode)
        expect((next as MachineNode<Target, Sum>).blueprint.id).toBe('retry')
        expect(next.history).toHaveLength(1)
        expect(next.history[0].reply.calls).toEqual([{ toolUseId: 'a', name: 'add', input: { n: -1 } }])
        expect(replied.history).toEqual([])
        const reached = (await (next as MachineNode<Target, Sum>).withReply(machineReply(toolUse('b', { n: 5 })))).advance()
        expect(reached).toBeInstanceOf(MachineEnding)
        expect(reached.state).toBe(5)
    })

    it('offers each stage only its own steps', async () => {
        const replied = await started(5).withReply(machineReply(toolUse('a', { n: 1 })))
        // @ts-expect-error a replied node is never rendered
        expect(replied.render).toBeUndefined()
        const ending = new AddingMachine().start({ target: 0 }) as MachineEnding<Target, Sum>
        // @ts-expect-error an ending makes no call
        expect(ending.render).toBeUndefined()
        // @ts-expect-error an ending takes no reply
        expect(ending.withReply).toBeUndefined()
    })

    it('rebuilds a node from the initial input and the replies, the handlers run again, to the state the steps carried', async () => {
        const replies = [machineReply(toolUse('a', { n: -1 })), machineReply(toolUse('b', { n: 2 }))]
        const first = await started(5).withReply(replies[0])
        const carried = await (first.advance() as MachineNode<Target, Sum>).withReply(replies[1])
        const stepped = carried.advance() as MachineNode<Target, Sum>
        handled.length = 0
        const rebuilt = await new AddingMachine().rebuild({ target: 5 }, replies) as MachineNode<Target, Sum>
        expect(handled).toEqual([-1, 2])
        expect(rebuilt.blueprint.id).toBe(stepped.blueprint.id)
        expect(rebuilt.state).toBe(stepped.state)
        expect(rebuilt.history).toEqual(stepped.history)
    })

    it('throws where the chooser names no blueprint or ending, or a history runs past an ending', async () => {
        expect(() => new AddingMachine(3, undefined, 'nowhere').start({ target: 5 })).toThrow('the chooser named "nowhere", which is no blueprint or ending')
        await expect(new AddingMachine().rebuild({ target: 1 }, [machineReply(toolUse('a', { n: 1 })), machineReply(toolUse('b', { n: 1 }))]))
            .rejects.toThrow('the history continues past the ending "reached"')
    })

    it('gives every blueprint\'s specs for a render hash, and names the problems that refuse it', () => {
        expect(new AddingMachine().specs()).toEqual([
            { blueprint: 'ask', tools: [addSpec], toolChoice: { any: {} } },
            { blueprint: 'retry', tools: [addSpec, giveUpSpec], toolChoice: { any: {} } },
        ])
        const wide: LoopTool<Sum> = { spec: { ...giveUpSpec, inputSchema: { ...giveUpSpec.inputSchema, additionalProperties: false } as never }, handle: (sum) => ({ text: '', state: sum }) }
        class Wide extends RetryBlueprint { override readonly tools = [addTool, wide] }
        expect(new AddingMachine(3, [new AskBlueprint(), new Wide(), new Wide()]).settingsProblems()).toEqual([
            'tool "giveUp": the schema\'s top level holds keys Nova does not read (additionalProperties)',
            'blueprint ids repeat (retry)',
        ])
    })
})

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

describe('runToolLoop driving a machine', () => {
    it('renders, calls, takes in and advances until an ending, which it stops at with no model call', async () => {
        const { round, calls } = scripted(
            roundReply([toolUse('a', { n: -1 })], { usage: { inputTokens: 10, outputTokens: 4, totalTokens: 14 }, latencyMs: 300 }),
            roundReply([toolUse('b', { n: 5 })], { usage: { inputTokens: 12, outputTokens: 5, totalTokens: 17 }, latencyMs: 320 }),
        )
        const result = await runToolLoop({ machine: new AddingMachine(), initial: { target: 5 }, round })
        expect(calls).toHaveLength(2)
        expect(result.stop).toEqual({ kind: 'ended', ending: 'reached' })
        expect(result.endState).toBe(5)
        expect(calls[0].toolChoice).toEqual({ any: {} })
        expect(calls[0].messages[0].content).toContainEqual({ cachePoint: { type: 'default' } })
        expect(calls[1].tools).toEqual([addSpec, giveUpSpec])
        expect(result.trace.map((each) => ('node' in each ? each.node : undefined))).toEqual([
            { blueprint: 'ask', render: 'Add numbers to reach the target.\n\nTarget 5; the sum is 0.' },
            { blueprint: 'retry', render: 'Add numbers to reach the target.\n\nTarget 5; the sum is 0.' },
        ])
        expect(result.trace[0]).toMatchObject({ results: [{ toolUseId: 'a', answer: { error: '-1 is not a whole number' } }] })
        expect(result.cost).toMatchObject({ inputTokens: 22, outputTokens: 9, latencyMs: 620 })
    })

    it('makes no call for a machine that starts on an ending', async () => {
        const { round, calls } = scripted()
        const result = await runToolLoop({ machine: new AddingMachine(), initial: { target: 0 }, round })
        expect(calls).toHaveLength(0)
        expect(result).toMatchObject({ text: '', stop: { kind: 'ended', ending: 'reached' }, endState: 0, trace: [] })
    })

    it('stops at the hard cap where the chooser picks no ending', async () => {
        const { round, calls } = scripted(roundReply([toolUse('a', { n: 1 })]), roundReply([toolUse('b', { n: 1 })]))
        const result = await runToolLoop({ machine: new AddingMachine(undefined), initial: { target: 100 }, round, hardCap: 2 })
        expect(calls).toHaveLength(2)
        expect(result.stop).toEqual({ kind: 'hardCap', hardCap: 2 })
        expect(result.trace).toHaveLength(2)
        expect(result.endState).toBe(2)
    })

    it('ends on a failed round with the history and state as they were before it', async () => {
        const { round } = scripted(roundReply([toolUse('a', { n: 2 })]), { error: 'ModelErrorException' })
        const result = await runToolLoop({ machine: new AddingMachine(), initial: { target: 5 }, round })
        expect(result.stop).toEqual({ kind: 'failed', error: 'ModelErrorException' })
        expect(result.endState).toBe(2)
        expect(result.trace[1]).toMatchObject({ error: 'ModelErrorException' })
    })

    it('refuses before any call a blueprint\'s bad spec, or a bad hard cap', async () => {
        const { round, calls } = scripted()
        const wide: LoopTool<Sum> = { spec: { ...addSpec, inputSchema: { ...addSpec.inputSchema, additionalProperties: false } as never }, handle: (sum) => ({ text: '', state: sum }) }
        class Wide extends AskBlueprint { override readonly tools = [wide] }
        const result = await runToolLoop({ machine: new AddingMachine(3, [new Wide()]), initial: { target: 5 }, round, hardCap: 0 })
        expect(calls).toHaveLength(0)
        expect(result).toEqual({
            text: '',
            stop: {
                kind: 'refused',
                problems: ['tool "add": the schema\'s top level holds keys Nova does not read (additionalProperties)', 'hardCap must be a whole number of at least 1 (got 0)'],
            },
            endState: 0,
            trace: [],
            cost: { ms: 0 },
        })
    })
})
