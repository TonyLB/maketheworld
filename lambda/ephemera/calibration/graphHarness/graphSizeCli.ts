//
// The records' size (calibration/graphHarness/AGENT.md, "Size"). From lambda/ephemera:
//
//   npm run calibration -- graph-size [<study> [<arm>]]
//
// Every study with none named. Prints markdown; never invokes the lambda.
//
import { resolve } from 'path'
import { onlyArm, parseSizeArgs, recordSizes, sizeMarkdown } from './size'
import { studies } from './studies'

export const main = (args: readonly string[]): number => {
    const parsed = parseSizeArgs(args, studies)
    if ('problems' in parsed) {
        console.error(`${parsed.problems.join('\n')}\nusage: npm run calibration -- graph-size [<study> [<arm>]]`)
        return 1
    }
    const sizes = parsed.studyIds.map((id) => {
        const size = recordSizes(id, { ...studies[id], root: resolve(process.cwd(), studies[id].root) })
        return parsed.arm === undefined ? size : onlyArm(size, parsed.arm)
    })
    console.log(sizeMarkdown(sizes))
    return 0
}
