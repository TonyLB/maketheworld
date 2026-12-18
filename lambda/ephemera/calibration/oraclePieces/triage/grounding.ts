//
// Triage's grounding alone (AGENT.triage.planning.md, step 5, the grounding arm; its three-way split): the split's grounding call, which says
// the player's command in full, each thing the act involves named by its handle, improvised where the scene has none, or joined where the
// player's words fit several, and gives no verdict. Its answer is the grounding itself, graded on every row (the user, 2026-11-27: a grounding
// does its work whatever another arm makes of it); what the guard makes of it is the split's, in `combine.ts`. It sees the scene without its
// securing, since nothing in grounding uses one and the guard reads them from the scene model (2026-11-27).
//
// A reply comes in one of two shapes, both read (AGENT.triageGroundingReader.planning.md, GR-3):
// - **The lines** (G15's): an `In full:` sentence, each thing braced, and a `Named:` line giving each brace its handles, or a `Considered:`
//   block, each brace's words with a `- ` item for each thing judged yes, maybe or no, counted into its handles by the reader (GR-6, L3).
//   Code builds the step
//   record from them (`groundingLines.ts`, `groundingStep.ts`), minting a handle for each improvised thing free in the full scene. A JSON
//   block beside them is an outlet, never read for the plan (GR-2).
// - **The block alone** (G10's, G11's): the step record, with what the act involves beside `says`, flat: `matched` and `improvised` (and
//   `assumes`, read for later), without `kind` or `reason`.
// A reply with an `In full:` line is read by its lines, whatever else it holds; their problems refuse it.
//
import type { SceneHandle } from '../../../dataSource/positions/ludicCache/sceneModel'
import type { StageContract, StageParse, StageShown } from '../../../llm/stageContract'
import { replyJsonObject } from '../../../llm/stageContract'
import { fixtureScene, namedHandles } from '../../imaginationPieces/imaginationScene'
import type { ActionPlan } from '../../../dataSource/actions/actionPlan/actionPlan'
import { registerPiece, type OraclePiece, type PieceCell, type PieceView } from '../../pieceProbe/oraclePiece'
import type { PieceGrade } from '../../pieceProbe/pieceAnswer'
import { explicitScene, type SceneWording } from '../../pieceProbe/sceneRenders'
import {
    acceptedGroundings, addedWords, commandOf, groundingOf, matchedOf, mergeWithMatch, TRIAGE_MAX_TOKENS, TRIAGE_MERGE, TRIAGE_VIEW, triageCells,
    triageRenderOn, type TriageInputs,
} from './triage'
import { triageCorpus } from './corpus'
import { NO_IN_FULL, readGroundingLines } from './groundingLines'
import { buildGroundingStep } from './groundingStep'

/**
 * The grounding's reading: the plan its reply merged into, what its match found, where it gave one, and what it assumes, where anything. No
 * verdict. A reply read by its lines also says how many of `Named:`'s things its sentence held without a brace (`unbraced`), and how many
 * braces on its `Implicit:` line (`implicit`), each tallied.
 */
export type TriageGrounding = { plan: ActionPlan; involved?: string[]; assumes?: string[]; unbraced?: number; implicit?: number }

/**
 * The block's one shape (decided by the user, 2026-11-27, after G1 to G5): flat, what the act involves beside `says`. The things found in
 * the scene go in `matched`, which pairs with `improvised` and keeps the cue "match" carried when it wrapped the lists (G1 to G3; unwrapped
 * as `inScene` in G4, the list was read as the scene's things). A nested `match`, an `inScene`, or the record's own `improvise` is a second
 * shape or name for one thing, so it refuses the reply. G1 to G4's replies, in shapes now refused, aren't read again: their notes are their
 * record.
 */
const shapeProblems = (object: Record<string, unknown>): string[] => [
    ...('match' in object ? ['the block is flat: no "match"; "matched", "improvised" and "assumes" go beside "says"'] : []),
    ...('inScene' in object ? ['the things the act matches in the scene go in "matched"'] : []),
    ...('improvise' in object ? ['improvised things go in "improvised"'] : []),
]

