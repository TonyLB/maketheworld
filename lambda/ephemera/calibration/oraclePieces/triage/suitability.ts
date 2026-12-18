//
// Triage's suitability step (AGENT.focusedGrounding.planning.md, Slice 2): the second step of the grounding chain, after the match step
// (`triageGroundingOnParse` under match-only options). A fanned piece, downstream of a fanned piece: its upstream is parse's reply and the
// match's replies by brace key, copied out of a match batch by `replay-upstream` (the keyed form) and read here by their own contracts, so
// both edges rerun on every call (TP-2). One call per brace with a thing matched "yes" or "maybe", named or added (FG-5), under the match's
// key; a brace that matched nothing has no list, and is fanned in as the match left it.
//
// A call is shown its part's text first, so everything before the things is the same for every call of a part (FG-2's prefix), then one of
// FG-6's arms (`phrase`): the sentence with the brace shown, or hidden, or the acts written by code, one per matched thing. Its reply is one
// `- [handle] yes|maybe|no, reason` item per thing listed (the form is mine, 2026-12-09; the drafts teach it), or, where the texts give
// `form: 'reasonFirst'` (Slice 4, arm A), the reasoning first and a `Verdict:` line after it, between `<reply>` and `</reply>` (`reasonFirst.ts`),
// or under `form: 'thingTags'` (arm B) each thing's `<item>`, `<reasoning>` and `<verdict>` in a `<thing>`, bounded the same way (`thingTags.ts`;
// `candidateTags`, its variant, gives the handle in `<candidate>`),
// or under `form: 'fencedJson'` (arm C) free reasoning, then a fenced JSON object of handles and verdicts, its fence its bound (`fencedJson.ts`).
//
// The fan-in is the pipeline's join (FG-7), registered here only because the harness puts a fanned piece's fan-in on it: each brace's match
// entry folded with its suitability verdicts by the rule for its tag (`FOLD_BY_TAG`), then built into the grounding as the match's fan-in
// builds it. The grade is suitability's own: each verdict against the corpus's `suits` (the user, 2026-12-09), the folded grounding beside it.
//
import type { SceneHandle } from '../../../dataSource/positions/ludicCache/sceneModel'
import type { StageContract } from '../../../llm/stageContract'
import type { FannedResult, PieceCell, PieceView } from '../../pieceProbe/oraclePiece'
import { registerPiece, type FannedPiece } from '../../pieceProbe/oraclePiece'
import type { PieceGrade } from '../../pieceProbe/pieceAnswer'
import { isArmOf, sceneOptionShape, sceneRendererOf } from '../../../dataSource/actions/sceneProse/sceneView'
import { readUpstreamReplies, upstreamKeyedReplies, upstreamReply, type UpstreamReplies } from '../../pieceProbe/upstream'
import { withViewedScene } from '../../pieceProbe/viewedRender'
import { shownScene } from '../../../dataSource/actions/sceneProse/sceneView'
import type { SuitsVerdict, TriageExpect } from './corpus'
import { triageCorpus } from './corpus'
import { triageGroundingCells } from './grounding'
import { entryOf, readBraceItems, type NamedEntry, type Verdict } from '../../../dataSource/actions/triage/groundingLines'
import {
    braceContract, builtStep, GROUNDING_ON_PARSE_VIEW, GROUNDING_ON_PARSE_WORDING, gradeGroundingOnParse, groundingFromEntries, isMatchForm, keyOf, MATCH_FORMS,
    PARSE_PIECE, thingsScene, type GroundingOnParseScene, type MatchForm, type TriageGroundingOnParse,
} from './groundingOnParse'
import { TAUGHT_PARTS, triageParseContract, type ParsedBrace, type TriageParse } from './parse'
import { exampleRest, isTaughtTextsFor, isText, isTextList, renderTaught, type TaughtExampleBase, type TaughtText } from './taughtText'
import { boundReply, readReasonFirst, SUITS_FORMS, type SuitsForm } from './reasonFirst'
import { readThingTags } from './thingTags'
import { readFencedVerdicts } from './fencedJson'
import { prepareTriage, type TriageInputs } from './triage'
import { TRIAGE_MAX_TOKENS, TRIAGE_MERGE } from '../../../dataSource/actions/triage/triage'

