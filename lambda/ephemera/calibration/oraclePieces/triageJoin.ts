//
// The join of the three (AGENT.triageJoin.planning.md): the three-way split's arms, each a readout of its own question (the branch: is the
// step done; the grounding: which things; reach: does anything beyond move), joined by code into the aggregate verdict (`TriageKind`). The
// verdict is the first rule that applies, and every rule that applies is recorded beside it, so a wrong verdict names its arm and rule (the
// user, 2026-11-30). The guard's conditions are reused, not the guard (`triageGuard.ts`), which stays the single call's. The branch's endings
// of what else happens are no input: they are its outlet, there to keep its readout clean, and never reach's.
//
import type { SceneModel } from '../../dataSource/positions/ludicCache/sceneModel'
import type { TriageKind } from './triage'
import type { BranchKind } from './triageBranch'
import type { ReachKind } from './triageCorpus'
import { namesAmbiguous, namesImprovised, namesSecured, type Involves } from './triageGuard'

/** A rule of the join's table, as a verdict records it. */
export type JoinRule = 'securing' | 'branch' | 'improvised' | 'ambiguous' | 'reach'

/** An arm of the split. */
export type JoinArm = 'branch' | 'grounding' | 'reach'

/** Each arm's readout, or nothing where its call has none (no call, an error, or a refused reply). */
export type JoinArms = { branch?: BranchKind; grounding?: Involves; reach?: ReachKind }

/**
 * The verdict, and every rule that applied, in the table's order; with no verdict where an arm whose rule would come next is missing, and
 * that arm named.
 */
export type Joined = { kind?: TriageKind; rules: JoinRule[]; missing: JoinArm[] }

type Row = {
    rule: JoinRule
    arm: JoinArm
    /** Whether the rule applies, on its arm's readout; called only where that arm is present. */
    applies: (arms: Required<JoinArms>, scene: SceneModel) => boolean
    kind: TriageKind
}

/**
 * The join's table (the user, 2026-11-30), in precedence: a named securing outranks the branch's "No" (the triage plan's TI-2 is the order of
 * these two rows), the branch's own "No" and "Defer" outrank the grounding's defers, and any "Defer" outranks reach's "may".
 */
const TABLE: readonly Row[] = [
    { rule: 'securing', arm: 'grounding', applies: ({ grounding }, scene) => namesSecured(grounding, scene), kind: 'Defer' },
    { rule: 'branch', arm: 'branch', applies: ({ branch }) => branch === 'No', kind: 'No' },
    { rule: 'branch', arm: 'branch', applies: ({ branch }) => branch === 'Defer', kind: 'Defer' },
    { rule: 'improvised', arm: 'grounding', applies: ({ grounding }) => namesImprovised(grounding), kind: 'Defer' },
    { rule: 'ambiguous', arm: 'grounding', applies: ({ grounding }) => namesAmbiguous(grounding), kind: 'Defer' },
    { rule: 'reach', arm: 'reach', applies: ({ reach }) => reach === 'may', kind: 'Consequences' },
]

/**
 * The aggregate verdict on the three arms' readouts over the scene: the first rule that applies, or "Yes" where none does. A missing arm
 * leaves no verdict from its first rule on, since that rule might have applied; one an earlier rule settles doesn't matter. Every rule that
 * applies, on the arms present, is recorded, whichever decided.
 */
export const joinTriage = (arms: JoinArms, scene: SceneModel): Joined => {
    const missing = (['branch', 'grounding', 'reach'] as const).filter((arm) => arms[arm] === undefined)
    const applying = TABLE.filter((row) => !missing.includes(row.arm) && row.applies(arms as Required<JoinArms>, scene))
    const rules = [...new Set(applying.map(({ rule }) => rule))]
    const firstMissing = TABLE.findIndex((row) => missing.includes(row.arm))
    const deciding = applying.find((row) => firstMissing === -1 || TABLE.indexOf(row) < firstMissing)
    const kind = deciding?.kind ?? (missing.length === 0 ? 'Yes' : undefined)
    return { ...(kind === undefined ? {} : { kind }), rules, missing }
}
