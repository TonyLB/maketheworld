//
// Triage's grounding on parse (AGENT.triageParseGrounding.planning.md, Slice 3): the second of the two calls the grounding is split into,
// given parse's `In full:` sentence and the scene. A fanned piece (TP-9, TP-10): one call per brace of the sentence, each shown the scene and
// then the sentence with only that brace kept as a brace, tagged, `added` shown as `class` (TP-4). Its place in the sentence marks it, so a
// reply needs no heading: it is that brace's `- ` items, each thing judged yes, maybe or no with a reason, and a `Suits:` line under each
// (TP-5). The same words in two roles are two braces, each judged in its own role ("pour the sand from the cube over the cube"); whether two
// braces mean one thing is left to whatever answers a Defer.
//
// Parse's reply comes in the payload's options, saved and replayed (TP-2: `{ upstream: { triageParse: { <cell>: [<reply>, …] } } }`), and
// is read here by parse's own contract, so the edge from it reruns on every call. Code builds the row's step from the replies with today's
// builder, each brace its own entry, never one shared by matching words. The result is `triageGrounding`'s, so the join reads it.
//
// Its scene is the things alone by default (TP-11, 2026-12-08): each thing and its gloss, and what the player holds, with nothing of what is
// in or on what, since grounding judges each thing against its own brace's phrase and never a relation between braces. The explicit render
// is kept as an arm (`scene: 'explicit'`), the control.
//
// Each call can be given the instructions for its own brace (`braceTexts`, 2026-12-08, after Gs1's arm B, where calls judged the wrong
// phrase of their sentence): after the sentence, the phrase again on its own line, then the text for its tag and the text for its part,
// each chosen by code from the brace parse wrote. The texts come in the payload's options, so they are a draft's, reworded without a deploy.
//
import type { SceneHandle } from '../../../dataSource/positions/ludicCache/sceneModel'
import type { StageContract } from '../../../llm/stageContract'
import { namedHandles } from '../../imaginationPieces/imaginationScene'
import type { FannedResult, PieceCell } from '../../pieceProbe/oraclePiece'
import { registerPiece, type FannedPiece } from '../../pieceProbe/oraclePiece'
import type { PieceGrade } from '../../pieceProbe/pieceAnswer'
import { thingsAlone } from '../../../dataSource/actions/sceneProse/composition/constraintsAsFacts'
import { renderComposedScene } from '../../../dataSource/actions/sceneProse/composition/sceneRenderer'
import type { PieceView } from '../../pieceProbe/oraclePiece'
import { explicitScene, isArmOf, sceneOptionShape, sceneRendererOf, type SceneRenderer, type SceneWording } from '../../pieceProbe/sceneRenders'
import { readUpstreamReplies, upstreamReply, type UpstreamReplies } from '../../pieceProbe/upstream'
import { shownScene, withViewedScene } from '../../pieceProbe/viewedRender'
import { fixtureHandles, TRIAGE_GROUNDING_VIEW, triageGroundingCells, type TriageGrounding } from './grounding'
import { readBraceItems, unclarified, type GroundingLines, type NamedEntry, type Verdict } from './groundingLines'
import { buildGroundingStep } from './groundingStep'
import { TAUGHT_PARTS, triageParseContract, type ParsedBrace, type TriageParse } from './parse'
import { addedWords, commandOf, groundingOf, matchedOf, mergeWithMatch, prepareTriage, TRIAGE_MAX_TOKENS, TRIAGE_MERGE, type TriageInputs } from './triage'

/** The piece whose replies this one takes. */
export const PARSE_PIECE = 'triageParse'

/** The things alone: each thing's line with no place, contents or carry sentence, and no Fiction; a held thing says so (`thingsAlone`). */
export const thingsScene: SceneRenderer = (viewed) => renderComposedScene(thingsAlone, viewed)

/** Its wording: the things alone by default (TP-11), and the explicit render, triage's grounding's, as the control. */
export const GROUNDING_ON_PARSE_WORDING = { default: 'things', arms: { things: thingsScene, explicit: explicitScene } } as const satisfies SceneWording<'things' | 'explicit'>
export type GroundingOnParseScene = keyof typeof GROUNDING_ON_PARSE_WORDING.arms