/** The piece whose replies by brace this one takes: the match step. */
export const MATCH_PIECE = 'triageGroundingOnParse'

type TaughtPart = typeof TAUGHT_PARTS[number]

/** FG-6's arms: the sentence with the judged brace shown, or hidden, or the acts written by code, one per matched thing. */
export const SUITS_PHRASES = ['shown', 'hidden', 'acts'] as const
export type SuitsPhrase = typeof SUITS_PHRASES[number]

/**
 * What a call may know of the scene: the sub-scene of the things its brace matched, worded as the match's calls word the scene (the things
 * alone by default, the explicit render as the control); a payload's `show: 'whole'` is the arm that shows every thing.
 */
export const SUITABILITY_VIEW: PieceView = { ...GROUNDING_ON_PARSE_VIEW, scene: { ...GROUNDING_ON_PARSE_VIEW.scene, shows: 'subScene' } }

/** The knowledge arms on the `show` axis: the matched things' sub-scene (the view's), or the whole scene. */
export const SUITS_SHOWS = ['subScene', 'whole'] as const
export type SuitsShow = typeof SUITS_SHOWS[number]

/** In the acts, what the other braces show: their parse words, or, where a brace matched exactly one thing, its handle. */
export const SUITS_OTHERS = ['words', 'filled'] as const
export type SuitsOthers = typeof SUITS_OTHERS[number]

/** The labels of a call's lines, where a draft gives its own. */
export const SUITS_LABELS = ['part', 'command', 'acts'] as const
export type SuitsLabels = Record<typeof SUITS_LABELS[number], string>

/**
 * A draft's text for each part, one shown to a call, first; its labels; and the reply's form its examples are written in, which bounds them
 * and reads the calls' replies (Fs1's verdict first by default; `reasonFirst`, Slice 4's arm A).
 */
export type SuitsTexts = { parts: Record<TaughtPart, TaughtText<SuitsExample>>; labels?: SuitsLabels; form?: SuitsForm }

/**
 * A part text's example, where the text is given as records (`taughtText.ts`, focusedGrounding Slice 3): its lesson, its things, the command
 * with its one judged brace (`carry {the jar} to the gate`), the things written into that brace, one act each, and the reply. The phrase arm
 * shows it as a call of that arm is shown: the command with the brace bare or hidden, or the acts, the brace written as each thing's handle.
 */
export type SuitsExample = TaughtExampleBase & { command: string; written: readonly SceneHandle[] }

const EXAMPLE_BRACE = /\{[^{}]*\}/g

const isSuitsExample = (value: unknown): value is SuitsExample => {
    const rest = exampleRest(value)
    if (rest === undefined) {
        return false
    }
    const { command, written, ...others } = rest
    return Object.keys(others).length === 0 && isText(command) && (command.match(EXAMPLE_BRACE) ?? []).length === 1 && isTextList(written)
}

/** An example's lines for its act, under the call's labels, as the phrase arm shows a call's. */
const exampleShown = ({ command, written }: SuitsExample, phrase: SuitsPhrase, labels: SuitsLabels): string => (
    phrase === 'acts'
        ? `${labels.acts}:\n${written.map((handle) => `- ${command.replace(EXAMPLE_BRACE, `[${handle}]`)}`).join('\n')}`
        : `${labels.command}: ${phrase === 'hidden' ? command.replace(EXAMPLE_BRACE, '{…}') : command}`
)

/**
 * Its options: parse's replies and the match's by brace key (the keyed form, copied from a match batch with the parse replies it was
 * planned from); the part texts; and the arms: the phrase shown by default, the matched things' sub-scene in the things-alone wording, the
 * other braces by their words.
 */
export type SuitabilityOptions = {
    upstream: UpstreamReplies; texts: SuitsTexts; phrase?: SuitsPhrase; show?: SuitsShow; scene?: GroundingOnParseScene; others?: SuitsOthers
    /** The form match's replies are read in, as its batch's `braceTexts.form` named it (`twoField`): the fan-out reruns match's contract. */
    matchForm?: MatchForm
}

