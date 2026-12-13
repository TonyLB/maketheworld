//
// Triage's drafts and the merge on real records (the graph harness plan's step 8): a draft written from the drafts folder is the
// configuration the import wrote from the same files; and a variant of the match node, run from the record with no model call, merged into
// the base, leaves every code entry fresh and reproduces r2's marks with no rerun.
//
import { mkdtempSync, rmSync } from 'fs'
import { tmpdir } from 'os'
import { join } from 'path'
import { configHash } from '../../../llm/graph'
import { coverage } from '../../graphHarness/coverage'
import { grade } from '../../graphHarness/grade'
import { importByReplay, replayConverse } from '../../graphHarness/replayImport'
import { runGraph } from '../../graphHarness/runGraph'
import { recordStore } from '../../graphHarness/store'
import { studies } from '../../graphHarness/studies'
import { draftIntoArm, merge, prune } from '../../graphHarness/workingSet'
import { handleGraphRun } from '../../graphRun/handleGraphRun'
import { graphTemplates } from '../../graphRun/templates'
import { triageDraftConfig } from './graphDrafts'
import { TRIAGE_RECIPES, triageImport } from './graphImport'

jest.setTimeout(120_000)

const triage = studies.triage
const request = { terminals: ['join'], combinations: Object.keys(triage.corpus.combinations) }

describe('triage\'s drafts', () => {
    it('make the configurations the import wrote from the same files, node by node', async () => {
        const recipe = TRIAGE_RECIPES['fm3h-r2']
        const { configurations } = await triageImport(recipe)
        Object.entries({ parse: 'Pa7', branch: 'B17d', reach: 'R6', match: 'Fm3h', suitability: 'Fs2b2' }).forEach(([node, draft]) => {
            const made = triageDraftConfig(node, draft, configurations[node].base)
            expect('config' in made && configHash(made.config)).toBe(configHash(configurations[node].base))
        })
    })

    it('are refused for a code node, a node with no base yet, and a draft whose files are missing', () => {
        expect(triageDraftConfig('readMatch', 'Fm3h', {})).toEqual({ problems: [expect.stringContaining('readMatch takes no draft')] })
        expect(triageDraftConfig('match', 'Fm3h', undefined)).toEqual({ problems: [expect.stringContaining('no base configuration for match')] })
        expect(triageDraftConfig('match', 'NoSuchDraft', {})).toEqual({ problems: [expect.stringContaining('NoSuchDraft.ask.txt is not in'), expect.stringContaining('NoSuchDraft.texts.json is not in')] })
    })
})

describe('a variant merged on triage\'s records', () => {
    let root: string
    beforeAll(() => { root = mkdtempSync(join(tmpdir(), 'triageArm-')) })
    afterAll(() => rmSync(root, { recursive: true, force: true }))

    it('runs from the record, merges into the base with every code entry fresh, and grades as r2 did', async () => {
        const recipe = TRIAGE_RECIPES['fm3h-r2']
        const study = { ...triage, root }
        const { entries, configurations } = await triageImport(recipe)
        const imported = await importByReplay({ study, arm: recipe.arm, template: recipe.template, request, configurations, entries })
        expect('recorded' in imported).toBe(true)

        // A variant from the same draft: the same text, so the record answers every call it makes.
        expect(draftIntoArm({ study, arm: recipe.arm, node: 'match', draft: 'Fm3h', variant: 'same' })).toMatchObject({ target: { variant: 'same' } })
        const replays = new Map(request.combinations.map((combination) => [combination, replayConverse(entries.filter(({ cell }) => cell === combination))]))
        const ran = await runGraph({
            study, arm: recipe.arm, template: recipe.template, request: { ...request, variants: { match: 'same' } }, perCall: 1,
            send: async (payload) => handleGraphRun(JSON.parse(JSON.stringify(payload)) as Record<string, unknown>, { converse: replays.get(payload.request.combinations[0])!.converse, build: 'import' }),
        })
        if ('refusals' in ran) {
            throw new Error(ran.refusals.join('; '))
        }
        expect(ran.batches.every(({ status }) => status === 'ok')).toBe(true)
        const store = recordStore(root)
        const variantSlots = [...store.workingSet(recipe.arm).values()].filter(({ key }) => key.variant === 'same')
        expect(variantSlots.length).toBeGreaterThan(0)

        const merged = merge({ study, arm: recipe.arm, template: recipe.template, node: 'match', variant: 'same', write: true })
        if ('refusals' in merged) {
            throw new Error(merged.refusals.join('; '))
        }
        expect(merged).toMatchObject({ dropped: [], naming: [], written: true })
        expect(merged.moved).toBeGreaterThan(variantSlots.length)
        expect(merged.overwritten).toBe(merged.moved)
        expect(merged.removed).toEqual([])
        expect(store.readArmConfig(recipe.arm).match).toEqual({ base: configurations.match.base })

        const working = store.workingSet(recipe.arm)
        expect([...working.values()].filter(({ key }) => key.variant !== undefined)).toEqual([])
        const report = coverage(graphTemplates[recipe.template], request, { corpus: triage.corpus, pins: store.pinIndex(), config: store.readArmConfig(recipe.arm) }, working)
        if ('refusals' in report) {
            throw new Error(report.refusals.join('; '))
        }
        expect(report.slots.filter(({ status }) => status === 'staleByShape' || status === 'staleByContract')).toEqual([])
        expect(prune({ study, arm: recipe.arm, template: recipe.template })).toMatchObject({ removed: [] })

        const graded = grade({ study, arm: recipe.arm, template: recipe.template, request })
        if ('refusals' in graded) {
            throw new Error(graded.refusals.join('; '))
        }
        expect(graded.measurement.totals.grounding).toMatchObject({ right: 32, of: 42 })
        expect(graded.measurement.totals.route).toMatchObject({ right: 34, of: 40 })
        expect(graded.measurement.totals.wrongYes.wrong).toBe(0)
    })
})
