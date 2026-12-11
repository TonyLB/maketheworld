//
// The grounding reply's lines, read (AGENT.triageGroundingReader.planning.md, Slice 1): the `In full:` sentence, each thing the act involves
// in braces, and the `Named:` line, each brace's words with what here they mean. Pure; no model call. Code builds the step from what this
// returns (Slice 2), since Micro lists candidates reliably as "[a] or [b]" and doesn't reliably write them into the step (drafts G11 to G14).
//
// The block is never read here (GR-2): a block beside the lines is an outlet. The first `In full:` and `Named:` lines win, so a reply that
// runs on into an invented example of its own never replaces its answer (G14a's T-24, repeat 1). Only `In full:` is the sentence: a reply
// with `Mentions:` alone (G10, G11) has no lines here, and is read from its block (GR-3).
//
// The entries come in one of two shapes (GR-6): a `Named:` line, each brace's words with its handles joined by "or" (G11 to G17), or a
// `Considered:` block, each brace's words on a line and under it a `- ` item for each thing one might reach for, with its own verdict, yes,
// maybe or no, which code counts into the entry (the block's layout, L3, from G20). The count is the reader's, so the builder takes one kind
// of entry either way.
//
// The `Implicit:` line (G61 on) is an outlet: a clause the act involves and needs nothing from, written on its own line apart from the
// sentence (`Implicit: from {implicit(place): where the teapot is}`; the user, 2026-12-06), so `In full:` is read as written and nothing is
// taken out of it. Its braces are counted and take no entry. An implicit brace written in `In full:` is refused while the outlet is developed.
//
import type { SceneHandle } from '../../../dataSource/positions/ludicCache/sceneModel'
import { findAllFenceBlocks } from '../../../llm/markdownCodeFences'
import { namedHandles } from '../../imaginationPieces/imaginationScene'

/**
 * A thing's suitability for the act, on its own `Suits:` line under its item (AGENT.triageParseGrounding.planning.md, TP-5): yes, maybe or
 * no, and the reason after it. Recorded and tallied, never read for the plan.
 */
export type Suits = { verdict: 'yes' | 'maybe' | 'no'; reason: string }

/**
 * One thing the `Considered:` block judges: its handle, the verdict, and the reason written after it (kept for grading, never counted); and,
 * in a reply to one brace (`readBraceItems`), its suitability where a `Suits:` line gave one.
 */
export type Verdict = { handle: SceneHandle; verdict: 'yes' | 'maybe' | 'no'; reason: string; suits?: Suits }

/**
 * One `Named:` entry: the player's words, quoted, and what here they mean. `candidates` are the scene's things the words could mean, in the
 * order written (`[cup1] or [cup2]`, or `[cup1 | cup2]`); `improvised` marks a need the scene may not meet (`[hammer1] or improvised`), or
 * meets with nothing (`improvised`, `not here`). A handle the reply gives its own improvised thing (`[cloth1], improvised (…)`) is no
 * candidate: code mints that handle (GR-1). A trailing remark in round brackets (`(not [rock1], which hangs from nothing)`) is the line's outlet,
 * never read.
 *
 * An entry read from the `Considered:` block holds its verdicts in `considered`, and its candidates and `improvised` are their count (GR-6):
 * any yes gives every thing the words might reach, the yeses and the maybes beside them, joined in the order written; no yes but a maybe
 * gives the maybes, improvised (built as a mixed reference, `[hammer1 | something-sharp1]`: the maybes are a real ambiguity, and the minted
 * thing a real improvisation, each a reason to defer; the user, 2026-12-08); neither gives improvised with no candidate. Grounding commits only where the
 * words leave one thing (the user, 2026-12-01): choosing among things they might reach is the work of whatever answers a Defer.
 */
export type NamedEntry = { words: string; candidates: SceneHandle[]; improvised: boolean; considered?: Verdict[] }

/**
 * A place in the `In full:` sentence that names a thing, with its entry: a brace, `{the cup}`, or the entry's words written without one
 * (`braced: false`; G14a wrote `pour tea from {…}` and listed "tea"). `start` and `end` span what code replaces, the braces included, and an
 * article written just before the brace when the entry's words begin with it (`the {saucer}`, keyed "the saucer").
 */