/** A cell's inputs: the row's, and the corpus's expected suitability, which the grade reads and no render shows. */
export type SuitabilityCellInputs = TriageInputs & { suits?: TriageExpect['readSuits'] }

/** The fan-out's reading of a row, handed to the fan-in: the row's inputs, parse's reading, and each brace's match entry, by place. */
export type SuitsRow = { inputs: TriageInputs; parse: TriageParse; entries: NamedEntry[] }

/** One call's inputs: the row's reading, which brace is judged, and the things it matched "yes" or "maybe", in the match's order. */
export type SuitsInputs = SuitsRow & { brace: number; matched: SceneHandle[]; form?: SuitsForm }

/** A brace's suitability verdicts, beside its tag and part, for the grade and for routing later (FG-5). */
export type BraceSuits = { key: string; tag: ParsedBrace['tag']; part?: string; verdicts: Verdict[] }

/** The row's result: the folded grounding, as the match's fan-in gives it, each brace's suitability, and what the fold changed. */
export type TriageSuitability = TriageGroundingOnParse & { suitability: BraceSuits[]; folded: string[] }

/**
 * How a tag's match and suitability fold (the user, 2026-12-09: the bound of how far out of the ordinary a thing may be and still suit
 * differs by who chose it): `match` keeps the match's verdict, its suitability kept for routing; `lower` takes the lower of the two. The
 * starting values are FG-7's wording (TP-13's stage 1): an added brace folds, a named or class one keeps its match. Booked: class's and
 * added's own bounds, probed in Slice 3.
 */
export type FoldRule = 'match' | 'lower'
export const FOLD_BY_TAG: Readonly<Record<ParsedBrace['tag'], FoldRule>> = { named: 'match', class: 'match', added: 'lower' }

const RANK: Readonly<Record<SuitsVerdict, number>> = { no: 0, maybe: 1, yes: 2 }

/** The things a brace's match reached, "yes" or "maybe", each once, in the match's order. */
export const matchedThings = (entry: NamedEntry): SceneHandle[] => [...new Set((entry.considered ?? []).filter(({ verdict }) => verdict !== 'no').map(({ handle }) => handle))]

/** A brace's match entry folded with its suitability verdicts by its tag's rule: under `match`, the entry itself; under `lower`, rebuilt from each thing's lower verdict. */
export const foldEntry = (entry: NamedEntry, suits: readonly Verdict[], rule: FoldRule): NamedEntry => {
    if (rule === 'match' || entry.considered === undefined) {
        return entry
    }
    const folded = entry.considered.map((verdict) => {
        const suited = suits.find(({ handle }) => handle === verdict.handle)
        return suited === undefined || RANK[suited.verdict] >= RANK[verdict.verdict] ? verdict : { ...verdict, verdict: suited.verdict }
    })
    return entryOf(entry.words, folded)
}

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value)

/** A record holding a non-empty string under each key given, and no other key. */
const isTextsFor = (value: unknown, keys: readonly string[]): boolean => (
    isRecord(value) && Object.keys(value).length === keys.length && keys.every((key) => typeof value[key] === 'string' && (value[key] as string).trim() !== '')
)

const isSuitsTexts = (value: unknown): value is SuitsTexts => {
    if (!isRecord(value)) {
        return false
    }
    const { parts, labels, form, ...rest } = value
    return Object.keys(rest).length === 0 && isTaughtTextsFor(parts, TAUGHT_PARTS, isSuitsExample) && (labels === undefined || isTextsFor(labels, SUITS_LABELS))
        && (form === undefined || (SUITS_FORMS as readonly unknown[]).includes(form))
}

const oneOf = <T extends string>(values: readonly T[], value: unknown): value is T => (values as readonly unknown[]).includes(value)

