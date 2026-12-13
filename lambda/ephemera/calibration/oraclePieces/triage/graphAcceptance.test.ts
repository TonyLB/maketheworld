//
// The graph harness's acceptance check (the graph harness plan's steps 7 and 8c): triage's committed batches, imported into the harness's records
// with no model call (`importByReplay`, whose model is the record), reproduce their recorded marks through the library, and agree row by row
// with `combine-triage` on the same batches: the grounding's verdict, the route, and suitability's grade.
//
import { mkdtempSync, readFileSync, rmSync } from 'fs'
import { tmpdir } from 'os'
import { join } from 'path'
import type { Verdict } from '../../graphHarness/records'
import { coverage } from '../../graphHarness/coverage'
import { grade } from '../../graphHarness/grade'
import { recordStore } from '../../graphHarness/store'
import { graphTemplates } from '../../graphRun/templates'
import { importByReplay } from '../../graphHarness/replayImport'
import { studies } from '../../graphHarness/studies'
import { gradeFannedRow, type FannedCallRecord } from '../../pieceProbe/fannedPiece'
import type { PieceCall } from '../../pieceProbe/runPieceProbe'
import { combineTriage, type CombinedPair, type GroundingCall, type GroundingPiece } from './combine'
import { triageCorpus } from './corpus'
import { TRIAGE_BATCHES, TRIAGE_RECIPES, triageImport } from './graphImport'
import { registeredTriageSuitability } from './suitability'
import { acceptedGroundings, groundingOf } from './triage'

jest.setTimeout(120_000)

const triage = studies.triage
const request = { terminals: ['join'], combinations: Object.keys(triage.corpus.combinations) }

type Body = { piece: string; options?: unknown; read: (PieceCall & { calls?: FannedCallRecord[] })[] }
const bodyOf = (file: string): Body => {
    const results = JSON.parse(readFileSync(join(TRIAGE_BATCHES, file), 'utf8')) as { body: unknown }
    return (typeof results.body === 'string' ? JSON.parse(results.body) : results.body) as Body
}

/** `combine-triage`'s pairs on a recipe's batches, as its CLI reads them. */
const combined = async (name: string): Promise<CombinedPair[]> => {
    const recipe = TRIAGE_RECIPES[name]
    const { batches } = recipe
    const groundingFiles = recipe.template === 'triageGrounding' ? recipe.batches.grounding : recipe.batches.suitability ?? recipe.batches.match
    const groundings = groundingFiles.map(bodyOf)
    const reaches = batches.reach.map(bodyOf)
    return combineTriage(
        batches.branch.flatMap((file) => bodyOf(file).read),
        groundings.flatMap(({ options, read }) => read.map((row): GroundingCall => ({ ...row, options }))),
        groundings[0].piece as GroundingPiece,
        { calls: reaches.flatMap(({ read }) => read), options: reaches[0].options as { scene: 'withoutCarry' } },
    )
}

const MARKS = {
    'fm3h-r1': { grounding: 30, route: 32, noGrounding: 3 },
    'fm3h-r2': { grounding: 32, route: 34, noGrounding: 2 },
    gs3b: { grounding: 30, route: 36, noGrounding: 0 },
    // The grounding alone (step 8c), each joined with B17d r1 and R6 as every run since J1: G60's three runs (restated 2026-12-08 on the
    // revised rows, 29 / 33, 29 / 32, 29 / 31) and G41, the grounding high-water.
    g60: { grounding: 29, route: 33, noGrounding: 1 },
    g60c2: { grounding: 29, route: 32, noGrounding: 2 },
    g60c3: { grounding: 29, route: 31, noGrounding: 2 },
    g41: { grounding: 33, route: 34, noGrounding: 1 },
} as const

