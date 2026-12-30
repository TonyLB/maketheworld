//
// The studies the graph harness's CLIs know (calibration/graphHarness/AGENT.md, "Studies"): each its records root, relative to
// lambda/ephemera where the CLIs run, its corpus, the templates its arms run, and how it grades (its expectations, its own rubrics, its
// named totals).
//
import { durabilityCorpus } from '../graphRun/durability/corpus'
import { DURABILITY_DRAFTS, durabilityDraftConfig } from '../graphRun/durability/graphDrafts'
import { durabilityExpectations, durabilityReadouts, durabilitySummaries } from '../graphRun/durability/expectations'
import { planRubrics } from '../oracleLoop/planRubrics'
import { smokeCorpus } from '../graphRun/smoke/corpus'
import { smokeExpectations, smokeReadouts } from '../graphRun/smoke/expectations'
import { toolLoopSmokeCorpus } from '../graphRun/toolLoopSmoke/corpus'
import { tryToPersistCorpus } from '../graphRun/tryToPersist/corpus'
import { TRY_TO_PERSIST_DRAFTS, tryToPersistDraftConfig } from '../graphRun/tryToPersist/graphDrafts'
import { tryToPersistExpectations, tryToPersistReadouts } from '../graphRun/tryToPersist/expectations'
import { tryToPersistRubrics } from '../graphRun/tryToPersist/rubrics'
import { ORACLE_DRAFTS, oracleDraftConfig, oracleReadouts, oracleRecords } from '../oracleLoop/graphStudy'
import { TRIAGE_DRAFTS, triageDraftConfig } from '../oraclePieces/triage/graphDrafts'
import { triageReadouts } from '../oraclePieces/triage/graphReadouts'
import { triageRecords } from '../oraclePieces/triage/graphRecords'
import { triageRubrics, triageSummaries } from '../oraclePieces/triage/graphRubrics'
import type { NodeId } from '../../llm/graph'
import type { GradedStudy } from './grade'
import { versioned } from './versions'

/**
 * How a study's drafts become node configurations (`graph-arm draft`): its drafts folder, relative to lambda/ephemera, and what a draft
 * makes of a node's current base. The harness never looks inside a configuration; the study knows its draft files.
 */
export type StudyDrafts = {
    dir: string
    configFor: (node: NodeId, draft: string, current: unknown, dir: string) => { config: unknown } | { problems: string[] }
}

export type Study = GradedStudy & { templates: readonly string[]; drafts?: StudyDrafts }

export const studies: Readonly<Record<string, Study>> = {
    smoke: { root: 'calibration/graphRun/smoke/records', corpus: smokeCorpus, expectations: smokeExpectations, readouts: smokeReadouts, templates: ['smoke'] },
    triage: {
        root: 'calibration/oraclePieces/triage/records',
        ...versioned(triageRecords()),
        readouts: triageReadouts,
        templates: ['triageFm3h', 'triageGs3B', 'triageGrounding'],
        rubrics: triageRubrics,
        summaries: triageSummaries,
        drafts: { dir: TRIAGE_DRAFTS, configFor: triageDraftConfig },
    },
    oracle: {
        root: 'calibration/oracleLoop/records',
        ...versioned(oracleRecords()),
        readouts: oracleReadouts,
        rubrics: planRubrics,
        templates: ['playByPlay'],
        drafts: { dir: ORACLE_DRAFTS, configFor: oracleDraftConfig },
    },
    toolLoopSmoke: { root: 'calibration/graphRun/toolLoopSmoke/records', corpus: toolLoopSmokeCorpus, expectations: [], readouts: {}, templates: ['toolLoopSmoke'] },
    tryToPersist: {
        root: 'calibration/graphRun/tryToPersist/records',
        corpus: tryToPersistCorpus,
        expectations: tryToPersistExpectations,
        readouts: tryToPersistReadouts,
        rubrics: tryToPersistRubrics,
        templates: ['tryToPersist', 'tryToPersistPrimed', 'tryToPersistPlanChecklist', 'tryToPersistPairedMoves', 'tryToPersistLastingSplit', 'tryToPersistDurability', 'tryToPersistClassified'],
        drafts: { dir: TRY_TO_PERSIST_DRAFTS, configFor: tryToPersistDraftConfig },
    },
    // The durability classifier, the bench for its tuning (the lastingSplit plan's Slice 3): the user's verdict on each leaf and each of its
    // consequences, graded per entry. The fan-out alone: the sweep, its comparison settled, left the study when consequences were graded
    // (the user, 2026-12-29); its template and recorded runs stay until the study retires.
    durability: {
        root: 'calibration/graphRun/durability/records',
        corpus: durabilityCorpus,
        expectations: durabilityExpectations,
        readouts: durabilityReadouts,
        summaries: durabilitySummaries,
        templates: ['durabilityFanOut'],
        drafts: { dir: DURABILITY_DRAFTS, configFor: durabilityDraftConfig },
    },
}