/** The options: the upstream replies, both pieces, the match's by key; the texts; and the arms. */
export const parseSuitabilityOptions = (value: unknown): SuitabilityOptions | string => {
    const shape = `triageSuitability takes { upstream: { ${PARSE_PIECE}: { <cell>: [<reply>, …] }, ${MATCH_PIECE}: { <cell>: [{ <key>: <reply>, … }, …] } }, texts: { parts: { ${TAUGHT_PARTS.join(', ')} }, labels?: { ${SUITS_LABELS.join(', ')} }, form?: ${SUITS_FORMS.join(' | ')} }, phrase?: ${SUITS_PHRASES.join(' | ')}, show?: ${SUITS_SHOWS.join(' | ')}, scene?: ${sceneOptionShape(GROUNDING_ON_PARSE_WORDING)}, others?: ${SUITS_OTHERS.join(' | ')}, matchForm?: ${MATCH_FORMS.join(' | ')} }, each text a non-empty string or { instruction, examples: [{ lesson, things: [<line>, …], command (one {brace}), written: [<handle>, …], reply: [<line>, …] }, …] }`
    if (!isRecord(value) || Object.keys(value).some((key) => !['upstream', 'texts', 'phrase', 'show', 'scene', 'others', 'matchForm'].includes(key))) {
        return shape
    }
    const { texts, phrase, show, scene, others, matchForm } = value
    if (
        !isSuitsTexts(texts) || (phrase !== undefined && !oneOf(SUITS_PHRASES, phrase)) || (show !== undefined && !oneOf(SUITS_SHOWS, show))
        || (scene !== undefined && !isArmOf(GROUNDING_ON_PARSE_WORDING, scene)) || (others !== undefined && !oneOf(SUITS_OTHERS, others))
        || (matchForm !== undefined && !isMatchForm(matchForm))
    ) {
        return shape
    }
    const upstream = readUpstreamReplies(value.upstream, [PARSE_PIECE, MATCH_PIECE], [MATCH_PIECE])
    return typeof upstream === 'string' ? upstream : {
        upstream, texts, ...(phrase === undefined ? {} : { phrase }), ...(show === undefined ? {} : { show }), ...(scene === undefined ? {} : { scene }),
        ...(others === undefined ? {} : { others }), ...(matchForm === undefined ? {} : { matchForm }),
    }
}

/**
 * The code node before the calls: parse's reply read by parse's contract, every brace's match reply read by the match's contract, and a
 * call for each brace with a thing matched. A reply either contract refuses, or a brace with no match reply saved, refuses the row before
 * any call, named as the piece's whose it is. A row with no reply at its repeat throws, refusing the payload.
 */
export const fanOutSuitability = (id: string, { inputs: cellInputs }: PieceCell<SuitabilityCellInputs, string>, { upstream, texts, matchForm }: SuitabilityOptions, repeat: number) => {
    const { suits: _, ...inputs } = cellInputs
    const parsed = triageParseContract.parse(upstreamReply(upstream, PARSE_PIECE, id, repeat), { input: inputs, rendered: '' })
    if ('problems' in parsed) {
        return { problems: parsed.problems.map((problem) => `${PARSE_PIECE} refused: ${problem}`) }
    }
    const parse = parsed.value
    if (parse.braces.length === 0) {
        return { problems: [`${PARSE_PIECE}'s "In full:" holds no brace`] }
    }
    const replies = upstreamKeyedReplies(upstream, MATCH_PIECE, id, repeat)
    const read = parse.braces.map((_brace, brace) => {
        const reply = replies[keyOf(brace)]
        if (reply === undefined) {
            return { problems: [`${MATCH_PIECE} has no reply saved for brace ${keyOf(brace)}`] }
        }
        const entry = braceContract.parse(reply, { input: { inputs, parse, brace, sentence: '', ...(matchForm === undefined ? {} : { form: matchForm }) }, rendered: '' })
        return 'problems' in entry ? { problems: entry.problems.map((problem) => `${MATCH_PIECE} refused brace ${keyOf(brace)}: ${problem}`) } : entry
    })
    const problems = read.flatMap((each) => ('problems' in each ? each.problems : []))
    if (problems.length > 0) {
        return { problems }
    }
    const entries = read.map((each) => (each as { value: NamedEntry }).value)
    const row: SuitsRow = { inputs, parse, entries }
    return {
        calls: entries.flatMap((entry, brace) => {
            const matched = matchedThings(entry)
            return matched.length === 0 ? [] : [{ key: keyOf(brace), inputs: { ...row, brace, matched, ...(texts.form === undefined ? {} : { form: texts.form }) } satisfies SuitsInputs }]
        }),
        row,
    }
}

