//
// Hand verdicts (calibration/graphHarness/AGENT.md, "Hand verdicts"). From lambda/ephemera:
//
//   npm run calibration -- graph-hand <study> <arm> sheet <measurement id> <sheet.json>
//   npm run calibration -- graph-hand <study> <arm> record <sheet.json>
//
// `sheet` writes the measurement's ungraded hand verdicts to a file, each with what to look for and the output; fill in each row's
// outcome (right or wrong) and note, then `record` writes them into the measurement and prints its totals. A row left blank is skipped.
// Only an unkept measurement takes them; keep it after.
//
import { existsSync, readFileSync, writeFileSync } from 'fs'
import { resolve } from 'path'
import { leadingWords } from './graphArgs'
import { handSheet, recordHand, type HandSheet } from './hand'
import { studies } from './studies'

const usage = [
    'usage: npm run calibration -- graph-hand <study> <arm> sheet <measurement id> <sheet.json>',
    '       npm run calibration -- graph-hand <study> <arm> record <sheet.json>',
].join('\n')

export const main = (args: readonly string[]): number => {
    const { words, rest } = leadingWords(args)
    const [studyId, arm, action, ...more] = words
    const found = studyId === undefined ? undefined : studies[studyId]
    if (found === undefined || arm === undefined || rest.length > 0) {
        console.error(`a study (one of: ${Object.keys(studies).join(', ')}) and an arm are required\n${usage}`)
        return 1
    }
    const study = { ...found, root: resolve(process.cwd(), found.root) }
    if (action === 'sheet' && more.length === 2) {
        const [measurementId, out] = more
        if (existsSync(out)) {
            console.error(`${out} exists: a sheet never overwrites one, which may hold verdicts not yet recorded`)
            return 1
        }
        const sheet = handSheet(studyId, study, arm, measurementId)
        if ('refusals' in sheet) {
            console.error(`refused:\n${sheet.refusals.join('\n')}`)
            return 1
        }
        writeFileSync(out, `${JSON.stringify(sheet, null, 2)}\n`)
        console.log(`${sheet.rows.length} hand verdict${sheet.rows.length === 1 ? '' : 's'} to grade, written to ${resolve(out)}`)
        return 0
    }
    if (action === 'record' && more.length === 1) {
        const sheet = JSON.parse(readFileSync(more[0], 'utf8')) as HandSheet
        const result = recordHand({ study, studyId, arm, sheet })
        if ('refusals' in result) {
            console.error(`refused, nothing recorded:\n${result.refusals.join('\n')}`)
            return 1
        }
        console.log(`recorded ${result.recorded} hand verdict${result.recorded === 1 ? '' : 's'} on ${result.measurement.id}${result.blank === 0 ? '' : `; ${result.blank} left blank`}`)
        Object.entries(result.measurement.totals).forEach(([name, { right, wrong, ungraded, refused, of }]) => console.log(
            `${name}: ${right}/${of} right, ${wrong} wrong${ungraded === 0 ? '' : `, ${ungraded} ungraded`}${refused === 0 ? '' : `, ${refused} refused`}`,
        ))
        return 0
    }
    console.error(usage)
    return 1
}
