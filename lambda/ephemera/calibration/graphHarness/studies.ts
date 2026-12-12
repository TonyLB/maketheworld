//
// The studies the graph harness's CLIs know (calibration/graphHarness/AGENT.md, "Studies"): each its records root, relative to
// lambda/ephemera where the CLIs run, its corpus, the templates its arms run, and how it grades (its expectations, its own rubrics, its
// named totals).
//
import { smokeCorpus } from '../graphRun/smoke/corpus'
import { smokeExpectations } from '../graphRun/smoke/expectations'
import { triageRecords } from '../oraclePieces/triage/graphRecords'
import { triageRubrics, triageSummaries } from '../oraclePieces/triage/graphRubrics'
import type { GradedStudy } from './grade'

export type Study = GradedStudy & { templates: readonly string[] }

export const studies: Readonly<Record<string, Study>> = {
    smoke: { root: 'calibration/graphRun/smoke/records', corpus: smokeCorpus, templates: ['smoke'], expectations: smokeExpectations },
    triage: {
        root: 'calibration/oraclePieces/triage/records',
        ...triageRecords(),
        templates: ['triageFm3h', 'triageGs3B'],
        rubrics: triageRubrics,
        summaries: triageSummaries,
    },
}