/** Parse's sentence with each brace written as `show` gives it, by its place. */
const sentenceWith = ({ inFull, braces }: TriageParse, show: (brace: ParsedBrace, index: number) => string): string =>
    braces.map((brace, index) => ({ brace, index })).sort((a, b) => b.brace.start - a.brace.start)
        .reduce((text, { brace, index }) => `${text.slice(0, brace.start)}${show(brace, index)}${text.slice(brace.end)}`, inFull)

/** The labels: the draft's, or ones naming the part by its word. */
const labelsOf = (part: string | undefined, labels: SuitsLabels | undefined): SuitsLabels => (
    labels ?? { part: `Its part, "${part ?? 'none'}"`, command: 'The command in full', acts: 'The acts' }
)

/** The other brace's handle where its match reached exactly one thing (`others: 'filled'`), else its words. */
const otherShown = (entry: NamedEntry, brace: ParsedBrace, others: SuitsOthers): string => {
    const matched = matchedThings(entry)
    return others === 'filled' && matched.length === 1 ? `[${matched[0]}]` : brace.words
}

/** The prep before the scene is filtered: the row's, and the sub-scene of the things the brace matched. */
const prepareSuitability = (sub: SuitsInputs): { handles: readonly SceneHandle[] } => {
    prepareTriage(sub)
    return { handles: sub.matched }
}

/**
 * One call's prompt after the instructions: its part's text, then the scene its view and arms give it (the matched things' sub-scene, the
 * things alone, by default), then by the phrase arm: the sentence, the judged brace shown bare (`{words}`) or hidden (`{…}`, mine); or the
 * acts, one per matched thing, the brace written as its handle, the other braces as their words or filled. Each thing's gloss is its
 * line in the scene. A part text given as records shows its examples by the same arm (`exampleShown`).
 */
export const renderSuitability = withViewedScene(SUITABILITY_VIEW.scene, (
    sub: SuitsInputs, options: SuitabilityOptions, viewed,
): string => {
    const { parse, brace, matched, entries } = sub
    const part = parse.braces[brace].part
    const labels = labelsOf(part, options.texts.labels)
    const phrase = options.phrase ?? 'shown'
    const partText = (TAUGHT_PARTS as readonly string[]).includes(part ?? '')
        ? [`${labels.part}: ${renderTaught(options.texts.parts[part as TaughtPart], (example) => exampleShown(example, phrase, labels), isBounded(options.texts.form) ? boundReply : undefined)}`]
        : []
    const scene = sceneRendererOf(GROUNDING_ON_PARSE_WORDING, options.scene)(shownScene(viewed))
    if (phrase === 'acts') {
        const others = options.others ?? 'words'
        const acts = matched.map((handle) => `- ${sentenceWith(parse, (each, index) => (index === brace ? `[${handle}]` : otherShown(entries[index], each, others)))}`)
        return [...partText, scene, `${labels.acts}:\n${acts.join('\n')}`].join('\n\n')
    }
    const sentence = sentenceWith(parse, (each, index) => (index !== brace ? each.words : phrase === 'hidden' ? '{…}' : `{${each.words}}`))
    return [...partText, scene, `${labels.command}: ${sentence}`].join('\n\n')
}, prepareSuitability)

/** Whether a form's replies, the examples' and the calls', sit between `<reply>` and `</reply>`: arms A's and B's (C's fence is its own bound). */
export const isBounded = (form: SuitsForm | undefined): boolean => form === 'reasonFirst' || form === 'thingTags' || form === 'candidateTags'

/** A suitability reply read by its form's reader; the verdict-first reader also takes the brace's words. */
export const readSuitsReply = (form: SuitsForm | undefined, reply: string, words: string): ReturnType<typeof readBraceItems> | Verdict[] | { problems: string[] } => {
    switch (form) {
        case 'reasonFirst':
            return readReasonFirst(reply)
        case 'thingTags':
            return readThingTags(reply)
        case 'candidateTags':
            return readThingTags(reply, 'candidate')
        case 'fencedJson':
            return readFencedVerdicts(reply)
        default:
            return readBraceItems(reply, words)
    }
}

