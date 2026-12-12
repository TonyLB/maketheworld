//
// Triage's own rubrics for the graph harness (calibration/graphHarness/AGENT.md, "Grading"): beside the generic ones (`oneOf`,
// `perHandle`, `byHand`). Written against today's `TriageGrounding`; triage's templates (the harness plan's step 7) confirm them on real
// outputs, or adjust them.
//
import type { Rubric } from '../../graphHarness/rubrics'
import type { CorpusRow } from './corpus'
import type { TriageGrounding } from './grounding'
import { acceptedGroundings, groundingOf } from './triage'

/** `acceptedGrounding`: right where the grounding's plan, in the grade's form (`groundingOf`), is one the row accepts (`accepted`). */
export const acceptedGrounding: Rubric = (params, value) => {
    const { accepted } = params as { accepted: CorpusRow['grounded'] }
    const plan = (value as Partial<TriageGrounding> | undefined)?.plan
    if (plan === undefined) {
        return { outcome: 'wrong', note: 'no plan to read a grounding from' }
    }
    const given = groundingOf(plan)
    const accepts = acceptedGroundings({ grounded: accepted })
    return accepts.includes(given) ? { outcome: 'right' } : { outcome: 'wrong', note: `${given}; accepted ${accepts.join(' or ')}` }
}

export const triageRubrics: Readonly<Record<string, Rubric>> = { acceptedGrounding }
