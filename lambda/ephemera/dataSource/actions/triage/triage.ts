//
// Triage (dataSource/actions/triage/AGENT.md): the first screen on a command, as the three-way split (the branch, the grounding and reach,
// joined; calibration AGENT.md, "The join of the three"). What its prompts share is here: the inputs (the player's command as a plan's one
// unchecked step, and the scene model), the aggregate verdict's kinds, the render on a wording, the verdict's reading, and the step
// record's merge with its match. Production code since 2026-12-18; the triage study's corpus, cells and
// grades stay calibration's (`calibration/oraclePieces/triage/triage.ts`).
//
import type { StageShown } from '../../../llm/stageContract'
import type { SceneHandle, SceneModel } from '../../positions/ludicCache/sceneModel'
import {
    type ActionPlan,
    expansionClosed,
    type MergeOptions,
    Plan,
    type PlanRenderOptions,
    planSteps,
    type PlanView,
    renderPlanForGenerator,
    rewordingClosed,
    viewPlan,
} from '../actionPlan/actionPlan'
import { ambiguityProblems, bracketedReferences, namedHandles, planHandles, planTexts } from '../actionPlan/references'
import { mergeStepRecord } from '../actionPlan/stepRecord'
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
    const [{ path: target }] = planSteps(plan)
    return { plan, target }
}

/** Checks the step before a render. Throws on a target that names no step, or one closed to triage, since no redraft could fix the refusal. */
export const checkTriageStep = ({ plan, target }: TriageStep): void => {
    const step = planSteps(plan).find(({ path }) => path === target)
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
    [sceneRendererOf(wording, options?.scene)(viewed), `The plan:\n${renderPlanForGenerator(viewPlan(plan, view.plan), planRender)}`].join('\n\n')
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

/**
 * The step record merged into the plan. A handle its texts name must be in the scene or improvised, and an ambiguous reference must be well
 * formed (`ambiguityProblems`). An improvised thing that no text names is no problem: it costs nothing until something reads it.
 */
const mergeRecord = (record: Record<string, unknown>, { input: { plan, target }, rendered }: StageShown<TriageStep>): { plan: ActionPlan } | { problems: string[] } => {
    const rules = ruleTagHandles(rendered)
    const things = shownThings(rendered)
    const merged = mergeStepRecord({ plan, target, record, things, rules }, TRIAGE_MERGE)
    if ('problems' in merged) {
        return merged
    }
    const improvised = (merged.plan.improvised ?? []).map(({ handle }) => handle)
    const known = [...things, ...improvised]
    const problems = [
        ...planHandles(merged.plan).filter((handle) => !known.includes(handle)).map((handle) => `[${handle}] is not in the scene, and not improvised`),
        ...planTexts(merged.plan).flatMap(ambiguityProblems),
    ]
    return problems.length > 0 ? { problems } : merged
}

/**
 * The match and the record together: the match's `improvised` merged as the record's `improvise` (refused where both are given), and then its
 * `inScene` checked against the scene and the merged plan's improvised things. With no match, the record alone, and nothing involved.
 */
export const mergeWithMatch = (record: Record<string, unknown>, match: unknown, shown: StageShown<TriageStep>): { plan: ActionPlan; involved?: string[]; assumes?: string[] } | { problems: string[] } => {
    if (match === undefined) {
        return mergeRecord(record, shown)
    }
    const read = readMatch(match)
    if ('problems' in read) {
        return read
    }
    if (read.improvised !== undefined && record.improvise !== undefined) {
        return { problems: ['"improvise" is given both in "match" and beside it'] }
    }
    const merged = mergeRecord(read.improvised === undefined ? record : { ...record, improvise: read.improvised }, shown)
    if ('problems' in merged) {
        return merged
    }
    const improvised = (merged.plan.improvised ?? []).map(({ handle }) => handle)
    const problems = inSceneProblems(read.inScene, shownThings(shown.rendered), improvised)
    if (problems.length > 0) {
        return { problems }
    }
    const own = Array.isArray(read.improvised) ? read.improvised.map((entry) => bareHandle((entry as { handle?: unknown } | null)?.handle)).filter((handle): handle is string => handle !== undefined) : []
    return {
        plan: merged.plan,
        involved: [...new Set([...read.inScene, ...own.map((handle) => `[${handle}]`)])],
        ...(read.assumes.length === 0 ? {} : { assumes: read.assumes }),
    }
}

/** The grounding calls' cap: the retired single call's, as `playByPlay`'s, whose record its reply was with a verdict beside it. */
export const TRIAGE_MAX_TOKENS = 1024