describe('triage\'s committed batches through the graph harness', () => {
    let root: string
    beforeAll(() => { root = mkdtempSync(join(tmpdir(), 'triageAcceptance-')) })
    afterAll(() => rmSync(root, { recursive: true, force: true }))

    it.each(Object.keys(MARKS) as (keyof typeof MARKS)[])('%s: imported with no call and no miss, it reproduces its marks and combine-triage\'s rows', async (name) => {
        const recipe = TRIAGE_RECIPES[name]
        const study = { ...triage, root }
        const { entries, configurations } = await triageImport(recipe)
        const imported = await importByReplay({ study, arm: recipe.arm, template: recipe.template, request, configurations, entries })
        expect('misses' in imported ? imported.misses : []).toEqual([])
        if (!('recorded' in imported)) {
            throw new Error(JSON.stringify(imported))
        }
        expect(imported.recorded.batches.every(({ status }) => status === 'ok')).toBe(true)
        expect(imported.recorded.responses.reduce((calls, response) => calls + response.calls, 0)).toBeGreaterThan(0)

        // Fresh as recorded: every code slot, the join's on a missing arm included (`{ missing }` holds while its slot stays empty).
        const store = recordStore(root)
        const report = coverage(graphTemplates[recipe.template], request, { corpus: triage.corpus, pins: store.pinIndex(), config: store.readArmConfig(recipe.arm) }, store.workingSet(recipe.arm))
        if ('refusals' in report) {
            throw new Error(report.refusals.join('; '))
        }
        expect(report.slots.filter(({ status }) => status === 'staleByShape' || status === 'staleByContract')).toEqual([])

        const graded = grade({ study, arm: recipe.arm, template: recipe.template, request })
        if ('refusals' in graded) {
            throw new Error(graded.refusals.join('; '))
        }
        const { totals, verdicts } = graded.measurement
        const mark = MARKS[name]
        expect(totals.grounding).toMatchObject({ right: mark.grounding, of: 42 })
        expect(totals.grounding.of - totals.grounding.right - totals.grounding.wrong).toBe(mark.noGrounding)
        expect(totals.route).toMatchObject({ right: mark.route, of: 40 })
        expect(totals.wrongYes.wrong).toBe(0)

        // Row by row, against combine-triage on the same batches.
        const pairs = await combined(name)
        const on = (cell: string, node: string): Verdict[] => verdicts.filter(({ combination, expectation }) => combination === cell && expectation.startsWith(`${cell}:${node}`))
        pairs.forEach(({ cell, grounding, joined }) => {
            const [built] = on(cell, 'buildGrounding')
            const oldRight = !('problems' in grounding) && acceptedGroundings(triageCorpus[cell]).includes(groundingOf(grounding.plan))
            expect(`${cell} ${built.outcome === 'right'}`).toBe(`${cell} ${oldRight}`)
            // No grounding: the builder never ran (an upstream refused: `noEntry`), or it ran and refused the reply (`refused`).
            expect(`${cell} ${built.outcome === 'noEntry' || built.outcome === 'refused'}`).toBe(`${cell} ${'problems' in grounding}`)
            const [routed] = on(cell, 'join')
            if (routed !== undefined) {
                expect(`${cell} ${String((routed.given as { kind?: string }).kind)}`).toBe(`${cell} ${String(joined?.kind)}`)
            }
        })

        // Suitability's grade, row by row: right where no verdict is wrong, as perHandle's verdicts on readSuits say.
        if (recipe.template !== 'triageGrounding' && recipe.batches.suitability !== undefined) {
            const rows = await Promise.all(recipe.batches.suitability.flatMap((file) => {
                const { options, read } = bodyOf(file)
                return read.map(async ({ cell, calls = [] }) => ({ cell, grade: await gradeFannedRow(registeredTriageSuitability, cell, options, 1, calls) }))
            }))
            rows.forEach(({ cell, grade: old }) => {
                const suits = on(cell, 'readSuits')
                if ('malformed' in old || old.answer === undefined || triageCorpus[cell]?.suits === undefined) {
                    return
                }
                const graphWrong = suits.some(({ outcome }) => outcome === 'wrong')
                expect(`${cell} ${graphWrong ? 'wrong' : 'right'}`).toBe(`${cell} ${old.answer}`)
            })
        }
    })
})
