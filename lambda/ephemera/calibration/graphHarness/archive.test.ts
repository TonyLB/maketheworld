import { existsSync, mkdtempSync, rmSync } from 'fs'
import { tmpdir } from 'os'
import { join } from 'path'
import type { Converse, PromptOutput } from '../../llm/graph'
import { handleGraphRun } from '../graphRun/handleGraphRun'
import { smokeCorpus } from '../graphRun/smoke/corpus'
import { smokeExpectations } from '../graphRun/smoke/expectations'
import { branch, keep, listKeeps, readLineage, regrade, release } from './archive'
import { grade, type GradedStudy } from './grade'
import type { Corpus, Expectation, RunMeasurement, SampleMeasurement } from './records'
import { runGraph, type GraphRunSend } from './runGraph'
import { recordStore } from './store'

const send = (replies: Record<string, string>): GraphRunSend => {
    const converse: Converse = async ({ prompt }) => ({ reply: replies[/"(.*)"/.exec(prompt)?.[1] ?? ''] ?? '' })
    return async (payload) => handleGraphRun(JSON.parse(JSON.stringify(payload)) as Record<string, unknown>, { converse, build: 'b1' })
}

describe('the archive: keeping, releasing and re-grading', () => {
    let root: string
    beforeEach(() => { root = mkdtempSync(join(tmpdir(), 'graphArchive-')) })
    afterEach(() => rmSync(root, { recursive: true, force: true }))

    const study = (corpus: Corpus = smokeCorpus, expectations: readonly Expectation[] = smokeExpectations): GradedStudy => ({ root, corpus, expectations })
    let clock = 0
    const now = () => `2026-12-12T10:00:${String(clock++).padStart(2, '0')}.000Z`
    beforeEach(() => { clock = 0 })

    const run = async (corpus: Corpus = smokeCorpus, pins?: Record<string, { golden: string }>, arm = 'base', replies: Record<string, string> = { apple: 'APPLE', pear: 'PEARL', plum: 'PLUM' }) => {
        const report = await runGraph({
            study: study(corpus), arm, template: 'smoke',
            request: { terminals: ['readEcho'], combinations: ['S-1', 'S-2'], ...(pins === undefined ? {} : { pins }) },
            send: send(replies),
        })
        if ('refusals' in report) {
            throw new Error(report.refusals.join('; '))
        }
        return report
    }
    const measured = (pins?: Record<string, { golden: string }>, label = 'draft 1', arm = 'base'): RunMeasurement => {
        const report = grade({ study: study(), arm, template: 'smoke', request: { terminals: ['readEcho'], combinations: ['S-1', 'S-2'], ...(pins === undefined ? {} : { pins }) }, label, now })
        if ('refusals' in report) {
            throw new Error(report.refusals.join('; '))
        }
        recordStore(root).writeMeasurement(report.measurement)
        return report.measurement
    }

    it('copies a measurement\'s whole lineage: the entries graded, the entries they consumed, the elements and the expectations', async () => {
        await run()
        const measurement = measured()
        const result = keep({ study: study(), arm: 'base', measurementId: measurement.id, reason: 'the first smoke grades', kind: 'highWater', now })
        if ('refusals' in result) {
            throw new Error(result.refusals.join('; '))
        }
        const lineage = readLineage(root, measurement.id)
        expect(lineage.entries.map(({ key }) => `${key.node} ${key.combination}`).sort()).toEqual(['echo S-1', 'echo S-2', 'readEcho S-1', 'readEcho S-2'])
        expect(lineage.elements.map(({ id }) => id).sort()).toEqual(['apple', 'pear'])
        expect(lineage.expectations).toEqual(smokeExpectations)
        expect(listKeeps(root)).toEqual([{ id: measurement.id, arm: 'base', reason: 'the first smoke grades', kind: 'highWater', keptAt: expect.any(String) }])
        expect(recordStore(root).listMeasurements('base')[0].keep).toEqual({ reason: 'the first smoke grades', kind: 'highWater' })
    })

    it('copies a golden a graded entry consumed, at the version consumed', async () => {
        const store = recordStore(root)
        await run()
        const recorded = [...store.workingSet('base').values()].filter(({ key }) => key.node === 'echo')
        recorded.forEach((entry) => store.writeGolden({ node: 'echo', combination: entry.key.combination, output: (entry.output as { value: PromptOutput }).value }))
        await run(smokeCorpus, { echo: { golden: 'echo' } })
        const measurement = measured({ echo: { golden: 'echo' } })
        const result = keep({ study: study(), arm: 'base', measurementId: measurement.id, reason: 'on goldens', kind: 'rollback', now })
        expect('refusals' in result ? result.refusals : []).toEqual([])
        expect(readLineage(root, measurement.id).pins.goldens.map(({ node, combination, version }) => `${node} ${combination} v${version}`).sort()).toEqual(['echo S-1 v1', 'echo S-2 v1'])
    })

    // A later run that changed a combination's entries replaces them; a combination it recomputed unchanged keeps its entries, so the keep
    // names only what changed.
    it('refuses a keep whose lineage has gone from the working set, naming what is gone', async () => {
        await run()
        const measurement = measured()
        const edited: Corpus = { ...smokeCorpus, elements: { ...smokeCorpus.elements, apple: { id: 'apple', kind: 'word', version: 'v2', content: 'plum' } } }
        await run(edited)
        const result = keep({ study: study(edited), arm: 'base', measurementId: measurement.id, reason: 'too late', kind: 'highWater' })
        expect(result).toEqual({ refusals: [expect.stringMatching(/^entry readEcho\|S-1\|.* is no longer in the working set \(replaced by /)] })
        expect(listKeeps(root)).toEqual([])
        expect(keep({ study: study(), arm: 'base', measurementId: measurement.id, reason: ' ', kind: 'highWater' })).toEqual({ refusals: ['a keep needs its reason'] })
    })

    it('refuses a keep graded under an expectation edited since, so the rows it copies are the rows it was graded against', async () => {
        await run()
        const measurement = measured()
        const accepting = smokeExpectations.map((expectation) => (expectation.combination === 'S-2' ? { ...expectation, version: 'v2' } : expectation))
        const result = keep({ study: study(smokeCorpus, accepting), arm: 'base', measurementId: measurement.id, reason: 'too late', kind: 'highWater' })
        expect(result).toEqual({ refusals: [`expectation S-2:readEcho@${smokeExpectations[1].version} is now @v2: regrade, and keep the regrade`] })
        expect(listKeeps(root)).toEqual([])
    })

    it('keeps a measurement taken before a rerun that changed nothing: its entries are still the ones in the working set', async () => {
        await run()
        const measurement = measured()
        await run()
        const result = keep({ study: study(), arm: 'base', measurementId: measurement.id, reason: 'after a rerun', kind: 'highWater', now })
        expect('refusals' in result ? result.refusals : []).toEqual([])
    })

    it('releases a keep: the archive copy deleted and the keep cleared from the measurement', async () => {
        await run()
        const measurement = measured()
        keep({ study: study(), arm: 'base', measurementId: measurement.id, reason: 'for now', kind: 'openQuestion', now })
        expect(release(root, measurement.id)).toEqual({ released: expect.objectContaining({ id: measurement.id }) })
        expect(existsSync(join(root, 'archive', measurement.id))).toBe(false)
        expect(recordStore(root).listMeasurements('base')[0].keep).toBeUndefined()
        expect(release(root, measurement.id)).toEqual({ refusals: [`no keep ${measurement.id} in the archive`] })
    })

    it('re-grades a kept measurement under edited expectations, from the archive once the working set has moved on', async () => {
        await run()
        const measurement = measured()
        expect(measurement.totals['node:readEcho']).toMatchObject({ right: 1, of: 2 })
        keep({ study: study(), arm: 'base', measurementId: measurement.id, reason: 'PEARL', kind: 'openQuestion', now })
        const edited: Corpus = { ...smokeCorpus, elements: { ...smokeCorpus.elements, pear: { id: 'pear', kind: 'word', version: 'v2', content: 'plum' } } }
        await run(edited)
        const accepting = smokeExpectations.map((expectation) => (expectation.combination === 'S-2'
            ? { ...expectation, version: 'v2', rubric: { name: 'oneOf', params: { values: ['PEAR', 'PEARL'] } } }
            : expectation))
        const result = regrade({ study: study(smokeCorpus, accepting), arm: 'base', measurementId: measurement.id, now })
        if ('refusals' in result) {
            throw new Error(result.refusals.join('; '))
        }
        expect(result.unresolved).toEqual([])
        expect(result.measurement).toMatchObject({ label: 'regrade of draft 1', build: 'b1', graded: measurement.graded })
        expect(result.measurement.totals['node:readEcho']).toMatchObject({ right: 2, of: 2 })
        expect(result.measurement.verdicts.map(({ combination, version }) => `${combination} ${version}`)).toEqual([`S-1 ${smokeExpectations[0].version}`, 'S-2 v2'])
    })

    it('refuses to keep or regrade a sample: a sample confirms, and names no entries (GH-12)', async () => {
        await run()
        const sampled: SampleMeasurement = {
            id: '20261212T110000Z-sampled', arm: 'base', takenAt: '2026-12-12T11:00:00.000Z', kind: 'sample', samples: 2, extent: 'node', template: 'smoke',
            request: { terminals: ['echo', 'readEcho'] }, combinations: ['S-1'], build: 'b1',
            totals: { 'node:readEcho': { right: 2, wrong: 0, ungraded: 0, refused: 0, of: 2 } },
            perSample: [{ 'node:readEcho': { right: 1, wrong: 0, ungraded: 0, refused: 0, of: 1 } }, { 'node:readEcho': { right: 1, wrong: 0, ungraded: 0, refused: 0, of: 1 } }],
            cells: [{ combination: 'S-1', expectation: smokeExpectations[0].id, version: smokeExpectations[0].version, outcomes: { right: 2 }, of: 2 }],
        }
        recordStore(root).writeMeasurement(sampled)
        expect(keep({ study: study(), arm: 'base', measurementId: sampled.id, reason: 'six of six', kind: 'highWater', now })).toEqual({
            refusals: [expect.stringContaining('is a sample: a sample confirms and is not kept (GH-12)')],
        })
        expect(listKeeps(root)).toEqual([])
        expect(regrade({ study: study(), arm: 'base', measurementId: sampled.id, now })).toEqual({
            refusals: [expect.stringContaining('is a sample: its summary names no entries to grade again (GH-12)')],
        })
    })

    it('regrades the slots its original graded with no entry as noEntry again, so the totals count what the original counted', async () => {
        const report = await runGraph({ study: study(), arm: 'base', template: 'smoke', request: { terminals: ['readEcho'], combinations: ['S-1'] }, send: send({ apple: 'APPLE' }) })
        if ('refusals' in report) {
            throw new Error(report.refusals.join('; '))
        }
        const measurement = measured()
        expect(measurement.verdicts.map(({ combination, outcome }) => `${combination} ${outcome}`)).toEqual(['S-1 right', 'S-2 noEntry'])
        expect(Object.keys(measurement.graded)).toEqual(['S-1'])
        expect(measurement.unfilled).toEqual({ 'S-2': [expect.objectContaining({ node: 'readEcho', combination: 'S-2' })] })
        const result = regrade({ study: study(), arm: 'base', measurementId: measurement.id, now })
        if ('refusals' in result) {
            throw new Error(result.refusals.join('; '))
        }
        expect(result.unreached).toEqual([])
        expect(result.measurement.verdicts.map(({ combination, outcome }) => `${combination} ${outcome}`)).toEqual(['S-1 right', 'S-2 noEntry'])
        expect(result.measurement.totals).toEqual(measurement.totals)
        expect(result.measurement.unfilled).toEqual(measurement.unfilled)
    })

    it('reports an entry it can resolve neither in the working set nor the archive, and grades its slot noEntry', async () => {
        await run()
        const measurement = measured()
        const edited: Corpus = { ...smokeCorpus, elements: { ...smokeCorpus.elements, pear: { id: 'pear', kind: 'word', version: 'v2', content: 'plum' } } }
        await run(edited)
        const result = regrade({ study: study(), arm: 'base', measurementId: measurement.id, now })
        if ('refusals' in result) {
            throw new Error(result.refusals.join('; '))
        }
        expect(result.unresolved).toEqual([expect.stringMatching(/^entry readEcho\|S-2\|.* is in neither the working set nor the archive$/)])
        expect(result.measurement.verdicts.map(({ combination, outcome }) => `${combination} ${outcome}`)).toEqual(['S-1 right', 'S-2 noEntry'])
        expect(result.measurement.totals['node:readEcho'].of).toBe(measurement.totals['node:readEcho'].of)
    })

    it('keeps the arm\'s configurations beside the lineage, and branches a new arm from them that reruns nothing and grades the same', async () => {
        await run()
        const measurement = measured()
        keep({ study: study(), arm: 'base', measurementId: measurement.id, reason: 'branch point', kind: 'rollback', now })
        expect(existsSync(join(root, 'archive', measurement.id, 'config.json'))).toBe(true)
        expect(branch({ root, keepId: measurement.id, arm: 'fork' })).toEqual({ branched: { arm: 'fork', from: measurement.id, entries: 4 } })
        const again = await run(smokeCorpus, undefined, 'fork', {})
        expect(again.batches.map(({ counts }) => counts)).toEqual([{ 'done reused': 2, 'done code unchanged': 2 }])
        expect(measured(undefined, 'branched', 'fork').totals).toEqual(measurement.totals)
        expect(branch({ root, keepId: measurement.id, arm: 'fork' })).toEqual({ refusals: ['arm fork exists: branch into a new arm'] })
        expect(branch({ root, keepId: 'nothing', arm: 'other' })).toEqual({ refusals: ['no keep nothing in the archive'] })
    })
})
