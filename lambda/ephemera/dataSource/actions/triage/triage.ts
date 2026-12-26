//
// Triage (dataSource/actions/triage/AGENT.md): the first screen on a command, as the three-way split (the branch, the grounding and reach,
// joined; calibration AGENT.md, "The join of the three"). What its prompts share is here: the inputs (the player's command as a plan's one
// unchecked step, and the scene model), the aggregate verdict's kinds, the render on a wording, the verdict's reading, and the step
// record's merge with its match. Production code since 2026-12-18; the triage study's corpus, cells and
// grades stay calibration's (`calibration/oraclePieces/triage/triage.ts`).
//
import type { StageParse, StageShown } from '../../../llm/stageContract'
import type { SceneHandle, SceneModel } from '../../positions/ludicCache/sceneModel'
import {
    type ActionPlan,
    expansionClosed,
    type MergeOptions,
    Plan,
    type PlanRenderOptions,
    type PlanView,
    renderPlanForGenerator,
    rewordingClosed,
} from '../actionPlan/actionPlan'
import { ambiguityProblems, bracketedReferences, namedHandles, planHandles, planTexts } from '../actionPlan/references'
import { AbstractPlanBinder, type Nameable } from '../actionPlan/planBinder'
import { readStepRecord, stepRecordNameable, type StepRecordRead } from '../actionPlan/stepRecord'
import { ruleTagHandles } from '../sceneProse/composition/securingWording'
import { sceneRendererOf, shownScene, taggedExplicitScene, viewScene, type SceneView, type SceneWording } from '../sceneProse/sceneView'
import type { ViewedSceneModel } from '../sceneProse/viewedSceneModel'

/** The command triage judges: the player's words as a plan (`planFromCommand`), and the path of its one step. */
export type TriageStep = {
    /** The command as a plan, built by code (`planFromCommand`). */
    plan: ActionPlan
    /** The path of the plan's one step. */
    target: string
}

/** A triage prompt's inputs: the command as a step, in the scene it is given in (the actor's, `ActorLudicCache.scene`, in production). */
export type TriageCall = TriageStep & { scene: SceneModel }

/**
 * The aggregate verdict on a command, in the order the split's join takes its rules (calibration AGENT.md, "The join of the three"): it can't be done, it is
 * for a more complicated judgment, it is done and sets off something beyond its aim, or it is done as the plan says. Each arm's own answer is
 * a readout of its own question (the branch's `BranchKind`, reach's `ReachKind`), joined into this (the user, 2026-11-30).
 */
export const TRIAGE_AGGREGATE_KINDS = ['No', 'Defer', 'Consequences', 'Yes'] as const
export type TriageKind = typeof TRIAGE_AGGREGATE_KINDS[number]

/** The kinds a verdict reads (`readVerdict`, the branch's): it can't be done, it is done as the plan says, or it is for a more complicated judgment. */
export const TRIAGE_KINDS = ['No', 'Yes', 'Defer'] as const satisfies readonly TriageKind[]

/** A verdict as read: its kind, and on "No" its reason. */
export type TriageVerdict = { kind: 'No'; reason: string } | { kind: 'Yes' | 'Defer' }

/** The authority for no kind, so everything it writes is unchecked. The rules a consequence may name are the ones the prompt shows, added per call. */
export const TRIAGE_MERGE: MergeOptions = { author: 'triage', adds: ['steps', 'consequence', 'improvise'], restates: true, handlesAre: 'in the scene or improvised' }

/**
 * Triage's wording: the explicit render, its securings tagged with their rule handles and stated as their conditions and carries, a first
 * setting picked for convenience (the user, 2026-11-24), an existing render with the parts triage needs: no precedent, and any draft may
 * change it.
 */
export const TRIAGE_WORDING = { default: 'explicit', arms: { explicit: taggedExplicitScene } } as const satisfies SceneWording<'explicit'>

/** What a triage prompt may know: of the plan, and of the scene. */
export type TriageView = { plan: PlanView; scene: SceneView }

/**
 * The step and its intent at `all`, which are all its plan holds, and what is improvised, which it may overwrite (the checker's mirror); and the
 * whole scene, its securing known, since grounding comes before there are handles to take a sub-scene of.
 */
