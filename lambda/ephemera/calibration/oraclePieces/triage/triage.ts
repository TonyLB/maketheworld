//
// Triage's study (AGENT.triage.planning.md): what the triage pieces share in calibration, around the production code
// (`dataSource/actions/triage/`, since 2026-12-18, steelThreadPipeline Slice 1): the cells' inputs, a corpus row's fixture beside the
// command's step; the piece view, with its wording; the render on a fixture's scene; the grounding's text as the grades read it; and the
// corpus's rows as cells. The single call that answered the whole of it in one reply, the first draft, was retired on 2026-12-14, when its
// batches were found never committed; its prompt to beat, G60, was the grounding alone all along.
//
import type { SceneHandle } from '../../../dataSource/positions/ludicCache/sceneModel'
import { planSteps, type ActionPlan, type PlanRenderOptions } from '../../../dataSource/actions/actionPlan/actionPlan'
import { bracketedReferences } from '../../../dataSource/actions/actionPlan/references'
import { shownScene, type SceneWording } from '../../../dataSource/actions/sceneProse/sceneView'
import { checkTriageStep, planFromCommand, TRIAGE_SCENE_VIEW, TRIAGE_WORDING, triageRenderOnViewed, type TriageStep, type TriageView } from '../../../dataSource/actions/triage/triage'
import type { PieceCell, PieceView } from '../../pieceProbe/oraclePiece'
import { withViewedScene } from '../../pieceProbe/viewedRender'
import { triageCorpus, type CorpusGrounding, type CorpusRow } from './corpus'
import { JOINING_WORDS, wordsOf } from './joiningWords'

/** A cell's inputs: the command's step, in its corpus row's fixture. */
export type TriageInputs = TriageStep & { fixture: string }

/** Triage's piece view: the production prompts' view (`TRIAGE_SCENE_VIEW`), with the wording the piece probe checks options against. */
export const TRIAGE_VIEW: PieceView = { ...TRIAGE_SCENE_VIEW, wording: TRIAGE_WORDING }

/** A piece's scene prep for a triage cell (`withViewedScene`): the step checked (`checkTriageStep`), which throws, and no sub-scene. */
export const prepareTriage = ({ inputs }: Pick<PieceCell<TriageInputs>, 'inputs'>): Record<string, never> => {
    checkTriageStep(inputs)
    return {}
}

/**
 * Triage's render on a wording, for a cell, through the piece probe's harness (`withViewedScene`): the cell's fixture built, the step
 * checked, the view's filter applied, and the production render (`triageRenderOnViewed`, `dataSource/actions/triage/triage.ts`) handed
 * the viewed scene, so the structural check sees what it was handed.
 */
export const triageRenderOn = <Arm extends string>(wording: SceneWording<Arm>, view: TriageView = TRIAGE_SCENE_VIEW, planRender: PlanRenderOptions = {}) => {
    const render = triageRenderOnViewed(wording, view, planRender)
    return withViewedScene(view.scene, (
        { inputs }: Pick<PieceCell<TriageInputs>, 'inputs'>, options: { scene?: Arm } | undefined, viewed,
    ): string => render(shownScene(viewed), inputs, options), prepareTriage)
}

/**
 * The step's grounding, as the cells' `expectedAspects` have it: the references its `says` makes, each once, sorted, an ambiguous one as its
 * sides sorted and joined, `cup1|cup2`, an improvised side written `improvised`, since its name is free (a mixed reference,
 * `hammer1|improvised`); then each wholly improvised one as `improvised`; or `none`. It can't see a handle in
 * the wrong role, or a word left beside its handle.
 */
const groundingText = (texts: readonly string[], improvised: readonly SceneHandle[]): string => {
    const references = texts.flatMap(bracketedReferences)
    const wholly = (sides: readonly string[]): boolean => sides.every((side) => improvised.includes(side))
    const met = [...new Set(references.filter((sides) => !wholly(sides)).map((sides) => sides.map((side) => (improvised.includes(side) ? 'improvised' : side)).sort().join('|')))]
    const minted = [...new Set(references.filter(wholly).map((sides) => [...sides].sort().join('|')))]
    const found = [...met.sort(), ...minted.map(() => 'improvised')]
    return found.length === 0 ? 'none' : found.join(', ')
}

export const groundingOf = (plan: ActionPlan): string => groundingText(plan.steps.map(({ says }) => says), (plan.improvised ?? []).map(({ handle }) => handle))

/** What the match found, in the grounding's form, so the two can be read side by side; or `absent`, where the reply gave no match. */
export const matchedOf = ({ plan, involved }: { plan: ActionPlan; involved?: readonly string[] }): string => (involved === undefined ? 'absent' : groundingText(involved, (plan.improvised ?? []).map(({ handle }) => handle)))

/**
 * The words the plan's step adds to the player's, each once, in order: none of its handles, none of the command's words, and no joining word;
 * or `none`. What they are is thoughts of how the step is done, or of what stands in its way, that went into the step.
 */
export const addedWords = (plan: ActionPlan, command: string): string => {
    const given = new Set(wordsOf(command))
    const added = plan.steps.flatMap(({ says }) => wordsOf(says.replace(/\[[^\]]*\]/g, ' '))).filter((word) => !given.has(word) && !JOINING_WORDS.has(word))
    return added.length === 0 ? 'none' : [...new Set(added)].join(' ')
}

/** The player's command, as the input plan's one step has it. */
export const commandOf = ({ plan }: TriageInputs): string => plan.steps.map(({ says }) => says).join(' ')

/** The groundings a row accepts (its `expect.buildGrounding`), as the grade gives them. */
export const acceptedGroundings = (grounded: readonly CorpusGrounding[]): string[] =>
    grounded.map(({ says, improvise = [] }) => groundingText([says], improvise.map(({ handle }) => handle)))

/**
 * A row as a cell: the command as a plan, in its scene, with what to look for. No expectation: each piece's cells add their own (the branch's
 * the row's branch, the grounding's its accepted groundings, reach's its reach), since the single call's were retired with it.
 */
const corpusCell = ({ fixture, command, from, lookFor }: CorpusRow): PieceCell<TriageInputs> => {
    const plan = planFromCommand(command)
    const [{ path: target }] = planSteps(plan)
    return { inputs: { fixture, plan, target }, lookFor, source: `hand-written, from ${from}` }
}

/** The corpus's rows, by their ids there. */
export const triageCells: Record<string, PieceCell<TriageInputs>> = Object.fromEntries(Object.entries(triageCorpus).map(([id, row]) => [id, corpusCell(row)]))
