//
// The two-field reader (AGENT.focusedGrounding.planning.md, the pause, 2026-12-11): a match reply whose lines give a thing's judgment in two
// labelled fields, each a verdict, a template and a reason, read into the brace's entry. It replaces the offline converters Fm3c to Fm3h ran
// on, with their approved rules, so the base (Fm3h) runs in the pipeline. A draft chooses it by name (`braceTexts.form: 'twoField'`).
//
// Each line's verdict is looked up by its TEMPLATES, never by the verdicts Micro writes in its fields (the user, 2026-12-10, Fm3c): those
// stay in the reason, where a reading tool can still find them. The fields are found by their labels, as delimiters, and each field's
// template is the longest of its closed set that the field's text starts with after its verdict; nothing else in the prose is read.
//
// - **Kind and Description** (named, Fm3b's table; Fm3e's "partial match by kind" on the borderline row, approved by the user 2026-12-10):
//   the kind template gives a row, the description template a column, and the table the verdict. "Description: n/a" fits.
// - **A bare Kind** (no Description field; the user, 2026-12-10): "no" where its kind template is in the "other" row; anything else is a
//   problem.
// - **Quality and Use** (class, Fm3h; the user, 2026-12-10): each field's template gives its verdict, an "n/a" field drops out, and the line
//   takes the lower of what is left, since the phrase asks for both.
// - **A template off its list**, or a class line with both fields "n/a", is a problem (the user, 2026-12-11), so the row is refused, never
//   read by a field's own verdict.
// - **The end marker** (the user, 2026-12-10): "nothing", "nothing else", "nothing here" or "nothing else here", any case, with nothing else
//   alphanumeric on the line, wherever it sits (`- [nothing else here]`, `- - nothing else here.`, a bare line).
// - **Any other item** is read as today's one-verdict item (`- [handle] yes, reason`): an `added` brace's use lines.
//
// The lines are read as `readBraceItems` reads its items, without `Suits:` lines, which no two-field draft writes: a line that is neither an
// item nor the marker ends the items once one has been read.
//
import { ITEM_LINE, proseOf, readVerdicts, type NamedEntry, type Problems } from '../../../dataSource/actions/triage/groundingLines'

type Verdict = 'yes' | 'maybe' | 'no'

/** The kind field's templates, each by its row of the table. */
export const KIND_ROWS = {
    'match by name': 'member',
    'match by kind': 'member',
    'related, but distinct': 'other',
    'not the kind': 'other',
    'borderline kind': 'borderline',
    'partial match by kind': 'borderline',
} as const satisfies Record<string, 'member' | 'other' | 'borderline'>

/** The description field's templates, each by its column of the table. */
export const DESCRIPTION_COLUMNS = {
    'n/a': 'fits',
    'no describing words': 'fits',
    'match by description': 'fits',
    'not the description': 'fails',
    'partial match by description': 'open',
} as const satisfies Record<string, 'fits' | 'fails' | 'open'>

type KindRow = typeof KIND_ROWS[keyof typeof KIND_ROWS]
type DescriptionColumn = typeof DESCRIPTION_COLUMNS[keyof typeof DESCRIPTION_COLUMNS]

/** Fm3b's table, with Fm3e's borderline row: a kind outside the phrase's is "no" whatever its description. */
export const NAMED_TABLE: Record<KindRow, Record<DescriptionColumn, Verdict>> = {
    other: { fits: 'no', fails: 'no', open: 'no' },
    member: { fits: 'yes', fails: 'no', open: 'maybe' },
    borderline: { fits: 'maybe', fails: 'no', open: 'maybe' },
}

/** The quality field's templates (Fm3h). */
export const QUALITY_TEMPLATES = { 'has the quality': 'yes', 'lacks the quality': 'no', 'quality varies': 'maybe' } as const satisfies Record<string, Verdict>

/** The use field's templates (Fm3g's added text, carried into Fm3h's class text). */
export const USE_TEMPLATES = { 'fit for the use': 'yes', 'unfit for the use': 'no', 'use depends': 'maybe' } as const satisfies Record<string, Verdict>

/** The end marker, the whole line (the user's rule, 2026-12-10). */
export const END_MARKER = /^[^A-Za-z0-9]*nothing(?:[^A-Za-z0-9]+else)?(?:[^A-Za-z0-9]+here)?[^A-Za-z0-9]*$/i

const HANDLE = /^(\[[^\]]+\])\s*/
const KIND_AND_DESCRIPTION = /^Kind:\s*(.*?)\s*Description:\s*(.*?)\s*$/i
const BARE_KIND = /^Kind:\s*(.*?)\s*$/i
const QUALITY_AND_USE = /^Quality:\s*(.*?)\s*Use:\s*(.*?)\s*$/i
const FIELD = /^(yes|maybe|no)\b[,.:]?\s*(.*?)[.;]?$/i
const NOT_APPLICABLE = /^n\/a\.?$/i

