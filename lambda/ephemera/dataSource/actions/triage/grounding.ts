//
// Triage's grounding (dataSource/actions/triage/AGENT.md): the split's grounding call, which says the player's command in full, each thing
// the act involves named by its handle, improvised where the scene has none, or joined where the player's words fit several, and gives no
// verdict. It sees the scene without its securing, since nothing in grounding uses one and the join reads them from the scene model
// (2026-11-27). Production code since 2026-12-18 (steelThreadPipeline Slice 1); its grade, cells and piece registration stay in
// `calibration/oraclePieces/triage/grounding.ts`.
//
// A reply comes in one of two shapes, both read (AGENT.triageGroundingReader.planning.md, GR-3):
// - **The lines** (G15's on, G41's among them): an `In full:` sentence, each thing braced, and a `Named:` line giving each brace its
//   handles, or a `Considered:` block, each brace's words with a `- ` item for each thing judged yes, maybe or no, counted into its handles
//   by the reader (GR-6, L3). Code builds the step record from them (`groundingLines.ts`, `groundingStep.ts`), minting a handle for each
//   improvised thing free in the full scene. A JSON block beside them is an outlet, never read for the plan (GR-2).
// - **The block alone** (G10's, G11's): the step record, with what the act involves beside `says`, flat: `matched` and `improvised` (and
//   `assumes`, read for later), without `kind` or `reason`.
// A reply with an `In full:` line is read by its lines, whatever else it holds; their problems refuse it.
//
import type { StageContract, StageParse, StageShown } from '../../../llm/stageContract'
import { replyJsonObject } from '../../../llm/stageContract'
import type { SceneHandle, SceneModel } from '../../positions/ludicCache/sceneModel'
import type { ActionPlan } from '../actionPlan/actionPlan'
import { namedHandles } from '../actionPlan/references'
import { explicitScene, type SceneWording } from '../sceneProse/sceneView'
import { NO_IN_FULL, readGroundingLines } from './groundingLines'
import { buildGroundingStep } from './groundingStep'
import { mergeWithMatch, TRIAGE_SCENE_VIEW, triageRenderOn, type TriageStep, type TriageView } from './triage'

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
const parseBlock = (reply: string, shown: StageShown<TriageStep>): StageParse<TriageGrounding> => {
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
const takenHandles = (sceneHandles: readonly SceneHandle[], { input: { plan }, rendered }: StageShown<TriageStep>): SceneHandle[] =>
    [...new Set([...sceneHandles, ...namedHandles(rendered), ...(plan.improvised ?? []).map(({ handle }) => handle)])]

/**
 * The contract, given the full scene's handles (`sceneHandlesOf`), which a minted handle must not be. A reply with an `In full:` line is
 * read by its lines: the step built from them (`buildGroundingStep`) and merged as a block's is, `says` the record and `matched` and
 * `improvised` the match; any problem with the lines refuses it, and a block beside them is never read. A reply without one is read by its
 * block (GR-3).
 */
export const triageGroundingContractOn = (sceneHandles: readonly SceneHandle[]): StageContract<TriageStep, TriageGrounding> => ({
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

/** The handles of a scene's things, shown or not: what a minted handle must not be. */
export const sceneHandlesOf = (scene: SceneModel): SceneHandle[] => Object.keys(scene.things)

/** One arm, the explicit render: with the securing omitted, there is nothing for a securing wording to say. */
export const TRIAGE_GROUNDING_WORDING = { default: 'explicit', arms: { explicit: explicitScene } } as const satisfies SceneWording<'explicit'>

/** Triage's view, its scene without the securing. */
export const TRIAGE_GROUNDING_SCENE_VIEW: TriageView = { ...TRIAGE_SCENE_VIEW, scene: { ...TRIAGE_SCENE_VIEW.scene, securing: 'omitted' } }

/**
 * Grounding's plan without the intent's repeat: triage's intent is the command's own text (`planFromCommand`), and replies copied its line
 * in place of "Mentions:" (the user, 2026-12-03). The view still reads intents, as the merge's restating needs ("Piece views").
 */
export const renderGrounding = triageRenderOn(TRIAGE_GROUNDING_WORDING, TRIAGE_GROUNDING_SCENE_VIEW, { restatedIntents: 'omitted' })