export type Slot = { words: string; start: number; end: number; braced: boolean; entry: NamedEntry }

/**
 * The lines, read: the sentence; its slots in order; how many slots had no brace (tallied, not refused; the user, 2026-12-01); and the
 * words of each brace on the `Implicit:` line, for tallying.
 */
export type GroundingLines = { inFull: string; slots: Slot[]; unbraced: number; implicit: string[] }

export type Problems = { problems: string[] }

/** The reply without its fenced blocks, each left as a blank line so it ends any value before it; prose after an unclosed fence is dropped. */
export const proseOf = (reply: string): string => {
    const blocks = findAllFenceBlocks(reply)
    const joined = blocks.reduce<{ text: string; at: number }>(
        ({ text, at }, { start, end }) => ({ text: `${text}${reply.slice(at, start)}\n\n`, at: end }),
        { text: '', at: 0 },
    )
    const rest = `${joined.text}${reply.slice(joined.at)}`
    const unclosed = rest.indexOf('```')
    return unclosed === -1 ? rest : rest.slice(0, unclosed)
}

/** A line that opens a labelled part, in any form the replies used: `In full: …`, `### In full:`, `**In full:** …`, `- **In full:** "…"`. */
const LABEL_LINE = /^\s*(?:[-*]\s+)?(?:#{1,6}\s*)?(?:\*\*)?\s*([A-Za-z]+(?: [A-Za-z]+){0,2})\s*(?:\*\*)?\s*:\s*(?:\*\*)?\s*(.*)$/

/** A value as written, cleaned: bold marks gone, a trailing period gone, and quotes around the whole of it taken off. */
const cleanValue = (value: string): string => {
    const bare = value.replace(/\*\*/g, '').replace(/\s+/g, ' ').trim().replace(/[.;,\s]+$/, '')
    return /^"[^"]*"$/.test(bare) ? bare.slice(1, -1).trim() : bare
}

export const labelOf = (line: string): string | undefined => LABEL_LINE.exec(line)?.[1].toLowerCase()

/**
 * The value of the labelled line at `at`: the rest of the line, or, where that is empty (a heading), the lines after it; either way running
 * on over wrapped lines until a blank line or the next label.
 */
const valueAt = (lines: readonly string[], at: number): string | undefined => {
    const first = (LABEL_LINE.exec(lines[at])?.[2] ?? '').trim()
    const after = lines.slice(at + 1)
    const following = first === '' ? after.slice(Math.max(after.findIndex((line) => line.trim() !== ''), 0)) : after
    const stop = following.findIndex((line) => line.trim() === '' || LABEL_LINE.test(line))
    const value = cleanValue([first, ...following.slice(0, stop === -1 ? undefined : stop)].join(' '))
    return value === '' ? undefined : value
}

/** The first line labelled `label`, its value. */
export const labelledValue = (lines: readonly string[], label: string): string | undefined => {
    const at = lines.findIndex((line) => labelOf(line) === label.toLowerCase())
    return at === -1 ? undefined : valueAt(lines, at)
}

/** The `Named:` line's pairs, split at each `;` outside quotes; an empty pair (a trailing `; `) is dropped. */
const namedPairs = (value: string): string[] => {
    const { pairs, current } = [...value].reduce<{ pairs: string[]; current: string; quoted: boolean }>(
        ({ pairs, current, quoted }, char) => (char === ';' && !quoted
            ? { pairs: [...pairs, current], current: '', quoted }
            : { pairs, current: `${current}${char}`, quoted: char === '"' ? !quoted : quoted }),
        { pairs: [], current: '', quoted: false },
    )
    return [...pairs, current].map((pair) => pair.trim()).filter((pair) => pair !== '')
}

const HANDLE_LIST = /^\[[^\]]+\](?:\s*(?:,|\bor\b)\s*\[[^\]]+\])*$/i

