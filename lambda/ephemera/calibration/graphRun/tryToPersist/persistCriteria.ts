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

/**
 * The built-in wording (CR-1, as the user reframed it after runs 22 and 23): what must be so once the action is done for it to be done as
 * the command says, a requirement already met included, each a claim by its result; things in the scene by handle and a thing the action
 * brings into being in words; describe-then-fenced-JSON, an empty list where the command needs nothing.
 */
export const DEFAULT_PERSIST_CRITERIA_WORDING: PersistEvaluateWording = {
    instruction: 'What must be so once the action is done, for it to be done as the command says? List each as a short claim: where a thing ends up, what a thing becomes, or a thing the action brings into being. Name things in the scene before by their handles, such as [cup1]; a thing the action brings into being, such as the pieces of a broken cup, has no handle yet, so name it in words.'
        + '\n\nFirst say in a sentence or two what the action needs. Then end your reply with one fenced JSON block and nothing after it, such as, for "Ada hangs the lantern on the hook and lights it":'
        + '\n\n```json\n{"criteria": ["[lantern1] is on [hook1].", "[lantern1] is lit."]}\n```'
        + '\n\nor, where the action needs nothing:'
        + '\n\n```json\n{"criteria": []}\n```',
}

/** Its configuration: Micro at temperature 0, and a `wording` replacing the built-in one (a draft). */
export type PersistCriteriaConfig = PromptConfigBase & { wording?: PersistEvaluateWording }

export type PersistCriteriaInputs = { scene: PersistScene; actorName: string; command: string }

/** The prompt: the scene before in the executor render (the actor by handle), labelled so, who "you" is, the command, the instruction. */
export const persistCriteriaRender = ({ scene, actorName, command }: PersistCriteriaInputs, config: PersistCriteriaConfig): string => {
    const handle = actorHandleFor(scene.handles, actorName)
    return [
        `The scene before the action:\n\n${studySceneText('executor', undefined, { handle, name: actorName })(scene.scene)}`,
        `In the scene, "you" is ${actorName}, the player's character, [${handle}].`,
        `The player's command: ${command}`,
        (config.wording ?? DEFAULT_PERSIST_CRITERIA_WORDING).instruction,
    ].join('\n\n')
}

export const persistCriteriaNode = promptNode({
    config: { model: 'NovaMicro', temperature: 0, maxTokens: 1024 } as PersistCriteriaConfig,
    render: persistCriteriaRender,
})

/** The criteria as read: the claims, and the handles they name (bare) that the scene or the actor has. */
export type PersistCriteria = { claims: string[]; handles: string[] }

/** The bracketed handles a claim names, bare. */
export const claimHandles = (claim: string): string[] => [...claim.matchAll(/\[([^\]\s]+)\]/g)].map((match) => match[1])

/**
 * The criteria read (CR-1): the reply's last JSON object's `criteria`, a list of non-empty strings (empty where the action changes nothing);
 * or every problem, refusing the slot (so the loop below it never runs on a misread). A bracketed handle the scene and the actor don't have
 * is a thing named in words, not a misread (TC-5, run 24's `[spoon1]`): the claim stands, and its handles are the known ones alone.
 */
export const readPersistCriteriaReply = (reply: string, scene: PersistScene, actorName: string): { value: PersistCriteria } | { problems: string[] } => {
    const read = replyJsonObject(reply)
    if ('malformed' in read) {
        return { problems: [`criteria: ${read.malformed}`] }
    }
    const criteria = read.object.criteria
    if (!Array.isArray(criteria) || criteria.some((claim) => typeof claim !== 'string' || claim.trim() === '')) {
        return { problems: ['criteria: not a list of claims'] }
    }
    const claims = (criteria as string[]).map((claim) => claim.trim())
    const known = new Set([...scene.handles.map(({ handle }) => handle), actorHandleFor(scene.handles, actorName)])
    const handles = [...new Set(claims.flatMap(claimHandles))].filter((handle) => known.has(handle))
    return { value: { claims, handles } }
}

