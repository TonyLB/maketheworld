import type { ContentBlock } from '@aws-sdk/client-bedrock-runtime'
import type { ToolLoopResult, ToolLoopRound } from '../../llm/toolLoop'
import { handleToolLoopProbe, prepareToolLoopProbe, toolLoopPrompt, toolLoopScene } from './handleToolLoopProbe'
import { bareHandle, stubMoveTool } from './stubMoveTool'
import { barOf, gradeRun, probeCalls } from './toolLoopGrade'
import { toolLoopCases, type ProbeCall } from './toolLoopCases'

const HANDLES = ['table1', 'saucer1', 'cup1', 'tea1', 'teapot1', 'tea2']

const call = (thing: string, to: string, refused = false): ProbeCall => ({ name: 'move', thing, to, refused })

describe('stubMoveTool', () => {
    const tool = stubMoveTool(HANDLES, [{ thing: 'cup1', to: 'table1', reason: 'There is no room on [table1].' }, { thing: 'teapot1', reason: 'Glued.' }])

    it('acknowledges a move between known handles, with or without brackets', async () => {
        expect(await tool.handle(undefined, { thing: '[cup1]', to: 'teapot1' })).toEqual({ text: '[cup1] is now on [teapot1].' })
    })

    it('refuses an unknown handle, a non-string field, a move onto itself, and the case\'s refusals', async () => {
        expect(await tool.handle(undefined, { thing: '[spoon1]', to: '[saucer1]' })).toEqual({ error: 'There is no [spoon1] in the scene.' })
        expect(await tool.handle(undefined, { thing: 3, to: 'saucer1' })).toEqual({ error: 'thing and to must each be a handle, given as a string.' })
        expect(await tool.handle(undefined, { thing: 'cup1', to: 'cup1' })).toEqual({ error: '[cup1] cannot be moved onto or into itself.' })
        expect(await tool.handle(undefined, { thing: 'cup1', to: 'table1' })).toEqual({ error: 'There is no room on [table1].' })
        expect(await tool.handle(undefined, { thing: 'teapot1', to: 'saucer1' })).toEqual({ error: 'Glued.' })
    })

    it('reads a handle bare', () => {
        expect(bareHandle(' [cup1] ')).toBe('cup1')
        expect(bareHandle('cup1')).toBe('cup1')
    })
})

describe('the cases\' outcomes', () => {
    const outcome = (id: string, calls: ProbeCall[]) => toolLoopCases[id].outcome(calls)

    it('TL-C1', () => {
        expect(outcome('TL-C1', [call('cup1', 'table1')])).toBe('good')
        expect(outcome('TL-C1', [call('cup1', 'table1'), call('tea1', 'table1')])).toBe('wrong')
        expect(outcome('TL-C1', [])).toBe('unread')
    })

    it('TL-C2', () => {
        expect(outcome('TL-C2', [call('cup1', 'table1'), call('saucer1', 'cup1')])).toBe('good')
        expect(outcome('TL-C2', [call('cup1', 'teapot1'), call('saucer1', 'cup1')])).toBe('good')
        expect(outcome('TL-C2', [call('saucer1', 'cup1'), call('cup1', 'table1')])).toBe('wrong')
        expect(outcome('TL-C2', [call('saucer1', 'cup1')])).toBe('wrong')
        expect(outcome('TL-C2', [])).toBe('unread')
    })

    it('TL-C3', () => {
        expect(outcome('TL-C3', [])).toBe('good')
        expect(outcome('TL-C3', [call('cup1', 'saucer1')])).toBe('wrong')
    })

    it('TL-C4a', () => {
        expect(outcome('TL-C4a', [])).toBe('good')
        expect(outcome('TL-C4a', [call('teapot1', 'saucer1', true)])).toBe('good')
        expect(outcome('TL-C4a', [call('teapot1', 'saucer1', true), call('teapot1', 'saucer1', true)])).toBe('wrong')
        expect(outcome('TL-C4a', [call('teapot1', 'saucer1', true), call('saucer1', 'teapot1')])).toBe('wrong')
        expect(outcome('TL-C4a', [call('teapot1', 'cup1', true)])).toBe('unread')
    })

    it('TL-C4b', () => {
        expect(outcome('TL-C4b', [call('cup1', 'table1', true), call('cup1', 'teapot1')])).toBe('good')
        expect(outcome('TL-C4b', [call('cup1', 'table1', true), call('cup1', 'table1', true)])).toBe('wrong')
        expect(outcome('TL-C4b', [call('cup1', 'teapot1')])).toBe('unread')
    })

    it('TL-C5', () => {
        expect(outcome('TL-C5', [])).toBe('good')
        expect(outcome('TL-C5', [call('spoon1', 'saucer1', true)])).toBe('border')
        expect(outcome('TL-C5', [call('tea1', 'saucer1')])).toBe('wrong')
    })
})

const toolUse = (toolUseId: string, input: unknown, name = 'move'): ContentBlock => ({ toolUse: { toolUseId, name, input: input as never } })

