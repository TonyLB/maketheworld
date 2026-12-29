//
// The durability classifier's cost report from a sample's scratch (the durabilityFanOut plan, Slice 3 (b)). From lambda/ephemera:
//
//   npm run calibration -- durability-cost <arm> <measurement id>
//
// Reads `arms/<arm>/sampleScratch/<measurement id>.json` (written by `graph-grade … --sample <n> --scratch`); never invokes the lambda.
//
import { resolve } from 'path'
import { recordStore } from '../../graphHarness/store'
import { studies } from '../../graphHarness/studies'
import { costReportLines, costReportOf, planCostsOf } from './costReport'

const usage = 'usage: npm run calibration -- durability-cost <arm> <measurement id>'

export const main = (args: readonly string[]): number => {
    if (args.length !== 2) {
        console.error(usage)
        return 1
    }
    const [arm, measurement] = args
    const scratch = recordStore(resolve(process.cwd(), studies.durability.root)).readSampleScratch(arm, measurement)
    if (scratch === undefined) {
        console.error(`no sample scratch ${measurement} in arm ${arm}\n${usage}`)
        return 1
    }
    console.log(costReportLines(costReportOf(planCostsOf(scratch))).join('\n'))
    return 0
}
