//
// The judge's scene renders, shared by the oracle's pieces and the imagination's (calibration AGENT.md, "Scene renders"). The views, the
// wordings and the explicit renders they sit beside are production code (`dataSource/actions/sceneProse/sceneView.ts`, since 2026-12-18,
// steelThreadPipeline Slice 1). A leaf module, since `nonRuleCell.ts` imports from `imaginationScene.ts`.
//
import { judgeFamily, judgeFictionAndGraph } from '../../dataSource/actions/sceneProse/composition/judge'
import { renderComposedScene } from '../../dataSource/actions/sceneProse/composition/sceneRenderer'
import { explicitScene, type SceneRenderer } from '../../dataSource/actions/sceneProse/sceneView'

/** The judge render's heading, Fiction and Graph, with no Rules section. */
export const judgeScene: SceneRenderer = (viewed) => renderComposedScene(judgeFictionAndGraph, viewed)

/**
 * The judge render with the scene's own Rules section, in the built judge's `v45` wording, where the scene has a securing. Its rule handles
 * are minted on the model it renders, a sub-scene's own (`composition/judge.ts`).
 */
export const judgeSceneWithRules: SceneRenderer = (viewed) => renderComposedScene(judgeFamily, viewed)

/** The two arms most pieces take: the judge render's Fiction and Graph, and the explicit render, each securing in its own wording. */
export const JUDGE_OR_EXPLICIT = { judge: judgeScene, explicit: explicitScene } as const
export type JudgeOrExplicit = keyof typeof JUDGE_OR_EXPLICIT