export const TRIAGE_SCENE_VIEW: TriageView = {
    plan: { reads: { step: 'all', intent: 'all', improvise: 'all' } },
    scene: { shows: 'whole', securing: 'known' },
}

/** The player's command as a plan's one step, unchecked, its intent its own text. */
export const planFromCommand = (command: string): ActionPlan =>
    Plan.of([{ step: { says: command, suppliedBy: 'player' }, standing: 'unchecked', items: [{ kind: 'intent', says: command, standing: 'unchecked' }] }])

/** The player's command as triage's step: its plan, and the path of its one step. */
export const triageStepOf = (command: string): TriageStep => {
    const plan = planFromCommand(command)
    const [{ path: target }] = plan.allSteps()
    return { plan, target }
}

/** Checks the step before a render. Throws on a target that names no step, or one closed to triage, since no redraft could fix the refusal. */
export const checkTriageStep = ({ plan, target }: TriageStep): void => {
    const step = plan.allSteps().find(({ path }) => path === target)
    if (step === undefined) {
        throw new Error(`The target "${target}" names no step of the plan`)
    }
    const closed = rewordingClosed(step, TRIAGE_MERGE.author) ?? expansionClosed(step)
    if (closed !== undefined) {
        throw new Error(`The target "${target}" is closed to triage: ${closed}`)
    }
}

/**
 * Triage's render on a wording, given the scene its view shows (`viewScene` applied): the scene in the arm its options name (or the
 * wording's default), then `The plan:`, laid out by `planRender` (`renderPlanForGenerator`'s options). The piece probe hands it the viewed
 * scene through its harness (`withViewedScene`), so its structural check sees what each render was handed.
 */
export const triageRenderOnViewed = <Arm extends string>(
    wording: SceneWording<Arm>, view: TriageView = TRIAGE_SCENE_VIEW, planRender: PlanRenderOptions = {},
) => (viewed: ViewedSceneModel, { plan }: TriageStep, options?: { scene?: Arm }): string => (
    [sceneRendererOf(wording, options?.scene)(viewed), `The plan:\n${renderPlanForGenerator(plan.view(view.plan), planRender)}`].join('\n\n')
)

/**
 * Triage's render on a wording, over the whole scene model: the step checked (`checkTriageStep`), the scene filtered to what the view may
 * know (`viewScene`), then rendered (`triageRenderOnViewed`). The branch takes it on a wording of its own (`branch.ts`), and the grounding
 * on a view of its own (`grounding.ts`).
 */
export const triageRenderOn = <Arm extends string>(
    wording: SceneWording<Arm>, view: TriageView = TRIAGE_SCENE_VIEW, planRender: PlanRenderOptions = {},
) => {
    const render = triageRenderOnViewed(wording, view, planRender)
    return ({ scene, plan, target }: TriageCall, options?: { scene?: Arm }): string => {
        checkTriageStep({ plan, target })
        return render(shownScene(viewScene(scene, view.scene)), { plan, target }, options)
    }
}

const nonEmptyString = (value: unknown): value is string => typeof value === 'string' && value.trim() !== ''

/**
 * The reply's verdict: its `kind`, trimmed and in any case, and on "No" its `reason`, kept as written. A `reason` on another kind is no part
 * of that answer, so it is dropped, whatever its form.
 */
export const readVerdict = ({ kind, reason }: { kind?: unknown; reason?: unknown }): TriageVerdict | { problems: string[] } => {
    if (typeof kind !== 'string') {
        return { problems: ['has no string "kind"'] }
    }
    const known = TRIAGE_KINDS.find((each) => each.toLowerCase() === kind.trim().toLowerCase())
    if (known === undefined) {
        return { problems: [`kind "${kind}" is not one of ${TRIAGE_KINDS.join(', ')}`] }
    }
    if (known !== 'No') {
        return { kind: known }
    }
    return nonEmptyString(reason) ? { kind: known, reason: reason.trim() } : { problems: ['"No" has no non-empty string "reason"'] }
}

/** The scene's things, as the prompt shows them: every handle it names but its rules'. */
export const shownThings = (rendered: string): SceneHandle[] => {
    const rules = ruleTagHandles(rendered)
    return [...new Set(namedHandles(rendered))].filter((handle) => !rules.includes(handle))
}

