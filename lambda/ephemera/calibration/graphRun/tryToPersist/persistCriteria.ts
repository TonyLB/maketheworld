//
// The criteria first (the user, 2026-12-21 and 2026-12-22; thingOnAThing plan, "Design: the criteria first" and "Design: tool ends with
// criteria"): one small call states what the action must leave true, as claims about the world after it in the fiction's terms, things
// named by handle (`persistCriteria`); the loop is shown them before its instruction and makes them true by legal moves, ending with its
// own tools (`tryToPersistPrimedNode`). Not a predicted scene (the user's correction): the handlers reach the render, and can't
// misrepresent it.
//
// Study code until a pipeline using it is kept as a production candidate.
//
import type { ActionPlanData } from '../../../dataSource/actions/actionPlan/actionPlan'
import { persistPlanText, tryToPersistPrompt, type PersistScene, type TryToPersistInputs } from '../../../dataSource/actions/tryToPersist/tryToPersistNode'
import { DEFAULT_PERSIST_WORDING } from '../../../dataSource/actions/tryToPersist/persistWording'
import type { PersistToolsState } from '../../../dataSource/actions/tryToPersist/persistTools'
import { codeNode, promptNode, toolLoopNode, type OutputOf, type PromptConfigBase } from '../../../llm/graph'
import { replyJsonObject } from '../../../llm/stageContract'
import {
    actorHandleFor, actorOf, studySceneText, studyToolsFor, tryToPersistStudyNode, type TryToPersistStudyConfig,
} from './studyNode'
import {
    checklistStart, criteriaStateDone, criteriaStateRank, criteriaStateReminder, criteriaStateToolsFor,
} from './criteriaStateTools'

/** An instruction-only prompt's whole wording, as a draft gives it. */
export type InstructionWording = { instruction: string }

export const isInstructionWording = (value: unknown): value is InstructionWording => (
    typeof value === 'object' && value !== null && !Array.isArray(value)
    && Object.keys(value).length === 1 && typeof (value as { instruction?: unknown }).instruction === 'string'
)

/**
 * The built-in wording (CR-1, as the user reframed it after runs 22 and 23): what must be so once the action is done for it to be done as
 * the command says, a requirement already met included, each a claim by its result; things in the scene by handle and a thing the action
 * brings into being in words; describe-then-fenced-JSON, an empty list where the command needs nothing.
 */
export const DEFAULT_PERSIST_CRITERIA_WORDING: InstructionWording = {
    instruction: 'What must be so once the action is done, for it to be done as the command says? List each as a short claim: where a thing ends up, what a thing becomes, or a thing the action brings into being. Name things in the scene before by their handles, such as [cup1]; a thing the action brings into being, such as the pieces of a broken cup, has no handle yet, so name it in words.'
        + '\n\nFirst say in a sentence or two what the action needs. Then end your reply with one fenced JSON block and nothing after it, such as, for "Ada hangs the lantern on the hook and lights it":'
        + '\n\n```json\n{"criteria": ["[lantern1] is on [hook1].", "[lantern1] is lit."]}\n```'
        + '\n\nor, where the action needs nothing:'
        + '\n\n```json\n{"criteria": []}\n```',
}

/** Its configuration: Micro at temperature 0, and a `wording` replacing the built-in one (a draft). */
export type PersistCriteriaConfig = PromptConfigBase & { wording?: InstructionWording }

export type PersistCriteriaInputs = { scene: PersistScene; actorName: string; plan: ActionPlanData }

/**
 * The prompt: the scene before in the executor render (the actor by handle), labelled so, who "you" is, the plan as the loop is shown it
 * (`persistPlanText`, under `The plan:`; persistPlanInput PI-6), the instruction.
 */
export const persistCriteriaRender = ({ scene, actorName, plan }: PersistCriteriaInputs, config: PersistCriteriaConfig): string => {
    const handle = actorHandleFor(scene.handles, actorName)
    return [
        `The scene before the action:\n\n${studySceneText('executor', undefined, { handle, name: actorName })(scene.scene)}`,
        `In the scene, "you" is ${actorName}, the player's character, [${handle}].`,
        `The plan:\n${persistPlanText(plan)}`,
        (config.wording ?? DEFAULT_PERSIST_CRITERIA_WORDING).instruction,
    ].join('\n\n')
}

