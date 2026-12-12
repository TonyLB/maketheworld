//
// Imports one of triage's committed batch sets into its arm of the triage study (calibration/graphHarness/AGENT.md, "Importing"): a run
// whose model is the record, so no model is called and nothing is invoked. A miss (a text the graph would send that the batch never sent,
// in a row it made calls for, or a reply the graph never asks for) fails the import whole, and nothing is written. From lambda/ephemera:
//
//   npm run graph-import -- triage <recipe>
//
// Recipes: graphImport.ts's `TRIAGE_RECIPES`. An import is a refresh: it replaces the arm's entries in every slot it reaches, so keep a
// measurement first if its lineage is wanted.
//
import { resolve } from 'path'
import { importByReplay } from '../../graphHarness/replayImport'
import { footerFor } from '../../graphHarness/size'
import { studies } from '../../graphHarness/studies'
import { TRIAGE_RECIPES, triageImport } from './graphImport'

const USAGE = `usage: npm run graph-import -- triage <recipe>\nrecipes: ${Object.keys(TRIAGE_RECIPES).join(', ')}`

const [studyId, name, ...rest] = process.argv.slice(2)
const recipe = name === undefined ? undefined : TRIAGE_RECIPES[name]
if (studyId !== 'triage' || recipe === undefined || rest.length > 0) {
    console.error(USAGE)
    process.exit(1)
}

// Building a fixture's scene logs; the import's own report is what matters here.
const log = console.log
console.log = () => {}
console.info = () => {}

const study = { ...studies.triage, root: resolve(process.cwd(), studies.triage.root) }
const request = { terminals: ['join'], combinations: Object.keys(study.corpus.combinations) }

const main = async () => {
    const { entries, configurations } = await triageImport(recipe)
    const report = await importByReplay({ study, arm: recipe.arm, template: recipe.template, request, configurations, entries })
    if ('refusals' in report) {
        console.error(report.refusals.join('\n'))
        process.exit(1)
    }
    if ('misses' in report) {
        console.error(`${report.misses.length} misses; nothing was written:`)
        report.misses.forEach(({ combination, node, problems }) => console.error(`- ${combination ?? '(all)'} ${node}: ${problems.join('; ')}`))
        process.exit(1)
    }
    const counts: Record<string, number> = {}
    report.recorded.batches.forEach((batch) => Object.entries(batch.counts ?? {}).forEach(([label, n]) => { counts[label] = (counts[label] ?? 0) + n }))
    log(`imported ${name} (${recipe.label}) into ${recipe.arm}: ${report.recorded.batches.length} combinations, no model call; slots ${Object.entries(counts).map(([label, n]) => `${label} ${n}`).join(', ')}`)
    report.recorded.warnings.forEach((warning) => log(`warning: ${warning}`))
    log(footerFor('triage', study))
}

main().catch((error: unknown) => {
    console.error(error instanceof Error ? error.message : String(error))
    process.exit(1)
})
