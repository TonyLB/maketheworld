//
// A candidate step: an action in words, with the record change it makes where the kernel knows one, and who supplied it. The action
// plan's steps are built from these (`planOf`, actionPlan.ts). Moved here from calibration's oracle inputs (oracleLoop/oracleInputs.ts) with
// the plan model, so production can build a plan (steelThreadPipeline STP-10).
//
import type { ProposedMove } from '../../positions/manipulation/proposedMoves'

/** Who supplied a step, or named a slot. */
export type Supplier = 'player' | 'system'

/**
 * An action in words, and where the kernel knows it, the record change it makes, which the dry run checks. Every record change has an
 * action in the fiction behind it (something puts the saucer in your hands), while an action need not change the record (waving a flag),
 * or makes a change the kernel can't compute (a pry, a tilt). Slice 2's sketch, restored: Slice 3 had made a step one or the other.
 */
export type CandidateStep = {
    says: string
    change?: ProposedMove
    /**
     * The handles of the rules the action sets out to void (L-31): the generator's declared intent, which the oracle judges, both whether
     * the action voids the rule and when. A guess about what the engine will emit.
     */
    voids?: readonly string[]
    suppliedBy: Supplier // JF-16
}
