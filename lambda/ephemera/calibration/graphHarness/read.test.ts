import { mkdtempSync, rmSync, unlinkSync } from 'fs'
import { tmpdir } from 'os'
import { join } from 'path'
import type { Converse } from '../../llm/graph'
import { handleGraphRun } from '../graphRun/handleGraphRun'
import { smokeCorpus } from '../graphRun/smoke/corpus'
import { compareMarkdown, ledgerMarkdown, previewMarkdown, previewRenders, shapesMarkdown, shapesOfNode, tallyNode } from './read'
import type { Corpus, RunMeasurement, SampleCell, SampleMeasurement, Verdict } from './records'
import { runGraph, type GraphRunSend } from './runGraph'
import { recordStore } from './store'

const measurement = (id: string, takenAt: string, verdicts: Verdict[], overrides: Partial<RunMeasurement> = {}): RunMeasurement => ({
    id, arm: 'base', takenAt, kind: 'run', request: { terminals: ['readEcho'] }, combinations: ['S-1', 'S-2'], build: 'b1', graded: {}, unfilled: {}, verdicts,
    totals: { 'node:readEcho': { right: verdicts.filter(({ outcome }) => outcome === 'right').length, wrong: 0, ungraded: 0, refused: 0, of: verdicts.length } },
    ...overrides,
})
const tally = (right: number, of: number) => ({ right, wrong: of - right, ungraded: 0, refused: 0, of })
const sampled = (id: string, takenAt: string, cells: SampleCell[], perSample: number[], overrides: Partial<SampleMeasurement> = {}): SampleMeasurement => ({
    id, arm: 'base', takenAt, kind: 'sample', samples: perSample.length, extent: 'node', request: { terminals: ['readEcho'] }, combinations: ['S-1', 'S-2'], build: 'b1',
    totals: { 'node:readEcho': tally(perSample.reduce((sum, right) => sum + right, 0), perSample.length * cells.length) },
    perSample: perSample.map((right) => ({ 'node:readEcho': tally(right, cells.length) })),
    cells,
    ...overrides,
})
const cell = (combination: string, outcomes: SampleCell['outcomes'], of: number): SampleCell => ({ combination, expectation: `${combination}:readEcho`, version: 'v1', outcomes, of })
const verdict = (combination: string, outcome: Verdict['outcome'], version = 'v1'): Verdict => ({ combination, expectation: `${combination}:readEcho`, version, outcome })

describe('the ledger', () => {
    it('lists an arm\'s measurements oldest first, with their totals and keeps', () => {
        const markdown = ledgerMarkdown([
            measurement('m2', '2026-12-12T11:00:00Z', [verdict('S-1', 'right')], { label: 'draft 2', keep: { reason: 'high-water' } }),
            sampled('m1', '2026-12-12T10:00:00Z', [cell('S-1', { right: 2, wrong: 1 }, 3), cell('S-2', { right: 3 }, 3)], [2, 1, 2]),
        ])
        expect(markdown.split('\n')).toEqual([
            '| id | label | taken | kind | build | totals | keep |',
            '| --- | --- | --- | --- | --- | --- | --- |',
            '| m1 |  | 2026-12-12T10:00:00Z | sample ×3 (node) | b1 | node:readEcho 5/6 (2, 1, 2 /2) |  |',
            '| m2 | draft 2 | 2026-12-12T11:00:00Z | run | b1 | node:readEcho 1/1 | high-water |',
        ])
    })
})

describe('the per-cell comparison', () => {
    it('shows only the cells that moved, marks another expectation version, and sets the totals side by side', () => {
        const markdown = compareMarkdown([
            measurement('m1', 't1', [verdict('S-1', 'right'), verdict('S-2', 'wrong'), verdict('S-3', 'right')], { label: 'before' }),
            measurement('m2', 't2', [verdict('S-1', 'right'), verdict('S-2', 'right', 'v2')], { label: 'after' }),
        ])
        expect(markdown.split('\n')).toEqual([
            '| combination | expectation | before | after |',
            '| --- | --- | --- | --- |',
            '| S-2 | S-2:readEcho | wrong | right (@v2) |',
            '| S-3 | S-3:readEcho | right | — |',
            '',
            '| total | before | after |',
            '| --- | --- | --- |',
            '| node:readEcho | 2/3 | 2/2 |',
        ])
    })

    it('reads a sample\'s cell by its counts, or its outcome alone where every sample agreed, and says so where nothing moved', () => {
        const sample = sampled('s', 't', [cell('S-1', { right: 4, refused: 2 }, 6), cell('S-2', { right: 6 }, 6)], [2, 2, 2, 1, 1, 2], { label: 'pbp33' })
        expect(compareMarkdown([sample, sample]).split('\n')[0]).toBe('No cell moved.')
        expect(compareMarkdown([measurement('m', 't', [verdict('S-1', 'right'), verdict('S-2', 'right')], { label: 'pbp32' }), sample]).split('\n')).toEqual([
            '| combination | expectation | pbp32 | pbp33 (×6) |',
            '| --- | --- | --- | --- |',
            '| S-1 | S-1:readEcho | right | right 4, refused 2 /6 |',
            '',
            '| total | pbp32 | pbp33 (×6) |',
            '| --- | --- | --- |',
            '| node:readEcho | 2/2 | 10/12 |',
        ])
    })
})

