//
// Triage's grounding on parse (AGENT.triageParseGrounding.planning.md, Slice 3): the second of the two calls the grounding is split into,
// given parse's `In full:` sentence and the scene. A fanned piece (TP-9, TP-10): one call per brace of the sentence, each shown the scene and
// then the sentence with only that brace kept as a brace, tagged, `added` shown as `class` (TP-4; a draft may give `added` its own text). Its place in the sentence marks it, so a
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
// With `placement: 'textsFirst'` (focusedGrounding Slice 1, FG-2, 2026-12-09) the texts come first, before the things, and the phrase
// last: everything before the things is then the same for every call of a tag, a prefix that could later be cached.
//
import { sceneFixtureNames } from '../../../dataSource/positions/ludicCache/sceneFixtures'
import type { SceneHandle } from '../../../dataSource/positions/ludicCache/sceneModel'
import type { StageContract } from '../../../llm/stageContract'
import { namedHandles } from '../../../dataSource/actions/actionPlan/references'
import type { FannedResult, PieceCell } from '../../pieceProbe/oraclePiece'
import { registerPiece, type FannedPiece } from '../../pieceProbe/oraclePiece'
import type { PieceGrade } from '../../pieceProbe/pieceAnswer'
import { thingsAlone } from '../../../dataSource/actions/sceneProse/composition/constraintsAsFacts'
import { exampleRest, isTaughtText, isTaughtTextsFor, isText, renderTaught, type TaughtExampleBase, type TaughtText } from './taughtText'
import { renderComposedScene } from '../../../dataSource/actions/sceneProse/composition/sceneRenderer'
import type { PieceView } from '../../pieceProbe/oraclePiece'
import { explicitScene, isArmOf, sceneOptionShape, sceneRendererOf, type SceneRenderer, type SceneWording } from '../../../dataSource/actions/sceneProse/sceneView'
import { readUpstreamReplies, upstreamReply, type UpstreamReplies } from '../../pieceProbe/upstream'
import { withViewedScene } from '../../pieceProbe/viewedRender'
import { shownScene } from '../../../dataSource/actions/sceneProse/sceneView'
import { fixtureHandles, TRIAGE_GROUNDING_VIEW, triageGroundingCells } from './grounding'
import { type TriageGrounding } from '../../../dataSource/actions/triage/grounding'
import { readBraceItems, unclarified, type GroundingLines, type NamedEntry, type Verdict } from '../../../dataSource/actions/triage/groundingLines'
import { buildGroundingStep } from '../../../dataSource/actions/triage/groundingStep'
import { readTwoFieldItems } from './twoFieldLines'
import { TAUGHT_PARTS, triageParseContract, type ParsedBrace, type TriageParse } from './parse'
import { addedWords, commandOf, groundingOf, matchedOf, prepareTriage, type TriageInputs } from './triage'
import { TRIAGE_MAX_TOKENS, TRIAGE_MERGE, TRIAGE_RECORD_BINDER, type TriageRecordBinder } from '../../../dataSource/actions/triage/triage'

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

/** The block's labels, where a draft gives its own: the phrase's line, the tag text's and the part text's, each written before ": ". */
export const BRACE_LABELS = ['phrase', 'tag', 'part'] as const
export type BraceLabels = Record<typeof BRACE_LABELS[number], string>

/**
 * A draft's text for each tag and each part, one of each shown to a call, after its sentence: the instructions for its own brace. With
 * `labels`, no code word is shown (the user, 2026-12-08, after Gs2's arm B, where verdicts borrowed the part's word: "not a place", "a tool,
 * but …"): the judged brace is bare in the sentence, `{the cup}`, and the block's lines carry the draft's labels. Code chose the texts by
 * the tag and part, so the words that named them have nothing left to do. Without, the brace is tagged and the block names each by its word.
 * Without `parts`, no part line is shown (focusedGrounding Slice 0, 2026-12-09: a match-only call, told nothing of the brace's part).
 */
