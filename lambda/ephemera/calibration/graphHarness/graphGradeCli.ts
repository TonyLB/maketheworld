//
// Grades an arm's recorded results for a run request into a measurement (calibration/graphHarness/AGENT.md, "Grading"). From lambda/ephemera:
//
//   npm run graph-grade -- <study> <arm> --terminals <node,…> [--combinations …] [--pins …] [--variants …] [--label <text>] [--no-write]
//   AWS_PROFILE=<profile> CALIBRATION_FUNCTION=<function name> npm run graph-grade -- … --sample <n> --extent node|chain
//
// Prints the totals, then every verdict that is not right, with what was given; writes the measurement to the arm's measurements/ unless
// --no-write. A sample (GH-10) runs the request <n> more times on the lambda, recording nothing, and grades each run.
//
import { resolve } from 'path'
import { LambdaClient } from '@aws-sdk/client-lambda'
import { lambdaClientConfig } from '../invokeProbe'
import { grade, missLines, notProvidedLines, sample } from './grade'
import { GRAPH_ARGS_USAGE, lambdaSend, parseGraphArgs } from './graphArgs'
import type { Measurement } from './records'
import { recordStore } from './store'
import { footerFor } from './size'
import { studies } from './studies'

const usage = `usage: npm run graph-grade -- ${GRAPH_ARGS_USAGE} [--label <text>] [--sample <n> --extent node|chain] [--no-write]`

const main = async (): Promise<number> => {
    const parsed = parseGraphArgs(process.argv.slice(2), studies)
    if ('problems' in parsed) {
        console.error(`${parsed.problems.join('\n')}\n${usage}`)
        return 1
    }
    const study = { ...parsed.study, root: resolve(process.cwd(), parsed.study.root) }
    const label = parsed.flags['--label']
    const base = { study, arm: parsed.arm, template: parsed.template, request: parsed.request, ...(label === undefined ? {} : { label }) }
    let measurement: Measurement
    let notes: string[]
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
        })
        if ('refusals' in report) {
            console.error(`refused:\n${report.refusals.join('\n')}`)
            return 1
        }
        measurement = report.measurement
        notes = [...report.unreached.map((line) => `unreached: ${line}`), ...notProvidedLines(report.notProvided, base.template), ...report.failures.map((line) => `failed: ${line}`)]
    } else {
        const report = grade(base)
        if ('refusals' in report) {
            console.error(`refused:\n${report.refusals.join('\n')}`)
            return 1
        }
        measurement = report.measurement
        notes = [...report.unreached.map((line) => `unreached: ${line}`), ...notProvidedLines(report.notProvided, base.template), ...report.warnings.map((line) => `warning: ${line}`)]
    }
    Object.entries(measurement.totals).forEach(([name, { right, wrong, ungraded, refused, of }]) =>
        console.log(`${name}: ${right}/${of} right (${wrong} wrong, ${refused} refused, ${ungraded} ungraded)`))
    missLines(measurement).forEach((line) => console.log(line))
    notes.forEach((line) => console.log(line))
    if (!parsed.switches.includes('--no-write')) {
        recordStore(study.root).writeMeasurement(measurement)
        console.log(`measurement ${measurement.id} written`)
        console.log(footerFor(parsed.studyId, study))
    }
    return 0
}

main().then((code) => process.exit(code)).catch((error: unknown) => {
    console.error(error instanceof Error ? `${error.name}: ${error.message}` : String(error))
    process.exit(1)
})
