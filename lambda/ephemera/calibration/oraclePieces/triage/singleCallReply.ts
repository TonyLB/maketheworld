//
// For tests only: the retired single call's reading of a reply (2026-12-14), kept so the code it composed is
// still tested together: the step record's merge with its match (`TRIAGE_RECORD_BINDER`) and the verdict (`readVerdict`), which the branch and
// the grounding pieces use apart, and the guard's conditions (`guard.ts`), which the join applies. The render is the full scene in the
// explicit wording (`TRIAGE_WORDING`), the single call's view. Nothing outside tests imports this.
//
import { replyJsonObject, type StageContract } from '../../../llm/stageContract'
import type { ActionPlan } from '../../../dataSource/actions/actionPlan/actionPlan'
import type { PieceCell } from '../../pieceProbe/oraclePiece'
import { triageRenderOn, type TriageInputs } from './triage'
import { readVerdict, TRIAGE_RECORD_BINDER, TRIAGE_WORDING, type TriageVerdict } from '../../../dataSource/actions/triage/triage'

/** A reply as the single call read it: its verdict, the plan its record merged into, and what its match found. */
export type TriageAnswer = TriageVerdict & { plan: ActionPlan; involved?: readonly string[] }

const renderViewedTriage = triageRenderOn(TRIAGE_WORDING)

/** The whole scene, its securings tagged and stated as conditions, then the plan. */
export const renderTriage = (cell: Pick<PieceCell<TriageInputs>, 'inputs'>): Promise<string> => renderViewedTriage(cell, undefined)

/** The reply's one object: the record merged with its match, and the verdict beside it; a problem with either refuses it whole. */
export const triageContract: StageContract<TriageInputs, TriageAnswer> = {
    name: 'triage',
    parse: (reply, shown) => {
        const parsed = replyJsonObject(reply)
        if ('malformed' in parsed) {
            return { problems: [parsed.malformed] }
        }
        const { kind, reason, match, ...record } = parsed.object
        const merged = TRIAGE_RECORD_BINDER.write({ record, match }, shown)
        const verdict = readVerdict({ kind, reason })
        return 'problems' in merged || 'problems' in verdict
            ? { problems: [merged, verdict].flatMap((part) => ('problems' in part ? part.problems : [])) }
            : { value: { ...verdict, plan: merged.value.plan, ...(merged.value.involved === undefined ? {} : { involved: merged.value.involved }) } }
    },
}