export type BraceTexts = { tags: TagTexts; parts?: Record<TaughtPart, string>; labels?: BraceLabels; form?: MatchForm }

/**
 * The reply's form, where a draft's texts teach one other than today's one-verdict items: `twoField`, each thing's judgment in two labelled
 * fields read by their templates (`twoFieldLines.ts`; focusedGrounding, the pause, 2026-12-11: Fm3h's named and class lines).
 */
export const MATCH_FORMS = ['twoField'] as const
export type MatchForm = typeof MATCH_FORMS[number]

/** Whether a value names a match form. */
export const isMatchForm = (value: unknown): value is MatchForm => (MATCH_FORMS as readonly unknown[]).includes(value)

/**
 * A text for each shown tag, and, where a draft gives one, a text of its own for `added` (focusedGrounding, 2026-12-10): parse writes every
 * added brace as "something for" what the act needs, so its text can teach fitness for a use alone. Without it, an added brace takes the
 * `class` text. Only the text is chosen by it: the sentence and the default labels still show `added` as `class` (TP-4).
 */
export type TagTexts = Record<ShownTag, TaughtText<MatchExample>> & { added?: TaughtText<MatchExample> }

/**
 * A tag text's example, where the text is given as records (`taughtText.ts`, focusedGrounding Slice 3): its lesson, its things, the phrase,
 * shown under the call's phrase label, and its reply.
 */
export type MatchExample = TaughtExampleBase & { phrase: string }

const isMatchExample = (value: unknown): value is MatchExample => {
    const rest = exampleRest(value)
    if (rest === undefined) {
        return false
    }
    const { phrase, ...others } = rest
    return Object.keys(others).length === 0 && isText(phrase)
}

/**
 * Its options: parse's saved replies, by cell, a reply per repeat; the scene's arm where it isn't the default; where a draft gives
 * them, the texts for each brace's tag and part; and, for a diagnostic, a fixture to judge a cell's command on in place of its row's
 * (`fixtures`, by cell: TP-13's no-teapot probe, 2026-12-08). A swapped row's grade is still against its row's groundings, so it is
 * read by hand; the grade names the fixture. `sentence: false` leaves the sentence out, so a call is shown the things and its brace's
 * block alone (focusedGrounding's Go2, 2026-12-09: match on the phrase alone); it needs `braceTexts`, or the phrase is shown nowhere.
 * `placement: 'textsFirst'` puts the brace's texts before the things, and its phrase last (focusedGrounding Slice 1, FG-2, 2026-12-09);
 * it too needs `braceTexts`.
 */
export type GroundingOnParseOptions = {
    upstream: UpstreamReplies; scene?: GroundingOnParseScene; braceTexts?: BraceTexts; fixtures?: Record<string, string>; sentence?: false; placement?: BracePlacement
}

/** Where a brace's texts go: today's order (none given) puts them after the sentence; `textsFirst` before the things (FG-2). */
export const BRACE_PLACEMENTS = ['textsFirst'] as const
export type BracePlacement = typeof BRACE_PLACEMENTS[number]

/** One call's inputs: the row's, parse's reading of its reply, which brace is judged, and the sentence as the call shows it. */
export type BraceInputs = { inputs: TriageInputs; parse: TriageParse; brace: number; sentence: string; form?: MatchForm }

/** The row's result: the grounding, as `triageGrounding` gives it, and each thing judged, brace by brace, for the suitability tally. */
export type TriageGroundingOnParse = TriageGrounding & { verdicts: Verdict[]; fixture?: string }

/** A brace's tag as grounding sees it: `added` shown as `class`, since they differ only in provenance, which code keeps (TP-4, the user). */
export const shownTag = (tag: ParsedBrace['tag']): ShownTag => (tag === 'added' ? 'class' : tag)

