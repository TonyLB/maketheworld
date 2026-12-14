//
// The committed keeps, re-graded (graph harness plan, 8c2b): a sensor for drift between grading and re-grading. Each keep in triage's
// archive is re-graded under today's rows, with no call, and must give exactly the totals it was kept with, the slots counted (`of`) as
// well as those right; a slot it graded with no entry is `noEntry` again. A failure here is a regrade that no longer counts what grading
// counted, or a rubric or row change that moved a kept mark (then regrade and keep the regrade, deliberately). Nothing may be unreached.
//
import { readFileSync } from 'fs'
import { resolve } from 'path'
import { listKeeps, regrade } from '../../graphHarness/archive'
import { studies } from '../../graphHarness/studies'

const study = { ...studies.triage, root: resolve(__dirname, 'records') }
const keeps = listKeeps(study.root)

describe('triage\'s committed keeps, re-graded', () => {
    it('finds the keeps', () => {
        expect(keeps.length).toBeGreaterThan(0)
    })

    it.each(keeps.map((kept) => [kept.id, kept] as const))('%s regrades to the totals it was kept with', (_id, kept) => {
        const result = regrade({ study, arm: kept.arm, measurementId: kept.id, now: () => '2026-12-14T00:00:00.000Z' })
        if ('refusals' in result) {
            throw new Error(result.refusals.join('; '))
        }
        const original = JSON.parse(readFileSync(resolve(study.root, 'archive', kept.id, 'measurement.json'), 'utf8')) as { totals: unknown; unfilled: unknown }
        expect(result.unresolved).toEqual([])
        // Nothing unreached since the readouts (8c4): an optional readout a template lacks (`readSuits`, under Gs3B and the grounding alone)
        // is not provided, so an unreached expectation is a node renamed or a request cut short.
        expect(result.unreached).toEqual([])
        expect(result.measurement.totals).toEqual(original.totals)
        expect(result.measurement.unfilled).toEqual(original.unfilled)
    })
})
