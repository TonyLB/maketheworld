//
// What a prompt may know of the scene, and the named renderers that word it (calibration AGENT.md, "Piece views" and "Scene renders"):
// what it may know is a filter on the scene model, applied before its render (`viewScene`); how the scene is worded is a renderer of the
// viewed scene model, one of a wording's named arms. Production code since 2026-12-18 (steelThreadPipeline Slice 1), when triage's
// prompts moved out of calibration; the piece probe's own wrappers, which build a fixture's scene first, stay in
// `calibration/pieceProbe/` (`viewedRender.ts`, `sceneRenders.ts`).
//
import type { SceneHandle, SceneModel } from '../../positions/ludicCache/sceneModel'
import { conditionedFacts, constraintsAsFacts } from './composition/constraintsAsFacts'
import { renderComposedScene } from './composition/sceneRenderer'
import { withoutSecuring } from './sceneRules'
import { subScene } from './subScene'
import { filterViewedModel, viewedSceneModel, type ViewedSceneModel } from './viewedSceneModel'

/** How much of the scene a piece may know: all of it, the sub-scene of the things the piece's inputs name, or none. */
export const SCENE_SHOWS = ['whole', 'subScene', 'none'] as const
export type SceneShows = typeof SCENE_SHOWS[number]

/** Whether a piece may know the scene's securing: `known`, or `omitted` (`withoutSecuring`), since the rule cell judges it. */
export const SECURINGS = ['known', 'omitted'] as const
export type Securing = typeof SECURINGS[number]

/**
 * A piece's view of the scene (calibration AGENT.md, "Piece views"): what it may know of it, each axis a filter of the scene model. An
 * option on the same axis (`show`, `securing`) is a knowledge arm that overrides it.
 */
export type SceneView = {
    shows: SceneShows
    securing: Securing
}

/** A scene's wording: the scene block, its heading to `End of scene.`, from the viewed scene model alone. */
export type SceneRenderer = (viewed: ViewedSceneModel) => string

/** The explicit render (`constraintsAsFacts`), each securing in its own wording. */
export const explicitScene: SceneRenderer = (viewed) => renderComposedScene(constraintsAsFacts, viewed)

/**
 * The explicit render with each securing tagged with its rule's handle, minted on the full model (`viewedSceneModel`), and stated as its
 * condition and carry.
 */
export const taggedExplicitScene: SceneRenderer = (viewed) => renderComposedScene(conditionedFacts, viewed)

/**
 * A piece's wording of the scene: its named arms, each a renderer, chosen by the payload's `scene` option, and the arm taken when the
 * option is absent. A piece with no default has every payload name one.
 */
export type SceneWording<Arm extends string = string> = { default?: Arm; arms: Readonly<Record<Arm, SceneRenderer>> }

/** The arms a wording names, in order. */
export const armsOf = <Arm extends string>({ arms }: SceneWording<Arm>): Arm[] => Object.keys(arms) as Arm[]

/** Whether a value names one of a wording's arms. */
export const isArmOf = <Arm extends string>(wording: SceneWording<Arm>, value: unknown): value is Arm => (armsOf(wording) as unknown[]).includes(value)

/** The `scene` option's shape over a wording's arms, for a parse's refusal. */
export const sceneOptionShape = (wording: SceneWording): string => armsOf(wording).map((arm) => `'${arm}'`).join(' | ')

/** The renderer an option names, or the wording's default. Throws where neither names an arm. */
export const sceneRendererOf = <Arm extends string>(wording: SceneWording<Arm>, arm?: Arm): SceneRenderer => {
    const chosen = arm ?? wording.default
    if (chosen === undefined || !isArmOf(wording, chosen)) {
        throw new Error(`No scene render named ${chosen === undefined ? 'and no default' : `"${chosen}"`}`)
    }
    return wording.arms[chosen]
}

/**
 * The full model through what may be known of it: the securing left out where it is omitted (`withoutSecuring`), then the sub-scene of
 * the given handles (`subScene`, which throws on one not in the scene), the whole, or none. A sub-scene with no handles given is the
 * caller's error.
 */
export const viewScene = (full: SceneModel, { shows, securing }: SceneView, handles?: readonly SceneHandle[]): ViewedSceneModel | undefined => {
    if (shows === 'none') {
        return undefined
    }
    const viewed = viewedSceneModel(full)
    const known = securing === 'omitted' ? filterViewedModel(viewed, withoutSecuring) : viewed
    if (shows === 'whole') {
        return known
    }
    if (handles === undefined) {
        throw new Error('A sub-scene needs the handles it keeps')
    }
    return filterViewedModel(known, (model) => subScene(model, [...new Set(handles)]))
}

/** The viewed scene model, where the piece's view shows one: a render that always shows a scene asks for it this way. */
export const shownScene = (viewed: ViewedSceneModel | undefined): ViewedSceneModel => {
    if (viewed === undefined) {
        throw new Error('This render shows a scene, and was given none')
    }
    return viewed
}
