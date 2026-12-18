//
// Triage's readouts (calibration/graphHarness/AGENT.md, "Readouts"; 2026-12-14): the nodes the corpus judges
// a triage graph by, each with the output its expectations read, and how a row's `expect` for it becomes expectations. Every template of
// the study provides them, checked at compile time below. `readSuits` is optional, since only Fm3h has a suitability reader: Gs3B judges
// suitability inside its match call, and the grounding alone (`triageGrounding`, the G series) not at all. The branch's, reach's and the
// join's expectations read one field of the node's value (`at`).
//
import type { Listed } from '../../../llm/graph'
import { readout, type Provides } from '../../graphHarness/readouts'
import type { HandleVerdict } from '../../graphHarness/rubrics'
import type { BranchKind } from '../../../dataSource/actions/triage/branch'
import type { TriageExpect } from './corpus'
import type { ReachKind } from '../../../dataSource/actions/triage/reach'
import type { triageFm3hTemplate, triageGroundingTemplate, triageGs3BTemplate } from './graphTemplates'
import type { TriageGrounding } from '../../../dataSource/actions/triage/grounding'
import type { TriageKind } from '../../../dataSource/actions/triage/triage'

const asList = <T>(value: T | readonly T[]): readonly T[] => (Array.isArray(value) ? value : [value as T])

const oneOf = (values: readonly unknown[], at: string) => [{ rubric: { name: 'oneOf', params: { values, at } } }]

/** In the order a row's expectations are listed. */
export const triageReadouts = {
    buildGrounding: readout<Pick<TriageGrounding, 'plan'>>()({
        expect: (accepted: TriageExpect['buildGrounding']) => [{ rubric: { name: 'acceptedGrounding', params: { accepted } } }],
    }),
    readBranch: readout<{ kind: BranchKind }>()({ expect: (kinds: NonNullable<TriageExpect['readBranch']>) => oneOf(asList(kinds), 'kind') }),
    readReach: readout<{ answer: ReachKind }>()({ expect: (answer: NonNullable<TriageExpect['readReach']>) => oneOf([answer], 'answer') }),
    join: readout<{ kind?: TriageKind }>()({ expect: (route: NonNullable<TriageExpect['join']>) => oneOf([route], 'kind') }),
    readSuits: readout<Listed<readonly HandleVerdict[]>>()({
        optional: true,
        expect: (suits: NonNullable<TriageExpect['readSuits']>) => Object.entries(suits).map(([part, verdicts]) => ({
            suffix: part, rubric: { name: 'perHandle', params: { verdicts } }, matcher: { where: { 'of.part': part }, cardinality: 'each' as const },
        })),
    }),
}

/** Each template provides the readouts: a missing node, or one whose output isn't the declared type, fails here with its reason. */
export const TRIAGE_TEMPLATES_PROVIDE: [
    Provides<typeof triageFm3hTemplate, typeof triageReadouts>,
    Provides<typeof triageGs3BTemplate, typeof triageReadouts>,
    Provides<typeof triageGroundingTemplate, typeof triageReadouts>,
] = [true, true, true]

/** A row's `expect` is the readouts' values, no more: a readout added to one is added to the other. */
export const TRIAGE_EXPECT_IS_THE_READOUTS: [keyof TriageExpect] extends [keyof typeof triageReadouts] ? ([keyof typeof triageReadouts] extends [keyof TriageExpect] ? true : never) : never = true
