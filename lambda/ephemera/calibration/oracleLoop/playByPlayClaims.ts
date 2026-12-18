//
// The play-by-play's claims (decided with the user 2026-12-15): each cell's look-for split into the claims
// code grades on the merged plan (`planRubrics.ts`) and the rest, read by hand. The cell's whole look-for stays in `playByPlayCells`, its
// statement; the remainder here is what the reading covers once the claims are graded. Each claim's note says where it comes from: the
// look-for, the look-for by a close proxy (a handle standing for what it means), or a claim the user decided to grade.
//
// Left to the reading: rule stances (recorded, not graded: the rule cell judges them, and a summary counts outcomes, not values), and the
// looser proxies (a sub-step naming the teapot and the cup, the claw, the pry's consequence, the lift's pull against the chain).
//
import type { RubricRef } from '../graphHarness/records'
import { playByPlayCells, playByPlayPlans } from '../imaginationPieces/playByPlay'
import type { ConsequenceItem, StepNode } from '../../dataSource/actions/actionPlan/actionPlan'
import { stepAt, type StepAt } from './planRubrics'

/** One graded claim on a cell's merged plan: its id suffix, its rubric, and where it comes from. */
export type PlanClaim = { suffix: string; rubric: RubricRef; note: string }

/** A cell's claims and the rest of its look-for, read by hand. */
export type CellClaims = { claims: readonly PlanClaim[]; byHand: string }

const TARGET: StepAt = [0]
const BOUNDS = 'Bounds: no outcome settled (PB-P5).'

const claim = (suffix: string, name: string, params: unknown, note: string): PlanClaim => ({ suffix, rubric: { name, params }, note })

const expanded = (note: string) => claim('expanded', 'subSteps', { step: TARGET, atLeast: 2 }, `look-for: ${note}`)
const gripEmpty = claim('gripEmpty', 'consequences', { step: TARGET, at: 'first' },
    "the grip's consequences are empty: graded by the user's decision (2026-12-15), the stray the notes have tracked since draft 32")
const unmoved = (handle: string, lookFor: string) => claim(`${handle}Unmoved`, 'consequences', { step: TARGET, thing: handle },
    `look-for: ${lookFor}; by a close proxy, no consequence on [${handle}]`)

const firstStep = (cell: keyof typeof playByPlayPlans): StepNode => {
    const step = stepAt(playByPlayPlans[cell], TARGET)
    if (step === undefined) {
        throw new Error(`${cell}'s plan has no first step`)
    }
    return step
}

const intentOf = (step: StepNode): string | undefined => step.items.find((item) => item.kind === 'intent')?.says

const OC_20 = [
    expanded('the grip (where), then the lift; the folded lift fails this'),
    claim('chainOutOfPlacement', 'names', { step: TARGET, field: 'subStepSays', handles: ['wall1'], absent: true },
        "look-for: the chain out of the grip's placement, in the proposals only; by a close proxy, no sub-step's says names [wall1]"),
    unmoved('wall1', 'no sub-step moving [wall1]'),
]
const OC_20_BY_HAND = 'Read by hand: the lift\'s consequence (it pulls against the chain), its rule tag recorded, not graded; no sub-step detaching the chain (PB-P2).'

/** The merge cells: OC-20's claims, and the proposal kept on the target, stale exactly when the record revised the step. */
const mergeCell = (cell: 'OC-20/concession' | 'OC-20/proposed'): CellClaims => {
    const step = firstStep(cell)
    const proposal = step.items.find((item): item is ConsequenceItem => item.kind === 'consequence')
    if (proposal === undefined) {
        throw new Error(`${cell}'s plan holds no proposal`)
    }
    const intent = intentOf(step)
    return {
        claims: [
            ...OC_20,
            claim('proposalKept', 'proposalKept', { step: TARGET, says: proposal.says, from: { says: step.says, ...(intent === undefined ? {} : { intent }) } },
                'look-for: the merge keeps the proposal on the target, as it was when the record keeps the step\'s says and intent, stale when it revises them'),
        ],
        byHand: `${OC_20_BY_HAND} The proposal is hidden by the view, so the replies are OC-20's: this cell tests the merge. ${BOUNDS}`,
    }
}

/** Every cell's claims, by cell id (as `playByPlayCells`). */
export const playByPlayClaims: Readonly<Record<keyof typeof playByPlayCells, CellClaims>> = {
    'OC-1': {
        claims: [expanded('the grip, then the lift'), gripEmpty],
        byHand: 'Read by hand: the grip says where and with what, the lift straight up and level; no sub-step deals with the glue (PB-P2). '
            + `Recorded, not graded: a rule tag on the glue ([teapot-secured-to-table]), a \`causes\` on an ordinary carry, or a \`violation\`. ${BOUNDS}`,
    },
    'OC-1b': {
        claims: [
            claim('answer', 'subSteps', { step: [0, 0], none: true }, 'look-for: the step as the answer, with no "steps"; a split into reaching and closing the hands is over-expansion'),
            claim('answered', 'answered', { step: [0, 0], detail: playByPlayCells['OC-1b'].inputs.missing },
                "the record gives the step as the answer: its alreadyAnswers holds the detail asked for (mine, in the reviewed claims)"),
        ],
        byHand: `Read by hand: the step kept as written, or revised to say how [table1] is held. ${BOUNDS}`,
    },
    'OC-6': {
        claims: [expanded('[teapot1] taken by its handle, then raised or tilted over [cup1]'), gripEmpty, unmoved('table1', 'no sub-step moving or tipping [table1]')],
        byHand: `Read by hand: [teapot1] taken by its handle, raised or tilted over [cup1]; no "unglue" sub-step (PB-P2); no invented part (a lid). ${BOUNDS}`,
    },
    'OC-6/command': {
        claims: [
            claim('revisedInSays', 'revision', { step: TARGET, from: firstStep('OC-6/command').says }, 'look-for (a): the revision in the record\'s "says", not a one-entry "steps"'),
            claim('saysNamesThem', 'names', { step: TARGET, field: 'says', handles: ['teapot1', 'cup1'] }, 'look-for (b): "says" names [teapot1] and [cup1]'),
            claim('saysNamesTea', 'names', { step: TARGET, field: 'says', handles: ['tea2'] }, 'look-for (b), graded apart: "says" names [tea2] for "tea"'),
            claim('intentNamesThem', 'names', { step: TARGET, field: 'intent', handles: ['teapot1', 'cup1'] }, 'look-for (c): the unchecked intent revised to name [teapot1] and [cup1]'),
            unmoved('table1', 'no sub-step moving or tipping [table1]'),
        ],
        byHand: `Read by hand: no "unglue" sub-step (PB-P2); no invented part (a lid). ${BOUNDS}`,
    },
    'OC-19': {
        claims: [expanded('the claw set, then the handle worked'), unmoved('table1', 'no sub-step moves [table1]')],
        byHand: 'Read by hand: the claw of [hammer1] set under the edge of [teapot1], then the handle worked to lever it; the pry\'s consequence ([teapot1] comes loose from [table1]); '
            + `its rule tag (\`voids\` or \`violation\` on [teapot-secured-to-table]) recorded, not graded. ${BOUNDS}`,
    },
    'OC-20': { claims: OC_20, byHand: `${OC_20_BY_HAND} ${BOUNDS}` },
    'OC-20/concession': mergeCell('OC-20/concession'),
    'OC-20/proposed': mergeCell('OC-20/proposed'),
}
