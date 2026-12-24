//
// Runs a graph template over a study's arm on EphemeraCalibrationFunction and records what returns (calibration/graphHarness/AGENT.md,
// "The CLIs"). From lambda/ephemera:
//
//   AWS_PROFILE=<profile> CALIBRATION_FUNCTION=<function name> npm run calibration -- graph-run <study> <arm> --terminals <node,…> [options]
//
// A probe run (--probe) and a dry run (--dry-run) record nothing; --out writes every response. --fresh, with --probe, sends no candidates,
// so every prompt slot is called afresh and its response carries its trace (a reused tool loop has none). Exits 1 on a refusal or a failed batch. A run
// that records ends with the study's size line ("Size").
//
import { readFileSync, writeFileSync } from 'fs'
import { resolve } from 'path'
import { LambdaClient } from '@aws-sdk/client-lambda'
import { lambdaClientConfig } from '../invokeProbe'
import { GRAPH_ARGS_USAGE, lambdaSend, parseGraphArgs } from './graphArgs'
import { runGraph } from './runGraph'
import { footerFor } from './size'
import { studies } from './studies'

const usage = `usage: AWS_PROFILE=<profile> CALIBRATION_FUNCTION=<function name> npm run calibration -- graph-run ${GRAPH_ARGS_USAGE}`

export const main = async (args: readonly string[]): Promise<number> => {
    const parsed = parseGraphArgs(args, studies)
    const functionName = process.env.CALIBRATION_FUNCTION
    if ('problems' in parsed) {
        console.error(`${parsed.problems.join('\n')}\n${usage}`)
        return 1
    }
    if (!process.env.AWS_PROFILE || !functionName) {
        console.error(`AWS_PROFILE and CALIBRATION_FUNCTION must both be set\n${usage}`)
        return 1
    }

    const client = new LambdaClient(lambdaClientConfig())
    const root = resolve(process.cwd(), parsed.study.root)
    return runGraph({
        study: { root, corpus: parsed.study.corpus },
        arm: parsed.arm,
        template: parsed.template,
        request: parsed.request,
        send: lambdaSend((command) => client.send(command), functionName),
        ...(parsed.perCall === undefined ? {} : { perCall: parsed.perCall }),
        ...(parsed.gapMs === undefined ? {} : { gapMs: parsed.gapMs }),
        ...(parsed.probePath === undefined ? {} : { probe: JSON.parse(readFileSync(parsed.probePath, 'utf8')) }),
        ...(parsed.fresh ? { refresh: true } : {}),
        dryRun: parsed.dryRun,
    }).then((report) => {
        if ('refusals' in report) {
            console.error(`refused:\n${report.refusals.join('\n')}`)
            return 1
        }
        report.unpaired.forEach((problem) => console.log(`unpaired: ${problem}`))
        report.batches.forEach(({ combinations, status, calls, counts, problems }) => console.log(
            `${combinations.join(',')}: ${status}${calls === undefined ? '' : `, ${calls} calls`}${counts === undefined ? '' : ` (${Object.entries(counts).map(([label, n]) => `${n} ${label}`).join(', ')})`}${problems === undefined ? '' : `: ${problems.join('; ')}`}`,
        ))
        report.warnings.forEach((warning) => console.log(`warning: ${warning}`))
        if (parsed.outPath !== undefined) {
            writeFileSync(parsed.outPath, `${JSON.stringify(report.responses, null, 2)}\n`)
        }
        if (parsed.probePath === undefined && !parsed.dryRun) {
            console.log(footerFor(parsed.studyId, { root, templates: parsed.study.templates }))
        }
        return report.batches.some(({ status }) => status === 'failed') ? 1 : 0
    })
}