/** The text a brace's tag takes: `added`'s own where the draft gives one, else its shown tag's. */
export const tagText = (tag: ParsedBrace['tag'], tags: TagTexts): TaughtText<MatchExample> => (tag === 'added' ? tags.added : undefined) ?? tags[shownTag(tag)]

/**
 * The sentence one call is shown: parse's `In full:`, with the judged brace kept as a brace, its tag shown and its part (or, `bare`, its
 * words alone in the braces), and every other brace written as its words alone (TP-9).
 */
export const judgedSentence = ({ inFull, braces }: TriageParse, judged: number, form: 'tagged' | 'bare' = 'tagged'): string =>
    braces.map((brace, index) => ({ ...brace, index })).sort((a, b) => b.start - a.start).reduce((text, { tag, part, words, start, end, index }) => {
        const label = form === 'bare' ? '' : `${shownTag(tag)}${part === undefined ? '' : `(${part})`}: `
        const shown = index === judged ? `{${label}${words}}` : words
        return `${text.slice(0, start)}${shown}${text.slice(end)}`
    }, inFull)

/** A call's key: its brace's place in the sentence, counted from 1. */
export const keyOf = (brace: number): string => String(brace + 1)

/**
 * The options: parse's replies, and the scene's arm. The replies have no default, since every payload names its upstream: arm A's reference
 * bracketings, or a draft's saved replies.
 */
export const parseGroundingOnParseOptions = (value: unknown): GroundingOnParseOptions | string => {
    const shape = `triageGroundingOnParse takes { upstream: { ${PARSE_PIECE}: { <cell>: [<reply>, …] } }, scene?: ${sceneOptionShape(GROUNDING_ON_PARSE_WORDING)}, braceTexts?: { tags: { ${SHOWN_TAGS.join(', ')}, added? }, parts?: { ${TAUGHT_PARTS.join(', ')} }, labels?: { ${BRACE_LABELS.join(', ')} }, form?: ${MATCH_FORMS.join(' | ')} }, fixtures?: { <cell>: <fixture> }, sentence?: false (with braceTexts only), placement?: ${BRACE_PLACEMENTS.join(' | ')} (with braceTexts only) }, each text a non-empty string, a tag's text either that or { instruction, examples: [{ lesson, things: [<line>, …], phrase, reply: [<line>, …] }, …] }, each fixture one of ${sceneFixtureNames.join(', ')}`
    if (typeof value !== 'object' || value === null || Array.isArray(value) || Object.keys(value).some((key) => !['upstream', 'scene', 'braceTexts', 'fixtures', 'sentence', 'placement'].includes(key))) {
        return shape
    }
    const { scene, braceTexts, fixtures, sentence, placement } = value as { scene?: unknown; braceTexts?: unknown; fixtures?: unknown; sentence?: unknown; placement?: unknown }
    if (scene !== undefined && !isArmOf(GROUNDING_ON_PARSE_WORDING, scene)) {
        return shape
    }
    if (braceTexts !== undefined && !isBraceTexts(braceTexts)) {
        return shape
    }
    if (fixtures !== undefined && !isFixtures(fixtures)) {
        return shape
    }
    if (sentence !== undefined && (sentence !== false || braceTexts === undefined)) {
        return shape
    }
    if (placement !== undefined && (!(BRACE_PLACEMENTS as readonly unknown[]).includes(placement) || braceTexts === undefined)) {
        return shape
    }
    const upstream = readUpstreamReplies((value as { upstream?: unknown }).upstream, [PARSE_PIECE])
    return typeof upstream === 'string' ? upstream : {
        upstream, ...(scene === undefined ? {} : { scene }), ...(braceTexts === undefined ? {} : { braceTexts }), ...(fixtures === undefined ? {} : { fixtures }), ...(sentence === undefined ? {} : { sentence: false as const }),
        ...(placement === undefined ? {} : { placement: placement as BracePlacement }),
    }
}

