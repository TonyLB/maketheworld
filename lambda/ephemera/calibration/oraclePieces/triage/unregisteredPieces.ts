//
// Triage's pieces out of the probe's registry (graph harness plan, 8c3, 2026-12-14): the probe no longer runs them, and the graph harness
// runs triage instead (graphHarness/AGENT.md, "Studies"). Its nodes still render and read through these pieces' code (`graphNodes.ts`), and
// `graph-import` reads old batches with them until step 9, so the checks that found them through the registry find them here: the render
// pins, the piece views and the platform's holdouts (pieceProbe's tests). Not the lambda's: nothing deployed imports this. When step 8d moves
// those checks onto the templates' prompt nodes, this list goes.
//
import type { RegistryEntry } from '../../pieceProbe/oraclePiece'
import { registeredTriageBranch } from './branch'
import { registeredTriageGrounding } from './grounding'
import { registeredTriageGroundingOnParse } from './groundingOnParse'
import { registeredTriageParse } from './parse'
import { registeredTriageReach } from './reach'
import { registeredTriageSuitability } from './suitability'

export const unregisteredTriagePieces: Record<string, RegistryEntry> = {
    triageBranch: registeredTriageBranch, triageGrounding: registeredTriageGrounding, triageReach: registeredTriageReach,
    triageParse: registeredTriageParse, triageGroundingOnParse: registeredTriageGroundingOnParse, triageSuitability: registeredTriageSuitability,
}
