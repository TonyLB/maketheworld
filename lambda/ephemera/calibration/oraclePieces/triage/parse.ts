//
// Triage's parse alone (AGENT.triageParseGrounding.planning.md, Slice 1): the first of the two calls the grounding is split into. From the
// player's words alone, the plan's one step as the player wrote it, with no scene, it writes `Mentions:`, the command with each thing the
// player mentions braced and tagged, and `In full:`, the same with a clause added for each thing the act needs that the player left out. It judges nothing: the
// verdicts are grounding's, given this piece's sentence (Slice 3).
//
// Its contract's result is the edge grounding's inputs are built from (TP-2): the sentence and its braces, each with its tag, part and
// span, so code can show `added` as `class` and write the headings. Only the labelled lines and the braces' delimiters are read, never the
// prose around them. It is graded by aspect tallies, with no reference list (TP-3).
//
import type { StageContract } from '../../../llm/stageContract'
import { planSteps, viewPlan } from '../../../dataSource/actions/actionPlan/actionPlan'
import { registerPiece, type OraclePiece, type PieceCell, type PieceView } from '../../pieceProbe/oraclePiece'
import type { PieceGrade } from '../../pieceProbe/pieceAnswer'
import { withViewedScene } from '../../pieceProbe/viewedRender'
import { labelledValue, labelOf, normalized, proseOf } from '../../../dataSource/actions/triage/groundingLines'
import { JOINING_WORDS, wordsOf } from './joiningWords'
import { commandOf, prepareTriage, triageCells, type TriageInputs } from './triage'
import { TRIAGE_MAX_TOKENS } from '../../../dataSource/actions/triage/triage'

/** The tags a brace of `In full:` may take: what grounding can judge. */
export const PARSE_TAGS = ['named', 'class', 'added'] as const
export type ParseTag = typeof PARSE_TAGS[number]

/**
 * The parts the prompts teach; any other is tallied (rubric 11's invented part tags), never refused. `vessel` (the user, 2026-12-07, from
 * Pa7): a thing whose holding the target is what makes it a tool for the act, the pot a pour is made from; a `tool` works on the target
 * from outside it, a `place` is where.
 */
export const TAUGHT_PARTS = ['target', 'tool', 'vessel', 'place'] as const

/**
 * One brace of `In full:`: its tag, its part where it gives one, its words after the tag (a "(for …)" clarification kept), and its span in
 * the sentence, the braces included.
 */
export type ParsedBrace = { tag: ParseTag; part?: string; words: string; start: number; end: number }

/** The parse's reading: both lines as written, and `In full:`'s braces in order. */
export type TriageParse = { mentions: string; inFull: string; braces: ParsedBrace[] }

/** A brace's tag and part, `named(target): `, `added: `; undefined where it has none. */
const BRACE_TAG = /^\s*([a-z]+)\s*(?:\(\s*([a-z]+)\s*\))?\s*:\s*/i

type RawBrace = { text: string; start: number; end: number }

const bracesOf = (sentence: string): RawBrace[] =>
    [...sentence.matchAll(/\{([^}]*)\}/g)].map((found) => ({ text: found[1], start: found.index ?? 0, end: (found.index ?? 0) + found[0].length }))

/** A brace read for its tag, or the problem with it: no tag, or one grounding can't judge. */
const parsedBrace = ({ text, start, end }: RawBrace): ParsedBrace | string => {
    const found = BRACE_TAG.exec(text)
    if (found === null) {
        return `"In full:" brace {${text}} has no tag`
    }
    const tag = found[1].toLowerCase()
    if (!(PARSE_TAGS as readonly string[]).includes(tag)) {
        return `"In full:" brace {${text}} is tagged "${tag}", not one of ${PARSE_TAGS.join(', ')}`
    }
    return { tag: tag as ParseTag, ...(found[2] === undefined ? {} : { part: found[2].toLowerCase() }), words: text.slice(found[0].length).trim(), start, end }
}

/**
 * The contract: the first `Mentions:` and `In full:` lines (`labelledValue`, so a run-on never replaces the answer, GR-2), anything after
 * them ignored, a `Considered:` block included. Refused, each named: a line missing, and a brace of `In full:` with no tag or a tag other
 * than `named`, `class` or `added`, since grounding couldn't judge it (an `implicit` brace among them: TP-7).
 */
export const triageParseContract: StageContract<TriageInputs, TriageParse> = {
    name: 'triageParse',
    parse: (reply) => {
        const lines = proseOf(reply).split(/\r?\n/)
        const mentions = labelledValue(lines, 'Mentions')
        const inFull = labelledValue(lines, 'In full')
        const missing = [...(mentions === undefined ? ['no "Mentions:" line'] : []), ...(inFull === undefined ? ['no "In full:" line'] : [])]
        if (mentions === undefined || inFull === undefined) {
            return { problems: missing }
        }
        const read = bracesOf(inFull).map(parsedBrace)
        const problems = read.filter((each): each is string => typeof each === 'string')
        return problems.length > 0 ? { problems } : { value: { mentions, inFull, braces: read as ParsedBrace[] } }
    },
}