/** A record of cell to fixture, each a fixture's name. */
const isFixtures = (value: unknown): value is Record<string, string> => (
    typeof value === 'object' && value !== null && !Array.isArray(value)
    && Object.values(value).every((name) => typeof name === 'string' && sceneFixtureNames.includes(name))
)

/** A record holding a non-empty string under each key given, and no other key. */
const isTextsFor = (value: unknown, keys: readonly string[]): boolean => (
    typeof value === 'object' && value !== null && !Array.isArray(value)
    && Object.keys(value).length === keys.length
    && keys.every((key) => typeof (value as Record<string, unknown>)[key] === 'string' && ((value as Record<string, string>)[key]).trim() !== '')
)

/** A text for each shown tag, and at most one more, for `added`. */
const isTagTexts = (value: unknown): value is TagTexts => {
    if (typeof value !== 'object' || value === null || Array.isArray(value)) {
        return false
    }
    const { added, ...shown } = value as Record<string, unknown>
    return isTaughtTextsFor(shown, SHOWN_TAGS, isMatchExample) && (added === undefined || isTaughtText(added, isMatchExample))
}

const isBraceTexts = (value: unknown): value is BraceTexts => {
    if (typeof value !== 'object' || value === null || Array.isArray(value)) {
        return false
    }
    const { tags, parts, labels, form, ...rest } = value as { tags?: unknown; parts?: unknown; labels?: unknown; form?: unknown }
    return Object.keys(rest).length === 0 && isTagTexts(tags) && (parts === undefined || isTextsFor(parts, TAUGHT_PARTS)) && (labels === undefined || isTextsFor(labels, BRACE_LABELS))
        && (form === undefined || isMatchForm(form))
}

/** The block's labels: the draft's, or, with none given, ones naming the tag and part by their words. */
const blockLabels = ({ parse, brace }: Pick<BraceInputs, 'parse' | 'brace'>, labels: BraceLabels | undefined): BraceLabels => {
    const { tag, part } = parse.braces[brace]
    return labels ?? { phrase: 'The phrase', tag: `Its tag, "${shownTag(tag)}"`, part: `Its part, "${part}"` }
}

/** The phrase on its own line, under its label. */
export const phraseLine = (inputs: Pick<BraceInputs, 'parse' | 'brace'>, { labels }: BraceTexts): string =>
    `${blockLabels(inputs, labels).phrase}: ${inputs.parse.braces[inputs.brace].words}`

/**
 * The brace's texts: its tag's text, then its part's (none for a part parse wasn't taught, or where the texts give no parts), each under
 * its label. Nothing in them is the call's own but the tag and part, so every call of a tag and part shows them alike (FG-2's prefix). A tag
 * text given as records shows each example's phrase under the call's phrase label.
 */
export const braceTextLines = (inputs: Pick<BraceInputs, 'parse' | 'brace'>, { tags, parts, labels }: BraceTexts): string => {
    const { tag, part } = inputs.parse.braces[inputs.brace]
    const partText = parts !== undefined && (TAUGHT_PARTS as readonly string[]).includes(part ?? '') ? parts[part as TaughtPart] : undefined
    const { tag: tagLabel, part: partLabel, phrase: phraseLabel } = blockLabels(inputs, labels)
    const shown = renderTaught(tagText(tag, tags), ({ phrase }) => `${phraseLabel}: ${phrase}`)
    return [`${tagLabel}: ${shown}`, ...(partText === undefined ? [] : [`${partLabel}: ${partText}`])].join('\n')
}

/** The block after the sentence, in today's order, where the options give the texts: the phrase on its own line, then the brace's texts. */
export const braceBlock = (inputs: Pick<BraceInputs, 'parse' | 'brace'>, texts: BraceTexts): string => `${phraseLine(inputs, texts)}\n${braceTextLines(inputs, texts)}`