/**
 * The prompt node's contract: one item per thing listed, each `[handle] yes|maybe|no, reason`, read as the match's items are
 * (`readBraceItems`), or under `reasonFirst` its reasoning and then its `Verdict:` line (`readReasonFirst`), or under `thingTags` its tags (`readThingTags`), or under `fencedJson` its fenced object (`readFencedVerdicts`). Problems, each named: a thing listed and not judged, a thing judged and not listed, and the reader's own.
 */
export const suitabilityContract: StageContract<SuitsInputs, Verdict[]> = {
    name: 'triageSuitability',
    parse: (reply, { input: { parse, brace, matched, form } }) => {
        const read = readSuitsReply(form, reply, parse.braces[brace].words)
        if ('problems' in read) {
            return read
        }
        const verdicts = Array.isArray(read) ? read : read.considered ?? []
        const judged = verdicts.map(({ handle }) => handle)
        const problems = [
            ...matched.filter((handle) => !judged.includes(handle)).map((handle) => `[${handle}] is listed, and not judged`),
            ...judged.filter((handle) => !matched.includes(handle)).map((handle) => `[${handle}] is judged, and not listed`),
        ]
        return problems.length > 0 ? { problems } : { value: verdicts.map(({ suits: _, ...verdict }) => verdict) }
    },
}

/** The things-alone scene for a row: what the match's calls showed, so the merge checks the matched things against the whole scene. */
export const rowScene = withViewedScene(GROUNDING_ON_PARSE_VIEW.scene, (_cell: { inputs: TriageInputs }, _options: undefined, viewed) => thingsScene(shownScene(viewed)), prepareTriage)

/**
 * The code node after the calls, the pipeline's join (FG-7): each brace's match entry folded with its suitability by its tag's rule, then
 * built into the grounding (`groundingFromEntries`), the handles a minted one must not be taken from the row's scene and the calls' renders.
 * A brace with no call keeps its match. Every thing the match judged is kept, its suitability attached, for the tally and for routing.
 */
export const fanInSuitability = async (
    _cell: PieceCell<SuitabilityCellInputs, string>, results: readonly FannedResult<SuitsInputs, Verdict[]>[], row?: SuitsRow,
): Promise<{ value: TriageSuitability } | { problems: string[] }> => {
    if (row === undefined) {
        return { problems: ['the fan-out gave no reading of the row'] }
    }
    const { parse, inputs, entries } = row
    const suitsOf = (brace: number): Verdict[] => results.find((result) => result.inputs.brace === brace)?.value ?? []
    const folded = entries.map((entry, brace) => foldEntry(entry, suitsOf(brace), FOLD_BY_TAG[parse.braces[brace].tag]))
    const built = await groundingFromEntries(row, folded, [await rowScene({ inputs }, undefined), ...results.map(({ rendered }) => rendered)])
    if ('problems' in built) {
        return built
    }
    const changes = entries.flatMap((entry, brace) => (entry.considered ?? []).flatMap((before) => {
        const after = folded[brace].considered?.find(({ handle }) => handle === before.handle)
        return after === undefined || after.verdict === before.verdict ? [] : [`${keyOf(brace)} [${before.handle}] ${before.verdict} to ${after.verdict}`]
    }))
    const verdicts = entries.flatMap((entry, brace) => (entry.considered ?? []).map((verdict) => {
        const suited = suitsOf(brace).find(({ handle }) => handle === verdict.handle)
        return suited === undefined ? verdict : { ...verdict, suits: { verdict: suited.verdict, reason: suited.reason } }
    }))
    const suitability = results.map(({ key, inputs: { brace }, value }): BraceSuits => {
        const { tag, part } = parse.braces[brace]
        return { key, tag, ...(part === undefined ? {} : { part }), verdicts: value }
    })
    return { value: { ...built.value, verdicts, suitability, folded: changes } }
}

/**
 * The row's grade, suitability's own: each verdict against the corpus's `suits` for its brace's part and thing (the user, 2026-12-09),
 * "right" where none is wrong; a row with no `suits` is tallied. Beside it: the folded grounding, graded as an aspect against the row's
 * accepted groundings; the verdicts graded and those wrong; what wasn't graded (a thing unlisted, a part with no entry), and two braces of
 * one part, graded on one set; what the fold changed; and the match grade's aspects.
 */