export const persistCriteriaNode = promptNode({
    config: { model: 'NovaMicro', temperature: 0, maxTokens: 1024 } as PersistCriteriaConfig,
    render: persistCriteriaRender,
})

/**
 * One criterion: its claim, and its name where the criteria call gave one (criteriaState plan, CS-3: names are the call's, so later tools
 * can refer to a criterion). A reply under the built-in wording names none; a named reply names every one.
 */
export type Criterion = { claim: string; name?: string }

/** A criterion known by name: what a loop that refers to criteria by name requires. */
export type NamedCriterion = Criterion & { name: string }

/** The criteria as read: each criterion, and the handles the claims name (bare) that the scene or the actor has. */
export type PersistCriteria<C extends Criterion = Criterion> = { criteria: C[]; handles: string[] }

/** Whether every criterion has a name (an empty list does, trivially). */
export const isNamed = (criteria: PersistCriteria): criteria is PersistCriteria<NamedCriterion> => (
    criteria.criteria.every(({ name }) => name !== undefined)
)

/** The bracketed handles a claim names, bare. */
export const claimHandles = (claim: string): string[] => [...claim.matchAll(/\[([^\]\s]+)\]/g)].map((match) => match[1])

const isNonEmptyString = (value: unknown): value is string => typeof value === 'string' && value.trim() !== ''

/**
 * The reply's `criteria` as criteria: a list of claims (the built-in wording's), each unnamed, or a list of `{ claim, name }` (a named
 * wording's), each named; or the problem. A mix of the two, an entry missing either field or with one empty, and two claims sharing a
 * name are misreads.
 */
const criteriaOf = (given: unknown): Criterion[] | { problem: string } => {
    if (!Array.isArray(given)) {
        return { problem: 'not a list of claims' }
    }
    if (given.every(isNonEmptyString)) {
        return given.map((claim) => ({ claim: claim.trim() }))
    }
    const named = given.every((entry) => (
        typeof entry === 'object' && entry !== null && !Array.isArray(entry)
        && isNonEmptyString((entry as Record<string, unknown>).claim) && isNonEmptyString((entry as Record<string, unknown>).name)
    ))
    if (!named) {
        return { problem: 'not a list of claims, or of claims each with a name' }
    }
    const criteria = (given as { claim: string; name: string }[]).map(({ claim, name }) => ({ claim: claim.trim(), name: name.trim() }))
    const names = criteria.map(({ name }) => name)
    const twice = names.find((name, index) => names.indexOf(name) !== index)
    return twice === undefined ? criteria : { problem: `two claims are named ${twice}` }
}

/**
 * The criteria read (CR-1): the reply's last JSON object's `criteria` (`criteriaOf`; empty where the action changes nothing); or every
 * problem, refusing the slot (so the loop below it never runs on a misread). A bracketed handle the scene and the actor don't have is a
 * thing named in words, not a misread (TC-5, run 24's `[spoon1]`): the claim stands, and its handles are the known ones alone.
 */
export const readPersistCriteriaReply = (reply: string, scene: PersistScene, actorName: string): { value: PersistCriteria } | { problems: string[] } => {
    const read = replyJsonObject(reply)
    if ('malformed' in read) {
        return { problems: [`criteria: ${read.malformed}`] }
    }
    const criteria = criteriaOf(read.object.criteria)
    if ('problem' in criteria) {
        return { problems: [`criteria: ${criteria.problem}`] }
    }
    const known = new Set([...scene.handles.map(({ handle }) => handle), actorHandleFor(scene.handles, actorName)])
    const handles = [...new Set(criteria.flatMap(({ claim }) => claimHandles(claim)))].filter((handle) => known.has(handle))
    return { value: { criteria, handles } }
}

/** The criteria's reader. */
export const readPersistCriteria = codeNode({
    version: 4,
    run: ({ criteria, scene, actorName }: { criteria: OutputOf<typeof persistCriteriaNode>; scene: PersistScene; actorName: string }) => (
        readPersistCriteriaReply(criteria.reply, scene, actorName)
    ),
})

