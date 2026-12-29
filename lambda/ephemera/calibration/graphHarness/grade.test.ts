import { mkdtempSync, rmSync } from 'fs'
import { tmpdir } from 'os'
import { join } from 'path'
import { codeNode, defineTemplate, list, listed, promptNode, type Converse, type PromptOutput } from '../../llm/graph'
import { handleGraphRun } from '../graphRun/handleGraphRun'
import { grade, measurementId, missLines, sample, summaryOver, type GradedStudy } from './grade'
import type { Corpus, Expectation, RunMeasurement, Verdict } from './records'
import { runGraph, type GraphRunSend } from './runGraph'
import { recordStore } from './store'

// A small list template: a code node starts a list of parts from the combination's root, a list prompt judges the things for each part,
// and a list reader reads each reply as the things judged. The fake model answers from the part alone.

const base = { model: 'NovaMicro' as const, temperature: 0.1, maxTokens: 50 }
const parts = codeNode({
    version: 1,
    run: ({ parts: given }: { parts: unknown }) => (Array.isArray(given) ? { value: listed(given as string[], (part, index) => ({ part, index })) } : { problems: ['the parts are not a list'] }),
})
const judge = list(promptNode({ config: base, render: ({ part }: { part: string }) => `JUDGE ${part}` }), 'part')
const readJudge = list(codeNode({
    version: 1,
    run: ({ payload }: { payload: PromptOutput }) => ({ value: payload.reply.split(',').map((pair) => { const [handle, verdict] = pair.split('='); return { handle, verdict } }) }),
}), 'payload')

const listTemplate = defineTemplate<{ parts: unknown }>()({
    parts: { node: parts, inputs: { parts: { root: 'parts' } } },
    judge: { node: judge, inputs: { part: { node: 'parts' } } },
    readJudge: { node: readJudge, inputs: { payload: { node: 'judge' } } },
})
const templates = { list: listTemplate }

const corpus: Corpus = {
    elements: {
        twoParts: { id: 'twoParts', kind: 'parts', version: 'v1', content: ['vessel', 'place'] },
        twoVessels: { id: 'twoVessels', kind: 'parts', version: 'v1', content: ['vessel', 'vessel'] },
        broken: { id: 'broken', kind: 'parts', version: 'v1', content: 'BAD' },
    },
    combinations: {
        'L-1': { id: 'L-1', roles: { parts: 'twoParts' } },
        'L-2': { id: 'L-2', roles: { parts: 'twoVessels' } },
        'L-3': { id: 'L-3', roles: { parts: 'broken' } },
    },
}

const REPLIES: Record<string, string> = { vessel: 'teapot=yes,cup=maybe', place: 'cup=yes' }

/** The fake lambda: each part's reply, or its replies in turn (the last repeated), for samples that differ. */
const lambda = (replies: Record<string, string | readonly string[]> = REPLIES) => {
    const prompts: string[] = []
    const converse: Converse = async ({ prompt }) => {
        prompts.push(prompt)
        const found = replies[prompt.replace('JUDGE ', '')]
        const asked = prompts.filter((earlier) => earlier === prompt).length
        return { reply: (typeof found === 'string' ? found : found?.[Math.min(asked, found.length) - 1]) ?? 'none=no' }
    }
    const send: GraphRunSend = async (payload) => handleGraphRun(JSON.parse(JSON.stringify(payload)) as Record<string, unknown>, { converse, build: 'b1', templates })
    return { prompts, send }
}

const expectation = (id: string, combination: string, node: string | undefined, rubric: Expectation['rubric'], extra: Partial<Expectation> = {}): Expectation => ({
    id, combination, ...(node === undefined ? {} : { node }), version: 'v1', rubric, ...extra,
})

