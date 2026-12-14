//
// The archive (calibration/graphHarness/AGENT.md, "The archive"; GH-8). From lambda/ephemera:
//
//   npm run calibration -- graph-keep <study> <arm> keep <measurement id> --reason <text> --kind highWater|openQuestion|rollback
//   npm run calibration -- graph-keep <study> <arm> release <measurement id>
//   npm run calibration -- graph-keep <study> <arm> regrade <measurement id> [--label <text>] [--no-write]
//   npm run calibration -- graph-keep <study> <new arm> branch <keep id>
//
// A keep copies the measurement and its whole lineage to the study's archive/, refused where any of it has left the working set (a later
// run replaced it; a rerun that changed nothing leaves it). A regrade grades the same entries under today's expectations into a
// new measurement, written unless --no-write; compare the two with graph-read compare. A branch starts a new arm from a keep: its working
// set seeded from the keep's entries and its config/ from the keep's (GH-7), so nothing is rerun.
//
import { resolve } from 'path'
import { branch, keep, regrade, release } from './archive'
import { leadingWords } from './graphArgs'
import { missLines, notProvidedLines } from './grade'
import type { KeepKind } from './records'
import { footerFor } from './size'
import { recordStore } from './store'
import { studies } from './studies'

const usage = [
    'usage: npm run calibration -- graph-keep <study> <arm> keep <measurement id> --reason <text> --kind highWater|openQuestion|rollback',
    '       npm run calibration -- graph-keep <study> <arm> release <measurement id>',
    '       npm run calibration -- graph-keep <study> <arm> regrade <measurement id> [--label <text>] [--no-write]',
    '       npm run calibration -- graph-keep <study> <new arm> branch <keep id>',
].join('\n')

const KINDS: readonly KeepKind[] = ['highWater', 'openQuestion', 'rollback']

export const main = (args: readonly string[]): number => {
    const { words, rest } = leadingWords(args)
    const [studyId, arm, action, id] = words
    const found = studyId === undefined ? undefined : studies[studyId]
    if (found === undefined || arm === undefined || action === undefined || id === undefined) {
        console.error(`a study (one of: ${Object.keys(studies).join(', ')}), an arm, an action and a measurement id are required\n${usage}`)
        return 1
    }
    const study = { ...found, root: resolve(process.cwd(), found.root) }
    const flags = Object.fromEntries(rest.flatMap((flag, index) => (flag.startsWith('--') && index + 1 < rest.length && !rest[index + 1].startsWith('--') ? [[flag, rest[index + 1]]] : [])))
    if (action === 'keep') {
        const kind = flags['--kind'] as KeepKind | undefined
        if (flags['--reason'] === undefined || kind === undefined || !KINDS.includes(kind)) {
            console.error(`keep needs --reason and --kind (${KINDS.join(', ')})\n${usage}`)
            return 1
        }
        const result = keep({ study, arm, measurementId: id, reason: flags['--reason'], kind })
        if ('refusals' in result) {
            console.error(`refused:\n${result.refusals.join('\n')}`)
            return 1
        }
        console.log(`kept ${id} (${kind}): ${result.lineage.entries.length} entries, ${result.lineage.pins.goldens.length} goldens, ${result.lineage.pins.named.length} named inputs, ${result.lineage.elements.length} elements`)
        console.log(footerFor(studyId, study))
        return 0
    }
    if (action === 'release') {
        const result = release(study.root, id)
        if ('refusals' in result) {
            console.error(`refused:\n${result.refusals.join('\n')}`)
            return 1
        }
        console.log(`released ${id}`)
        console.log(footerFor(studyId, study))
        return 0
    }
    if (action === 'regrade') {
        const result = regrade({ study, arm, measurementId: id, ...(flags['--label'] === undefined ? {} : { label: flags['--label'] }) })
        if ('refusals' in result) {
            console.error(`refused:\n${result.refusals.join('\n')}`)
            return 1
        }
        Object.entries(result.measurement.totals).forEach(([name, { right, of }]) => console.log(`${name}: ${right}/${of} right`))
        missLines(result.measurement).forEach((line) => console.log(line))
        result.unresolved.forEach((line) => console.log(`unresolved: ${line}`))
        result.unreached.forEach((line) => console.log(`unreached: ${line}`))
        result.handDropped.forEach((line) => console.log(`hand verdict dropped: ${line}`))
        notProvidedLines(result.notProvided, result.measurement.template ?? '').forEach((line) => console.log(line))
        if (!rest.includes('--no-write')) {
            recordStore(study.root).writeMeasurement(result.measurement)
            console.log(`measurement ${result.measurement.id} written`)
        }
        return 0
    }
    if (action === 'branch') {
        const result = branch({ root: study.root, keepId: id, arm })
        if ('refusals' in result) {
            console.error(`refused:\n${result.refusals.join('\n')}`)
            return 1
        }
        console.log(`branched ${arm} from ${id}: ${result.branched.entries} entries, and its configurations`)
        console.log(footerFor(studyId, study))
        return 0
    }
    console.error(`unknown action ${action}\n${usage}`)
    return 1
}
