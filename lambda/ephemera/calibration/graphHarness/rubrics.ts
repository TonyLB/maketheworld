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

/** A field of a value by a dotted path (`'kind'`, `'of.part'`). */
export const readPath = (value: unknown, path: string): unknown =>
    path.split('.').reduce<unknown>((at, field) => (typeof at === 'object' && at !== null ? (at as Record<string, unknown>)[field] : undefined), value)

/**
 * `oneOf`: right where the value, or its field at the dotted path `at` (the join's `kind` beside its rules), is one of `values`, compared as
 * canonical JSON.
 */
export const oneOf: Rubric = (params, value) => {
    const { values, at } = params as { values: readonly unknown[]; at?: string }
    const read = at === undefined ? value : readPath(value, at)
    return { outcome: values.some((accepted) => canonicalJson(accepted) === canonicalJson(read)) ? 'right' : 'wrong' }
}

/** A thing judged, as a suitability reply's element reads it: its handle and its verdict. */
export type HandleVerdict = { handle: string; verdict: string }

/**
 * `perHandle`: the value is a list of things judged (`{ handle, verdict }`); right where every listed handle that was judged has an accepted
 * verdict. A listed handle not judged (the node was never asked it: triage's suitability judges only what the match found) and a thing
 * judged that isn't listed are tallied, not graded: named in the note (triage's `suits` rule, as its suitability grade reads it; confirmed
 * on real outputs in the harness plan's step 7, where a listed handle not judged had been counted wrong).
 */
export const perHandle: Rubric = (params, value) => {
    const { verdicts } = params as { verdicts: Readonly<Record<string, readonly string[]>> }
    if (!Array.isArray(value)) {
        return { outcome: 'wrong', note: 'not a list of things judged' }
    }
    const judged = value as readonly HandleVerdict[]
    const listed = Object.entries(verdicts)
    const misses = listed.flatMap(([handle, accepted]) => {
        const found = judged.find((each) => each.handle === handle)
        return found === undefined || accepted.includes(found.verdict) ? [] : [`${handle} ${found.verdict}, accepted ${accepted.join(' or ')}`]
    })
    const notJudged = listed.filter(([handle]) => !judged.some((each) => each.handle === handle)).map(([handle]) => handle)
    const unlisted = judged.filter(({ handle }) => !(handle in verdicts)).map(({ handle, verdict }) => `${handle} ${verdict}`)
    const notes = [
        ...misses,
        ...(notJudged.length === 0 ? [] : [`not judged: ${notJudged.join(', ')}`]),
        ...(unlisted.length === 0 ? [] : [`tallied: ${unlisted.join(', ')}`]),
    ]
    return { outcome: misses.length === 0 ? 'right' : 'wrong', ...(notes.length === 0 ? {} : { note: notes.join('; ') }) }
}

/** `byHand`: read by a person against the expectation's note; never derived, so always ungraded here. */
export const byHand: Rubric = () => ({ outcome: 'ungraded' })

/** The rubrics every study has. */
export const genericRubrics: Readonly<Record<string, Rubric>> = { oneOf, perHandle, byHand }