/** A handle as written, its brackets taken off, or undefined for what is no string. */
const bareHandle = (value: unknown): string | undefined => (typeof value === 'string' ? value.trim().replace(/^\[(.*)\]$/, '$1').trim() : undefined)

/**
 * A reply's `match`, read: its `inScene` entries, each bracketed, its `improvised` list as written, for the merge to read as `improvise`, and
 * what it `assumes`, each trimmed (triage's grounding arm, G3; the user, 2026-11-27): what must hold, beyond what the scene says, for a thing
 * here to meet a need. Read and carried; nothing yet acts on it.
 */
type MatchRead = { inScene: string[]; improvised?: unknown; assumes: string[] }

/**
 * The block's `match`, `{"inScene": [...], "improvised": [...], "assumes": [...]}`, read apart from the record: an object with no other key,
 * `inScene` a list of strings, each a handle or an ambiguous reference, with or without its brackets, and `assumes` a list of non-empty
 * strings. All are optional.
 */
const readMatch = (match: unknown): MatchRead | { problems: string[] } => {
    if (typeof match !== 'object' || match === null || Array.isArray(match)) {
        return { problems: ['"match" is not an object'] }
    }
    const { inScene = [], improvised, assumes = [], ...rest } = match as Record<string, unknown>
    const problems = Object.keys(rest).map((key) => `"match" has "${key}", not one of inScene, improvised, assumes`)
    if (!Array.isArray(inScene)) {
        return { problems: [...problems, '"inScene" is not a list'] }
    }
    const entries = inScene.map((entry, index) => (typeof entry === 'string' && entry.trim() !== '' ? `[${bareHandle(entry)}]` : index))
    const notStrings = entries.filter((entry): entry is number => typeof entry === 'number').map((index) => `inScene entry ${index + 1} is not a non-empty string`)
    const assumed = Array.isArray(assumes) && assumes.every(nonEmptyString) ? assumes.map((each) => each.trim()) : undefined
    const assumesProblems = assumed === undefined ? ['"assumes" is not a list of non-empty strings'] : []
    const all = [...problems, ...notStrings, ...assumesProblems]
    return all.length > 0 ? { problems: all } : { inScene: entries as string[], improvised, assumes: assumed ?? [] }
}

/**
 * What is wrong with a match's `inScene` once the plan is merged: a side not among the scene's things, a side improvised, since `inScene` holds
 * what the scene has, and an ambiguous entry's own faults (`ambiguityProblems`).
 */
const inSceneProblems = (inScene: readonly string[], things: readonly SceneHandle[], improvised: readonly SceneHandle[]): string[] => inScene.flatMap((entry) => {
    const sides = bracketedReferences(entry)[0] ?? []
    return [
        ...sides.filter((side) => side !== '' && improvised.includes(side)).map((side) => `inScene: [${side}] is improvised, and "inScene" holds what the scene has`),
        ...sides.filter((side) => side !== '' && !improvised.includes(side) && !things.includes(side)).map((side) => `inScene: [${side}] is not in the scene`),
        ...ambiguityProblems(entry).map((problem) => `inScene: ${problem}`),
    ]
})

/** A triage binder's answer read: the step record's block, and, where a match was given, what it found in the scene, improvised and assumes. */
export type TriageRecordRead = StepRecordRead & { match?: { inScene: string[]; own: string[]; assumes: string[] } }

/** A step record and the match beside it, as code holds them: a grounding's lines built into a record, a fan-in's, the single call's. */
export type TriageRecordAnswer = { record: Record<string, unknown>; match?: unknown }

/** What triage's merge hands on: the plan, and, where a match was given, what the act involves and what it assumes. */
export type TriageMerged = { plan: ActionPlan; involved?: string[]; assumes?: string[] }

