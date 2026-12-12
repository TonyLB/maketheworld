//
// The studies the graph harness's CLIs know (calibration/graphHarness/AGENT.md, "Studies"): each its records root, relative to
// lambda/ephemera where the CLIs run, its corpus, and the templates its arms run. Triage joins in the harness plan's step 7.
//
import { smokeCorpus } from '../graphRun/smoke/corpus'
import type { Corpus } from './records'

export type Study = { root: string; corpus: Corpus; templates: readonly string[] }

export const studies: Readonly<Record<string, Study>> = {
    smoke: { root: 'calibration/graphRun/smoke/records', corpus: smokeCorpus, templates: ['smoke'] },
}
