//
// The records' size (calibration/graphHarness/AGENT.md, "Size"). From lambda/ephemera:
//
//   npm run graph-size -- [<study> [<arm>]]
//
// Every study with none named. Prints markdown; never invokes the lambda.
//
import { resolve } from 'path'
import { onlyArm, parseSizeArgs, recordSizes, sizeMarkdown } from './size'
import { studies } from './studies'

const parsed = parseSizeArgs(process.argv.slice(2), studies)
if ('problems' in parsed) {
    console.error(`${parsed.problems.join('\n')}\nusage: npm run graph-size -- [<study> [<arm>]]`)
    process.exit(1)
}
const sizes = parsed.studyIds.map((id) => {
    const size = recordSizes(id, { ...studies[id], root: resolve(process.cwd(), studies[id].root) })
    return parsed.arm === undefined ? size : onlyArm(size, parsed.arm)
})
console.log(sizeMarkdown(sizes))