/** Triage's grounding view (its scene without the securing; the plan read for the merge), on its own wording. */
export const GROUNDING_ON_PARSE_VIEW: PieceView = { ...TRIAGE_GROUNDING_VIEW, wording: GROUNDING_ON_PARSE_WORDING }

/** The tags a call shows (`added` is shown as `class`, TP-4), and the parts parse is taught. */
export const SHOWN_TAGS = ['named', 'class'] as const
export type ShownTag = typeof SHOWN_TAGS[number]
export type TaughtPart = typeof TAUGHT_PARTS[number]

/** A draft's text for each tag and each part, one of each shown to a call, after its sentence: the instructions for its own brace. */
export type BraceTexts = { tags: Record<ShownTag, string>; parts: Record<TaughtPart, string> }

/**
 * Its options: parse's saved replies, by cell, a reply per repeat; the scene's arm where it isn't the default; and, where a draft gives
 * them, the texts for each brace's tag and part.
 */
export type GroundingOnParseOptions = { upstream: UpstreamReplies; scene?: GroundingOnParseScene; braceTexts?: BraceTexts }

/** One call's inputs: the row's, parse's reading of its reply, which brace is judged, and the sentence as the call shows it. */
export type BraceInputs = { inputs: TriageInputs; parse: TriageParse; brace: number; sentence: string }

/** The row's result: the grounding, as `triageGrounding` gives it, and each thing judged, brace by brace, for the suitability tally. */
export type TriageGroundingOnParse = TriageGrounding & { verdicts: Verdict[] }

/** A brace's tag as grounding sees it: `added` shown as `class`, since they differ only in provenance, which code keeps (TP-4, the user). */
const shownTag = (tag: ParsedBrace['tag']): ShownTag => (tag === 'added' ? 'class' : tag)

/**
 * The sentence one call is shown: parse's `In full:`, with the judged brace kept as a brace, its tag shown and its part, and every other
 * brace written as its words alone (TP-9).
 */
export const judgedSentence = ({ inFull, braces }: TriageParse, judged: number): string =>
    braces.map((brace, index) => ({ ...brace, index })).sort((a, b) => b.start - a.start).reduce((text, { tag, part, words, start, end, index }) => {
        const shown = index === judged ? `{${shownTag(tag)}${part === undefined ? '' : `(${part})`}: ${words}}` : words
        return `${text.slice(0, start)}${shown}${text.slice(end)}`
    }, inFull)

/** A call's key: its brace's place in the sentence, counted from 1. */
const keyOf = (brace: number): string => String(brace + 1)

/**
 * The options: parse's replies, and the scene's arm. The replies have no default, since every payload names its upstream: arm A's reference
 * bracketings, or a draft's saved replies.
 */
export const parseGroundingOnParseOptions = (value: unknown): GroundingOnParseOptions | string => {
    const shape = `triageGroundingOnParse takes { upstream: { ${PARSE_PIECE}: { <cell>: [<reply>, …] } }, scene?: ${sceneOptionShape(GROUNDING_ON_PARSE_WORDING)}, braceTexts?: { tags: { ${SHOWN_TAGS.join(', ')} }, parts: { ${TAUGHT_PARTS.join(', ')} } } }, each text a non-empty string`
    if (typeof value !== 'object' || value === null || Array.isArray(value) || Object.keys(value).some((key) => !['upstream', 'scene', 'braceTexts'].includes(key))) {
        return shape
    }
    const { scene, braceTexts } = value as { scene?: unknown; braceTexts?: unknown }
    if (scene !== undefined && !isArmOf(GROUNDING_ON_PARSE_WORDING, scene)) {
        return shape
    }
    if (braceTexts !== undefined && !isBraceTexts(braceTexts)) {
        return shape
    }
    const upstream = readUpstreamReplies((value as { upstream?: unknown }).upstream, [PARSE_PIECE])
    return typeof upstream === 'string' ? upstream : { upstream, ...(scene === undefined ? {} : { scene }), ...(braceTexts === undefined ? {} : { braceTexts }) }
}