/** A brace as written for a tally: `added(place): for pouring the tea from`. */
const braceText = ({ tag, part, words }: Pick<ParsedBrace, 'tag' | 'part' | 'words'>): string => `${tag}${part === undefined ? '' : `(${part})`}: ${words}`

/** A sentence's words with each brace's tag taken off. */
const untagged = (sentence: string): string => sentence.replace(/\{([^}]*)\}/g, (_, text: string) => ` ${text.replace(BRACE_TAG, '')} `)

/** How many lines of the reply's prose are labelled `In full:`. */
const inFullLines = (reply: string): number => proseOf(reply).split(/\r?\n/).filter((line) => labelOf(line) === 'in full').length

const listed = (items: readonly string[]): string => (items.length === 0 ? 'none' : [...new Set(items)].join('; '))

/**
 * The grade: the `In full:` sentence as the answer, tallied (no cell expects one), and beside it, each tallied:
 * - `added`: each `added` brace, as written;
 * - `notCarried`: each brace of `Mentions:` that `In full:` doesn't hold with the same tag, part and words (case, spaces and a leading
 *   article aside), a tagged brace or not;
 * - `dropped`: the command's words `In full:` doesn't hold, tags aside, joining words aside;
 * - `parts`, where any: parts other than the taught four;
 * - `runOns`, where any: the `In full:` lines after the first.
 */
export const gradeTriageParse = (reply: string, { inputs }: PieceCell<TriageInputs, never>, rendered: string): PieceGrade => {
    const parsed = triageParseContract.parse(reply, { input: inputs, rendered })
    if ('problems' in parsed) {
        return { malformed: parsed.problems.join('; ') }
    }
    const { mentions, inFull, braces } = parsed.value
    const held = new Set(braces.map((brace) => normalized(braceText(brace))))
    const notCarried = bracesOf(mentions).map(({ text }) => text.trim()).filter((text) => !held.has(normalized(text)))
    const given = new Set(wordsOf(untagged(inFull)))
    const dropped = wordsOf(commandOf(inputs)).filter((word) => !given.has(word) && !JOINING_WORDS.has(word))
    const parts = braces.flatMap(({ part }) => (part === undefined || (TAUGHT_PARTS as readonly string[]).includes(part) ? [] : [part]))
    const runOns = inFullLines(reply) - 1
    return {
        answer: inFull,
        aspects: {
            added: listed(braces.filter(({ tag }) => tag === 'added').map(braceText)),
            notCarried: listed(notCarried),
            dropped: dropped.length === 0 ? 'none' : [...new Set(dropped)].join(' '),
            ...(parts.length === 0 ? {} : { parts: [...new Set(parts)].join(', ') }),
            ...(runOns > 0 ? { runOns: String(runOns) } : {}),
        },
    }
}

/**
 * The plan's steps alone, nothing else of it, and no scene. Parse is only ever given a step the player wrote: a step the planner writes is
 * structured as a step already, and needs no parse (the user, 2026-12-07).
 */
export const TRIAGE_PARSE_VIEW: PieceView = { plan: { reads: { step: 'all' } }, scene: { shows: 'none', securing: 'omitted' } }

/** `The command:`, the target step's words as the player gave them, after triage's own check of the target: no step id, no standing. */
export const renderTriageParse = withViewedScene(TRIAGE_PARSE_VIEW.scene, (
    { inputs: { plan, target } }: Pick<PieceCell<TriageInputs>, 'inputs'>, _options: undefined,
): string => `The command: ${planSteps(viewPlan(plan, TRIAGE_PARSE_VIEW.plan)).find(({ path }) => path === target)?.says ?? ''}`, prepareTriage)

/** Triage's cells without an expected answer: the parse is tallied, never graded against a list (TP-3). */
export const triageParseCells: Record<string, PieceCell<TriageInputs, never>> = Object.fromEntries(
    Object.entries(triageCells).map(([id, { expected: _, expectedAspects: __, ...cell }]) => [id, cell]),
)

/** It takes no options: the render is the view's. */
const parseTriageParseOptions = (value: unknown): undefined | string => (value === undefined ? undefined : 'triageParse takes no options')

export const triageParse: OraclePiece<TriageInputs, undefined, never> = {
    name: 'triageParse',
    view: TRIAGE_PARSE_VIEW,
    // The answer is the sentence, whose set is open: the grade reads it, never `answers`.
    answers: [],
    maxTokens: TRIAGE_MAX_TOKENS,
    cells: triageParseCells,
    grade: gradeTriageParse,
    parseOptions: parseTriageParseOptions,
    render: (cell) => renderTriageParse(cell, undefined),
}

export const registeredTriageParse = registerPiece(triageParse)