/**
 * The claims as the loop is shown them, under their heading, one a line, each after its name where it has one; none, that nothing
 * changes. Unnamed, the lines are as they were before names, so a loop shown them renders as it did.
 */
export const claimsText = (criteria: readonly Criterion[]): string => (
    criteria.length === 0
        ? 'What the action leaves true: nothing changes.'
        : `What the action leaves true:\n${criteria.map(({ claim, name }) => `- ${name === undefined ? '' : `${name}: `}${claim}`).join('\n')}`
)

export type TryToPersistCriteriaInputs = TryToPersistInputs & { criteria: PersistCriteria }

/** The loop's prompt with the claims shown before its instruction. */
const criteriaLoopRender = (inputs: TryToPersistCriteriaInputs, config: TryToPersistStudyConfig): string => {
    const sceneText = studySceneText(config.studyScene ?? 'executor', config.studyRenderTemplates, actorOf(config, inputs))(inputs.scene.scene)
    const instruction = `${claimsText(inputs.criteria.criteria)}\n\n${(config.wording ?? DEFAULT_PERSIST_WORDING).instruction}`
    return tryToPersistPrompt(sceneText, inputs.actorName, inputs.plan, instruction)
}

/** The reminder for a turn ended with neither terminal call (TC-3). */
export const PRIMED_REMINDER = 'End with `finish` or `cannotRecord`.'

/**
 * The loop primed with the criteria (TC-1 to TC-4; thingOnAThing plan, "Design: tool ends with criteria"): the study node as a draft
 * configures it, run 14's `changePositions2` being the base (its tools end the command, `finish` with its double entry and `cannotRecord`),
 * with the claims shown before the instruction. No guard: the state names no criteria. A turn ended with no terminal call is reminded
 * once (`PRIMED_REMINDER`), then read as the reader reads any loop with no end.
 *
 * Under `"studyTools": "criteriaState"` (the criteriaState plan) the loop keeps the claims as a checklist in its state, which needs them
 * named: its tools are `criteriaStateToolsFor`'s, its reminder names what the checklist still needs, its round runs the scene's calls
 * first (`rank`), and code stops it once the command has ended (`done`). Under every other configuration its starting state, tools,
 * reminder and round are as they were, and `rank` and `done` change nothing (no call has their names; no state has a checklist).
 *
 * Its tools' version is 3, written out (the actionPlanClasses plan, AC-7; it was the study node's plus two, one for a guarded criteria
 * loop's, since deleted), and stays so, for the recorded entries and the keep: the criteriaState set changes nothing a recorded
 * configuration renders or answers.
 */
export const tryToPersistPrimedNode = toolLoopNode({
    config: tryToPersistStudyNode.config as TryToPersistStudyConfig,
    render: criteriaLoopRender,
    tools: {
        ...tryToPersistStudyNode.tools,
        version: 3,
        initial: (inputs: TryToPersistCriteriaInputs, config: TryToPersistStudyConfig): PersistToolsState => {
            const start = tryToPersistStudyNode.tools.initial(inputs, config)
            if (config.studyTools !== 'criteriaState') {
                return start
            }
            const { criteria } = inputs
            if (!isNamed(criteria)) {
                throw new Error('criteriaState needs named criteria (c29\'s shape, { claim, name })')
            }
            return { ...start, ...checklistStart(criteria.criteria) } as PersistToolsState
        },
        tools: (config: TryToPersistStudyConfig) => {
            if (config.studyTools === 'planChecklist') {
                throw new Error('persistCriteria: planChecklist runs on the plan-checklist template only (tryToPersistPlanChecklist), not the primed one')
            }
            if (config.studyTools === 'pairedMoves') {
                throw new Error('persistCriteria: pairedMoves runs on the paired-moves template only (tryToPersistPairedMoves), not the primed one')
            }
            return config.studyTools === 'criteriaState' ? criteriaStateToolsFor(config) : studyToolsFor(config)
        },
        remind: (state: PersistToolsState) => ('checklist' in state ? criteriaStateReminder(state) : state.end === undefined ? PRIMED_REMINDER : undefined),
        rank: criteriaStateRank,
        done: criteriaStateDone,
    },
})