/** The criteria's reader. */
export const readPersistCriteria = codeNode({
    version: 3,
    run: ({ criteria, scene, actorName }: { criteria: OutputOf<typeof persistCriteriaNode>; scene: PersistScene; actorName: string }) => (
        readPersistCriteriaReply(criteria.reply, scene, actorName)
    ),
})

/** The claims as the loop is shown them, under their heading, one a line; none, that nothing changes. */
export const claimsText = (claims: readonly string[]): string => (
    claims.length === 0 ? 'What the action leaves true: nothing changes.' : `What the action leaves true:\n${claims.map((claim) => `- ${claim}`).join('\n')}`
)

/** The claims as the evaluation is shown them, numbered, so its statuses answer by number; none, that nothing changes. */
export const numberedClaimsText = (claims: readonly string[]): string => (
    claims.length === 0 ? 'What the action leaves true: nothing changes.' : `What the action leaves true:\n${claims.map((claim, index) => `${index + 1}. ${claim}`).join('\n')}`
)

export type TryToPersistCriteriaInputs = TryToPersistInputs & { criteria: PersistCriteria }

/**
 * The loop under the criteria (CR-2): the study node's tools and starting state (a draft's `studyTools: 'changePositions'`,
 * `studyScene: 'executor'`, `studyActor` and `studyEnd: 'evaluate'`), with the criteria shown before the instruction and their handles on
 * the state, so `changePositions` refuses a change to a thing they don't name (CR-3).
 */
/** The loop's prompt with the claims shown before its instruction. */
const criteriaLoopRender = (inputs: TryToPersistCriteriaInputs, config: TryToPersistStudyConfig): string => {
    const sceneText = studySceneText(config.studyScene ?? 'executor', config.studyRenderTemplates, actorOf(config, inputs))(inputs.scene.scene)
    const instruction = `${claimsText(inputs.criteria.claims)}\n\n${(config.wording ?? DEFAULT_PERSIST_WORDING).instruction}`
    return tryToPersistPrompt(sceneText, inputs.actorName, inputs.command, instruction)
}

export const tryToPersistCriteriaNode = toolLoopNode({
    config: tryToPersistStudyNode.config as TryToPersistStudyConfig,
    render: criteriaLoopRender,
    tools: {
        ...tryToPersistStudyNode.tools,
        // One past the study node's: the guard's answers differ from run 23's (an absent thing goes to the handler), and only this node's
        // state names criteria, so only its hashes move.
        version: tryToPersistStudyNode.tools.version + 1,
        initial: (inputs: TryToPersistCriteriaInputs, config: TryToPersistStudyConfig): PersistToolsState => (
            { ...tryToPersistStudyNode.tools.initial(inputs, config), criteriaHandles: inputs.criteria.handles } as ChangePositionsState
        ),
        tools: studyToolsFor,
    },
})

/** The reminder for a turn ended with neither terminal call (TC-3). */
export const PRIMED_REMINDER = 'End with `finish` or `cannotRecord`.'

/**
 * The loop primed with the criteria (TC-1 to TC-4; thingOnAThing plan, "Design: tool ends with criteria"): the study node as a draft
 * configures it, run 14's `changePositions2` being the base (its tools end the command, `finish` with its double entry and `cannotRecord`),
 * with the claims shown before the instruction. No guard: the state names no criteria. A turn ended with no terminal call is reminded
 * once (`PRIMED_REMINDER`), then read as the reader reads any loop with no end. Its tools' version is the study node's plus two, past the
 * criteria loop's, for the reminder.
 */
export const tryToPersistPrimedNode = toolLoopNode({
    config: tryToPersistStudyNode.config as TryToPersistStudyConfig,
    render: criteriaLoopRender,
    tools: {
        ...tryToPersistStudyNode.tools,
        version: tryToPersistStudyNode.tools.version + 2,
        initial: (inputs: TryToPersistCriteriaInputs, config: TryToPersistStudyConfig): PersistToolsState => tryToPersistStudyNode.tools.initial(inputs, config),
        tools: studyToolsFor,
        remind: (state: PersistToolsState) => (state.end === undefined ? PRIMED_REMINDER : undefined),
    },
})