/** One entry's value, read; undefined where it takes no form this reader knows. */
const entryValue = (value: string): Omit<NamedEntry, 'words'> | undefined => {
    // A trailing remark in round brackets is the line's outlet ("(not [rock1], which hangs from nothing)"): never read, its handles included.
    const bare = value.replace(/[.;,\s]+$/, '').replace(/\s*\([^()]*\)$/, '').replace(/[.;,\s]+$/, '').trim()
    if (/^(?:improvised|not here)$/i.test(bare) || /^\[[^\]]+\]\s*,\s*improvised\b/i.test(bare)) {
        return { candidates: [], improvised: true }
    }
    const improvised = /\s+or\s+improvised$/i.test(bare)
    const handles = improvised ? bare.replace(/\s+or\s+improvised$/i, '').trim() : bare
    return HANDLE_LIST.test(handles) ? { candidates: namedHandles(handles.replace(/"/g, '')).map((handle) => handle.trim()), improvised } : undefined
}

/** The `Named:` line's value, read into its entries, each with its quoted words; each pair not read is a problem, named. */
export const readNamedLine = (value: string): NamedEntry[] | Problems => {
    const read = namedPairs(value).map((pair) => {
        const keyed = /^(?:"([^"]+)"|\{([^}]+)\})\s*:\s*(.*)$/s.exec(pair)
        const words = (keyed?.[1] ?? keyed?.[2] ?? '').trim()
        const entry = keyed === null ? undefined : entryValue(keyed[3])
        return entry === undefined || words === '' ? `"Named:" entry not read: ${pair}` : { words, ...entry }
    })
    const problems = read.filter((each): each is string => typeof each === 'string')
    if (problems.length > 0) {
        return { problems }
    }
    return read.length === 0 ? { problems: ['"Named:" has no entries'] } : (read as NamedEntry[])
}

/** One judged thing: `[cup1] yes, …`, `[cup1]: **Yes** — …`; the verdict in any case, bold or not, the reason whatever follows it. */
const VERDICT = /^\[([^\]]+)\]\s*(?:[:,\u2014\u2013-]\s*)?\**\s*(yes|maybe|no)\b\s*\**\s*(?:[:,.\u2014\u2013-]\s*)?(.*)$/is