describe('over a recorded working set', () => {
    let root: string
    beforeEach(() => { root = mkdtempSync(join(tmpdir(), 'graphRead-')) })
    afterEach(() => rmSync(root, { recursive: true, force: true }))

    const send = (replies: Record<string, string>): GraphRunSend => {
        const converse: Converse = async ({ prompt }) => ({ reply: replies[/"(.*)"/.exec(prompt)?.[1] ?? ''] ?? '' })
        return async (payload) => handleGraphRun(JSON.parse(JSON.stringify(payload)) as Record<string, unknown>, { converse, build: 'b1' })
    }
    const record = async (replies: Record<string, string>) => {
        const report = await runGraph({ study: { root, corpus: smokeCorpus }, arm: 'base', template: 'smoke', request: { terminals: ['readEcho'], combinations: ['S-1', 'S-2'] }, send: send(replies) })
        if ('refusals' in report) {
            throw new Error(report.refusals.join('; '))
        }
    }

    it('tallies a node\'s outputs across combinations, and its refusals by problem, most frequent first', async () => {
        await record({ apple: 'APPLE', pear: '  ' })
        expect(tallyNode(recordStore(root).workingSet('base').values(), 'readEcho')).toEqual([
            { value: 'APPLE', count: 1, combinations: ['S-1'] },
            { value: 'refused: the reply is empty', count: 1, combinations: ['S-2'] },
        ])
        expect(tallyNode(recordStore(root).workingSet('base').values(), 'echo', 'model')).toEqual([{ value: 'NovaMicro', count: 2, combinations: ['S-1', 'S-2'] }])
    })

    it('reads a node\'s whole shape through the upstream entries\' records, each distinct shape once, naming an upstream it cannot follow', async () => {
        await record({ apple: 'APPLE', pear: 'PEAR' })
        const store = recordStore(root)
        const shapes = shapesOfNode(store.workingSet('base'), 'readEcho')
        expect(shapes).toEqual([{ shape: expect.stringMatching(/^[0-9a-f]{16}$/), readable: 'payload <- echo (word)', combinations: ['S-1', 'S-2'], unresolved: [] }])
        expect(shapesMarkdown('readEcho', shapes)).toContain(`### readEcho ${shapes[0].shape} (2: S-1, S-2)`)
        const echo = [...store.workingSet('base').values()].find(({ key }) => key.node === 'echo' && key.combination === 'S-1')
        unlinkSync(join(root, 'arms', 'base', 'workingSet', 'echo', 'S-1', `${echo?.key.shape ?? ''}.json`))
        const after = shapesOfNode(store.workingSet('base'), 'readEcho')
        expect(after.map(({ combinations, unresolved }) => ({ combinations, unresolved }))).toEqual([
            { combinations: ['S-1', 'S-2'], unresolved: [expect.stringMatching(/^echo\|S-1\|/)] },
        ])
    })

    it('previews a fresh slot\'s render rebuilt, and a stale slot\'s new render beside the hash its entry records, with no call', async () => {
        await record({ apple: 'APPLE', pear: 'PEAR' })
        const recorded = (combination: string) => {
            const entry = [...recordStore(root).workingSet('base').values()].find(({ key }) => key.node === 'echo' && key.combination === combination)
            return (entry?.output as { value: { renderHash: string } }).value.renderHash
        }
        const edited: Corpus = { ...smokeCorpus, elements: { ...smokeCorpus.elements, apple: { id: 'apple', kind: 'word', version: 'v2', content: 'plum' } } }
        const report = await previewRenders({ study: { root, corpus: edited }, arm: 'base', template: 'smoke', request: { terminals: ['echo'], combinations: ['S-1', 'S-2'] } })
        if ('refusals' in report) {
            throw new Error(report.refusals.join('; '))
        }
        expect(report.problems).toEqual([])
        expect(report.slots.map(({ combination, status, renders, recorded: hashes }) => ({ combination, status, renders, recorded: hashes }))).toEqual([
            {
                combination: 'S-1',
                status: 'stale',
                renders: [{ render: 'Reply with the word "plum" in capital letters, and nothing else.', renderHash: expect.not.stringMatching(recorded('S-1')) }],
                recorded: [{ renderHash: recorded('S-1') }],
            },
            {
                combination: 'S-2',
                status: 'fresh',
                renders: [{ render: 'Reply with the word "pear" in capital letters, and nothing else.', renderHash: recorded('S-2') }],
                recorded: [{ renderHash: recorded('S-2') }],
            },
        ])
        const markdown = previewMarkdown(report.slots)
        expect(markdown).toContain('### echo in S-1: stale')
        expect(markdown).toContain('#### Would send')
        expect(markdown).toContain('(its text is not recorded)')
        expect(markdown).toContain('#### Sent')
        expect(markdown).toContain('### echo in S-2: fresh')
    })
})