/** A record holding a non-empty string under each key given, and no other key. */
const isTextsFor = (value: unknown, keys: readonly string[]): boolean => (
    typeof value === 'object' && value !== null && !Array.isArray(value)
    && Object.keys(value).length === keys.length
    && keys.every((key) => typeof (value as Record<string, unknown>)[key] === 'string' && ((value as Record<string, string>)[key]).trim() !== '')
)

const isBraceTexts = (value: unknown): value is BraceTexts => (
    typeof value === 'object' && value !== null && !Array.isArray(value) && Object.keys(value).length === 2
    && isTextsFor((value as { tags?: unknown }).tags, SHOWN_TAGS) && isTextsFor((value as { parts?: unknown }).parts, TAUGHT_PARTS)
)

/**
 * The block after the sentence, where the options give the texts: the phrase on its own line, then its tag's text and its part's (none
 * for a part parse wasn't taught, or none given).
 */
export const braceBlock = ({ parse, brace }: Pick<BraceInputs, 'parse' | 'brace'>, { tags, parts }: BraceTexts): string => {
    const { tag, part, words } = parse.braces[brace]
    const shown = shownTag(tag)
    const partText = (TAUGHT_PARTS as readonly string[]).includes(part ?? '') ? parts[part as TaughtPart] : undefined
    return [`The phrase: ${words}`, `Its tag, "${shown}": ${tags[shown]}`, ...(partText === undefined ? [] : [`Its part, "${part}": ${partText}`])].join('\n')
}

/**
 * The code node before the calls: parse's reply for the row, read by parse's contract, and a call for each brace of its `In full:`. A reply
 * parse's contract refuses, or one whose sentence holds no brace, refuses the row before any call (TP-2), named as parse's. A row with no
 * reply at its repeat throws, refusing the payload.
 */
export const fanOutGroundingOnParse = (id: string, { inputs }: PieceCell<TriageInputs, readonly string[]>, { upstream }: GroundingOnParseOptions, repeat: number) => {
    const parsed = triageParseContract.parse(upstreamReply(upstream, PARSE_PIECE, id, repeat), { input: inputs, rendered: '' })
    if ('problems' in parsed) {
        return { problems: parsed.problems.map((problem) => `${PARSE_PIECE} refused: ${problem}`) }
    }
    if (parsed.value.braces.length === 0) {
        return { problems: [`${PARSE_PIECE}'s "In full:" holds no brace`] }
    }
    return {
        calls: parsed.value.braces.map((_, brace) => ({
            key: keyOf(brace),
            inputs: { inputs, parse: parsed.value, brace, sentence: judgedSentence(parsed.value, brace) } satisfies BraceInputs,
        })),
    }
}

/**
 * One call's prompt after the instructions: the scene as its view and arm give it (the things alone by default, no securing), then the
 * sentence, then, where the options give the texts, the brace's own block (`braceBlock`). No plan.
 */
export const renderBrace = withViewedScene(GROUNDING_ON_PARSE_VIEW.scene, (
    inputs: BraceInputs, options: GroundingOnParseOptions | undefined, viewed,
): string => [
    sceneRendererOf(GROUNDING_ON_PARSE_WORDING, options?.scene)(shownScene(viewed)),
    `The command in full: ${inputs.sentence}`,
    ...(options?.braceTexts === undefined ? [] : [braceBlock(inputs, options.braceTexts)]),
].join('\n\n'), prepareTriage)

/** The prompt node's contract: one brace's items, read (`readBraceItems`), named in its problems by the brace's words. */
export const braceContract: StageContract<BraceInputs, NamedEntry> = {
    name: 'triageGroundingOnParse',
    parse: (reply, { input: { parse, brace } }) => {
        const read = readBraceItems(reply, parse.braces[brace].words)
        return 'problems' in read ? read : { value: read }
    },
}

/**
 * The code node after the calls: the row's step, built by today's builder from parse's sentence, each brace its own slot with its own
 * entry (never one shared by matching words, TP-9), then merged as `triageGrounding`'s lines are. The handles a minted one must not be are
 * the fixture's, those the prompt names, and the plan's improvised things' (GR-1, GR-5).
 */