/**
 * A reply in the block's shape: what the act involves (`matched`, `improvised`, `assumes`) beside the step record, read and merged as
 * triage's match and record are (`mergeWithMatch`). A `kind` or a `reason` is no key of the record, so it refuses the reply, as any other
 * would: a verdict leaking back into the grounding call.
 */
const parseBlock = (reply: string, shown: StageShown<TriageInputs>): StageParse<TriageGrounding> => {
    const parsed = replyJsonObject(reply)
    if ('malformed' in parsed) {
        return { problems: [parsed.malformed] }
    }
    const problems = shapeProblems(parsed.object)
    if (problems.length > 0) {
        return { problems }
    }
    const { matched, improvised, assumes, ...record } = parsed.object
    const lists = Object.fromEntries(Object.entries({ inScene: matched, improvised, assumes }).filter(([, value]) => value !== undefined))
    const merged = mergeWithMatch(record, Object.keys(lists).length === 0 ? undefined : lists, shown)
    return 'problems' in merged ? merged : { value: merged }
}

/**
 * The handles a minted one must not be (GR-1, GR-5): the full scene's things, shown or not, every handle the prompt names (its rules'
 * included), and the input plan's improvised things.
 */
const takenHandles = (sceneHandles: readonly SceneHandle[], { input: { plan }, rendered }: StageShown<TriageInputs>): SceneHandle[] =>
    [...new Set([...sceneHandles, ...namedHandles(rendered), ...(plan.improvised ?? []).map(({ handle }) => handle)])]

/**
 * The contract, given the full scene's handles (`fixtureHandles`), which a minted handle must not be. A reply with an `In full:` line is
 * read by its lines: the step built from them (`buildGroundingStep`) and merged as a block's is, `says` the record and `matched` and
 * `improvised` the match; any problem with the lines refuses it, and a block beside them is never read. A reply without one is read by its
 * block (GR-3).
 */
export const triageGroundingContractOn = (sceneHandles: readonly SceneHandle[]): StageContract<TriageInputs, TriageGrounding> => ({
    name: 'triageGrounding',
    parse: (reply, shown) => {
        const lines = readGroundingLines(reply)
        if ('problems' in lines) {
            return lines.problems.includes(NO_IN_FULL) ? parseBlock(reply, shown) : lines
        }
        const { says, matched, improvised } = buildGroundingStep(lines, takenHandles(sceneHandles, shown))
        const merged = mergeWithMatch({ says }, { inScene: matched, ...(improvised.length === 0 ? {} : { improvised }) }, shown)
        return 'problems' in merged ? merged : { value: { ...merged, unbraced: lines.unbraced, implicit: lines.implicit.length } }
    },
})

/** The handles of a fixture's full scene, shown or not. */
export const fixtureHandles = async (fixture: string): Promise<SceneHandle[]> => Object.keys((await fixtureScene(fixture)).things)

/**
 * The grade: the grounding, in the form the corpus's accepted groundings take (`groundingOf`); beside it, tallied, what the match found, the
 * words added, and what it assumes, joined, or `none` (G3, the minimal build: counted to see where the outlet is used; no row expects it);
 * the improvised things' glosses, joined, or `none` (tallied, for the gloss question); and, for a reply read by its lines, how many things its sentence held without a brace, and how many braces its `Implicit:` line held, where any were. Async, for the fixture's full scene.
 */
export const gradeTriageGrounding = async (reply: string, { inputs }: PieceCell<TriageInputs, GroundingsAccepted>, rendered: string): Promise<PieceGrade> => {
    const parsed = triageGroundingContractOn(await fixtureHandles(inputs.fixture)).parse(reply, { input: inputs, rendered })
    if ('problems' in parsed) {
        return { malformed: parsed.problems.join('; ') }
    }
    const { plan, unbraced, implicit } = parsed.value
    const assumes = parsed.value.assumes === undefined ? 'none' : parsed.value.assumes.join('; ')
    return {
        answer: groundingOf(plan),
        aspects: {
            matched: matchedOf(parsed.value),
            added: addedWords(plan, commandOf(inputs)),
            assumes,
            glosses: (plan.improvised ?? []).map(({ gloss }) => gloss).join('; ') || 'none',
            ...(unbraced === undefined ? {} : { unbraced: String(unbraced) }),
            ...(implicit === undefined || implicit === 0 ? {} : { implicit: String(implicit) }),
        },
        plan,
    }
}