/**
 * The code node before the calls: parse's reply for the row, read by parse's contract, and a call for each brace of its `In full:`. A reply
 * parse's contract refuses, or one whose sentence holds no brace, refuses the row before any call (TP-2), named as parse's. A row with no
 * reply at its repeat throws, refusing the payload. Where the options swap the cell's fixture, each call's inputs carry the swapped one.
 */
export const fanOutGroundingOnParse = (id: string, { inputs }: PieceCell<TriageInputs, readonly string[]>, { upstream, braceTexts, fixtures }: GroundingOnParseOptions, repeat: number) => {
    const swapped = fixtures?.[id]
    const shown = swapped === undefined ? inputs : { ...inputs, fixture: swapped }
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
            inputs: {
                inputs: shown, parse: parsed.value, brace, sentence: judgedSentence(parsed.value, brace, braceTexts?.labels === undefined ? 'tagged' : 'bare'),
                ...(braceTexts?.form === undefined ? {} : { form: braceTexts.form }),
            } satisfies BraceInputs,
        })),
    }
}

/**
 * One call's prompt after the instructions: the scene as its view and arm give it (the things alone by default, no securing), then the
 * sentence (none with `sentence: false`), then, where the options give the texts, the brace's own block (`braceBlock`). No plan. With
 * `placement: 'textsFirst'` (FG-2), the brace's texts come first, then the things, the sentence, and the phrase last.
 */
export const renderBrace = withViewedScene(GROUNDING_ON_PARSE_VIEW.scene, (
    inputs: BraceInputs, options: GroundingOnParseOptions | undefined, viewed,
): string => {
    const scene = sceneRendererOf(GROUNDING_ON_PARSE_WORDING, options?.scene)(shownScene(viewed))
    const sentence = options?.sentence === false ? [] : [`The command in full: ${inputs.sentence}`]
    const texts = options?.braceTexts
    return (texts !== undefined && options?.placement === 'textsFirst'
        ? [braceTextLines(inputs, texts), scene, ...sentence, phraseLine(inputs, texts)]
        : [scene, ...sentence, ...(texts === undefined ? [] : [braceBlock(inputs, texts)])]
    ).join('\n\n')
}, prepareTriage)

/**
 * The prompt node's contract: one brace's items, read (`readBraceItems`, or under `form: 'twoField'` `readTwoFieldItems`), named in its
 * problems by the brace's words.
 */
export const braceContract: StageContract<BraceInputs, NamedEntry> = {
    name: 'triageGroundingOnParse',
    parse: (reply, { input: { parse, brace, form } }) => {
        const read = form === 'twoField' ? readTwoFieldItems(reply, parse.braces[brace].words) : readBraceItems(reply, parse.braces[brace].words)
        return 'problems' in read ? read : { value: read }
    },
}

/**
 * The row's grounding from each brace's entry: the row's step, built by today's builder from parse's sentence, each brace its own slot with
 * its own entry (never one shared by matching words, TP-9), then merged as `triageGrounding`'s lines are. The handles a minted one must not
 * be are the fixture's, those the renders name, and the plan's improvised things' (GR-1, GR-5); the merge checks each matched thing against
 * the first render's things, so that render shows the whole scene. Shared by this piece's fan-in and the suitability fold (focusedGrounding
 * Slice 2), which gives it the folded entries. A graph node passes the member its configuration names (`binder`); the piece probe's
 * callers take production's.
 */