export const gradeSuitability = (result: TriageSuitability, cell: PieceCell<SuitabilityCellInputs, string>): PieceGrade => {
    const expected = cell.inputs.suits
    const { suitability, folded } = result
    const parts = suitability.map(({ part }) => part ?? 'none')
    const shared = [...new Set(parts.filter((part, index) => parts.indexOf(part) !== index))]
    const judged = suitability.flatMap(({ key, part, verdicts }) => verdicts.map((verdict) => ({ key, part: part ?? 'none', ...verdict })))
    const accepted = (part: string, handle: SceneHandle): readonly SuitsVerdict[] | undefined => (expected as Record<string, Record<string, readonly SuitsVerdict[]>> | undefined)?.[part]?.[handle]
    const partKnown = (part: string): boolean => expected !== undefined && part in expected
    const graded = judged.filter(({ part, handle }) => accepted(part, handle) !== undefined)
    const wrong = graded.filter(({ part, handle, verdict }) => !accepted(part, handle)?.includes(verdict))
    const unlisted = judged.filter(({ part, handle }) => partKnown(part) && accepted(part, handle) === undefined)
    const unexpected = judged.filter(({ part }) => !partKnown(part))
    const named = (items: readonly { key: string; part: string; handle: string; verdict: string }[]): string => items.map(({ key, part, handle, verdict }) => `${key} ${part} [${handle}] ${verdict}`).join('; ') || 'none'
    const match = gradeGroundingOnParse(result, cell)
    const matchAspects = 'answer' in match ? match.aspects ?? {} : {}
    return {
        answer: wrong.length === 0 ? 'right' : 'wrong',
        aspects: {
            grounding: 'answer' in match ? match.answer : 'malformed',
            suitsGraded: `${graded.length - wrong.length} right, ${wrong.length} wrong`,
            suitsWrong: wrong.map(({ key, part, handle, verdict }) => `${key} ${part} [${handle}] ${verdict} (accepts ${accepted(part, handle)?.join(', ')})`).join('; ') || 'none',
            suitsUnlisted: named(unlisted),
            partNotExpected: named(unexpected),
            partShared: shared.join(', ') || 'none',
            folded: folded.join('; ') || 'none',
            ...matchAspects,
        },
        ...('plan' in match && match.plan !== undefined ? { plan: match.plan } : {}),
    }
}

/**
 * Its cells: triage's grounding cells, each given its row's expected suitability, and graded where it has some ("right": no verdict
 * wrong); the folded grounding graded as an aspect, against the row's accepted groundings.
 */
export const triageSuitabilityCells: Record<string, PieceCell<SuitabilityCellInputs, string>> = Object.fromEntries(
    Object.entries(triageGroundingCells).map(([id, { expected: groundings, ...cell }]) => {
        const suits = triageCorpus[id]?.expect.readSuits
        return [id, {
            ...cell,
            inputs: { ...cell.inputs, ...(suits === undefined ? {} : { suits }) },
            ...(suits === undefined ? {} : { expected: 'right' }),
            ...(groundings === undefined ? {} : { expectedAspects: { grounding: groundings } }),
        }]
    }),
)

/** The fold as built, for `read-batch`: the step, and what the fold changed. */
const builtFold = (result: unknown): string => {
    const { folded } = result as TriageSuitability
    return `${builtStep(result)}${folded.length === 0 ? '' : `, folded ${folded.join('; ')}`}`
}

export const triageSuitability: FannedPiece<SuitabilityCellInputs, SuitabilityOptions, SuitsInputs, Verdict[], TriageSuitability, string, SuitsRow> = {
    kind: 'fanned',
    name: 'triageSuitability',
    view: SUITABILITY_VIEW,
    merges: TRIAGE_MERGE,
    maxTokens: TRIAGE_MAX_TOKENS,
    cells: triageSuitabilityCells,
    parseOptions: parseSuitabilityOptions,
    fanOut: fanOutSuitability,
    render: renderSuitability,
    contract: suitabilityContract,
    fanIn: fanInSuitability,
    grade: gradeSuitability,
    reading: { builtResult: builtFold },
}

export const registeredTriageSuitability = registerPiece(triageSuitability)
