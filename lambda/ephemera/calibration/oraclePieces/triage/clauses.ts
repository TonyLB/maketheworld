//
// The `In full:` sentence's clauses, found by aligning its words with the player's command (AGENT.clauseAlignment.planning.md; the user's
// direction, 2026-12-06). Pure; no model call.
//
// Taking an `implicit` brace out by set membership (does a gap hold a word of the command?) assumed every clause is "joining words, then a
// brace", and broke where a clause's words followed its brace, where one gap held a tail and a lead-in, and where the player's words were
// interleaved with Micro's. Here the command's words and the sentence's are aligned by the foundations' shortest common supersequence: words
// inside a `named`/`class` brace take part, and each `added` or `implicit` brace is one token of its own kind, which matches nothing, so no
// word of Micro's inside one can claim the player's. From the alignment the sentence is grouped into segments: the player's words, their
// braces (whole), and each clause, an anchor brace with the run of the sentence's own words just before it as its lead-in.
//
// The guarantee: rendered, the sentence holds outside its braces only the command's words and the lead-ins of `added` clauses. The rest of
// the sentence's own words are stray, returned by where they sit, for tallying. What it rests on (the plan's assessment):
// - a clause's lead-in comes before its brace; words of Micro's after a brace are stray;
// - a stray word just before an anchor joins its clause, and leaves with an implicit one;
// - where a repeated word could align in more than one place, the latest place aligns (the backtrack takes a match wherever it finds one).
//
import { shortestCommonSupersequence, ShortestCommonSupersetDirection } from '@tonylb/mtw-wml/ts/sequence/shortestCommonSupersequence'
import { IndexSubstitution } from '@tonylb/mtw-wml/ts/sequence/indexSubstitution'

/** A brace tagged `implicit`, with or without its part (`implicit: `, `implicit(place): `). */
export const IMPLICIT_TAG = /^\s*implicit\s*(?:\([a-z]+\))?\s*:/i

/** A brace tagged `added`, in the forms the reader's tags take (`added: `, `added(tool): `, `added tool: `). */
export const ADDED_TAG = /^\s*added(?: [a-z]+)?\s*(?:\([a-z]+\))?\s*:/i

/** Any brace's tag, where it has one: skipped, so only the words after it are aligned. */
const BRACE_TAG = /^\s*[a-z]+(?: [a-z]+)?\s*(?:\([a-z]+\))?\s*:/i

/** Text with doubled spaces collapsed, no space before punctuation, and its ends trimmed. */
export const tidied = (text: string): string => text.replace(/\s+/g, ' ').replace(/\s+([.,;:!?])/g, '$1').trim()

/** Where something sits in the sentence: `start` to `end`, as `slice` takes them. */
export type Span = { start: number; end: number }

/**
 * A piece of the sentence: a run of the command's words outside braces (`player`); a `named`/`class` brace, whole, its braces included
 * (`brace`); or an `added` or `implicit` brace with the sentence's own words just before it, if any (`clause`).
 */
export type ClauseSegment =
    | ({ kind: 'player' } & Span)
    | ({ kind: 'brace' } & Span)
    | { kind: 'clause'; of: 'added' | 'implicit'; lead?: Span; brace: Span }

/** The sentence in segments, in order; the sentence's own words in no segment (`stray`); and the command's words left unaligned (`dropped`). */
export type ClauseAlignment = { segments: ClauseSegment[]; stray: Span[]; dropped: string[] }

type Token =
    | { kind: 'word'; text: string; start: number; end: number; brace?: number }
    | { kind: 'added' | 'implicit'; brace: number; start: number; end: number }

const WORD = /[\p{L}\p{N}'’]+/gu

const wordsAt = (text: string, offset: number, brace?: number): Token[] =>
    [...text.matchAll(WORD)].map((found) => ({
        kind: 'word' as const,
        text: found[0].toLowerCase(),
        start: offset + (found.index ?? 0),
        end: offset + (found.index ?? 0) + found[0].length,
        ...(brace === undefined ? {} : { brace }),
    }))

const kindOf = (inner: string): 'added' | 'implicit' | 'player' => (IMPLICIT_TAG.test(inner) ? 'implicit' : ADDED_TAG.test(inner) ? 'added' : 'player')

/** The sentence's tokens, in order, and its braces' spans. */
const sentenceTokens = (sentence: string): { tokens: Token[]; braces: Span[] } => {
    const braces = [...sentence.matchAll(/\{([^}]*)\}/g)].map((found) => ({ inner: found[1], start: found.index ?? 0, end: (found.index ?? 0) + found[0].length }))
    const { tokens, at } = braces.reduce<{ tokens: Token[]; at: number }>(({ tokens: sofar, at: from }, { inner, start, end }, index) => {
        const before = wordsAt(sentence.slice(from, start), from)
        const kind = kindOf(inner)
        if (kind !== 'player') {
            return { tokens: [...sofar, ...before, { kind, brace: index, start, end }], at: end }
        }
        const tag = BRACE_TAG.exec(inner)?.[0].length ?? 0
        const words = wordsAt(inner.slice(tag), start + 1 + tag, index)
        // A brace with no words still stands in the sentence: an empty word, which nothing in the command equals.
        return { tokens: [...sofar, ...before, ...(words.length > 0 ? words : [{ kind: 'word' as const, text: '', start, end, brace: index }])], at: end }
    }, { tokens: [], at: 0 })
    return { tokens: [...tokens, ...wordsAt(sentence.slice(at), at)], braces }
}

