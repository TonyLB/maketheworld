//
// The durability study's expectations: the user's verdict on each leaf and each of its consequences (`durabilityCorpus.ts`),
// graded on the `durability` readout, a verdict per entry. Each entry is its own expectation, found in the list by its path (`of.path`) and
// graded by the generic `oneOf` on its `durability`, so a sample counts each apart and an unread reply is wrong. Four named totals read
// steps and consequences apart, each split durable and transient: a durable one called transient is dropped silently downstream, where a
// transient one called durable is caught. The steps' two keep their figures comparable with the runs before consequences were graded.
//
import type { StepDurability } from '../../../dataSource/actions/actionPlan/actionPlan'
import type { Listed } from '../../../llm/graph'
import { summaryOver, type Summary } from '../../graphHarness/grade'
import type { Expectation } from '../../graphHarness/records'
import { expectationsFrom, readout, type Provides, type ReadoutRow } from '../../graphHarness/readouts'
import { versionedExpectations } from '../../graphHarness/versions'
import { durabilityCases } from '../tryToPersist/durabilityCorpus'
import { entriesOf, type DurabilityReading, type durabilityFanOutTemplate, type durabilitySweepTemplate } from './template'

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
export const DURABILITY_SWEEP_PROVIDES: Provides<typeof durabilitySweepTemplate, typeof durabilityReadouts> = true

export const durabilityRows: Readonly<Record<string, ReadoutRow<typeof durabilityReadouts>>> = Object.fromEntries(
    Object.entries(durabilityCases).map(([id, { verdicts }]) => [id, { expect: { durability: verdicts } }]),
)

export const durabilityExpectations: readonly Expectation[] = versionedExpectations(expectationsFrom(durabilityReadouts, durabilityRows))

/** Every consequence in the corpus, as its case and its path. */
const CONSEQUENCES = new Set(Object.entries(durabilityCases).flatMap(([id, { plan }]) => entriesOf(plan).filter(({ kind }) => kind === 'consequence').map(({ path }) => `${id} ${path}`)))

/** Whether an expectation grades a consequence: its case and the path it finds. */
const gradesConsequence = ({ combination, matcher }: Expectation): boolean => CONSEQUENCES.has(`${combination} ${String(matcher?.where?.['of.path'])}`)

/** The expectations on steps, or on consequences, whose verdict is the one given. */
const verdictIs = (kind: 'step' | 'consequence', verdict: StepDurability): Summary => summaryOver((expectation) => (
    gradesConsequence(expectation) === (kind === 'consequence') && (expectation.rubric.params as { values?: readonly unknown[] }).values?.[0] === verdict
))

export const durabilitySummaries: Readonly<Record<string, Summary>> = {
    durable: verdictIs('step', 'durable'),
    transient: verdictIs('step', 'transient'),
    consequenceDurable: verdictIs('consequence', 'durable'),
    consequenceTransient: verdictIs('consequence', 'transient'),
}
