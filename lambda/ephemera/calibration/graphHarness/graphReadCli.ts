//
// The reading tools over an arm's records (calibration/graphHarness/AGENT.md, "Reading"). From lambda/ephemera:
//
//   npm run graph-read -- <study> <arm> ledger
//   npm run graph-read -- <study> <arm> compare <measurement id> <measurement id> …
//   npm run graph-read -- <study> <arm> tally <node> [--path <field.path>]
//   npm run graph-read -- <study> <arm> preview <node> [--combinations …] [--pins …] [--variants …]
//   npm run graph-read -- <study> <arm> shape <node>
//
// Every view prints markdown. Measurements are found in the arm's measurements/, or in the archive where they were kept. A preview is a
// dry run in process, on the working tree's code; `graph-coverage --dry-run` checks against the deployed code. A shape view reads a node's
// entries' whole shapes through the upstream entries' records, each distinct shape once, with the combinations under it.
//
import { existsSync, readFileSync } from 'fs'
import { join, resolve } from 'path'
import { leadingWords, parseGraphArgs } from './graphArgs'
import { compareMarkdown, ledgerMarkdown, previewMarkdown, previewRenders, shapesMarkdown, shapesOfNode, tallyNode } from './read'
import type { Measurement } from './records'
import { recordStore } from './store'
import { studies } from './studies'

const usage = [
    'usage: npm run graph-read -- <study> <arm> ledger',
    '       npm run graph-read -- <study> <arm> compare <measurement id> <measurement id> …',
    '       npm run graph-read -- <study> <arm> tally <node> [--path <field.path>]',
    '       npm run graph-read -- <study> <arm> preview <node> [--combinations …] [--pins …] [--variants …]',
    '       npm run graph-read -- <study> <arm> shape <node>',
].join('\n')

const main = async (): Promise<number> => {
    const { words, rest } = leadingWords(process.argv.slice(2))
    const [studyId, arm, view, ...ids] = words
    const study = studyId === undefined ? undefined : studies[studyId]
    if (study === undefined || arm === undefined || view === undefined) {
        console.error(`a study (one of: ${Object.keys(studies).join(', ')}), an arm and a view are required\n${usage}`)
        return 1
    }
    const root = resolve(process.cwd(), study.root)
    const store = recordStore(root)
    const found = (id: string): Measurement | undefined => store.listMeasurements(arm).find((measurement) => measurement.id === id)
        ?? (existsSync(join(root, 'archive', id, 'measurement.json')) ? JSON.parse(readFileSync(join(root, 'archive', id, 'measurement.json'), 'utf8')) as Measurement : undefined)
    if (view === 'ledger') {
        console.log(ledgerMarkdown(store.listMeasurements(arm)))
        return 0
    }
    if (view === 'compare') {
        const measurements = ids.map((id) => ({ id, measurement: found(id) }))
        const missing = measurements.filter(({ measurement }) => measurement === undefined).map(({ id }) => id)
        if (ids.length < 2 || missing.length > 0) {
            console.error(`${missing.length > 0 ? `no measurement ${missing.join(', ')}` : 'compare needs two measurements or more'}\n${usage}`)
            return 1
        }
        console.log(compareMarkdown(measurements.map(({ measurement }) => measurement as Measurement)))
        return 0
    }
    const flags = Object.fromEntries(rest.flatMap((flag, index) => (flag.startsWith('--') && index + 1 < rest.length ? [[flag, rest[index + 1]]] : [])))
    if (view === 'tally' && ids.length === 1) {
        const rows = tallyNode(store.workingSet(arm).values(), ids[0], flags['--path'])
        console.log(['| count | value | combinations |', '| --- | --- | --- |', ...rows.map(({ count, value, combinations }) =>
            `| ${count} | ${value.replace(/\|/g, '\\|').replace(/\n/g, ' ')} | ${combinations.join(', ')} |`)].join('\n'))
        return 0
    }
    if (view === 'shape' && ids.length === 1) {
        const shapes = shapesOfNode(store.workingSet(arm), ids[0])
        console.log(shapes.length === 0 ? `no entries of ${ids[0]} in ${arm}'s working set` : shapesMarkdown(ids[0], shapes))
        return 0
    }
    if (view === 'preview' && ids.length === 1) {
        const parsed = parseGraphArgs([studyId, arm, '--terminals', ids[0], ...rest], studies)
        if ('problems' in parsed) {
            console.error(`${parsed.problems.join('\n')}\n${usage}`)
            return 1
        }
        const report = await previewRenders({ study: { root, corpus: study.corpus }, arm, template: parsed.template, request: parsed.request })
        if ('refusals' in report) {
            console.error(`refused:\n${report.refusals.join('\n')}`)
            return 1
        }
        report.problems.forEach((problem) => console.error(`failed: ${problem}`))
        console.log(previewMarkdown(report.slots))
        return 0
    }
    console.error(`unknown view ${view}, or its arguments are wrong\n${usage}`)
    return 1
}

main().then((code) => process.exit(code)).catch((error: unknown) => {
    console.error(error instanceof Error ? `${error.name}: ${error.message}` : String(error))
    process.exit(1)
})
