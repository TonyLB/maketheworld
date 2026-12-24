//
// The shared scene renderer (calibration AGENT.md, Scene renders). A family is declared by `SceneFamily`: the assemblers
// it builds from the viewed model, its orchestration, the sections it renders from them, and its template keys with the slots each
// takes (`templates.ts`). Each family is a class implementing it; a render that differs only in settings or templates is a preset, an
// instance, never a type of its own. The renderer builds the assemblers, reduces the model's details through the orchestration, and
// frames the sections between the heading and `End of scene.`
//
import { heading } from '../sceneWording'
import type { ViewedSceneModel } from '../viewedSceneModel'
import { applyDetail, sceneDetails, type Orchestration } from './details'
import type { TemplateSlots } from './templates'

export interface SceneFamily<A, K extends string = never> {
    assemble(viewed: ViewedSceneModel): A
    readonly orchestration: Orchestration<A>
    sections(assemblers: A): string[]
    /**
     * The templates question: the family's template keys and the slots each takes, which a draft's templates are checked against
     * (`templateProblems`). A family with nothing configurable yet answers `NO_TEMPLATES`.
     */
    readonly templateSlots: TemplateSlots<K>
}

/** A family's assemblers once every detail of the viewed model has been through its orchestration, for a caller that frames the sections itself. */
export const composeAssemblers = <A, K extends string>(family: SceneFamily<A, K>, viewed: ViewedSceneModel): A => (
    sceneDetails(viewed.model).reduce((assemblers, detail) => applyDetail(family.orchestration, viewed, assemblers, detail), family.assemble(viewed))
)

export const renderComposedScene = <A, K extends string>(family: SceneFamily<A, K>, viewed: ViewedSceneModel): string => (
    [`Scene: ${heading(viewed.model)}`, ...family.sections(composeAssemblers(family, viewed)), 'End of scene.'].join('\n\n')
)