const same = (a: Token, b: Token): boolean => a.kind === 'word' && b.kind === 'word' && a.text === b.text

/** Which of the sentence's tokens align with the command's words, and the command's words left over. */
const aligned = (tokens: Token[], command: Token[]): { aligned: boolean[]; dropped: string[] } => {
    const indices = new IndexSubstitution<Token>(same)
    const merged = shortestCommonSupersequence(indices.add(tokens), indices.add(command), { showSource: true })
    // Walked by position, never read back through the index table, which gives the first token of a text and loses its span and brace.
    const walked = merged.reduce<{ aligned: boolean[]; dropped: string[]; i: number; j: number }>((state, { source }) => {
        switch (source) {
            case ShortestCommonSupersetDirection.both:
                return { ...state, aligned: [...state.aligned, true], i: state.i + 1, j: state.j + 1 }
            case ShortestCommonSupersetDirection.A:
                return { ...state, aligned: [...state.aligned, false], i: state.i + 1 }
            default: {
                const word = command[state.j]
                return { ...state, dropped: [...state.dropped, word.kind === 'word' ? word.text : ''], j: state.j + 1 }
            }
        }
    }, { aligned: [], dropped: [], i: 0, j: 0 })
    return { aligned: walked.aligned, dropped: walked.dropped }
}

type Grouping = { segments: ClauseSegment[]; stray: Span[]; pending?: Span; inPlayer: boolean; lastBrace?: number }

const flushed = (state: Grouping): Grouping => ({ ...state, stray: state.pending === undefined ? state.stray : [...state.stray, state.pending], pending: undefined })

/**
 * The sentence in segments, aligned with the player's command: which of its words are the player's, which lead into a clause, and which are
 * stray. `named`/`class` braces are kept whole whatever their words, since their words key the entries they pair with.
 */
export const alignClauses = (sentence: string, command: string): ClauseAlignment => {
    const { tokens, braces } = sentenceTokens(sentence)
    const { aligned: isAligned, dropped } = aligned(tokens, wordsAt(command, 0))
    const grouped = tokens.reduce<Grouping>((state, token, index) => {
        if (token.kind !== 'word') {
            const clause: ClauseSegment = { kind: 'clause', of: token.kind, ...(state.pending === undefined ? {} : { lead: state.pending }), brace: { start: token.start, end: token.end } }
            return { ...state, segments: [...state.segments, clause], pending: undefined, inPlayer: false }
        }
        if (token.brace !== undefined) {
            const next = flushed(state)
            if (token.brace === state.lastBrace) {
                return { ...next, inPlayer: false }
            }
            const { start, end } = braces[token.brace]
            return { ...next, segments: [...next.segments, { kind: 'brace', start, end }], inPlayer: false, lastBrace: token.brace }
        }
        if (isAligned[index]) {
            const next = flushed(state)
            const last = next.segments[next.segments.length - 1]
            const segments: ClauseSegment[] = state.inPlayer && last?.kind === 'player'
                ? [...next.segments.slice(0, -1), { ...last, end: token.end }]
                : [...next.segments, { kind: 'player', start: token.start, end: token.end }]
            return { ...next, segments, inPlayer: true }
        }
        return { ...state, pending: { start: state.pending?.start ?? token.start, end: token.end }, inPlayer: false }
    }, { segments: [], stray: [], inPlayer: false })
    const { segments, stray } = flushed(grouped)
    return { segments, stray, dropped }
}

/** The sentence rebuilt from its segments: the player's words, their braces and the `added` clauses, in order; `implicit` clauses left out. */
export const renderClauses = (sentence: string, { segments }: ClauseAlignment): string => {
    const text = ({ start, end }: Span): string => sentence.slice(start, end)
    const parts = segments.flatMap((segment) => {
        if (segment.kind !== 'clause') {
            return [text(segment)]
        }
        return segment.of === 'implicit' ? [] : [...(segment.lead === undefined ? [] : [text(segment.lead)]), text(segment.brace)]
    })
    return tidied(parts.join(' '))
}
