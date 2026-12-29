//
// Grades an arm's recorded results for a run request into a measurement (calibration/graphHarness/AGENT.md, "Grading"). From lambda/ephemera:
//
//   npm run calibration -- graph-grade <study> <arm> --terminals <node,…> [--combinations …] [--pins …] [--variants …] [--label <text>] [--no-write]
//   AWS_PROFILE=<profile> CALIBRATION_FUNCTION=<function name> npm run calibration -- graph-grade … --sample <n> --extent node|chain [--scratch]
//
// Prints the totals, then every verdict that is not right, with what was given; writes the measurement to the arm's measurements/ unless
// --no-write. With --cold (the durabilityFanOut plan's DF-3), a sample's segmented calls carry a trial marker, so each sample and
// combination writes its prompt cache afresh. A sample runs the request <n> more times on the lambda, recording nothing, grades each run, and writes its summary:
// the totals, each sample's, and each cell's counts. With --scratch it also writes the per-sample verdicts and every output the
// samples produced to the arm's ignored sampleScratch/, for reading by hand; prune deletes it once read.
//
import { resolve } from 'path'
import { LambdaClient } from '@aws-sdk/client-lambda'
import { lambdaClientConfig } from '../invokeProbe'
import { grade, missLines, notProvidedLines, sample } from './grade'
import { GRAPH_ARGS_USAGE, lambdaSend, parseGraphArgs } from './graphArgs'
import type { Measurement, Verdict } from './records'
import { recordStore } from './store'
import { footerFor } from './size'
import { studies } from './studies'

const usage = `usage: npm run calibration -- graph-grade ${GRAPH_ARGS_USAGE} [--label <text>] [--sample <n> --extent node|chain [--scratch] [--cold]] [--no-write]`

export const main = async (args: readonly string[]): Promise<number> => {
    const parsed = parseGraphArgs(args, studies)
    if ('problems' in parsed) {
        console.error(`${parsed.problems.join('\n')}\n${usage}`)
        return 1
    }
    const study = { ...parsed.study, root: resolve(process.cwd(), parsed.study.root) }
    const label = parsed.flags['--label']
    const base = { study, arm: parsed.arm, template: parsed.template, request: parsed.request, ...(label === undefined ? {} : { label }) }
    let measurement: Measurement
    let verdicts: Verdict[]
    let notes: string[]
    let writeScratch = () => {}
    const scratch = parsed.switches.includes('--scratch')
    if (scratch && parsed.flags['--sample'] === undefined) {
        console.error(`--scratch keeps a sample's outputs: it needs --sample\n${usage}`)
        return 1
    }
    const cold = parsed.switches.includes('--cold')
    if (cold && parsed.flags['--sample'] === undefined) {
        console.error(`--cold marks a sample's calls so each writes its prompt cache afresh: it needs --sample\n${usage}`)
        return 1
    }
    if (parsed.flags['--sample'] !== undefined) {
        const times = Number(parsed.flags['--sample'])
        const extent = parsed.flags['--extent']
        const functionName = process.env.CALIBRATION_FUNCTION
        if (!(Number.isInteger(times) && times > 0) || (extent !== 'node' && extent !== 'chain')) {
            console.error(`--sample needs a positive whole number and --extent node or chain\n${usage}`)
            return 1
        }
        if (!process.env.AWS_PROFILE || !functionName) {
            console.error(`--sample invokes the lambda: AWS_PROFILE and CALIBRATION_FUNCTION must both be set\n${usage}`)
            return 1
        }
        const client = new LambdaClient(lambdaClientConfig())
        const report = await sample({
            ...base, times, extent, send: lambdaSend((command) => client.send(command), functionName),
            ...(parsed.perCall === undefined ? {} : { perCall: parsed.perCall }),
            ...(cold ? { cold: Date.now().toString(36) } : {}),
        })
        if ('refusals' in report) {
            console.error(`refused:\n${report.refusals.join('\n')}`)
            return 1
        }
        measurement = report.measurement
        verdicts = report.verdicts
        if (scratch) {
            writeScratch = () => console.log(`scratch ${recordStore(study.root).writeSampleScratch(report.scratch)} written: delete it once read (graph-arm … prune)`)
        }
        notes = [...report.unreached.map((line) => `unreached: ${line}`), ...notProvidedLines(report.notProvided, base.template), ...report.failures.map((line) => `failed: ${line}`)]
    } else {
        const report = grade(base)
        if ('refusals' in report) {
            console.error(`refused:\n${report.refusals.join('\n')}`)
            return 1
        }
        measurement = report.measurement
        verdicts = report.verdicts
        notes = [...report.unreached.map((line) => `unreached: ${line}`), ...notProvidedLines(report.notProvided, base.template), ...report.warnings.map((line) => `warning: ${line}`)]
    }
    Object.entries(measurement.totals).forEach(([name, { right, wrong, ungraded, refused, of }]) =>
        console.log(`${name}: ${right}/${of} right (${wrong} wrong, ${refused} refused, ${ungraded} ungraded)${measurement.kind === 'sample'
            ? `; by sample ${measurement.perSample.map((totals) => (totals[name] === undefined ? '—' : `${totals[name].right}/${totals[name].of}`)).join(', ')}`
            : ''}`))
    missLines(verdicts).forEach((line) => console.log(line))
    notes.forEach((line) => console.log(line))
    if (!parsed.switches.includes('--no-write')) {
        recordStore(study.root).writeMeasurement(measurement)
        console.log(`measurement ${measurement.id} written`)
    }
    writeScratch()
    if (!parsed.switches.includes('--no-write') || scratch) {
        console.log(footerFor(parsed.studyId, study))
    }
    return 0
}