/** "Nothing else here", with any reason after it, but no handle: a piece that goes on to judge a thing ("nothing here is a stirrer, but [spoon1] maybe") is no "nothing". */
const NOTHING = /^nothing(?: else)? here\b[^[]*$/i

/**
 * One brace's verdicts, read into its entry: each piece one thing judged, `[cup1] yes, …`, or "nothing else here". The verdicts are counted
 * into the entry (GR-6, at `NamedEntry`). Problems, each named: a thing not read, one thing given two verdicts, several handles under one
 * verdict (each candidate gets its own, GR-6), or a brace judging nothing.
 */
export const readVerdicts = (words: string, pieces: readonly string[]): NamedEntry | Problems => {
    const read = pieces.filter((piece) => !NOTHING.test(piece)).map((piece): Verdict | string => {
        const found = VERDICT.exec(piece)
        if (found === null) {
            return `"Considered:" thing not read: ${piece}`
        }
        const handle = found[1].replace(/"/g, '').trim()
        return /[|,]/.test(handle)
            ? `"Considered:" gives [${handle}] one verdict; each thing takes its own`
            : { handle, verdict: found[2].toLowerCase() as Verdict['verdict'], reason: found[3].trim() }
    })
    const verdicts = read.filter((each): each is Verdict => typeof each !== 'string')
        .filter((each, index, all) => all.findIndex(({ handle, verdict }) => handle === each.handle && verdict === each.verdict) === index)
    const twice = [...new Set(verdicts.map(({ handle }) => handle))].filter((handle) => verdicts.filter((each) => each.handle === handle).length > 1)
        .map((handle) => `"Considered:" gives [${handle}] two verdicts`)
    const empty = pieces.length === 0 ? [`"Considered:" judges nothing for "${words}"`] : []
    const problems = [...read.filter((each): each is string => typeof each === 'string'), ...twice, ...empty]
    if (problems.length > 0) {
        return { problems }
    }
    return entryOf(words, verdicts)
}

/**
 * A brace's entry from its things' verdicts (GR-6's count): any "yes" makes every thing judged "yes" or "maybe" a candidate, nothing
 * improvised; with none, the "maybe"s are candidates beside something improvised (TP-12's mixed reference), or, with no "maybe" either,
 * something improvised alone. Shared by the reader and the suitability fold (focusedGrounding Slice 2), which rebuilds an entry from folded
 * verdicts.
 */
export const entryOf = (words: string, verdicts: readonly Verdict[]): NamedEntry => {
    const handlesOf = (verdict: Verdict['verdict']): SceneHandle[] => verdicts.filter((each) => each.verdict === verdict).map(({ handle }) => handle)
    const reached = verdicts.filter(({ verdict }) => verdict !== 'no').map(({ handle }) => handle)
    return handlesOf('yes').length > 0
        ? { words, candidates: reached, improvised: false, considered: [...verdicts] }
        : { words, candidates: handlesOf('maybe'), improvised: true, considered: [...verdicts] }
}

/** A `Suits:` line, at any indent, its label bold or not: the verdict, then the reason after it. */
const SUITS_LINE = /^\s*(?:\*\*)?suits(?:\*\*)?\s*:\s*(?:\*\*)?\s*(.*)$/i

/** A `Suits:` line's value: its yes, maybe or no, and the reason after it. */
const SUITS_VALUE = /^(yes|maybe|no)\b\s*\**\s*(?:[:,.\u2014\u2013-]\s*)?(.*)$/i

type ItemState = { items: { text: string; suits: string[] }[]; problems: string[]; done: boolean }

/**
 * A reply to one brace, read (AGENT.triageParseGrounding.planning.md, TP-9): its `- ` items, one thing judged to an item, each read as a
 * `Considered:` block's are (`readVerdicts`, GR-6's count), and each item's `Suits:` line (TP-5), on the line after it, attached to it. Lines
 * before the first item aren't read; the items end at the first line after them that is neither an item nor a `Suits:` line, blank lines
 * aside (GR-2: a run-on adds nothing). An item with no `Suits:` line is no problem: it is tallied by the grade, never refused, since nothing
 * reads suitability for the plan. Problems, each named: no item, a `Suits:` line before any item or a second under one item, a `Suits:`
 * line with no yes, maybe or no, and each item's own (`readVerdicts`). `words` names the brace in the problems.
 */
export const readBraceItems = (reply: string, words: string): NamedEntry | Problems => {
    const { items, problems } = proseOf(reply).split(/\r?\n/).reduce<ItemState>((state, line) => {
        if (state.done || line.trim() === '') {
            return state
        }
        const suits = SUITS_LINE.exec(line)
        if (suits !== null) {
            const last = state.items[state.items.length - 1]
            if (last === undefined) {
                return { ...state, problems: [...state.problems, `"Suits:" line before any thing judged: ${line.trim()}`] }
            }
            return { ...state, items: [...state.items.slice(0, -1), { ...last, suits: [...last.suits, suits[1].trim().replace(/[.;,\s]+$/, '')] }] }
        }
        const item = ITEM_LINE.exec(line)
        if (item === null) {
            return state.items.length === 0 ? state : { ...state, done: true }
        }
        return { ...state, items: [...state.items, { text: item[1].trim().replace(/[.;,\s]+$/, ''), suits: [] }] }
    }, { items: [], problems: [], done: false })
    if (items.length === 0 && problems.length === 0) {
        return { problems: [`no thing judged for "${words}"`] }
    }
    const suitsProblems = items.flatMap(({ text, suits }) => [
        ...(suits.length > 1 ? [`"${text}" has ${suits.length} "Suits:" lines`] : []),
        ...suits.filter((value) => !SUITS_VALUE.test(value)).map((value) => `"Suits: ${value}" gives no yes, maybe or no`),
    ])
    const entry = readVerdicts(words, items.map(({ text }) => text))
    const all = [...problems, ...suitsProblems, ...('problems' in entry ? entry.problems : [])]
    if (all.length > 0 || 'problems' in entry) {
        return { problems: all }
    }
    const suitsOf = new Map(items.flatMap(({ text, suits }) => {
        const handle = VERDICT.exec(text)?.[1].replace(/"/g, '').trim()
        const value = suits.length === 0 ? undefined : SUITS_VALUE.exec(suits[0].replace(/\*\*/g, ''))
        return handle === undefined || value === undefined || value === null ? [] : [[handle, { verdict: value[1].toLowerCase() as Suits['verdict'], reason: value[2].trim() }] as const]
    }))
    return { ...entry, considered: (entry.considered ?? []).map((verdict) => (suitsOf.has(verdict.handle) ? { ...verdict, suits: suitsOf.get(verdict.handle) } : verdict)) }
}

/** A brace's line in the `Considered:` block: its words, quoted (or braced), alone on the line, bold or not. */
const BRACE_LINE = /^\s*(?:\*\*)?(?:"([^"]+)"|\{([^}]+)\})(?:\*\*)?\s*:\s*(?:\*\*)?\s*$/

/** One thing judged under a brace, as a list item. */
export const ITEM_LINE = /^\s*[-*]\s+(.*)$/

type BlockState = { braces: { words: string; items: string[] }[]; problems: string[]; done: boolean }

/**
 * The `Considered:` block, read into its entries (GR-6's layout, L3; the user, 2026-12-01, after G20): a `Considered:` heading after the
 * first `In full:`, up to the next `In full:` or `Mentions:` (GR-2's rule: a run-on's invented example adds nothing), then each brace's
 * words on a line of their own and one `- ` item under it for each thing judged:
 *
 *     Considered:
 *     "the window":
 *     - [window1] yes, it is a window.
 *     - [window2] yes, it is a window too.
 *
 * Blank lines aside, the block ends at the first line that is neither a brace nor an item. It is the one layout read: a `Considered:` label
 * with its value on the same line (G18's and G19's labelled lines) is refused, never read another way (the user: a stable layout is found
 * by experiment, not met by a permissive reader). Undefined where there's no `Considered:` heading in the range. Problems, each named: a
 * value on the heading's line, a heading with no brace under it, an item before any brace, and each brace's own (`readVerdicts`).
 */
const consideredBlock = (lines: readonly string[]): NamedEntry[] | Problems | undefined => {
    const inFullAt = lines.findIndex((line) => labelOf(line) === 'in full')
    if (inFullAt === -1) {
        return undefined
    }
    const next = lines.findIndex((line, index) => index > inFullAt && ['in full', 'mentions'].includes(labelOf(line) ?? ''))
    const range = lines.slice(inFullAt + 1, next === -1 ? undefined : next)
    const headingAt = range.findIndex((line) => labelOf(line) === 'considered')
    if (headingAt === -1) {
        return undefined
    }
    if ((LABEL_LINE.exec(range[headingAt])?.[2] ?? '').replace(/\*\*/g, '').trim() !== '') {
        return { problems: ['"Considered:" takes its braces on the lines below it, one thing judged to a "- " line'] }
    }
    const { braces, problems } = range.slice(headingAt + 1).reduce<BlockState>((state, line) => {
        if (state.done || line.trim() === '') {
            return state
        }
        const brace = BRACE_LINE.exec(line)
        if (brace !== null) {
            return { ...state, braces: [...state.braces, { words: (brace[1] ?? brace[2]).trim(), items: [] }] }
        }
        const item = ITEM_LINE.exec(line)
        if (item === null) {
            return { ...state, done: true }
        }
        const text = item[1].trim().replace(/[.;,\s]+$/, '')
        if (state.braces.length === 0) {
            return { ...state, problems: [...state.problems, `"Considered:" item before any brace: ${text}`] }
        }
        const last = state.braces[state.braces.length - 1]
        return { ...state, braces: [...state.braces.slice(0, -1), { ...last, items: [...last.items, text] }] }
    }, { braces: [], problems: [], done: false })
    if (braces.length === 0 && problems.length === 0) {
        return { problems: ['"Considered:" has no brace under it'] }
    }
    const read = braces.map(({ words, items }) => readVerdicts(words, items))
    const all = [...problems, ...read.flatMap((each) => ('problems' in each ? each.problems : []))]
    return all.length > 0 ? { problems: all } : (read as NamedEntry[])
}

const ARTICLE = /^(the|a|an) /

/** A brace's tag, where it has one (`named(target): `, `added: `, `added tool: `): the article, if any, follows it (G35 on). */
const TAG = /^[a-z]+(?: [a-z]+)?(?:\([a-z]+\))?: /

/** Words lowercased with spaces collapsed, split into their tag (or '') and the words after it. */
const tagged = (words: string): { tag: string; rest: string } => {
    const lower = words.toLowerCase().replace(/\s+/g, ' ').trim()
    const tag = TAG.exec(lower)?.[0] ?? ''
    return { tag, rest: lower.slice(tag.length) }
}

/**
 * A brace's clarification: what the thing is for, in round brackets after the player's words (`{class(tool): something sharp (for trimming
 * the wick)}`, G45 on). One or more, at the words' end.
 */
const PURPOSE = /(?:\s*\(for\b[^()]*\))+\s*$/i

/**
 * Words without their clarification, the player's words alone: what a brace and its entry are matched by, and what the step's gloss and
 * minted handle are made from. A player's own "(for …)" goes too (the user, 2026-12-04: nothing major is lost if theirs and Micro's are
 * read the same).
 */
export const unclarified = (words: string): string => words.replace(PURPOSE, '').trim()

/**
 * Words as matched: lowercase, spaces collapsed, a clarification taken off, and the article at their head, or after their tag, taken off
 * (the user, 2026-12-01: matching is lenient). The tag itself must match.
 */
export const normalized = (words: string): string => {
    const { tag, rest } = tagged(unclarified(words))
    return tag + rest.replace(ARTICLE, '')
}

const escaped = (text: string): string => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

const sameEntry = (a: NamedEntry, b: NamedEntry): boolean => a.improvised === b.improvised && a.candidates.join('|') === b.candidates.join('|')

/** A brace's span, widened over an article written before it when the entry's words begin with that article (after their tag, if any). */
const braceSpan = (sentence: string, start: number, end: number, braceWords: string, entryWords: string): { start: number; end: number } => {
    const article = ARTICLE.exec(tagged(entryWords).rest)?.[1]
    if (article === undefined || ARTICLE.test(tagged(braceWords).rest)) {
        return { start, end }
    }
    const before = new RegExp(`(?:^|\\s)(${article}) $`, 'i').exec(sentence.slice(0, start))
    return before === null ? { start, end } : { start: start - before[1].length - 1, end }
}

/**
 * Where an entry with no brace names its thing in the sentence: its words as written, else without their article, word-bounded and outside
 * every brace.
 */
const unbracedSpan = (sentence: string, words: string, braces: readonly { start: number; end: number }[]): { start: number; end: number; words: string } | undefined => {
    const tries = [...new Set([words.trim(), words.trim().replace(/^(the|a|an) /i, '')])]
    return tries.flatMap((each) => [...sentence.matchAll(new RegExp(`(?<![\\w{])${escaped(each).replace(/\s+/g, '\\s+')}(?![\\w}])`, 'gi'))]
        .map((found) => ({ start: found.index ?? 0, end: (found.index ?? 0) + found[0].length, words: found[0] })))
        .find(({ start, end }) => braces.every((brace) => end <= brace.start || start >= brace.end))
}

/** A brace tagged `implicit`, with or without its part (`implicit: `, `implicit(place): `). */
const IMPLICIT_TAG = /^\s*implicit\s*(?:\([a-z]+\))?\s*:/i

/**
 * The first `Implicit:` line's braces, each brace's words without its tag: what the act involves and needs nothing from, written apart from
 * the sentence (the user, 2026-12-06), so `In full:` is read as written. Only the braces are read; the prose around them never is. No line,
 * or none braced, gives none.
 */
const implicitLine = (lines: readonly string[]): string[] => {
    const value = labelledValue(lines, 'Implicit') ?? ''
    return [...value.matchAll(/\{([^}]*)\}/g)].map((found) => found[1].replace(IMPLICIT_TAG, '').trim())
}

/** The problem a reply with no `In full:` line gives: the sign of a reply in the block's shape alone (G10, G11), which the contract reads as before (GR-3). */
export const NO_IN_FULL = 'no "In full:" line'

/**
 * A reply's lines, read: the first `In full:` sentence and its entries, from its `Considered:` block where it has one, else from the first
 * `Named:` line; each brace paired with its entry by words (case, a clarification, and a leading article, before or after a tag, aside),
 * each slot's and entry's words kept without their clarification, and each entry with no brace found in the
 * sentence's words. Problems, each named: a line missing, `Named:` and `Considered:` both given (two shapes for one thing), an entry not
 * read, two entries for one set of words, a brace with no entry, an entry whose words the sentence doesn't hold, and an implicit brace in
 * the sentence or judged by an entry (each refused while the outlet is developed, so a slip is seen; the user, 2026-12-06: in production
 * they can be ignored). The `Implicit:` line, wherever it stands, is read for its braces alone (`implicitLine`).
 */
export const readGroundingLines = (reply: string): GroundingLines | Problems => {
    const lines = proseOf(reply).split(/\r?\n/)
    const inFull = labelledValue(lines, 'In full')
    const implicit = implicitLine(lines)
    const namedValue = labelledValue(lines, 'Named')
    const considered = consideredBlock(lines)
    const noEntries = namedValue === undefined && considered === undefined
    const missing = [...(inFull === undefined ? [NO_IN_FULL] : []), ...(noEntries ? ['no "Named:" or "Considered:" line'] : [])]
    if (inFull === undefined || noEntries) {
        return { problems: missing }
    }
    if (namedValue !== undefined && considered !== undefined) {
        return { problems: ['"Named:" and "Considered:" both given'] }
    }
    const label = namedValue === undefined ? 'Considered' : 'Named'
    const named = namedValue !== undefined ? readNamedLine(namedValue) : considered ?? { problems: ['no "Named:" or "Considered:" line'] }
    if ('problems' in named) {
        return named
    }
    const inSentence = [...inFull.matchAll(/\{([^}]*)\}/g)].filter((found) => IMPLICIT_TAG.test(found[1]))
        .map((found) => `"In full:" holds an implicit brace, ${found[0]}, which goes on its own "Implicit:" line`)
    const judgedImplicit = named.filter(({ words }) => IMPLICIT_TAG.test(words)).map(({ words }) => `"${label}:" judges "${words}", an implicit brace, which takes no entry`)
    if (inSentence.length > 0 || judgedImplicit.length > 0) {
        return { problems: [...inSentence, ...judgedImplicit] }
    }
    const byWords = named.reduce<Map<string, NamedEntry[]>>((map, entry) => map.set(normalized(entry.words), [...(map.get(normalized(entry.words)) ?? []), entry]), new Map())
    const doubled = [...byWords.values()].filter((entries) => entries.some((entry) => !sameEntry(entry, entries[0])))
        .map((entries) => `"${label}:" gives "${entries[0].words}" twice, differently`)
    const entries = [...byWords.values()].map(([first]) => ({ ...first, words: unclarified(first.words) }))
    const braces = [...inFull.matchAll(/\{([^}]*)\}/g)].map((found) => ({ words: found[1].trim(), start: found.index ?? 0, end: (found.index ?? 0) + found[0].length }))
    const braced = braces.map((brace) => {
        const entry = entries.find((each) => normalized(each.words) === normalized(brace.words))
        return entry === undefined ? `{${brace.words}} has no entry in "${label}:"` : { ...braceSpan(inFull, brace.start, brace.end, brace.words, entry.words), words: unclarified(brace.words), braced: true, entry }
    })
    const unmatched = entries.filter((entry) => !braces.some((brace) => normalized(brace.words) === normalized(entry.words)))
    const unbraced = unmatched.map((entry) => {
        const span = unbracedSpan(inFull, entry.words, braces)
        return span === undefined ? `"${label}:" gives "${entry.words}", which "In full:" doesn't say` : { ...span, braced: false, entry }
    })
    const read = [...braced, ...unbraced]
    const problems = [...doubled, ...read.filter((each): each is string => typeof each === 'string')]
    if (problems.length > 0) {
        return { problems }
    }
    const slots = (read as Slot[]).sort((a, b) => a.start - b.start)
    return { inFull, slots, unbraced: slots.filter(({ braced: isBraced }) => !isBraced).length, implicit }
}
