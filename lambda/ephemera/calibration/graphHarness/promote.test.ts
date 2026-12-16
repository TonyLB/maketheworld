import { mkdtempSync, rmSync } from 'fs'
import { tmpdir } from 'os'
import { join } from 'path'
import { codeNode, defineTemplate, list, listed, promptNode, slotsFor, type Converse, type PromptOutput } from '../../llm/graph'
import { handleGraphRun } from '../graphRun/handleGraphRun'
import { slotsContext } from './context'
import { promote } from './promote'
import type { Corpus } from './records'
import { runGraph, type GraphRunSend } from './runGraph'
import { recordStore } from './store'

// A list template: parts started in code, a list prompt over them, and its list reader.
const base = { model: 'NovaMicro' as const, temperature: 0.1, maxTokens: 50 }
const parts = codeNode({
    version: 3,
    run: ({ parts: given }: { parts: unknown }) => (Array.isArray(given) ? { value: listed(given as string[], (part) => ({ part })) } : { problems: ['the parts are not a list'] }),
})
const judge = list(promptNode({ config: base, render: ({ part }: { part: string }) => `JUDGE ${part}` }), 'part')
const readJudge = list(codeNode({ version: 2, run: ({ payload }: { payload: PromptOutput }) => ({ value: payload.reply }) }), 'payload')
const templates = {
    list: defineTemplate<{ parts: unknown }>()({
        parts: { node: parts, inputs: { parts: { root: 'parts' } } },
        judge: { node: judge, inputs: { part: { node: 'parts' } } },
        readJudge: { node: readJudge, inputs: { payload: { node: 'judge' } } },
    }),
}
const corpus: Corpus = {
    elements: { two: { id: 'two', kind: 'parts', version: 'v1', content: ['vessel', 'place'] }, broken: { id: 'broken', kind: 'parts', version: 'v1', content: 'BAD' } },
    combinations: { 'L-1': { id: 'L-1', roles: { parts: 'two' } }, 'L-3': { id: 'L-3', roles: { parts: 'broken' } } },
}

describe('promotion: a reviewed result made a golden or a named input', () => {
    let root: string
    beforeEach(() => { root = mkdtempSync(join(tmpdir(), 'graphPromote-')) })
    afterEach(() => rmSync(root, { recursive: true, force: true }))

    const converse: Converse = async ({ prompt }) => ({ reply: `${prompt.replace('JUDGE ', '')}: yes` })
    const send: GraphRunSend = async (payload) => handleGraphRun(JSON.parse(JSON.stringify(payload)) as Record<string, unknown>, { converse, build: 'b1', templates })
    const study = () => ({ root, corpus })
    const recorded = async () => {
        const report = await runGraph({ study: study(), arm: 'base', template: 'list', request: { terminals: ['readJudge'], combinations: ['L-1', 'L-3'] }, send, templates })
        if ('refusals' in report) {
            throw new Error(report.refusals.join('; '))
        }
    }
    const args = (overrides: Partial<Parameters<typeof promote>[0]> = {}): Parameters<typeof promote>[0] => ({
        study: study(), arm: 'base', template: 'list', request: { terminals: [], combinations: ['L-1'] }, node: 'readJudge', templates, ...overrides,
    })

    it('writes the entry as the next golden version, with where it came from, its code version and the list it was written over', async () => {
        await recorded()
        const result = promote(args({ note: 'reviewed 2026-12-12' }))
        if ('refusals' in result) {
            throw new Error(result.refusals.join('; '))
        }
        const entry = [...recordStore(root).workingSet('base').values()].find(({ key }) => key.node === 'readJudge' && key.combination === 'L-1')
        expect(result.promoted[0].written).toEqual({
            node: 'readJudge',
            combination: 'L-1',
            version: 1,
            output: [{ of: { part: 'vessel' }, value: 'vessel: yes' }, { of: { part: 'place' }, value: 'place: yes' }],
            contract: { codeVersion: 2 },
            over: { port: 'payload', source: { node: 'judge', shape: { part: { node: 'parts', shape: { parts: { root: 'parts' } } } } }, goldenVersions: {} },
            from: { slot: entry?.key, observedAt: entry?.observedAt },
            note: 'reviewed 2026-12-12',
        })
        const again = promote(args())
        expect('refusals' in again ? [] : again.promoted.map(({ written }) => (written as { version: number }).version)).toEqual([2])
    })

    it('records `over` so the pairing check finds it paired with the list it was written over, and unpaired with another', async () => {
        await recorded()
        promote(args())
        promote(args({ node: 'parts' }))
        const store = recordStore(root)
        const context = slotsContext({ corpus, pins: store.pinIndex(), config: {} })
        const paired = slotsFor(templates.list, { terminals: ['readJudge'], combinations: ['L-1'], pins: { readJudge: { golden: 'readJudge' } } }, context)
        expect('refusals' in paired ? paired.refusals : paired.unpaired).toEqual([])
        // Pinning a golden list into readJudge's own upstream would hand it another list than the one it was written over: reported.
        const crossed = slotsFor(templates.list, { terminals: ['judge'], combinations: ['L-1'], pins: { readJudge: { golden: 'readJudge' }, parts: { golden: 'parts' } } }, context)
        expect('refusals' in crossed ? crossed.refusals : crossed.unpaired.map(({ node }) => node)).toEqual(['readJudge'])
    })

    it('keeps an entry as a named input, with no claim that it is right', async () => {
        await recorded()
        const result = promote(args({ named: 'twoYes' }))
        expect('refusals' in result ? result.refusals : result.promoted[0].written).toMatchObject({ node: 'readJudge', combination: 'L-1', name: 'twoYes', contract: { codeVersion: 2 } })
        expect(recordStore(root).readNamed('readJudge', 'L-1', 'twoYes')).toBeDefined()
        expect(recordStore(root).currentGolden('readJudge', 'L-1')).toBeUndefined()
    })

    it('refuses a refused entry and a missing one, writing nothing', async () => {
        await recorded()
        expect(promote(args({ node: 'parts', request: { terminals: [], combinations: ['L-3'] } }))).toEqual({ refusals: ['parts in L-3 refused (the parts are not a list): a refusal is not promoted'] })
        expect(promote(args({ request: { terminals: [], combinations: ['L-1', 'L-3'] } }))).toEqual({ refusals: ['readJudge in L-3 has no entry: run it first'] })
        expect(recordStore(root).pinIndex().goldens).toEqual([])
    })
})
