//
// Edits to an arm (calibration/graphHarness/AGENT.md, "Arms: drafts, merge and prune"). From lambda/ephemera:
//
//   npm run calibration -- graph-arm <study> <arm> draft <node> <draft> [--variant <name>]
//   npm run calibration -- graph-arm <study> <arm> merge <node> <variant> [--template <id>] [--keep <variant,…>] [--no-write] [--force]
//   npm run calibration -- graph-arm <study> <arm> prune [--template <id>] [--no-write] [--force]
//   AWS_PROFILE=<profile> CALIBRATION_FUNCTION=<function name> npm run calibration -- graph-arm <study> <arm> prune --dry-run --terminals <node,…> […]
//
// A draft writes a node's base, or a variant, from the study's draft files; it never invokes the lambda. A merge adopts a variant as the
// base, moving its entries so nothing is rerun, and sweeps what named the dropped variants. A prune deletes what can't be used again; with
// --dry-run it asks the lambda which prompt entries are stale by render, and deletes those too; it also deletes the arm's sample scratch
// files (GH-12), never refusing for them. A merge and a prune write unless --no-write, and refuse while an unkept measurement names an
// entry they would remove, unless --force.
//
import { resolve } from 'path'
import { LambdaClient } from '@aws-sdk/client-lambda'
import { lambdaClientConfig } from '../invokeProbe'
import { GRAPH_ARM_USAGE, lambdaSend, parseArmCommand } from './graphArgs'
import { runGraph, type PromptStanding } from './runGraph'
import { footerFor } from './size'
import { studies } from './studies'
import { draftIntoArm, merge, prune, type Removal } from './workingSet'

const removalLines = (removed: readonly Removal[], verb: string): string[] => [
    `${verb} ${removed.length} ${removed.length === 1 ? 'entry' : 'entries'}`,
    ...removed.map(({ key, reason }) => `- ${key.node}${key.variant === undefined ? '' : `@${key.variant}`} in ${key.combination}: ${reason}`),
]

const namingLines = (naming: readonly string[], written: boolean, write: boolean): string[] => (naming.length === 0 ? [] : [
    `unkept measurements naming an entry it removes: ${naming.join(', ')}`,
    ...(write && !written ? ['refused: keep them first (graph-keep keep), or pass --force'] : []),
])

export const main = async (argv: readonly string[]): Promise<number> => {
    const command = parseArmCommand(argv, studies)
    if ('problems' in command) {
        console.error(`${command.problems.join('\n')}\n${GRAPH_ARM_USAGE}`)
        return 1
    }
    if (command.action === 'draft') {
        const study = { ...command.study, root: resolve(process.cwd(), command.study.root), ...(command.study.drafts === undefined ? {} : { drafts: { ...command.study.drafts, dir: resolve(process.cwd(), command.study.drafts.dir) } }) }
        const change = draftIntoArm({ study, arm: command.arm, node: command.node, draft: command.draft, ...(command.variant === undefined ? {} : { variant: command.variant }) })
        if ('refusals' in change) {
            console.error(`refused:\n${change.refusals.join('\n')}`)
            return 1
        }
        const target = change.target === 'base' ? 'base' : `variant ${change.target.variant}`
        console.log(`${change.node} ${target}: ${change.before === change.after ? `unchanged (${change.after})` : `${change.before ?? 'none'} -> ${change.after}`}`)
        return 0
    }
    const { args } = command
    const study = { ...args.study, root: resolve(process.cwd(), args.study.root) }
    if (command.action === 'merge') {
        const report = merge({ study, arm: args.arm, template: args.template, node: command.node, variant: command.variant, keep: command.keep, write: command.write, force: command.force })
        if ('refusals' in report) {
            console.error(`refused:\n${report.refusals.join('\n')}`)
            return 1
        }
        console.log(`${command.node}@${command.variant} ${report.written ? 'merged into' : 'would merge into'} the base: ${report.moved} entries moved, ${report.overwritten} base entries replaced${report.dropped.length === 0 ? '' : `; variants dropped: ${report.dropped.join(', ')}`}`)
        removalLines(report.removed, report.written ? 'swept' : 'would sweep').forEach((line) => console.log(line))
        namingLines(report.naming, report.written, command.write).forEach((line) => console.log(line))
        if (report.written) {
            console.log(footerFor(args.studyId, study))
        }
        return command.write && !report.written ? 1 : 0
    }
    let promptStanding: Map<string, PromptStanding> | undefined
    if (args.dryRun) {
        const functionName = process.env.CALIBRATION_FUNCTION
        if (!process.env.AWS_PROFILE || !functionName) {
            console.error(`--dry-run invokes the lambda: AWS_PROFILE and CALIBRATION_FUNCTION must both be set\n${GRAPH_ARM_USAGE}`)
            return 1
        }
        const client = new LambdaClient(lambdaClientConfig())
        const dry = await runGraph({
            study, arm: args.arm, template: args.template, request: args.request, send: lambdaSend((sent) => client.send(sent), functionName), dryRun: true,
            ...(args.perCall === undefined ? {} : { perCall: args.perCall }),
        })
        if ('refusals' in dry) {
            console.error(`refused:\n${dry.refusals.join('\n')}`)
            return 1
        }
        const failed = dry.batches.filter(({ status }) => status === 'failed')
        if (failed.length > 0) {
            failed.forEach(({ combinations, problems }) => console.error(`dry run failed for ${combinations.join(',')}: ${problems?.join('; ')}`))
            return 1
        }
        promptStanding = dry.promptStanding
    }
    const report = prune({ study, arm: args.arm, template: args.template, write: command.write, force: command.force, ...(promptStanding === undefined ? {} : { promptStanding }) })
    if ('refusals' in report) {
        console.error(`refused:\n${report.refusals.join('\n')}`)
        return 1
    }
    removalLines(report.removed, report.written ? 'pruned' : 'would prune').forEach((line) => console.log(line))
    if (report.uncheckedPrompts > 0) {
        console.log(`${report.uncheckedPrompts} prompt entries kept, unchecked: --dry-run checks them by render`)
    }
    namingLines(report.naming, report.written, command.write).forEach((line) => console.log(line))
    if (report.scratch.length > 0) {
        console.log(`${command.write ? 'deleted' : 'would delete'} ${report.scratch.length} sample scratch ${report.scratch.length === 1 ? 'file' : 'files'}: ${report.scratch.join(', ')}`)
    }
    if (report.written || (command.write && report.scratch.length > 0)) {
        console.log(footerFor(args.studyId, study))
    }
    return command.write && !report.written && report.removed.length > 0 ? 1 : 0
}