const RANK: Record<Verdict, number> = { no: 0, maybe: 1, yes: 2 }

/** The longest template of a set that the text starts with, in any case. */
const templateOf = <T extends string>(text: string, templates: readonly T[]): T | undefined =>
    [...templates].sort((a, b) => b.length - a.length).find((template) => text.toLowerCase().startsWith(template))

/** A field's template, after its verdict: undefined where the field has no verdict or its template is off the set. */
const fieldTemplate = <T extends string>(field: string, templates: readonly T[]): T | undefined => {
    const found = FIELD.exec(field)
    return found === null ? undefined : templateOf(found[2], templates)
}

const trimmed = (field: string): string => field.replace(/[.;]$/, '')

/** One item, read to today's one-verdict form (`[handle] verdict, reason`), or a problem naming it. Any other item passes as it is. */
export const twoFieldItem = (text: string): string | Problems => {
    const handle = HANDLE.exec(text)
    if (handle === null) {
        return text
    }
    const rest = text.slice(handle[0].length)
    const classLine = QUALITY_AND_USE.exec(rest)
    if (classLine !== null) {
        const [, quality, use] = classLine
        const read = [[quality, Object.keys(QUALITY_TEMPLATES)], [use, Object.keys(USE_TEMPLATES)]] as const
        const verdicts = read.map(([field, templates]) => {
            if (NOT_APPLICABLE.test(field)) {
                return null
            }
            const template = fieldTemplate(field, templates)
            return template === undefined ? undefined : ({ ...QUALITY_TEMPLATES, ...USE_TEMPLATES } as Record<string, Verdict>)[template]
        })
        if (verdicts.includes(undefined)) {
            return { problems: [`a field's template is off its list: ${text}`] }
        }
        const given = verdicts.filter((verdict): verdict is Verdict => verdict !== null)
        if (given.length === 0) {
            return { problems: [`both fields are "n/a": ${text}`] }
        }
        const lowest = given.reduce((low, verdict) => (RANK[verdict] < RANK[low] ? verdict : low))
        return `${handle[1]} ${lowest}, Quality ${trimmed(quality)}; Use ${trimmed(use)}`
    }
    const namedLine = KIND_AND_DESCRIPTION.exec(rest)
    if (namedLine !== null) {
        const [, kind, description] = namedLine
        const row = fieldTemplate(kind, Object.keys(KIND_ROWS) as (keyof typeof KIND_ROWS)[])
        const column = NOT_APPLICABLE.test(description) ? 'n/a' : fieldTemplate(description, Object.keys(DESCRIPTION_COLUMNS) as (keyof typeof DESCRIPTION_COLUMNS)[])
        if (row === undefined || column === undefined) {
            return { problems: [`a field's template is off its list: ${text}`] }
        }
        return `${handle[1]} ${NAMED_TABLE[KIND_ROWS[row]][DESCRIPTION_COLUMNS[column]]}, Kind ${trimmed(kind)}; Description ${trimmed(description)}`
    }
    const bareKind = BARE_KIND.exec(rest)
    if (bareKind !== null) {
        const row = fieldTemplate(bareKind[1], Object.keys(KIND_ROWS) as (keyof typeof KIND_ROWS)[])
        return row !== undefined && KIND_ROWS[row] === 'other'
            ? `${handle[1]} no, Kind ${trimmed(bareKind[1])}; no Description`
            : { problems: [`a bare "Kind:" outside the "other" row: ${text}`] }
    }
    return text
}

type ItemState = { items: string[]; done: boolean }

/**
 * A two-field reply to one brace, read into its entry: its items, each read by `twoFieldItem`, the end marker kept as today's marker, then
 * counted by `readVerdicts` (GR-6). Problems, each named: no item, and each item's own.
 */
export const readTwoFieldItems = (reply: string, words: string): NamedEntry | Problems => {
    const { items } = proseOf(reply).split(/\r?\n/).reduce<ItemState>((state, line) => {
        if (state.done || line.trim() === '') {
            return state
        }
        if (END_MARKER.test(line)) {
            return { ...state, items: [...state.items, 'nothing else here'] }
        }
        const item = ITEM_LINE.exec(line)
        if (item === null) {
            return state.items.length === 0 ? state : { ...state, done: true }
        }
        return { ...state, items: [...state.items, item[1].trim().replace(/[.;,\s]+$/, '')] }
    }, { items: [], done: false })
    if (items.length === 0) {
        return { problems: [`no thing judged for "${words}"`] }
    }
    const read = items.map(twoFieldItem)
    const problems = read.flatMap((each) => (typeof each === 'string' ? [] : each.problems))
    return problems.length > 0 ? { problems } : readVerdicts(words, read as string[])
}
