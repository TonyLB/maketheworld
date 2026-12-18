//
// A suitability reply given reason first (focusedGrounding Slice 4, arm A; the user, 2026-12-09: reasoning before the verdict in every
// format, and the form taught, never enforced). The reply sits between `<reply>` and `</reply>`, as its examples' replies do. Each thing is
// an item: `- [handle]` and the reasoning after it, on as many lines as it takes, closed by its own `Verdict: yes|maybe|no` line. The item's
// `- [` and the `Verdict:` label are the only delimiters read: the reasoning is kept whole for reading by hand, never parsed. (The layout
// within the user's frame is mine, 2026-12-09.) A reply that leaves out `<reply>` is read from its start (the user, 2026-12-09, after Fs2a's
// corpus run: 8 of 74 replies dropped only the opener), its text before the first item read past as ever.
//
import type { SceneHandle } from '../../../dataSource/positions/ludicCache/sceneModel'
import type { Verdict } from '../../../dataSource/actions/triage/groundingLines'

/**
 * A suitability reply's forms: the verdict first on the item's line (Fs1's); the reasoning first and the verdict on its own line (arm A);
 * each thing's fields in tags (`thingTags.ts`, arm B, its handle in `<item>`, or in `<candidate>` in its candidate variant); or free reasoning, then a fenced JSON object of verdicts (`fencedJson.ts`, arm C).
 */
export const SUITS_FORMS = ['verdictFirst', 'reasonFirst', 'thingTags', 'candidateTags', 'fencedJson'] as const
export type SuitsForm = typeof SUITS_FORMS[number]

export const REPLY_OPEN = '<reply>'
export const REPLY_CLOSE = '</reply>'

/** A reply's lines bounded as the form teaches: between `<reply>` and `</reply>`, each on its own line. */
export const boundReply = (lines: readonly string[]): string => [REPLY_OPEN, ...lines, REPLY_CLOSE].join('\n')

/** An item's first line: its handle, and any reasoning after it. */
const ITEM = /^\s*[-*]\s+\[([^\]]+)\]\s*(.*)$/

/** An item's verdict line, at any indent, its label bold or not: its yes, maybe or no first, anything after it not read. */
const VERDICT_LINE = /^\s*(?:\*\*)?verdict(?:\*\*)?\s*:\s*(?:\*\*)?\s*(.*)$/i
const VERDICT_VALUE = /^(yes|maybe|no)\b/i

type Item = { handle: string; reasoning: string[]; verdict?: Verdict['verdict'] }
type ItemState = { items: Item[]; problems: string[]; done: boolean }

/** The text between `<reply>` and `</reply>`, from the start where no `<reply>` comes first, and to the end where no `</reply>` follows. */
export const replyText = (reply: string): string => {
    const open = reply.indexOf(REPLY_OPEN)
    const rest = open === -1 ? reply : reply.slice(open + REPLY_OPEN.length)
    const close = rest.indexOf(REPLY_CLOSE)
    return close === -1 ? rest : rest.slice(0, close)
}

const step = (state: ItemState, line: string): ItemState => {
    if (state.done || line.trim() === '') {
        return state
    }
    const last = state.items[state.items.length - 1]
    const open = last !== undefined && last.verdict === undefined
    const verdictLine = VERDICT_LINE.exec(line)
    if (verdictLine !== null) {
        const value = VERDICT_VALUE.exec(verdictLine[1].replace(/\*\*/g, '').trim())
        if (!open) {
            return { ...state, problems: [...state.problems, `"Verdict:" line with no thing open before it: ${line.trim()}`] }
        }
        if (value === null) {
            return { ...state, problems: [...state.problems, `[${last.handle}]'s "Verdict:" gives no yes, maybe or no`] }
        }
        return { ...state, items: [...state.items.slice(0, -1), { ...last, verdict: value[1].toLowerCase() as Verdict['verdict'] }] }
    }
    const item = ITEM.exec(line)
    if (item !== null) {
        const unclosed = open ? [`[${last.handle}] has no "Verdict:" line`] : []
        return { ...state, problems: [...state.problems, ...unclosed], items: [...state.items, { handle: item[1].replace(/"/g, '').trim(), reasoning: [item[2].trim()] }] }
    }
    if (open) {
        return { ...state, items: [...state.items.slice(0, -1), { ...last, reasoning: [...last.reasoning, line.trim()] }] }
    }
    // Text before the first item is read past; text after a closed item ends the items (a run-on adds nothing).
    return last === undefined ? state : { ...state, done: true }
}

/**
 * A reason-first reply's verdicts: the items between `<reply>` and `</reply>` (from the start with no `<reply>`, to the end with no `</reply>`), each with its reasoning
 * joined into one reason. The items end at `</reply>`, or at the first line after a closed item that is neither an item nor a `Verdict:`
 * line. Problems, each named: no item, an item with no verdict, a verdict line with no item open or no yes, maybe or no, a
 * thing judged twice, and several handles under one item.
 */
export const readReasonFirst = (reply: string): Verdict[] | { problems: string[] } => {
    const { items, problems } = replyText(reply).split(/\r?\n/).reduce<ItemState>(step, { items: [], problems: [], done: false })
    const last = items[items.length - 1]
    const handles = items.map(({ handle }) => handle)
    const all = [
        ...problems,
        ...(items.length === 0 ? ['no thing judged'] : []),
        ...(last !== undefined && last.verdict === undefined ? [`[${last.handle}] has no "Verdict:" line`] : []),
        ...[...new Set(handles.filter((handle, index) => handles.indexOf(handle) !== index))].map((handle) => `[${handle}] is judged twice`),
        ...handles.filter((handle) => /[|,]/.test(handle)).map((handle) => `[${handle}] gives several things one verdict; each thing takes its own`),
    ]
    if (all.length > 0) {
        return { problems: all }
    }
    return items.map(({ handle, reasoning, verdict }) => ({ handle: handle as SceneHandle, verdict: verdict!, reason: reasoning.filter((line) => line !== '').join(' ') }))
}
