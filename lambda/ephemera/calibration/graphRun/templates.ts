//
// The graph templates a `GraphRun` may name (calibration AGENT.md, "Graph run"), by id. The lambda runs them and the local side walks them
// (`slotsFor`), so both read this one registry, and the walks cannot drift.
//
import type { Template } from '../../llm/graph'
import { durabilityFanOutTemplate, durabilitySweepTemplate } from './durability/template'
import { playByPlayTemplate } from '../oracleLoop/graphHop'
import { triageFm3hTemplate, triageGroundingTemplate, triageGs3BTemplate } from '../oraclePieces/triage/graphTemplates'
import {
    tryToPersistClassifiedTemplate, tryToPersistDurabilityTemplate, tryToPersistLastingSplitTemplate, tryToPersistPairedMovesTemplate,
    tryToPersistPlanChecklistTemplate, tryToPersistPrimedTemplate, tryToPersistTemplate,
} from './tryToPersist/template'
import { smokeTemplate } from './smoke/template'
import { toolLoopSmokeTemplate } from './toolLoopSmoke/template'

export const graphTemplates: Readonly<Record<string, Template>> = {
    smoke: smokeTemplate,
    triageFm3h: triageFm3hTemplate,
    triageGs3B: triageGs3BTemplate,
    triageGrounding: triageGroundingTemplate,
    playByPlay: playByPlayTemplate,
    toolLoopSmoke: toolLoopSmokeTemplate,
    tryToPersist: tryToPersistTemplate,
    tryToPersistPrimed: tryToPersistPrimedTemplate,
    tryToPersistPlanChecklist: tryToPersistPlanChecklistTemplate,
    tryToPersistPairedMoves: tryToPersistPairedMovesTemplate,
    tryToPersistLastingSplit: tryToPersistLastingSplitTemplate,
    tryToPersistDurability: tryToPersistDurabilityTemplate,
    tryToPersistClassified: tryToPersistClassifiedTemplate,
    durabilityFanOut: durabilityFanOutTemplate,
    durabilitySweep: durabilitySweepTemplate,
}
