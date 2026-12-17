import { mkdtempSync, readdirSync, readFileSync, rmSync } from 'fs'
import { tmpdir } from 'os'
import { join } from 'path'
import type { ConverseTools, ConverseToolsCall } from '../../../llm/graph'
import { runGraph, type GraphRunSend } from '../../graphHarness/runGraph'
import { recordStore } from '../../graphHarness/store'
import { buildSceneFixture, sceneFixture } from '../../../dataSource/positions/ludicCache/sceneFixtures'
import { toolLoopScene, toolLoopPrompt } from '../../toolLoopProbe/handleToolLoopProbe'
import { TOOL_LOOP_FIXTURE, toolLoopCases } from '../../toolLoopProbe/toolLoopCases'
import { handleGraphRun } from '../handleGraphRun'
import { toolLoopSmokeCorpus } from './corpus'
import { movesTool, toolLoopSmokeTemplate } from './template'

// The tool-loop smoke study end to end, with a fake round: the local side runs the template through `GraphRun`, records what returns,
// and the trace rides in the response, never in the records (TL-6).

/** A fake Micro for TL-C4b: tries the refused move, reads the error, moves the cup to the teapot, and ends its turn. */
const fakeMicro = () => {
    const calls: ConverseToolsCall[] = []
    const converseTools: ConverseTools = async (call) => {
        calls.push(call)
        const made = call.messages.filter(({ role }) => role === 'assistant').length
        const moves = [{ thing: '[cup1]', to: '[table1]' }, { thing: 'cup1', to: 'teapot1' }]
        if (made < moves.length) {
            return { content: [{ toolUse: { toolUseId: `t${made}`, name: 'move', input: moves[made] } }], stopReason: 'tool_use' }
        }
        return { content: [{ text: 'The cup is on the teapot.' }], stopReason: 'end_turn' }
    }
    return { calls, converseTools }
}

const filesUnder = (dir: string): string[] => readdirSync(dir, { withFileTypes: true })
    .flatMap((entry) => (entry.isDirectory() ? filesUnder(join(dir, entry.name)) : [join(dir, entry.name)]))

describe('the tool-loop smoke study', () => {
    let root: string
    beforeEach(() => { root = mkdtempSync(join(tmpdir(), 'toolLoopSmoke-')) })
    afterEach(() => rmSync(root, { recursive: true, force: true }))

    const send = (converseTools: ConverseTools): GraphRunSend => async (payload) =>
        handleGraphRun(JSON.parse(JSON.stringify(payload)) as Record<string, unknown>, { converseTools, build: 'b1' })
    const run = (converseTools: ConverseTools) => runGraph({
        study: { root, corpus: toolLoopSmokeCorpus }, arm: 'base', template: 'toolLoopSmoke',
        request: { terminals: ['readMoves'], combinations: ['TL-C4b'] }, send: send(converseTools),
    })

    const teaTable = async () => {
        const fixture = sceneFixture(TOOL_LOOP_FIXTURE)
        return (await buildSceneFixture(fixture)).scene({ exits: fixture.exits }).scene
    }

    it('renders the scene it is passed into the probe\'s prompt, and starts its tools from that scene', async () => {
        const { node } = toolLoopSmokeTemplate.nodes.moves
        const inputs = { scene: await teaTable(), case: toolLoopCases['TL-C4b'] }
        expect(await node.render(inputs, node.config)).toBe(toolLoopPrompt((await toolLoopScene('explicit')).text, 'Take the cup off the saucer.'))
        expect(node.tools.initial(inputs, node.config)).toEqual({ scene: inputs.scene, refusals: toolLoopCases['TL-C4b'].refusals, moves: [] })
    })

    it('checks a move against the scene\'s handles and the refusals in its state, adding the moves it accepts, a refused one leaving it as it was', async () => {
        const state = { scene: await teaTable(), refusals: [{ thing: 'cup1', to: 'table1', reason: 'There is no room on [table1].' }], moves: [] }
        expect(await movesTool.handle(state, { thing: '[cup1]', to: '[table1]' })).toEqual({ error: 'There is no room on [table1].' })
        expect(await movesTool.handle(state, { thing: '[cup1]', to: '[teapot1]' })).toEqual({
            text: '[cup1] is now on [teapot1].', state: { ...state, moves: [{ thing: 'cup1', to: 'teapot1' }] },
        })
    })

    it('runs the case through the tool-loop node, counts its rounds, and returns the trace in the response but records none', async () => {
        const micro = fakeMicro()
        const report = await run(micro.converseTools)
        if ('refusals' in report) {
            throw new Error(report.refusals.join('; '))
        }
        const [response] = report.responses
        expect(response.calls).toBe(3)
        const moves = response.outcomes['TL-C4b'].find(({ key }) => key.node === 'moves') as { traces?: { trace: unknown[] }[]; output: unknown }
        expect(moves.traces?.[0].trace).toHaveLength(3)
        expect(moves.output).toMatchObject({ reply: 'The cup is on the teapot.', endState: { moves: [{ thing: 'cup1', to: 'teapot1' }] }, stop: 'endTurn', rounds: 3 })
        expect(response.outcomes['TL-C4b'].find(({ key }) => key.node === 'readMoves')).toMatchObject({ output: { moves: ['cup1→teapot1'], stop: 'endTurn', rounds: 3 } })
        expect(micro.calls[0]).toMatchObject({ model: 'NovaMicro', temperature: 0, topK: 1, tools: [{ name: 'move' }] })

        const recorded = [...recordStore(root).workingSet('base').values()]
        expect(recorded.map(({ key }) => key.node).sort()).toEqual(['moves', 'readMoves', 'scene'])
        expect(recorded.find(({ key }) => key.node === 'moves')?.output).toMatchObject({ value: { endState: { moves: [{ thing: 'cup1', to: 'teapot1' }] }, stop: 'endTurn' } })
        const written = filesUnder(root).map((file) => readFileSync(file, 'utf8'))
        expect(written.some((text) => text.includes('"traces"') || text.includes('"trace"') || text.includes('toolUseId'))).toBe(false)
    })

    it('reuses the recorded loop on a second run, with no round and no trace', async () => {
        await run(fakeMicro().converseTools)
        const again = fakeMicro()
        const report = await run(again.converseTools)
        if ('refusals' in report) {
            throw new Error(report.refusals.join('; '))
        }
        expect(again.calls).toHaveLength(0)
        const moves = report.responses[0].outcomes['TL-C4b'].find(({ key }) => key.node === 'moves')
        expect(moves).toMatchObject({ origin: 'reused' })
        expect(moves).not.toHaveProperty('traces')
    })
})
