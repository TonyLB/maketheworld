//
// What the imagination's pieces render in common (AGENT.imagination.planning.md, step 1.5): the `scene` option, over the judge and
// explicit arms, and the handles a plan names. Both pieces are reducers on the action plan, replying in its change language.
//
import type { SceneHandle } from '../../dataSource/positions/ludicCache/sceneModel'
import type { ActionPlanData } from '../../dataSource/actions/actionPlan/actionPlan'
import { planHandles } from '../../dataSource/actions/actionPlan/references'
import { oracleCases } from '../oracleLoop/oracleCases'
import { JUDGE_OR_EXPLICIT, type JudgeOrExplicit } from '../pieceProbe/sceneRenders'
import { isArmOf, sceneOptionShape } from '../../dataSource/actions/sceneProse/sceneView'

/**
 * The imagination's options: which of the piece's named renderers the sub-scene takes, an experiment arm (calibration AGENT.md, "Scene
 * renders"), its wording's default when absent. How each arm words a securing is the arm's own (calibration AGENT.md, "Piece views"). The `rules` option it replaces (retired 2026-11-22, the user) also took
 * `consequence` (each rule's fact and what it does, after the judge's Graph) and `handles` (batches 35 to 40), which no live arm used.
 */
export type ImaginationOptions = { scene?: JudgeOrExplicit }

/** `{ scene?: 'judge' | 'explicit' }`, over a piece's default: with no options, or no `scene`, the default's. */
export const imaginationOptionsParser = (defaults: ImaginationOptions) => (value: unknown): ImaginationOptions | string => {
    if (value === undefined) {
        return defaults
    }
    const shape = `options must be { scene?: ${sceneOptionShape({ arms: JUDGE_OR_EXPLICIT })} }`
    if (typeof value !== 'object' || value === null || Array.isArray(value)) {
        return shape
    }
    const { scene = defaults.scene, ...rest } = value as Record<string, unknown>
    if (Object.keys(rest).length > 0 || (scene !== undefined && !isArmOf({ arms: JUDGE_OR_EXPLICIT }, scene))) {
        return shape
    }
    return scene === undefined ? {} : { scene }
}

export { fixtureScene } from '../pieceProbe/viewedRender'

/**
 * The handles a viewed plan's text names that are the scene's to show: all but those the view shows as improvised, which the plan describes
 * itself. One improvised and hidden by the view stays, so the scene's render throws on it: a prompt that named it would say nothing of what it is.
 */
export const planSceneHandles = (viewed: ActionPlanData): SceneHandle[] => {
    const improvised = new Set((viewed.improvised ?? []).map(({ handle }) => handle))
    return planHandles(viewed).filter((handle) => !improvised.has(handle))
}

/** The handles listed more than once, each once. */
export const listedTwice = (handles: readonly SceneHandle[]): SceneHandle[] => [...new Set(handles.filter((handle, index) => handles.indexOf(handle) !== index))]

/**
 * The things to describe. Under the explicit render the line is `The things to describe:`, since the render's own per-thing section is
 * headed `The things:` (mine).
 */
export const thingsLine = (things: readonly SceneHandle[], { scene = 'judge' }: Pick<ImaginationOptions, 'scene'> = {}): string =>
    `${scene === 'explicit' ? 'The things to describe' : 'The things'}: ${things.map((handle) => `[${handle}]`).join(', ')}`

/** A case's first candidate's actions, as the oracle probe has them. */
export const caseActions = (id: string): readonly string[] => oracleCases[id].candidates[0].steps.map(({ says }) => says)
export const caseSource = (id: string): string => `oracleCases ${id}, candidate ${oracleCases[id].candidates[0].id}`