export const fanInGroundingOnParse = async (
    { inputs }: PieceCell<TriageInputs, readonly string[]>, results: readonly FannedResult<BraceInputs, NamedEntry>[],
): Promise<{ value: TriageGroundingOnParse } | { problems: string[] }> => {
    const [first] = results
    if (first === undefined) {
        return { problems: ['no brace was judged'] }
    }
    const { parse } = first.inputs
    const slots = parse.braces.map(({ words, start, end }, brace) => {
        const entry = results.find((result) => result.inputs.brace === brace)?.value
        return entry === undefined ? `brace ${keyOf(brace)} has no reply` : { words: unclarified(words), start, end, braced: true, entry: { ...entry, words: unclarified(words) } }
    })
    const missing = slots.filter((slot): slot is string => typeof slot === 'string')
    if (missing.length > 0) {
        return { problems: missing }
    }
    const lines: GroundingLines = { inFull: parse.inFull, slots: slots as GroundingLines['slots'], unbraced: 0, implicit: [] }
    const taken: SceneHandle[] = [...new Set([
        ...await fixtureHandles(inputs.fixture), ...results.flatMap(({ rendered }) => namedHandles(rendered)), ...(inputs.plan.improvised ?? []).map(({ handle }) => handle),
    ])]
    const { says, matched, improvised } = buildGroundingStep(lines, taken)
    const merged = mergeWithMatch({ says }, { inScene: matched, ...(improvised.length === 0 ? {} : { improvised }) }, { input: inputs, rendered: first.rendered })
    if ('problems' in merged) {
        return merged
    }
    return { value: { ...merged, unbraced: 0, verdicts: results.flatMap(({ value }) => value.considered ?? []) } }
}

/** The suitability lines, tallied: how many things got each verdict, and how many no line. */
const suitsTally = (verdicts: readonly Verdict[]): { suits: string; suitsMissing?: string } => {
    const count = (verdict: string) => verdicts.filter(({ suits }) => suits?.verdict === verdict).length
    const missing = verdicts.filter(({ suits }) => suits === undefined).length
    return { suits: `yes ${count('yes')}, maybe ${count('maybe')}, no ${count('no')}`, ...(missing === 0 ? {} : { suitsMissing: String(missing) }) }
}

/**
 * The row's grade: the grounding, against the row's accepted groundings, as `triageGrounding`'s; beside it its aspects (what the match
 * found, the words added, the improvised things' glosses), and the suitability lines tallied. No suitability verdict changes the grade.
 */
export const gradeGroundingOnParse = (result: TriageGroundingOnParse, { inputs }: PieceCell<TriageInputs, readonly string[]>): PieceGrade => {
    const { plan, verdicts } = result
    return {
        answer: groundingOf(plan),
        aspects: {
            matched: matchedOf(result),
            added: addedWords(plan, commandOf(inputs)),
            glosses: (plan.improvised ?? []).map(({ gloss }) => gloss).join('; ') || 'none',
            ...suitsTally(verdicts),
        },
        plan,
    }
}

/** The step as built, for `read-batch`: the step in backticks, and each improvised thing with its gloss. */
const builtStep = (result: unknown): string => {
    const { plan } = result as TriageGroundingOnParse
    const improvised = (plan.improvised ?? []).map(({ handle, gloss }) => `[${handle}]: ${gloss}`)
    return [plan.steps.map(({ says }) => `\`${says}\``).join('; '), ...(improvised.length === 0 ? [] : [`improvised ${improvised.join('; ')}`])].join(', ')
}

export const triageGroundingOnParse: FannedPiece<TriageInputs, GroundingOnParseOptions, BraceInputs, NamedEntry, TriageGroundingOnParse, readonly string[]> = {
    kind: 'fanned',
    name: 'triageGroundingOnParse',
    // The plan is read as triageGrounding reads it, which the merge needs (the checker's mirror), and rendered not at all (TP-9).
    view: GROUNDING_ON_PARSE_VIEW,
    merges: TRIAGE_MERGE,
    maxTokens: TRIAGE_MAX_TOKENS,
    cells: triageGroundingCells,
    parseOptions: parseGroundingOnParseOptions,
    fanOut: fanOutGroundingOnParse,
    render: renderBrace,
    contract: braceContract,
    fanIn: fanInGroundingOnParse,
    grade: gradeGroundingOnParse,
    reading: { builtResult: builtStep },
}

export const registeredTriageGroundingOnParse = registerPiece(triageGroundingOnParse)
