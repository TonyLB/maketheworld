//
// Triage's own rubrics and summaries for the graph harness (calibration/graphHarness/AGENT.md, "Grading"): beside the generic rubrics
// (`oneOf`, `perHandle`, `byHand`). `acceptedGrounding` was written against `TriageGrounding` and confirmed on real outputs when triage
// moved onto the harness (2026-12-12), where its verdicts agree row by row with `combine-triage`'s. The summaries are the bar's
// whole-system counts: the grounding over every row, the route over the rows with one, and a wrong "Yes" among those.
//
import { readPath, type Rubric } from '../../graphHarness/rubrics'
import { summaryOver, tallyOf, type Summary } from '../../graphHarness/grade'
import type { TriageExpect } from './corpus'
import type { TriageGrounding } from '../../../dataSource/actions/triage/grounding'
import { acceptedGroundings, groundingOf } from './triage'

/** `acceptedGrounding`: right where the grounding's plan, in the grade's form (`groundingOf`), is one the row accepts (`accepted`). */
export const acceptedGrounding: Rubric = (params, value) => {
    const { accepted } = params as { accepted: TriageExpect['buildGrounding'] }
    const plan = (value as Partial<TriageGrounding> | undefined)?.plan
    if (plan === undefined) {
        return { outcome: 'wrong', note: 'no plan to read a grounding from' }
    }
    const given = groundingOf(plan)
    const accepts = acceptedGroundings(accepted)
    return accepts.includes(given) ? { outcome: 'right' } : { outcome: 'wrong', note: `${given}; accepted ${accepts.join(' or ')}` }
}

export const triageRubrics: Readonly<Record<string, Rubric>> = { acceptedGrounding }

/** `grounding`: the grounding's verdicts, every row. */
const grounding: Summary = summaryOver((expectation) => expectation.node === 'buildGrounding')

/** `route`: the join's verdicts, over the rows with a route. */
const route: Summary = summaryOver((expectation) => expectation.node === 'join')

/**
 * `wrongYes`: over the rows with a route, a "Yes" the join gave where the row's route isn't "Yes", counted `wrong`; every other row with a
 * route, `right`; a refusal or a missing entry as their own. The number the bar reads is `wrong`, which must stay 0.
 */
const wrongYes: Summary = (verdicts, expectations) => tallyOf(verdicts.flatMap((verdict) => {
    const expectation = expectations.get(verdict.expectation)
    if (expectation?.node !== 'join') {
        return []
    }
    if (verdict.outcome !== 'right' && verdict.outcome !== 'wrong') {
        return [verdict]
    }
    const { values } = expectation.rubric.params as { values: readonly string[] }
    const wrong = readPath(verdict.given, 'kind') === 'Yes' && !values.includes('Yes')
    return [{ ...verdict, outcome: wrong ? 'wrong' as const : 'right' as const }]
}))

export const triageSummaries: Readonly<Record<string, Summary>> = { grounding, route, wrongYes }
