//
// The durability study's expectations (the durabilityFanOut plan, Slice 2): the user's verdict on each leaf (`durabilityCorpus.ts`; DF-5),
// graded on the `durability` readout, a verdict per leaf. Each leaf is its own expectation, found in the list by its path (`of.path`) and
// graded by the generic `oneOf` on its `durability`, so a sample counts each leaf apart and an unread reply is wrong. Two named totals,
// `durable` and `transient`, read the two apart: a durable step called transient is dropped silently downstream, where a transient one
// called durable is caught (the plan's Slice 3).
//
import type { StepDurability } from '../../../dataSource/actions/actionPlan/actionPlan'
import type { Listed } from '../../../llm/graph'
import { summaryOver, type Summary } from '../../graphHarness/grade'
import type { Expectation } from '../../graphHarness/records'
import { expectationsFrom, readout, type Provides, type ReadoutRow } from '../../graphHarness/readouts'
import { versionedExpectations } from '../../graphHarness/versions'
import { durabilityCases } from '../tryToPersist/durabilityCorpus'
import type { DurabilityReading, durabilityFanOutTemplate, durabilityFanOutWarmTemplate, durabilitySweepTemplate } from './template'

type Verdicts = Readonly<Record<string, StepDurability>>

export const durabilityReadouts = {
    durability: readout<Listed<DurabilityReading>>()({
        expect: (verdicts: Verdicts) => Object.entries(verdicts).map(([path, verdict]) => ({
            suffix: path,
            matcher: { where: { 'of.path': path }, cardinality: 'one' as const },
            rubric: { name: 'oneOf', params: { values: [verdict], at: 'durability' } },
        })),
    }),
}

export const DURABILITY_FAN_OUT_PROVIDES: Provides<typeof durabilityFanOutTemplate, typeof durabilityReadouts> = true
export const DURABILITY_FAN_OUT_WARM_PROVIDES: Provides<typeof durabilityFanOutWarmTemplate, typeof durabilityReadouts> = true
export const DURABILITY_SWEEP_PROVIDES: Provides<typeof durabilitySweepTemplate, typeof durabilityReadouts> = true

export const durabilityRows: Readonly<Record<string, ReadoutRow<typeof durabilityReadouts>>> = Object.fromEntries(
    Object.entries(durabilityCases).map(([id, { verdicts }]) => [id, { expect: { durability: verdicts } }]),
)

export const durabilityExpectations: readonly Expectation[] = versionedExpectations(expectationsFrom(durabilityReadouts, durabilityRows))

/** The expectations whose verdict is the one given. */
const verdictIs = (verdict: StepDurability): Summary => summaryOver(({ rubric }) => (rubric.params as { values?: readonly unknown[] }).values?.[0] === verdict)

export const durabilitySummaries: Readonly<Record<string, Summary>> = { durable: verdictIs('durable'), transient: verdictIs('transient') }
