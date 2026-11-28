//
// The shared scene renderer (the composition plan; calibration AGENT.md, Scene renders). A family is a configuration: the assemblers
// it builds from the viewed model, its orchestration, and the sections it renders from them. The renderer builds the assemblers,
// reduces the model's details through the orchestration, and frames the sections between the heading and `End of scene.`
//
import { heading } from '../sceneWording'
import type { ViewedSceneModel } from '../viewedSceneModel'
import { applyDetail, sceneDetails, type Orchestration } from './details'

export type SceneFamily<A> = {
    assemble: (viewed: ViewedSceneModel) => A
    orchestration: Orchestration<A>
    sections: (assemblers: A) => string[]
}

/** A family's assemblers once every detail of the viewed model has been through its orchestration, for a caller that frames the sections itself. */
export const composeAssemblers = <A>({ assemble, orchestration }: SceneFamily<A>, viewed: ViewedSceneModel): A => (
    sceneDetails(viewed.model).reduce((assemblers, detail) => applyDetail(orchestration, viewed, assemblers, detail), assemble(viewed))
)

export const renderComposedScene = <A>(family: SceneFamily<A>, viewed: ViewedSceneModel): string => (
    [`Scene: ${heading(viewed.model)}`, ...family.sections(composeAssemblers(family, viewed)), 'End of scene.'].join('\n\n')
)
