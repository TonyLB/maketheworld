//
// The coverage report for a run request over a study's arm (calibration/graphHarness/AGENT.md, "The coverage report"). From lambda/ephemera:
//
//   npm run graph-coverage -- <study> <arm> --terminals <node,…> [--combinations …] [--pins …] [--variants …]
//   AWS_PROFILE=<profile> CALIBRATION_FUNCTION=<function name> npm run graph-coverage -- … --dry-run
//
// With --dry-run, the lambda renders and compares with model calls off, so prompt slots are reported fresh or stale by render in place of
// unchecked. Prints the counts, then every pin and slot that is not valid or fresh, with its reasons.
//
import { resolve } from 'path'
import { LambdaClient } from '@aws-sdk/client-lambda'
import { lambdaClientConfig } from '../invokeProbe'
import { graphTemplates } from '../graphRun/templates'
import { coverage } from './coverage'
import { GRAPH_ARGS_USAGE, lambdaSend, parseGraphArgs } from './graphArgs'
import { runGraph, type PromptStanding } from './runGraph'
import { recordStore } from './store'
import { studies } from './studies'

const usage = `usage: npm run graph-coverage -- ${GRAPH_ARGS_USAGE}`

const main = async (): Promise<number> => {
    const parsed = parseGraphArgs(process.argv.slice(2), studies)
    if ('problems' in parsed) {
        console.error(`${parsed.problems.join('\n')}\n${usage}`)
        return 1
    }
    const root = resolve(process.cwd(), parsed.study.root)
    let promptStanding: Map<string, PromptStanding> | undefined
    if (parsed.dryRun) {
        const functionName = process.env.CALIBRATION_FUNCTION
        if (!process.env.AWS_PROFILE || !functionName) {
            console.error(`--dry-run invokes the lambda: AWS_PROFILE and CALIBRATION_FUNCTION must both be set\n${usage}`)
            return 1
        }
        const client = new LambdaClient(lambdaClientConfig())
        const dry = await runGraph({
            study: { root, corpus: parsed.study.corpus }, arm: parsed.arm, template: parsed.template, request: parsed.request,
            send: lambdaSend((command) => client.send(command), functionName), dryRun: true,
            ...(parsed.gapMs === undefined ? {} : { gapMs: parsed.gapMs }),
            ...(parsed.perCall === undefined ? {} : { perCall: parsed.perCall }),
        })
        if ('refusals' in dry) {
            console.error(`refused:\n${dry.refusals.join('\n')}`)
            return 1
        }
        dry.batches.filter(({ status }) => status === 'failed').forEach(({ combinations, problems }) => console.error(`dry run failed for ${combinations.join(',')}: ${problems?.join('; ')}`))
        promptStanding = dry.promptStanding
    }
    const store = recordStore(root)
    const report = coverage(
        graphTemplates[parsed.template], parsed.request,
        { corpus: parsed.study.corpus, pins: store.pinIndex(), config: store.readArmConfig(parsed.arm) }, store.workingSet(parsed.arm), promptStanding,
    )
    if ('refusals' in report) {
        console.error(`refused:\n${report.refusals.join('\n')}`)
        return 1
    }
    console.log(`pins: ${Object.entries(report.counts.pins).map(([status, n]) => `${n} ${status}`).join(', ')}`)
    console.log(`slots: ${Object.entries(report.counts.slots).map(([status, n]) => `${n} ${status}`).join(', ')}`)
    report.pins.filter(({ status }) => status !== 'valid').forEach(({ combination, node, status, reasons }) => console.log(`pin ${node} in ${combination}: ${status}${reasons.length === 0 ? '' : ` (${reasons.join('; ')})`}`))
    report.slots.filter(({ status }) => status !== 'fresh').forEach(({ readable, status, reasons }) => console.log(`${status}: ${readable}${reasons.length === 0 ? '' : ` (${reasons.join('; ')})`}`))
    return 0
}

main().then((code) => process.exit(code)).catch((error: unknown) => {
    console.error(error instanceof Error ? `${error.name}: ${error.message}` : String(error))
    process.exit(1)
})