/**
 * Triage's binders' base (`planBinder.ts`): what they share once a reply is read as a step record with its match. Each merges as triage
 * (`TRIAGE_MERGE`), its record's bare handles the scene's things the prompt shows and its rules the prompt's rule tags. After the merge,
 * a handle its texts name must be in the scene or improvised, and an ambiguous reference well formed (`ambiguityProblems`); an
 * improvised thing no text names is no problem, since it costs nothing until something reads it. Then, where a match was given, its
 * `inScene` is checked against the scene and the merged plan's improvised things. A match's `improvised` merges as the record's
 * `improvise`, refused where both are given.
 */
export abstract class AbstractTriageBinder<Input extends TriageStep, Answer, Read extends TriageRecordRead, Output> extends AbstractPlanBinder<Input, Answer, Read, Output> {
    override readonly merges = TRIAGE_MERGE

    /** A record and its match read: the match's own form, then the record's, the match's `improvised` its `improvise`. */
    protected readRecordAnswer({ record, match }: TriageRecordAnswer): StageParse<TriageRecordRead> {
        if (match === undefined) {
            return readStepRecord(record, this.merges)
        }
        const read = readMatch(match)
        if ('problems' in read) {
            return read
        }
        if (read.improvised !== undefined && record.improvise !== undefined) {
            return { problems: ['"improvise" is given both in "match" and beside it'] }
        }
        const recordRead = readStepRecord(read.improvised === undefined ? record : { ...record, improvise: read.improvised }, this.merges)
        if ('problems' in recordRead) {
            return recordRead
        }
        const own = Array.isArray(read.improvised) ? read.improvised.map((entry) => bareHandle((entry as { handle?: unknown } | null)?.handle)).filter((handle): handle is string => handle !== undefined) : []
        return { value: { ...recordRead.value, match: { inScene: read.inScene, own, assumes: read.assumes } } }
    }

    protected override nameable({ record }: Read, { input: { plan }, rendered }: StageShown<Input>): Nameable {
        return stepRecordNameable({ plan, record, things: shownThings(rendered), rules: ruleTagHandles(rendered) }, this.merges)
    }

    protected override holdsAfter(merged: ActionPlan, { match }: Read, { rendered }: StageShown<Input>): string[] {
        const things = shownThings(rendered)
        const improvised = (merged.improvised ?? []).map(({ handle }) => handle)
        const known = [...things, ...improvised]
        const problems = [
            ...planHandles(merged).filter((handle) => !known.includes(handle)).map((handle) => `[${handle}] is not in the scene, and not improvised`),
            ...planTexts(merged).flatMap(ambiguityProblems),
        ]
        return problems.length > 0 || match === undefined ? problems : inSceneProblems(match.inScene, things, improvised)
    }

    /** The merged plan, and with a match, what the act involves (its `inScene` and its own improvised things, bracketed) and what it assumes. */
    protected mergedWith(merged: ActionPlan, { match }: Read): TriageMerged {
        return match === undefined
            ? { plan: merged }
            : { plan: merged, involved: [...new Set([...match.inScene, ...match.own.map((handle) => `[${handle}]`)])], ...(match.assumes.length === 0 ? {} : { assumes: match.assumes }) }
    }
}

/**
 * Triage's merge of a record and its match that code already holds (`TriageRecordAnswer`): the grounding on parse's fan-in, and the
 * retired single call's reading, kept for tests. With no match, the record alone, and nothing involved.
 */
export class TriageRecordBinder extends AbstractTriageBinder<TriageStep, TriageRecordAnswer, TriageRecordRead, TriageMerged> {
    override readonly name = 'triageRecord'
    override readonly version = 1
    override readonly view = TRIAGE_SCENE_VIEW.plan

    protected override read(answer: TriageRecordAnswer): StageParse<TriageRecordRead> {
        return this.readRecordAnswer(answer)
    }

    protected override handOn(merged: ActionPlan, read: TriageRecordRead): TriageMerged {
        return this.mergedWith(merged, read)
    }
}

/** Triage's merge of a record and match code holds: its one member. */
export const TRIAGE_RECORD_BINDER = new TriageRecordBinder()

/** The record merge's members, by name, as a node's configuration names them. */
export const TRIAGE_RECORD_BINDERS = [TRIAGE_RECORD_BINDER] as const

/** The grounding calls' cap: the retired single call's, as `playByPlay`'s, whose record its reply was with a verdict beside it. */
export const TRIAGE_MAX_TOKENS = 1024
