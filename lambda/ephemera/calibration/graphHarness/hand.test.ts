import { mkdtempSync, rmSync } from 'fs'
import { tmpdir } from 'os'
import { join } from 'path'
import type { Converse } from '../../llm/graph'
import { handleGraphRun } from '../graphRun/handleGraphRun'
import { smokeCorpus } from '../graphRun/smoke/corpus'
import { keep, regrade } from './archive'
import { grade, type GradedStudy } from './grade'
import { carryHandVerdicts, handSheet, recordHand, type HandSheet } from './hand'
import { readout } from './readouts'
import type { Expectation, Measurement, Verdict } from './records'
import { runGraph, type GraphRunSend } from './runGraph'
import { recordStore } from './store'
import { versionedExpectations } from './versions'

const send: GraphRunSend = async (payload) => {
    const converse: Converse = async ({ prompt }) => ({ reply: (/"(.*)"/.exec(prompt)?.[1] ?? '').toUpperCase() })
    return handleGraphRun(JSON.parse(JSON.stringify(payload)) as Record<string, unknown>, { converse, build: 'b1' })
}

const handOn = (combination: string, note: string, params: unknown = {}) => ({ id: `${combination}:readEcho`, node: 'readEcho', combination, rubric: { name: 'byHand', params }, note })

