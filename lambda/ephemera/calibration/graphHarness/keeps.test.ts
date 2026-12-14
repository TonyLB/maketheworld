//
// The committed keeps, re-graded (graph harness plan, 8c2b; every study's since 8d1): a sensor for drift between grading and re-grading.
// Each keep in a study's archive is re-graded under today's rows, with no call, and must give exactly the totals it was kept with, the
// slots counted (`of`) as well as those right; a slot it graded with no entry is `noEntry` again, and a hand verdict is carried forward
// (`hand.ts`), so none may be dropped. A failure here is a regrade that no longer counts what grading counted, or a rubric or row change
// that moved a kept mark (then regrade and keep the regrade, deliberately). Nothing may be unreached.
//
import { readFileSync } from 'fs'
import { resolve } from 'path'
import { listKeeps, regrade } from './archive'
import { studies } from './studies'

const keeps = Object.entries(studies).flatMap(([id, found]) => {
    const study = { ...found, root: resolve(__dirname, '..', '..', found.root) }
    return listKeeps(study.root).map((kept) => [`${id} ${kept.id}`, study, kept] as const)
})

describe('every study\'s committed keeps, re-graded', () => {
    it('finds the keeps', () => {
        expect(keeps.length).toBeGreaterThan(0)
    })

    it.each(keeps)('%s regrades to the totals it was kept with', (_id, study, kept) => {
        const result = regrade({ study, arm: kept.arm, measurementId: kept.id, now: () => '2026-12-14T00:00:00.000Z' })
        if ('refusals' in result) {
            throw new Error(result.refusals.join('; '))
        }
        const original = JSON.parse(readFileSync(resolve(study.root, 'archive', kept.id, 'measurement.json'), 'utf8')) as { totals: unknown; unfilled: unknown }
        expect(result.unresolved).toEqual([])
        // Nothing unreached since the readouts (8c4): an optional readout a template lacks (`readSuits`, under Gs3B and the grounding alone)
        // is not provided, so an unreached expectation is a node renamed or a request cut short.
        expect(result.unreached).toEqual([])
        expect(result.handDropped).toEqual([])
        expect(result.measurement.totals).toEqual(original.totals)
        expect(result.measurement.unfilled).toEqual(original.unfilled)
    })
})
