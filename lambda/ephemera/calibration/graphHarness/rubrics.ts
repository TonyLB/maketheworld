//
// Rubrics (calibration/graphHarness/AGENT.md, "Grading"): named code, their data in the expectation record (the model's "Rubrics are code,
// named, with parameters in the record"). A new kind of rubric is new code; a new expectation of an existing kind is data. The generic ones
// live here; a study adds its own (triage's `acceptedGrounding`, in oraclePieces/triage/graphRubrics.ts).
//
import { canonicalJson } from '../../llm/graph'

/** What a rubric makes of one value: right, wrong, or ungraded (a hand rubric's, never derived); and a note for reading it. */
export type RubricResult = { outcome: 'right' | 'wrong' | 'ungraded'; note?: string }

/** A rubric: its parameters (the expectation's data) and the value graded, a list node's matched element's value or a node's output. */
export type Rubric = (params: unknown, value: unknown) => RubricResult

/** `oneOf`: right where the value is one of `values`, compared as canonical JSON. */
export const oneOf: Rubric = (params, value) => {
    const { values } = params as { values: readonly unknown[] }
    return { outcome: values.some((accepted) => canonicalJson(accepted) === canonicalJson(value)) ? 'right' : 'wrong' }
}

/** A thing judged, as a suitability reply's element reads it: its handle and its verdict. */
export type HandleVerdict = { handle: string; verdict: string }

/**
 * `perHandle`: the value is a list of things judged (`{ handle, verdict }`); right where every listed handle was judged with an accepted
 * verdict. A thing judged that isn't listed is tallied, not graded: named in the note (the model's T-10 table; triage's `suits` rule).
 */
export const perHandle: Rubric = (params, value) => {
    const { verdicts } = params as { verdicts: Readonly<Record<string, readonly string[]>> }
    if (!Array.isArray(value)) {
        return { outcome: 'wrong', note: 'not a list of things judged' }
    }
    const judged = value as readonly HandleVerdict[]
    const misses = Object.entries(verdicts).flatMap(([handle, accepted]) => {
        const found = judged.find((each) => each.handle === handle)
        if (found === undefined) {
            return [`${handle} not judged`]
        }
        return accepted.includes(found.verdict) ? [] : [`${handle} ${found.verdict}, accepted ${accepted.join(' or ')}`]
    })
    const unlisted = judged.filter(({ handle }) => !(handle in verdicts)).map(({ handle, verdict }) => `${handle} ${verdict}`)
    const notes = [...misses, ...(unlisted.length === 0 ? [] : [`tallied: ${unlisted.join(', ')}`])]
    return { outcome: misses.length === 0 ? 'right' : 'wrong', ...(notes.length === 0 ? {} : { note: notes.join('; ') }) }
}

/** `byHand`: read by a person against the expectation's note; never derived, so always ungraded here. */
export const byHand: Rubric = () => ({ outcome: 'ungraded' })

/** The rubrics every study has. */
export const genericRubrics: Readonly<Record<string, Rubric>> = { oneOf, perHandle, byHand }