/** A grounding cell's expected answer: the row's accepted groundings, any of which is right. */
type GroundingsAccepted = readonly string[]

/** Triage's cells, each expecting the row's accepted groundings, on every row: a "No" or an open branch is no reason to leave a grounding ungraded. */
export const triageGroundingCells: Record<string, PieceCell<TriageInputs, GroundingsAccepted>> = Object.fromEntries(
    Object.entries(triageCells).map(([id, { expected: _, expectedAspects: __, ...cell }]) => [id, { ...cell, expected: acceptedGroundings(triageCorpus[id].expect.buildGrounding) }]),
)

/** One arm, the explicit render: with the securing omitted, there is nothing for a securing wording to say. */
export const TRIAGE_GROUNDING_WORDING = { default: 'explicit', arms: { explicit: explicitScene } } as const satisfies SceneWording<'explicit'>

/** Triage's view, its scene without the securing. */
export const TRIAGE_GROUNDING_VIEW: PieceView = { ...TRIAGE_VIEW, scene: { ...TRIAGE_VIEW.scene, securing: 'omitted' }, wording: TRIAGE_GROUNDING_WORDING }

/**
 * Grounding's plan without the intent's repeat: triage's intent is the command's own text (`planFromCommand`), and replies copied its line
 * in place of "Mentions:" (the user, 2026-12-03). The view still reads intents, as the merge's restating needs ("Piece views").
 */
const renderViewedGrounding = triageRenderOn(TRIAGE_GROUNDING_WORDING, TRIAGE_GROUNDING_VIEW, { restatedIntents: 'omitted' })

export const renderTriageGrounding = (cell: Pick<PieceCell<TriageInputs>, 'inputs'>): Promise<string> => renderViewedGrounding(cell, undefined)

/** It takes no options: the render and its settings are the view's, and the block has one shape. */
const parseTriageGroundingOptions = (value: unknown): undefined | string => (value === undefined ? undefined : 'triageGrounding takes no options')

/**
 * What code built from a reply's lines, for `read-batch` (GR-2's measure, beside the outlet's `says` in the block): the step, in backticks,
 * and each improvised thing with its gloss; or why the lines were refused. Nothing for a reply without an `In full:` line, read by its block.
 */
export const builtFromLines = async (reply: string, cell: string): Promise<string | undefined> => {
    const lines = readGroundingLines(reply)
    const known = triageGroundingCells[cell]
    if (known === undefined || ('problems' in lines && lines.problems.includes(NO_IN_FULL))) {
        return undefined
    }
    const parsed = triageGroundingContractOn(await fixtureHandles(known.inputs.fixture)).parse(reply, { input: known.inputs, rendered: await renderTriageGrounding(known) })
    if ('problems' in parsed) {
        return `refused: ${parsed.problems.join('; ')}`
    }
    const { plan } = parsed.value
    const improvised = (plan.improvised ?? []).map(({ handle, gloss }) => `[${handle}]: ${gloss}`)
    return [plan.steps.map(({ says }) => `\`${says}\``).join('; '), ...(improvised.length === 0 ? [] : [`improvised ${improvised.join('; ')}`])].join(', ')
}

export const triageGrounding: OraclePiece<TriageInputs, undefined, GroundingsAccepted> = {
    name: 'triageGrounding',
    view: TRIAGE_GROUNDING_VIEW,
    merges: TRIAGE_MERGE,
    // The answer is the grounding, whose set is open: the grade reads it, never `answers`.
    answers: [],
    maxTokens: TRIAGE_MAX_TOKENS,
    cells: triageGroundingCells,
    grade: gradeTriageGrounding,
    parseOptions: parseTriageGroundingOptions,
    render: renderTriageGrounding,
    reading: { built: builtFromLines },
}

export const registeredTriageGrounding = registerPiece(triageGrounding)
