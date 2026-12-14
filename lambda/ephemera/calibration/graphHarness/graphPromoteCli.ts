//
// Promotes reviewed entries to goldens, or keeps them as named inputs (calibration/graphHarness/AGENT.md, "Promotion"; GH-5): the user's
// deliberate act. From lambda/ephemera:
//
//   npm run calibration -- graph-promote <study> <arm> --node <node> --combinations <id,…> [--pins …] [--variants …] [--named <name>] [--note <text>]
//
// The request's pins and variants pick the slot whose entry is promoted. --combinations is required: promotion is never by default.
//
import { resolve } from 'path'
import { parseGraphArgs } from './graphArgs'
import { promote } from './promote'
import { studies } from './studies'

const usage = 'usage: npm run calibration -- graph-promote <study> <arm> --node <node> --combinations <id,…> [--template <id>] [--pins …] [--variants …] [--named <name>] [--note <text>]'

export const main = (args: readonly string[]): number => {
    const parsed = parseGraphArgs(args, studies, { terminalsOptional: true })
    if ('problems' in parsed || parsed.flags['--node'] === undefined || parsed.flags['--combinations'] === undefined) {
        console.error(`${'problems' in parsed ? `${parsed.problems.join('\n')}\n` : '--node and --combinations are required\n'}${usage}`)
        return 1
    }
    const result = promote({
        study: { root: resolve(process.cwd(), parsed.study.root), corpus: parsed.study.corpus },
        arm: parsed.arm,
        template: parsed.template,
        request: parsed.request,
        node: parsed.flags['--node'],
        ...(parsed.flags['--named'] === undefined ? {} : { named: parsed.flags['--named'] }),
        ...(parsed.flags['--note'] === undefined ? {} : { note: parsed.flags['--note'] }),
    })
    if ('refusals' in result) {
        console.error(`refused:\n${result.refusals.join('\n')}`)
        return 1
    }
    result.promoted.forEach(({ combination, written }) => console.log(
        'name' in written ? `${written.node} in ${combination}: named input ${written.name}` : `${written.node} in ${combination}: golden v${written.version}`,
    ))
    return 0
}