const expectations: Expectation[] = [
    expectation('L-1:vessel', 'L-1', 'readJudge', { name: 'perHandle', params: { verdicts: { teapot: ['yes'], cup: ['yes', 'maybe'] } } }, { matcher: { where: { 'of.part': 'vessel' }, cardinality: 'each' } }),
    expectation('L-1:place', 'L-1', 'readJudge', { name: 'perHandle', params: { verdicts: { cup: ['no'] } } }, { matcher: { where: { 'of.part': 'place' }, cardinality: 'one' } }),
    expectation('L-1:tool', 'L-1', 'readJudge', { name: 'perHandle', params: { verdicts: {} } }, { matcher: { where: { 'of.part': 'tool' }, cardinality: 'each' } }),
    expectation('L-1:note', 'L-1', undefined, { name: 'byHand', params: {} }, { note: 'reads the teapot as the vessel' }),
    expectation('L-2:one', 'L-2', 'readJudge', { name: 'perHandle', params: { verdicts: { teapot: ['yes'] } } }, { matcher: { where: { 'of.part': 'vessel' }, cardinality: 'one' } }),
    expectation('L-2:each', 'L-2', 'readJudge', { name: 'perHandle', params: { verdicts: { teapot: ['yes'] } } }, { matcher: { where: { 'of.part': 'vessel' }, cardinality: 'each' } }),
    expectation('L-3:parts', 'L-3', 'parts', { name: 'oneOf', params: { values: [[]] } }),
    expectation('L-3:judged', 'L-3', 'readJudge', { name: 'perHandle', params: { verdicts: {} } }, { matcher: { where: { 'of.part': 'vessel' }, cardinality: 'each' } }),
]

