//
// The criteria first (the user, 2026-12-21; thingOnAThing plan, "Design: the criteria first", CR-1 to CR-7): one small call states what the
// action must leave true, as claims about the world after it in the fiction's terms, things named by handle (`persistCriteria`); the loop
// makes them true by legal moves, shown them rather than deriving them (`tryToPersistCriteriaNode`); the evaluation checks the final
// render against them (persistEvaluate.ts, `persistCriteriaEvaluateNode`). Not a predicted scene (the user's correction): the handlers
// reach the render, and can't misrepresent it. The criteria name the things the loop may move (CR-3, `criteriaGuarded` in studyNode.ts).
//
// Study code until a pipeline using it is kept as a production candidate.
//
import { tryToPersistPrompt, type PersistScene, type TryToPersistInputs } from '../../../dataSource/actions/tryToPersist/tryToPersistNode'
import { DEFAULT_PERSIST_WORDING } from '../../../dataSource/actions/tryToPersist/persistWording'
import type { PersistToolsState } from '../../../dataSource/actions/tryToPersist/persistTools'
import { codeNode, promptNode, toolLoopNode, type OutputOf, type PromptConfigBase } from '../../../llm/graph'
import { replyJsonObject } from '../../../llm/stageContract'
import type { PersistEvaluateWording } from './persistEvaluate'
import {
    actorHandleFor, actorOf, studySceneText, studyToolsFor, tryToPersistStudyNode,
    type ChangePositionsState, type TryToPersistStudyConfig,
} from './studyNode'

/** The built-in wording (CR-1): the premise, the fewest claims in the scene's terms, things by handle, describe-then-fenced-JSON. */
export const DEFAULT_PERSIST_CRITERIA_WORDING: PersistEvaluateWording = {
    instruction: 'The action happens as the command says. List what it leaves true: the fewest short claims about the world once it is done, in the scene\'s terms (which things there are, where each one is, what each one is like, and how they are related), each naming things by their handles, such as [cup1]. A thing the scene doesn\'t have is named in words. A claim the scene already shows counts too, when the command asks for it.'
        + '\n\nFirst say in a sentence or two what the action does. Then end your reply with one fenced JSON block and nothing after it, such as, for "Ada hangs the lantern on the hook and lights it":'
        + '\n\n```json\n{"criteria": ["[lantern1] is on [hook1].", "[lantern1] is lit."]}\n```',
}

/** Its configuration: Micro at temperature 0, and a `wording` replacing the built-in one (a draft). */
export type PersistCriteriaConfig = PromptConfigBase & { wording?: PersistEvaluateWording }

export type PersistCriteriaInputs = { scene: PersistScene; actorName: string; command: string }

/** The prompt: the scene before in the executor render (the actor by handle), who "you" is, the command, the instruction. */
export const persistCriteriaRender = ({ scene, actorName, command }: PersistCriteriaInputs, config: PersistCriteriaConfig): string => {
    const handle = actorHandleFor(scene.handles, actorName)
    return [
        studySceneText('executor', undefined, { handle, name: actorName })(scene.scene),
        `In the scene, "you" is ${actorName}, the player's character, [${handle}].`,
        `The player's command: ${command}`,
        (config.wording ?? DEFAULT_PERSIST_CRITERIA_WORDING).instruction,
    ].join('\n\n')
}

export const persistCriteriaNode = promptNode({
    config: { model: 'NovaMicro', temperature: 0, maxTokens: 1024 } as PersistCriteriaConfig,
    render: persistCriteriaRender,
})

/** The criteria as read: the claims, and the handles they name (bare), the scene's or the actor's. */
export type PersistCriteria = { claims: string[]; handles: string[] }

/** The bracketed handles a claim names, bare. */
export const claimHandles = (claim: string): string[] => [...claim.matchAll(/\[([^\]\s]+)\]/g)].map((match) => match[1])

/**
 * The criteria read (CR-1): the reply's last JSON object's `criteria`, a non-empty list of non-empty strings, every bracketed handle one
 * the scene or the actor has; or every problem, refusing the slot (so the loop below it never runs on a misread).
 */
export const readPersistCriteriaReply = (reply: string, scene: PersistScene, actorName: string): { value: PersistCriteria } | { problems: string[] } => {
    const read = replyJsonObject(reply)
    if ('malformed' in read) {
        return { problems: [`criteria: ${read.malformed}`] }
    }
    const criteria = read.object.criteria
    if (!Array.isArray(criteria) || criteria.length === 0 || criteria.some((claim) => typeof claim !== 'string' || claim.trim() === '')) {
        return { problems: ['criteria: not a non-empty list of claims'] }
    }
    const claims = (criteria as string[]).map((claim) => claim.trim())
    const known = new Set([...scene.handles.map(({ handle }) => handle), actorHandleFor(scene.handles, actorName)])
    const handles = [...new Set(claims.flatMap(claimHandles))]
    const unknown = handles.filter((handle) => !known.has(handle))
    return unknown.length > 0 ? { problems: unknown.map((handle) => `criteria: [${handle}] is no handle in the scene`) } : { value: { claims, handles } }
}

/** The criteria's reader. */
export const readPersistCriteria = codeNode({
    version: 1,
    run: ({ criteria, scene, actorName }: { criteria: OutputOf<typeof persistCriteriaNode>; scene: PersistScene; actorName: string }) => (
        readPersistCriteriaReply(criteria.reply, scene, actorName)
    ),
})

/** The claims as the loop and the evaluation are shown them, one a line. */
export const claimsText = (claims: readonly string[]): string => claims.map((claim) => `- ${claim}`).join('\n')

export type TryToPersistCriteriaInputs = TryToPersistInputs & { criteria: PersistCriteria }

/**
 * The loop under the criteria (CR-2): the study node's tools and starting state (a draft's `studyTools: 'changePositions'`,
 * `studyScene: 'executor'`, `studyActor` and `studyEnd: 'evaluate'`), with the criteria shown before the instruction and their handles on
 * the state, so `changePositions` refuses a change to a thing they don't name (CR-3).
 */
export const tryToPersistCriteriaNode = toolLoopNode({
    config: tryToPersistStudyNode.config as TryToPersistStudyConfig,
    render: (inputs: TryToPersistCriteriaInputs, config: TryToPersistStudyConfig) => {
        const sceneText = studySceneText(config.studyScene ?? 'executor', config.studyRenderTemplates, actorOf(config, inputs))(inputs.scene.scene)
        const instruction = `What the action leaves true:\n${claimsText(inputs.criteria.claims)}\n\n${(config.wording ?? DEFAULT_PERSIST_WORDING).instruction}`
        return tryToPersistPrompt(sceneText, inputs.actorName, inputs.command, instruction)
    },
    tools: {
        ...tryToPersistStudyNode.tools,
        initial: (inputs: TryToPersistCriteriaInputs, config: TryToPersistStudyConfig): PersistToolsState => (
            { ...tryToPersistStudyNode.tools.initial(inputs, config), criteriaHandles: inputs.criteria.handles } as ChangePositionsState
        ),
        tools: studyToolsFor,
    },
})
