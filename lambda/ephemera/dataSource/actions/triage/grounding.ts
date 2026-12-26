//
// Triage's grounding (dataSource/actions/triage/AGENT.md): the split's grounding call, which says the player's command in full, each thing
// the act involves named by its handle, improvised where the scene has none, or joined where the player's words fit several, and gives no
// verdict. It sees the scene without its securing, since nothing in grounding uses one and the join reads them from the scene model
// (2026-11-27). Production code since 2026-12-18; its grade, cells and piece registration stay in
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
import type { ActionPlan, PlanRenderOptions } from '../actionPlan/actionPlan'
import type { ReplyPlanBinder } from '../actionPlan/planBinder'
import { namedHandles } from '../actionPlan/references'
import { explicitScene, type SceneWording } from '../sceneProse/sceneView'
import { NO_IN_FULL, readGroundingLines } from './groundingLines'
import { buildGroundingStep } from './groundingStep'
import { AbstractTriageBinder, TRIAGE_SCENE_VIEW, triageRenderOn, type TriageRecordAnswer, type TriageRecordRead, type TriageStep, type TriageView } from './triage'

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

/** Grounding's plan without the intent's repeat (`renderGrounding`): the binder's plan text and the render share it. */
const GROUNDING_PLAN_RENDER: PlanRenderOptions = { restatedIntents: 'omitted' }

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
export const renderGrounding = triageRenderOn(TRIAGE_GROUNDING_WORDING, TRIAGE_GROUNDING_SCENE_VIEW, GROUNDING_PLAN_RENDER)

/** The grounding's input: triage's step, and the full scene's handles (`sceneHandlesOf`), which a minted handle must not be. */
export type TriageGroundingInput = TriageStep & { sceneHandles: readonly SceneHandle[] }

/** A grounding reply read: its record and match, and, where it was read by its lines, their tallies. */
type GroundingRead = TriageRecordRead & { tally?: { unbraced: number; implicit: number } }

/**
 * A reply in the block's shape: what the act involves (`matched`, `improvised`, `assumes`) beside the step record, read as triage's match
 * and record are. A `kind` or a `reason` is no key of the record, so it refuses the reply, as any other would: a verdict leaking back into
 * the grounding call.
 */
const blockAnswer = (reply: string): StageParse<TriageRecordAnswer> => {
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
    return { value: Object.keys(lists).length === 0 ? { record } : { record, match: lists } }
}

/**
 * The handles a minted one must not be (GR-1, GR-5): the full scene's things, shown or not, every handle the prompt names (its rules'
 * included), and the input plan's improvised things.
 */
const takenHandles = ({ input: { plan, sceneHandles }, rendered }: StageShown<TriageGroundingInput>): SceneHandle[] =>
    [...new Set([...sceneHandles, ...namedHandles(rendered), ...(plan.improvised ?? []).map(({ handle }) => handle)])]

/**
 * Triage's grounding as a plan binder (`planBinder.ts`; the record, the checks and what it hands on are triage's, `AbstractTriageBinder`).
 * A reply with an `In full:` line is read by its lines: the step built from them (`buildGroundingStep`), `says` the record and `matched`
 * and `improvised` the match; any problem with the lines refuses it, and a block beside them is never read. A reply without one is read
 * by its block (GR-3). A reply read by its lines hands on their tallies beside the plan.
 */
export class TriageGroundingBinder extends AbstractTriageBinder<TriageGroundingInput, string, GroundingRead, TriageGrounding>
    implements ReplyPlanBinder<TriageGroundingInput, TriageGrounding> {
    override readonly name = 'triageGrounding'
    override readonly version = 1
    override readonly view = TRIAGE_GROUNDING_SCENE_VIEW.plan

    protected override get planRender(): PlanRenderOptions {
        return GROUNDING_PLAN_RENDER
    }

    get contract(): StageContract<TriageGroundingInput, TriageGrounding> {
        return { name: this.name, parse: (reply, shown) => this.write(reply, shown) }
    }

    protected override read(reply: string, shown: StageShown<TriageGroundingInput>): StageParse<GroundingRead> {
        const lines = readGroundingLines(reply)
        if ('problems' in lines) {
            if (!lines.problems.includes(NO_IN_FULL)) {
                return lines
            }
            const answer = blockAnswer(reply)
            return 'problems' in answer ? answer : this.readRecordAnswer(answer.value)
        }
        const { says, matched, improvised } = buildGroundingStep(lines, takenHandles(shown))
        const read = this.readRecordAnswer({ record: { says }, match: { inScene: matched, ...(improvised.length === 0 ? {} : { improvised }) } })
        return 'problems' in read ? read : { value: { ...read.value, tally: { unbraced: lines.unbraced, implicit: lines.implicit.length } } }
    }

    protected override handOn(merged: ActionPlan, read: GroundingRead): TriageGrounding {
        const handed = this.mergedWith(merged, read)
        return read.tally === undefined ? handed : { ...handed, ...read.tally }
    }
}

/** Triage's grounding: its one member, production's default. */
export const TRIAGE_GROUNDING_BINDER = new TriageGroundingBinder()

/** The grounding's members, by name, as a node's configuration names them. */
export const TRIAGE_GROUNDING_BINDERS = [TRIAGE_GROUNDING_BINDER] as const