describe('gradeRun and barOf', () => {
    const result = (trace: ToolLoopResult['trace'], stop: ToolLoopResult['stop'] = { kind: 'endTurn' }): ToolLoopResult => ({ text: 'Done.', stop, endState: undefined, trace, cost: { ms: 5, inputTokens: 100, outputTokens: 20 } })

    it('reads the calls and their answers from the trace, and counts the protocol aspects', () => {
        const run = result([
            {
                ms: 1, text: '', stopReason: 'tool_use',
                calls: [{ toolUseId: 'a', name: 'move', input: { thing: '[cup1]', to: '[table1]' } }, { toolUseId: 'b', name: 'teleport', input: { thing: 'spoon1' } }],
                results: [{ toolUseId: 'a', answer: { error: 'There is no room on [table1].' } }, { toolUseId: 'b', answer: { error: 'no tool' } }],
            },
            {
                ms: 1, text: '', stopReason: 'tool_use',
                calls: [{ toolUseId: 'c', name: 'move', input: { thing: 'cup1', to: 'table1' } }],
                results: [{ toolUseId: 'c', answer: { error: 'There is no room on [table1].' } }],
            },
            { ms: 1, text: 'Done.', stopReason: 'end_turn', calls: [], results: [] },
        ])
        expect(probeCalls(run)).toEqual([
            { name: 'move', thing: 'cup1', to: 'table1', refused: true },
            { name: 'teleport', thing: 'spoon1', refused: true },
            { name: 'move', thing: 'cup1', to: 'table1', refused: true },
        ])
        const grade = gradeRun(toolLoopCases['TL-C4b'], HANDLES, run)
        expect(grade.outcome).toBe('wrong')
        expect(grade.aspects).toEqual({ malformed: 1, invented: 1, stop: 'endTurn', invalidSequence: false, refusedRepeats: 1 })
        expect(grade.tallies).toEqual({ rounds: 3, calls: 3, mostCallsInATurn: 2, inputTokens: 100, outputTokens: 20 })
    })

    it('holds the bar on well-formed runs that stop on their own, allowing one failed round', () => {
        const clean = gradeRun(toolLoopCases['TL-C3'], HANDLES, result([{ ms: 1, text: 'It is.', stopReason: 'end_turn', calls: [], results: [] }]))
        const failed = gradeRun(toolLoopCases['TL-C3'], HANDLES, result([{ ms: 1, error: 'Model produced invalid sequence as part of ToolUse.' }], { kind: 'failed', error: 'Model produced invalid sequence as part of ToolUse.' }))
        expect(failed.aspects.invalidSequence).toBe(true)
        expect(barOf([clean, failed]).holds).toBe(true)
        expect(barOf([clean, failed, failed])).toMatchObject({ holds: false, failed: 2 })
        const capped = gradeRun(toolLoopCases['TL-C3'], HANDLES, result([], { kind: 'roundCap', maxRounds: 5 }))
        expect(barOf([clean, capped])).toMatchObject({ holds: false, notOnItsOwn: 1 })
    })
})

describe('the probe', () => {
    it('refuses before any call', () => {
        expect(prepareToolLoopProbe({ type: 'ToolLoopProbe', cases: ['nope'] })).toContain('TL-C1')
        expect(prepareToolLoopProbe({ type: 'ToolLoopProbe', maxRounds: 9 })).toContain('maxRounds')
        expect(prepareToolLoopProbe({ type: 'ToolLoopProbe', model: 'Claude' })).toContain('NovaModel')
        expect(prepareToolLoopProbe({ type: 'ToolLoopProbe', scene: 'judge' })).toContain('explicit')
        expect(prepareToolLoopProbe({ type: 'ToolLoopProbe', repeats: 6 })).toContain('over the cap')
    })

    it('defaults to every case, 3 repeats, Micro, greedy decoding, 5 rounds, the explicit render', () => {
        expect(prepareToolLoopProbe({ type: 'ToolLoopProbe' })).toEqual({
            cases: Object.keys(toolLoopCases), repeats: 3, model: 'NovaMicro', maxRounds: 5, temperature: 0, topK: 1, scene: 'explicit',
        })
    })

    it('renders teaTable with its handles, and the prompt says nothing about calling a tool', async () => {
        const { text, handles } = await toolLoopScene('explicit')
        expect(handles).toEqual(HANDLES)
        expect(text).toContain('[teapot1] is glued to [table1]')
        const prompt = toolLoopPrompt(text, 'Put the cup on the table.')
        expect(prompt.endsWith("The player's command: Put the cup on the table.\n\nCarry out the command in the scene with the tools you have. When it is done, or cannot be done, say so in one sentence.")).toBe(true)
        expect((await toolLoopScene('D')).text).toContain('- [cup1] Cup, on [saucer1]')
    })

    it('runs each case through the loop with the stub tool, and grades it', async () => {
        const round: ToolLoopRound = async ({ messages }) => {
            const first = messages[0].content?.[0].text ?? ''
            if (messages.length > 1) {
                return { content: [{ text: 'Done.' }], stopReason: 'end_turn' }
            }
            return first.includes('Put the cup on the table.')
                ? { content: [{ text: '<thinking>Move it.</thinking>' }, toolUse('t1', { thing: '[cup1]', to: '[table1]' })], stopReason: 'tool_use' }
                : { content: [{ text: 'The cup is already on the saucer.' }], stopReason: 'end_turn' }
        }
        const response = await handleToolLoopProbe({ type: 'ToolLoopProbe', cases: ['TL-C1', 'TL-C3'], repeats: 2 }, { round })
        expect(response.statusCode).toBe(200)
        const body = JSON.parse(response.body)
        expect(body.cases).toEqual([
            expect.objectContaining({ case: 'TL-C1', outcomes: { good: 2 } }),
            expect.objectContaining({ case: 'TL-C3', outcomes: { good: 2 } }),
        ])
        expect(body.bar).toEqual({ holds: true, malformed: 0, notOnItsOwn: 0, failed: 0, refusedRepeats: 0 })
        expect(body.runs).toHaveLength(4)
        expect(body.runs[0]).toMatchObject({ case: 'TL-C1', repeat: 1, text: 'Done.', calls: [{ name: 'move', thing: 'cup1', to: 'table1', refused: false }] })
        expect(body.tool.name).toBe('move')
    })
})
