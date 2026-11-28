//
// The details a composed render orchestrates (the composition plan; calibration AGENT.md, Scene renders): what the scene model says
// beyond where each thing is. A render reduces over them, and its orchestration says, for each kind of detail, which things' lines voice
// it and how. Today a detail is a thing's relation, a securing or another; `index` is its place among its subject's relations.
//
import type { SceneHandle, SceneModel, SceneRelation } from '../../../positions/ludicCache/sceneModel'
import { securingWords } from '../sceneRules'
import type { ViewedSceneModel } from '../viewedSceneModel'

export type SceneDetail =
    | { kind: 'securing'; subject: SceneHandle; relation: SceneRelation; index: number; words: string }
    | { kind: 'relation'; subject: SceneHandle; relation: SceneRelation; index: number }

export type DetailKind = SceneDetail['kind']

/**
 * The model's details in source order: the things in the model's order, each one's relations in theirs. One list across the kinds, so a
 * line that voices both (the Fiction) keeps the relations in the order the model has them.
 */
export const sceneDetails = (model: SceneModel): SceneDetail[] => Object.entries(model.things).flatMap(([subject, { relations }]) => (
    relations.map((relation, index): SceneDetail => {
        const words = securingWords(relation)
        return words === undefined ? { kind: 'relation', subject, relation, index } : { kind: 'securing', subject, relation, index, words }
    })
))

/** A relation as the Fiction and the Graph show it beside a securing's own words: a tie without its `secured` mark (`withoutSecuredMark`). */
export const withoutMark = (relation: SceneRelation): SceneRelation => (relation.kind === 'Custom' ? { ...relation, secured: false } : relation)

/** What a render does with one kind of detail: it takes the assemblers and returns them updated. */
export type Step<A, K extends DetailKind> = (viewed: ViewedSceneModel, assemblers: A, detail: Extract<SceneDetail, { kind: K }>) => A

/** A step for every kind of detail: a render missing a kind doesn't compile. */
export type Orchestration<A> = { [K in DetailKind]: Step<A, K> }

/** Applies a detail by its kind's step. */
export const applyDetail = <A>(orchestration: Orchestration<A>, viewed: ViewedSceneModel, assemblers: A, detail: SceneDetail): A => (
    // The map pairs each kind with its own step, so the step taken by `detail.kind` takes `detail`.
    (orchestration[detail.kind] as Step<A, DetailKind>)(viewed, assemblers, detail)
)