describe('hand verdicts', () => {
    let root: string
    let clock = 0
    const now = () => `2026-12-14T10:00:${String(clock++).padStart(2, '0')}.000Z`
    beforeEach(() => { root = mkdtempSync(join(tmpdir(), 'graphHand-')); clock = 0 })
    afterEach(() => rmSync(root, { recursive: true, force: true }))

    const readouts = { readEcho: readout<string>()({ expect: () => [], present: (said) => `said:\n${said}` }) }
    const study = (expectations: readonly Expectation[] = versionedExpectations([
        handOn('S-1', 'the word in capitals'),
        { id: 'S-2:readEcho', node: 'readEcho', combination: 'S-2', rubric: { name: 'oneOf', params: { values: ['PEAR'] } } },
    ])): GradedStudy => ({ root, corpus: smokeCorpus, expectations, readouts })

    const measured = async (graded: GradedStudy = study()): Promise<Measurement> => {
        const request = { terminals: ['readEcho'], combinations: ['S-1', 'S-2'] }
        const run = await runGraph({ study: graded, arm: 'base', template: 'smoke', request, send })
        if ('refusals' in run) {
            throw new Error(run.refusals.join('; '))
        }
        const report = grade({ study: graded, arm: 'base', template: 'smoke', request, label: 'draft 1', now })
        if ('refusals' in report) {
            throw new Error(report.refusals.join('; '))
        }
        recordStore(root).writeMeasurement(report.measurement)
        return report.measurement
    }
    const sheetFor = (measurement: Measurement): HandSheet => {
        const sheet = handSheet('smoke', study(), 'base', measurement.id)
        if ('refusals' in sheet) {
            throw new Error(sheet.refusals.join('; '))
        }
        return sheet
    }
    const graded = (sheet: HandSheet, outcome: 'right' | 'wrong' | '', note = ''): HandSheet => ({ ...sheet, rows: sheet.rows.map((row) => ({ ...row, outcome, note })) })

    it('lists a measurement\'s ungraded hand verdicts, each with its look-for and its output as its readout presents it', async () => {
        const measurement = await measured()
        expect(sheetFor(measurement)).toEqual({
            study: 'smoke', arm: 'base', measurement: measurement.id,
            rows: [{ combination: 'S-1', expectation: 'S-1:readEcho', lookFor: 'the word in capitals', given: ['said:', 'APPLE'], outcome: '', note: '' }],
        })
    })

    it('records a filled sheet: the outcome and note set, marked as the person\'s, the totals recomputed', async () => {
        const measurement = await measured()
        expect(measurement.totals['node:readEcho']).toMatchObject({ right: 1, ungraded: 1, of: 2 })
        const result = recordHand({ study: study(), studyId: 'smoke', arm: 'base', sheet: graded(sheetFor(measurement), 'right', ' capitals, as asked '), now: () => '2026-12-14T11:00:00.000Z' })
        if ('refusals' in result) {
            throw new Error(result.refusals.join('; '))
        }
        expect(result).toMatchObject({ recorded: 1, blank: 0 })
        const stored = recordStore(root).listMeasurements('base')[0]
        expect(stored.totals['node:readEcho']).toMatchObject({ right: 2, ungraded: 0, of: 2 })
        expect(stored.verdicts.find(({ combination }) => combination === 'S-1')).toMatchObject({
            outcome: 'right', note: 'the word in capitals', byHand: { reader: 'user', recordedAt: '2026-12-14T11:00:00.000Z', text: 'capitals, as asked' },
        })
    })

    it('skips a row left blank, and grades a verdict already graded by hand again', async () => {
        const measurement = await measured()
        const sheet = sheetFor(measurement)
        expect(recordHand({ study: study(), studyId: 'smoke', arm: 'base', sheet: graded(sheet, '') })).toMatchObject({ recorded: 0, blank: 1 })
        recordHand({ study: study(), studyId: 'smoke', arm: 'base', sheet: graded(sheet, 'right') })
        recordHand({ study: study(), studyId: 'smoke', arm: 'base', sheet: graded(sheet, 'wrong') })
        expect(recordStore(root).listMeasurements('base')[0].totals['node:readEcho']).toMatchObject({ right: 1, wrong: 1 })
    })

    it.each([
        ['another arm\'s sheet', (sheet: HandSheet) => ({ ...sheet, arm: 'other' }), /the sheet is for smoke other/],
        ['an outcome that is neither right nor wrong', (sheet: HandSheet) => graded(sheet, 'maybe' as 'right'), /outcome "maybe" is not right or wrong/],
        ['a row naming no hand verdict', (sheet: HandSheet) => ({ ...graded(sheet, 'right'), rows: [{ ...graded(sheet, 'right').rows[0], expectation: 'S-2:readEcho', combination: 'S-2' }] }), /no hand verdict/],
    ])('refuses %s, recording nothing', async (_, edit, problem) => {
        const measurement = await measured()
        const result = recordHand({ study: study(), studyId: 'smoke', arm: 'base', sheet: edit(sheetFor(measurement)) })
        expect('refusals' in result && result.refusals.join('\n')).toMatch(problem)
        expect(recordStore(root).listMeasurements('base')[0]).toEqual(measurement)
    })

    it('refuses a kept measurement: a keep doesn\'t change', async () => {
        const measurement = await measured()
        const sheet = graded(sheetFor(measurement), 'right')
        keep({ study: study(), arm: 'base', measurementId: measurement.id, reason: 'a mark', kind: 'highWater', now })
        const result = recordHand({ study: study(), studyId: 'smoke', arm: 'base', sheet })
        expect('refusals' in result && result.refusals.join('\n')).toMatch(/is kept/)
    })

    describe('a regrade', () => {
        const handGraded = async (): Promise<Measurement> => {
            const measurement = await measured()
            recordHand({ study: study(), studyId: 'smoke', arm: 'base', sheet: graded(sheetFor(measurement), 'wrong', 'lower case') })
            const kept = keep({ study: study(), arm: 'base', measurementId: measurement.id, reason: 'graded by hand', kind: 'highWater', now })
            if ('refusals' in kept) {
                throw new Error(kept.refusals.join('; '))
            }
            return recordStore(root).listMeasurements('base')[0]
        }

        it('carries a hand verdict forward where the expectation is unchanged, so a keep regrades to its own totals', async () => {
            const kept = await handGraded()
            const result = regrade({ study: study(), arm: 'base', measurementId: kept.id, now })
            if ('refusals' in result) {
                throw new Error(result.refusals.join('; '))
            }
            expect(result.handDropped).toEqual([])
            expect(result.measurement.totals).toEqual(kept.totals)
            expect(result.measurement.verdicts.find(({ combination }) => combination === 'S-1')).toMatchObject({ outcome: 'wrong', byHand: { text: 'lower case' } })
        })

        it('drops and names one whose expectation changed (a note alone changes nothing)', async () => {
            const kept = await handGraded()
            const renoted = regrade({ study: study(versionedExpectations([handOn('S-1', 'a new note')])), arm: 'base', measurementId: kept.id, now })
            expect('handDropped' in renoted && renoted.handDropped).toEqual([])
            const changed = regrade({ study: study(versionedExpectations([handOn('S-1', 'the word in capitals', { strict: true })])), arm: 'base', measurementId: kept.id, now })
            if ('refusals' in changed) {
                throw new Error(changed.refusals.join('; '))
            }
            expect(changed.handDropped).toEqual([expect.stringMatching(/^S-1 S-1:readEcho: hand verdict wrong dropped \(its expectation is now @/)])
            expect(changed.measurement.verdicts.find(({ combination }) => combination === 'S-1')).toMatchObject({ outcome: 'ungraded' })
        })
    })

    it('carries only onto an ungraded verdict: one the regrade can\'t reach is dropped', () => {
        const was: Verdict = { combination: 'S-1', expectation: 'e', version: 'v1', outcome: 'right', byHand: { reader: 'user', recordedAt: 't' } }
        const original = { verdicts: [was] } as unknown as Measurement
        expect(carryHandVerdicts(original, [{ ...was, outcome: 'noEntry', byHand: undefined }]).dropped).toEqual(['S-1 e: hand verdict right dropped (the regrade gives noEntry)'])
        expect(carryHandVerdicts(original, []).dropped).toEqual(['S-1 e: hand verdict right dropped (no longer graded)'])
    })
})
