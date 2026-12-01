//
// The grounding reply's lines, read (AGENT.triageGroundingReader.planning.md, Slice 1): the `In full:` sentence, each thing the act involves
// in braces, and the `Named:` line, each brace's words with what here they mean. Pure; no model call. Code builds the step from what this
// returns (Slice 2), since Micro lists candidates reliably as "[a] or [b]" and doesn't reliably write them into the step (drafts G11 to G14).
//
// The block is never read here (GR-2): a block beside the lines is an outlet. The first `In full:` and `Named:` lines win, so a reply that
// runs on into an invented example of its own never replaces its answer (G14a's T-24, repeat 1). Only `In full:` is the sentence: a reply
// with `Mentions:` alone (G10, G11) has no lines here, and is read from its block (GR-3).
//
import type { SceneHandle } from '../../../dataSource/positions/ludicCache/sceneModel'
import { findAllFenceBlocks } from '../../../llm/markdownCodeFences'
import { namedHandles } from '../../imaginationPieces/imaginationScene'

/**
 * One `Named:` entry: the player's words, quoted, and what here they mean. `candidates` are the scene's things the words could mean, in the
 * order written (`[cup1] or [cup2]`, or `[cup1 | cup2]`); `improvised` marks a need the scene may not meet (`[hammer1] or improvised`), or
 * meets with nothing (`improvised`, `not here`). A handle the reply gives its own improvised thing (`[cloth1], improvised (…)`) is no
 * candidate: code mints that handle (GR-1). A trailing remark in round brackets (`(not [rock1], which hangs from nothing)`) is the line's outlet,
 * never read.
 */
export type NamedEntry = { words: string; candidates: SceneHandle[]; improvised: boolean }

/**
 * A place in the `In full:` sentence that names a thing, with its entry: a brace, `{the cup}`, or the entry's words written without one
 * (`braced: false`; G14a wrote `pour tea from {…}` and listed "tea"). `start` and `end` span what code replaces, the braces included, and an
 * article written just before the brace when the entry's words begin with it (`the {saucer}`, keyed "the saucer").
 */
export type Slot = { words: string; start: number; end: number; braced: boolean; entry: NamedEntry }

/** The lines, read: the sentence, its slots in order, and how many slots had no brace (tallied, not refused; the user, 2026-12-01). */
export type GroundingLines = { inFull: string; slots: Slot[]; unbraced: number }

type Problems = { problems: string[] }

/** The reply without its fenced blocks, each left as a blank line so it ends any value before it; prose after an unclosed fence is dropped. */
const proseOf = (reply: string): string => {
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

/**
 * The first line labelled `label`, its value: the rest of the line, or, where that is empty (a heading), the lines after it; either way
 * running on over wrapped lines until a blank line or the next label.
 */
const labelledValue = (lines: readonly string[], label: string): string | undefined => {
    const at = lines.findIndex((line) => LABEL_LINE.exec(line)?.[1].toLowerCase() === label.toLowerCase())
    if (at === -1) {
        return undefined
    }
    const first = (LABEL_LINE.exec(lines[at])?.[2] ?? '').trim()
    const after = lines.slice(at + 1)
    const following = first === '' ? after.slice(Math.max(after.findIndex((line) => line.trim() !== ''), 0)) : after
    const stop = following.findIndex((line) => line.trim() === '' || LABEL_LINE.test(line))
    const value = cleanValue([first, ...following.slice(0, stop === -1 ? undefined : stop)].join(' '))
    return value === '' ? undefined : value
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

const ARTICLE = /^(the|a|an) /

/** Words as matched: lowercase, spaces collapsed, a leading article taken off (the user, 2026-12-01: matching is lenient). */
const normalized = (words: string): string => words.toLowerCase().replace(/\s+/g, ' ').trim().replace(ARTICLE, '')

const escaped = (text: string): string => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

const sameEntry = (a: NamedEntry, b: NamedEntry): boolean => a.improvised === b.improvised && a.candidates.join('|') === b.candidates.join('|')

/** A brace's span, widened over an article written before it when the entry's words begin with that article. */
const braceSpan = (sentence: string, start: number, end: number, braceWords: string, entryWords: string): { start: number; end: number } => {
    const article = ARTICLE.exec(entryWords.toLowerCase())?.[1]
    if (article === undefined || ARTICLE.test(braceWords.toLowerCase().trim())) {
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

/** The problem a reply with no `In full:` line gives: the sign of a reply in the block's shape alone (G10, G11), which the contract reads as before (GR-3). */
export const NO_IN_FULL = 'no "In full:" line'

/**
 * A reply's lines, read: the first `In full:` sentence and the first `Named:` line in its prose, each brace paired with its entry by words
 * (case and a leading article aside), and each entry with no brace found in the sentence's words. Problems, each named: a line missing, an
 * entry not read, two entries for one set of words, a brace with no entry, or an entry whose words the sentence doesn't hold.
 */
export const readGroundingLines = (reply: string): GroundingLines | Problems => {
    const lines = proseOf(reply).split(/\r?\n/)
    const inFull = labelledValue(lines, 'In full')
    const namedValue = labelledValue(lines, 'Named')
    const missing = [...(inFull === undefined ? [NO_IN_FULL] : []), ...(namedValue === undefined ? ['no "Named:" line'] : [])]
    if (inFull === undefined || namedValue === undefined) {
        return { problems: missing }
    }
    const named = readNamedLine(namedValue)
    if ('problems' in named) {
        return named
    }
    const byWords = named.reduce<Map<string, NamedEntry[]>>((map, entry) => map.set(normalized(entry.words), [...(map.get(normalized(entry.words)) ?? []), entry]), new Map())
    const doubled = [...byWords.values()].filter((entries) => entries.some((entry) => !sameEntry(entry, entries[0])))
        .map((entries) => `"Named:" gives "${entries[0].words}" twice, differently`)
    const entries = [...byWords.values()].map((each) => each[0])
    const braces = [...inFull.matchAll(/\{([^}]*)\}/g)].map((found) => ({ words: found[1].trim(), start: found.index ?? 0, end: (found.index ?? 0) + found[0].length }))
    const braced = braces.map((brace) => {
        const entry = entries.find((each) => normalized(each.words) === normalized(brace.words))
        return entry === undefined ? `{${brace.words}} has no entry in "Named:"` : { ...braceSpan(inFull, brace.start, brace.end, brace.words, entry.words), words: brace.words, braced: true, entry }
    })
    const unmatched = entries.filter((entry) => !braces.some((brace) => normalized(brace.words) === normalized(entry.words)))
    const unbraced = unmatched.map((entry) => {
        const span = unbracedSpan(inFull, entry.words, braces)
        return span === undefined ? `"Named:" gives "${entry.words}", which "In full:" doesn't say` : { ...span, braced: false, entry }
    })
    const read = [...braced, ...unbraced]
    const problems = [...doubled, ...read.filter((each): each is string => typeof each === 'string')]
    if (problems.length > 0) {
        return { problems }
    }
    const slots = (read as Slot[]).sort((a, b) => a.start - b.start)
    return { inFull, slots, unbraced: slots.filter(({ braced: isBraced }) => !isBraced).length }
}