export const groundingFromEntries = async (
    { parse, inputs }: Pick<BraceInputs, 'parse' | 'inputs'>, entries: readonly (NamedEntry | undefined)[], rendered: readonly [string, ...string[]],
    binder: TriageRecordBinder = TRIAGE_RECORD_BINDER,
): Promise<{ value: TriageGrounding & { unbraced: number } } | { problems: string[] }> => {
    const slots = parse.braces.map(({ words, start, end }, brace) => {
        const entry = entries[brace]
        return entry === undefined ? `brace ${keyOf(brace)} has no reply` : { words: unclarified(words), start, end, braced: true, entry: { ...entry, words: unclarified(words) } }
    })
    const missing = slots.filter((slot): slot is string => typeof slot === 'string')
    if (missing.length > 0) {
        return { problems: missing }
    }
    const lines: GroundingLines = { inFull: parse.inFull, slots: slots as GroundingLines['slots'], unbraced: 0, implicit: [] }
    const taken: SceneHandle[] = [...new Set([
        ...await fixtureHandles(inputs.fixture), ...rendered.flatMap((text) => namedHandles(text)), ...(inputs.plan.improvised ?? []).map(({ handle }) => handle),
    ])]
    const { says, matched, improvised } = buildGroundingStep(lines, taken)
    const merged = binder.write({ record: { says }, match: { inScene: matched, ...(improvised.length === 0 ? {} : { improvised }) } }, { input: inputs, rendered: rendered[0] })
    return 'problems' in merged ? merged : { value: { ...merged.value, unbraced: 0 } }
}

/**
 * The code node after the calls: the row's grounding from each brace's reply (`groundingFromEntries`), with every thing judged kept for the
 * suitability tally. The row's inputs are the calls' own, so a swapped fixture (the options' `fixtures`) is the one read.
 */
export const fanInGroundingOnParse = async (
    { inputs: rowInputs }: PieceCell<TriageInputs, readonly string[]>, results: readonly FannedResult<BraceInputs, NamedEntry>[],
): Promise<{ value: TriageGroundingOnParse } | { problems: string[] }> => {
    const [first] = results
    if (first === undefined) {
        return { problems: ['no brace was judged'] }
    }
    const { parse, inputs } = first.inputs
    const entries = parse.braces.map((_, brace) => results.find((result) => result.inputs.brace === brace)?.value)
    const built = await groundingFromEntries(first.inputs, entries, [first.rendered, ...results.slice(1).map(({ rendered }) => rendered)])
    if ('problems' in built) {
        return built
    }
    const swapped = inputs.fixture === rowInputs.fixture ? {} : { fixture: inputs.fixture }
    return { value: { ...built.value, verdicts: results.flatMap(({ value }) => value.considered ?? []), ...swapped } }
}

/**
 * The suitability lines, tallied: how many things got each verdict, and how many no line. A row with no line at all, as a match-only
 * call writes (focusedGrounding Slice 1), reads "none written", with no count of the missing.
 */
export const suitsTally = (verdicts: readonly Verdict[]): { suits: string; suitsMissing?: string } => {
    if (verdicts.every(({ suits }) => suits === undefined)) {
        return { suits: 'none written' }
    }
    const count = (verdict: string) => verdicts.filter(({ suits }) => suits?.verdict === verdict).length
    const missing = verdicts.filter(({ suits }) => suits === undefined).length
    return { suits: `yes ${count('yes')}, maybe ${count('maybe')}, no ${count('no')}`, ...(missing === 0 ? {} : { suitsMissing: String(missing) }) }
}

/**
 * The row's grade: the grounding, against the row's accepted groundings, as `triageGrounding`'s; beside it its aspects (what the match
 * found, the words added, the improvised things' glosses), and the suitability lines tallied, and a swapped fixture by name. No suitability
 * verdict changes the grade.
 */
export const gradeGroundingOnParse = (result: TriageGroundingOnParse, { inputs }: Pick<PieceCell<TriageInputs>, 'inputs'>): PieceGrade => {
    const { plan, verdicts, fixture } = result
    return {
        answer: groundingOf(plan),
        aspects: {
            matched: matchedOf(result),
            added: addedWords(plan, commandOf(inputs)),
            glosses: (plan.improvised ?? []).map(({ gloss }) => gloss).join('; ') || 'none',
            ...suitsTally(verdicts),
            ...(fixture === undefined ? {} : { fixture }),
        },
        plan,
    }
}

/** The step as built, for `read-batch`: the step in backticks, and each improvised thing with its gloss. */
export const builtStep = (result: unknown): string => {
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