describe('grading recorded results into a measurement', () => {
    let root: string
    beforeEach(() => { root = mkdtempSync(join(tmpdir(), 'graphGrade-')) })
    afterEach(() => rmSync(root, { recursive: true, force: true }))

    const study = (): GradedStudy => ({
        root,
        corpus,
        expectations,
        summaries: { suits: summaryOver(({ node }) => node === 'readJudge') },
    })
    const request = { terminals: ['readJudge'], combinations: ['L-1', 'L-2', 'L-3'] }
    const recorded = async () => {
        const report = await runGraph({ study: study(), arm: 'base', template: 'list', request, send: lambda().send, templates })
        if ('refusals' in report) {
            throw new Error(report.refusals.join('; '))
        }
    }
    const graded = (overrides: Partial<Parameters<typeof grade>[0]> = {}): { measurement: RunMeasurement; verdicts: Verdict[]; unreached: string[]; warnings: string[] } => {
        const report = grade({ study: study(), arm: 'base', template: 'list', request, templates, now: () => '2026-12-12T10:20:30.000Z', label: 'Draft 1', ...overrides })
        if ('refusals' in report) {
            throw new Error(report.refusals.join('; '))
        }
        return report
    }
    const outcomes = (verdicts: readonly Omit<Verdict, 'given'>[]) => verdicts.map(({ expectation: id, element, outcome }) => `${id}${element === undefined ? '' : `[${element}]`}:${outcome}`)

    it('finds each element by its matcher, applies the rubric, and reports no match, several matches, refusals and missing entries', async () => {
        await recorded()
        const { measurement, verdicts } = graded()
        expect(outcomes(verdicts)).toEqual([
            'L-1:vessel[0]:right',
            'L-1:place[1]:wrong',
            'L-1:tool:noMatch',
            'L-1:note:ungraded',
            'L-2:one:severalMatches',
            'L-2:each[0]:right',
            'L-2:each[1]:right',
            'L-3:parts:refused',
            'L-3:judged:noEntry',
        ])
        expect(verdicts.find(({ expectation: id }) => id === 'L-1:place')).toMatchObject({ note: 'cup yes, accepted no', given: [{ handle: 'cup', verdict: 'yes' }] })
        expect(verdicts.find(({ expectation: id }) => id === 'L-1:note')).toMatchObject({ note: 'reads the teapot as the vessel' })
        expect(missLines(verdicts)).toContain('L-1 L-1:place [1]: wrong; given [{"handle":"cup","verdict":"yes"}]; cup yes, accepted no')
    })

    it('records its verdicts without what was given: outputs live in the working set', async () => {
        await recorded()
        const { measurement, verdicts } = graded()
        expect(outcomes(measurement.verdicts)).toEqual(outcomes(verdicts))
        expect(measurement.verdicts.filter((verdict) => 'given' in verdict)).toEqual([])
        expect(verdicts.filter((verdict) => 'given' in verdict).length).toBeGreaterThan(0)
        expect(measurement.verdicts.find(({ expectation: id }) => id === 'L-1:place')).toEqual({
            combination: 'L-1', expectation: 'L-1:place', version: 'v1', element: 1, outcome: 'wrong', note: 'cup yes, accepted no',
        })
    })

    it('totals the study\'s named summaries and each node\'s own tally, counting a missing entry in `of` only', async () => {
        await recorded()
        const { measurement } = graded()
        expect(measurement.totals).toEqual({
            suits: { right: 3, wrong: 1, ungraded: 0, refused: 0, of: 7 },
            'node:readJudge': { right: 3, wrong: 1, ungraded: 0, refused: 0, of: 7 },
            'node:parts': { right: 0, wrong: 0, ungraded: 0, refused: 1, of: 1 },
        })
    })

    it('records what it graded by reference, with its build, request and label', async () => {
        await recorded()
        const { measurement } = graded()
        expect(measurement).toMatchObject({
            id: '20261212T102030Z-draft-1', arm: 'base', kind: 'run', label: 'Draft 1', template: 'list', build: 'b1',
            request: { terminals: ['readJudge'] }, combinations: ['L-1', 'L-2', 'L-3'],
        })
        const working = recordStore(root).workingSet('base')
        const readJudgeL1 = [...working.values()].find(({ key }) => key.node === 'readJudge' && key.combination === 'L-1')
        expect(Object.values(measurement.graded['L-1'])).toEqual([{ observedAt: readJudgeL1?.observedAt }])
        // L-3's parts refused, so it has an entry (graded); readJudge never ran there, so it has none (not in `graded`).
        expect(Object.keys(measurement.graded['L-3'])).toEqual([expect.stringMatching(/^parts\|/)])
    })

    it('reports an expectation on a node the request does not reach, and warns of a stale code entry, grading it as recorded', async () => {
        await recorded()
        const { unreached } = graded({ request: { terminals: ['parts'], combinations: ['L-1', 'L-3'] } })
        expect(unreached).toEqual([
            'L-1:vessel: readJudge is not reached by the request in L-1',
            'L-1:place: readJudge is not reached by the request in L-1',
            'L-1:tool: readJudge is not reached by the request in L-1',
            'L-3:judged: readJudge is not reached by the request in L-3',
        ])
        const bumped = { list: { ...listTemplate, nodes: { ...listTemplate.nodes, parts: { ...listTemplate.nodes.parts, node: { ...parts, version: 2 } } } } }
        const { warnings, measurement } = graded({ templates: bumped })
        expect(warnings.some((warning) => warning.startsWith('parts in L-1') && warning.includes('staleByContract'))).toBe(true)
        expect(measurement.verdicts.length).toBe(9)
    })

    it('samples: runs again without recording, holds the inputs at their entries for a node sample, and records a summary', async () => {
        await recorded()
        const before = [...recordStore(root).workingSet('base').values()].map(({ observedAt }) => observedAt).sort()
        const { prompts, send } = lambda({ vessel: ['teapot=no,cup=maybe', 'teapot=yes,cup=maybe'], place: 'cup=no' })
        const report = await sample({ study: study(), arm: 'base', template: 'list', request: { terminals: ['judge', 'readJudge'], combinations: ['L-1'] }, templates, send, times: 2, extent: 'node', now: () => '2026-12-12T11:00:00.000Z' })
        if ('refusals' in report) {
            throw new Error(report.refusals.join('; '))
        }
        expect(prompts).toEqual(['JUDGE vessel', 'JUDGE place', 'JUDGE vessel', 'JUDGE place'])
        expect(report.verdicts.map(({ sample: index, expectation: id, outcome }) => `${index}:${id}:${outcome}`)).toEqual([
            '0:L-1:vessel:wrong', '0:L-1:place:right', '0:L-1:tool:noMatch', '0:L-1:note:ungraded',
            '1:L-1:vessel:right', '1:L-1:place:right', '1:L-1:tool:noMatch', '1:L-1:note:ungraded',
        ])
        expect(report.measurement).toEqual({
            id: '20261212T110000Z', arm: 'base', takenAt: '2026-12-12T11:00:00.000Z', kind: 'sample', samples: 2, extent: 'node', template: 'list',
            request: { terminals: ['judge', 'readJudge'] }, combinations: ['L-1'], build: 'b1',
            totals: { suits: { right: 3, wrong: 1, ungraded: 0, refused: 0, of: 6 }, 'node:readJudge': { right: 3, wrong: 1, ungraded: 0, refused: 0, of: 6 } },
            perSample: [
                { suits: { right: 1, wrong: 1, ungraded: 0, refused: 0, of: 3 }, 'node:readJudge': { right: 1, wrong: 1, ungraded: 0, refused: 0, of: 3 } },
                { suits: { right: 2, wrong: 0, ungraded: 0, refused: 0, of: 3 }, 'node:readJudge': { right: 2, wrong: 0, ungraded: 0, refused: 0, of: 3 } },
            ],
            cells: [
                { combination: 'L-1', expectation: 'L-1:vessel', element: 0, version: 'v1', outcomes: { wrong: 1, right: 1 }, of: 2 },
                { combination: 'L-1', expectation: 'L-1:place', element: 1, version: 'v1', outcomes: { right: 2 }, of: 2 },
                { combination: 'L-1', expectation: 'L-1:tool', version: 'v1', outcomes: { noMatch: 2 }, of: 2 },
                { combination: 'L-1', expectation: 'L-1:note', version: 'v1', outcomes: { ungraded: 2 }, of: 2 },
            ],
        })
        expect([...recordStore(root).workingSet('base').values()].map(({ observedAt }) => observedAt).sort()).toEqual(before)
    })

    it('returns a sample\'s scratch: each sample\'s verdicts with what was given, and the outputs the samples produced', async () => {
        await recorded()
        const { send } = lambda({ vessel: ['teapot=no,cup=maybe', 'teapot=yes,cup=maybe'], place: 'cup=no' })
        const report = await sample({ study: study(), arm: 'base', template: 'list', request: { terminals: ['judge', 'readJudge'], combinations: ['L-1'] }, templates, send, times: 2, extent: 'node', now: () => '2026-12-12T11:00:00.000Z' })
        if ('refusals' in report) {
            throw new Error(report.refusals.join('; '))
        }
        expect(report.scratch).toMatchObject({ measurement: '20261212T110000Z', arm: 'base', takenAt: '2026-12-12T11:00:00.000Z' })
        expect(report.scratch.samples.map(({ sample: index }) => index)).toEqual([0, 1])
        expect(report.scratch.samples[1].verdicts.find(({ expectation: id }) => id === 'L-1:vessel')).toMatchObject({ sample: 1, given: [{ handle: 'teapot', verdict: 'yes' }, { handle: 'cup', verdict: 'maybe' }] })
        const judged = (index: number) => report.scratch.samples[index].outputs.filter(({ slot }) => slot.startsWith('judge|'))
        expect(judged(0)).toEqual([expect.objectContaining({ output: expect.arrayContaining([expect.objectContaining({ value: expect.objectContaining({ reply: 'teapot=no,cup=maybe' }) })]) })])
        expect(judged(1)).toEqual([expect.objectContaining({ output: expect.arrayContaining([expect.objectContaining({ value: expect.objectContaining({ reply: 'teapot=yes,cup=maybe' }) })]) })])
        expect(report.scratch.samples[0].outputs.some(({ slot }) => slot.startsWith('readJudge|'))).toBe(true)
    })

    it('sends a cold sample\'s marker, one per sample, and keeps each output\'s cost in its scratch', async () => {
        await recorded()
        const markers: unknown[] = []
        const converse: Converse = async ({ prompt }) => {
            const found = REPLIES[prompt.replace('JUDGE ', '')]
            return { reply: (typeof found === 'string' ? found : found?.[0]) ?? 'none=no', cost: { ms: 5, inputTokens: 3 } }
        }
        const send: GraphRunSend = async (payload) => {
            markers.push((payload as { cacheMarker?: unknown }).cacheMarker)
            return handleGraphRun(JSON.parse(JSON.stringify(payload)) as Record<string, unknown>, { converse, build: 'b1', templates })
        }
        const report = await sample({ study: study(), arm: 'base', template: 'list', request: { terminals: ['judge', 'readJudge'], combinations: ['L-1'] }, templates, send, times: 2, extent: 'node', cold: 'k1' })
        if ('refusals' in report) {
            throw new Error(report.refusals.join('; '))
        }
        expect(markers).toEqual(['k1.0', 'k1.1'])
        const judged = report.scratch.samples[0].outputs.find(({ slot }) => slot.startsWith('judge|'))
        expect(judged?.cost).toMatchObject({ ms: 10, inputTokens: 6, wallMs: expect.any(Number) })
    })

    it('refuses a node sample whose terminals name no prompt node, since nothing would vary', async () => {
        await recorded()
        const report = await sample({ study: study(), arm: 'base', template: 'list', request, templates, send: lambda().send, times: 1, extent: 'node' })
        expect(report).toEqual({ refusals: [expect.stringContaining('name the prompt node to sample in the terminals')] })
    })

    it('names a measurement by when it was taken and its label', () => {
        expect(measurementId('2026-12-12T10:20:30.123Z')).toBe('20261212T102030Z')
        expect(measurementId('2026-12-12T10:20:30.123Z', 'Fm3h r2!')).toBe('20261212T102030Z-fm3h-r2')
    })
})
