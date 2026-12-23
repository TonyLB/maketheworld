//
// The try-to-persist node: a tool-loop prompt node that carries out a player's command with the persist tools, and its reader. The node shows the
// scene in the explicit render, says who "you" is, gives the action plan (persist's view, rendered bare) and the instruction, and starts the
// tools from the scene's world and handles. Its output is the moves and how the command ended (`PromptTools.result`), never the whole state, which carries the world. The
// reader turns that, and how the loop stopped, into what the command came to: an act, a refusal to record, or a loop that never ended.
//
// The folder's naming rule and what the executor may refuse are in AGENT.md beside this file. Nothing here writes: every attempt is a dry
// run, and the commit is the caller's, after lowering.
//
import { codeNode, toolLoopNode, type OutputOf, type ToolLoopConfig, type ToolLoopStopKind } from '../../../llm/graph'
import type { ActorLudicCache } from '../../positions/ludicCache/actorCache'
import type { SceneExit, SceneHandleTable, SceneModel } from '../../positions/ludicCache/sceneModel'
import type { ProposedMove } from '../../positions/manipulation/proposedMoves'
import { renderPlanForGenerator, viewPlan, type ActionPlan, type PlanRenderOptions, type PlanView } from '../actionPlan/actionPlan'
import { persistToolsFor, type PersistEnd, type PersistToolsState } from './persistTools'
import { DEFAULT_PERSIST_WORDING, type PersistWording } from './persistWording'
import type { PersistWorld } from './persistWorld'
import { explicitSceneText, sceneOf } from './sceneAfter'

/** A scene as the try-to-persist node takes it: the world it folds from, the scene folded, and its handles, which the tools keep. */
export type PersistScene = { world: PersistWorld; scene: SceneModel; handles: SceneHandleTable }

/** The world folded into the scene the node shows and the handles its tools start from. */
export const persistSceneOf = async (world: PersistWorld): Promise<PersistScene> => {
    const { scene, handles } = await sceneOf(world)
    return { world, scene, handles }
}

/**
 * The scene from the command's own actor cache (the room's stored row and the actor's fold, as the handler read it), with a stored world
 * for the tools to read on from. The same scene `persistSceneOf` folds for that world, without reading the cache again.
 */
export const persistSceneFromCache = (actorCache: Pick<ActorLudicCache, 'roomId' | 'actorId' | 'scene'>, exits?: SceneExit[]): PersistScene => {
    const world: PersistWorld = { roomId: actorCache.roomId, actorId: actorCache.actorId, ...(exits !== undefined ? { exits } : {}) }
    const { scene, handles } = actorCache.scene({ exits })
    return { world, scene, handles }
}

export type TryToPersistInputs = {
    scene: PersistScene
    /** The actor's name, which the scene does not give (it says "you"): the narration line names the actor by it. */
    actorName: string
    /**
     * The action to record (persistPlanInput, the user, 2026-12-22): in production triage's grounding's plan, the player's step restated by
     * handle with the player's words its intent; later a deferred judgment's expanded plan. Its paths and standing stay as data for code.
     */
    plan: ActionPlan
}

export const TRY_TO_PERSIST_INSTRUCTION = DEFAULT_PERSIST_WORDING.instruction

/**
 * Persist's view (calibration AGENT.md, "Piece views"; PI-1, the user, 2026-12-22): every kind at `all` but `rule`, since a judged plan
 * reaching persist doesn't need a verdict on the method. Never `authoritative`: every grounded step is unchecked, and would be filtered out.
 */
export const PERSIST_PLAN_VIEW: PlanView = { reads: { step: 'all', intent: 'all', consequence: 'all', possibility: 'all', concern: 'all', improvise: 'all' } }

/** A study's marks on persist's render (`PlanRenderOptions`): short labels by path, and steps with sub-steps as headings. */
export type PersistPlanMarks = Pick<PlanRenderOptions, 'entryLabels' | 'expandedSteps'>

/**
 * The plan as persist's prompts show it: its view, rendered bare (PI-1): no paths, standing tags or `already answers`, and no intent
 * restating its step. Persist records the action as handed to it; what may reach it is upstream's call. A study's `marks` show a short
 * label after a step's or consequence's kind (`entryLabels`) and a step with sub-steps as a heading (`expandedSteps`); without them the
 * render is unchanged.
 */
export const persistPlanText = (plan: ActionPlan, marks: PersistPlanMarks = {}): string =>
    renderPlanForGenerator(viewPlan(plan, PERSIST_PLAN_VIEW), { restatedIntents: 'omitted', bookkeeping: 'omitted', ...marks })

/**
 * The prompt: the scene, who "you" is, the plan (PI-2, triage's label), the instruction. Nothing on how to format a call (Nova's tool-use
 * guidance). `marks` as `persistPlanText` takes them.
 */
export const tryToPersistPrompt = (
    sceneText: string, actorName: string, plan: ActionPlan, instruction: string = TRY_TO_PERSIST_INSTRUCTION, marks: PersistPlanMarks = {},
): string => [
    sceneText,
    `In the scene, "you" is ${actorName}, the player's character.`,
    `The plan:\n${persistPlanText(plan, marks)}`,
    instruction,
].join('\n\n')

/**
 * The node's configuration: the model settings, and a `wording` that replaces the built-in one (a draft, on the harness). The built-in
 * configuration has none, so production runs `DEFAULT_PERSIST_WORDING`.
 */
export type TryToPersistConfig = ToolLoopConfig & { wording?: PersistWording }

const wordingOf = (config: TryToPersistConfig): PersistWording => config.wording ?? DEFAULT_PERSIST_WORDING

/** What the node outputs of its tools' end state: the moves accepted, and how the command ended, where it did. */
export type PersistResult = { moves: ProposedMove[]; end?: PersistEnd }

const persistResult = ({ moves, end }: PersistToolsState): PersistResult => ({ moves, ...(end !== undefined ? { end } : {}) })

/** Micro, greedy decoding, the probe's token cap, and six rounds: stage 1's five, and the finishing call; its wording from its configuration. */
export const tryToPersistNode = toolLoopNode({
    config: { model: 'NovaMicro', temperature: 0, topK: 1, maxTokens: 1024, maxRounds: 6 } as TryToPersistConfig,
    render: ({ scene, actorName, plan }: TryToPersistInputs, config: TryToPersistConfig) =>
        tryToPersistPrompt(explicitSceneText(scene.scene), actorName, plan, wordingOf(config).instruction),
    tools: {
        version: 1,
        initial: ({ scene }: TryToPersistInputs): PersistToolsState => ({ world: scene.world, handles: scene.handles, moves: [] }),
        tools: (config: TryToPersistConfig) => persistToolsFor(wordingOf(config)),
        result: persistResult,
    },
})

/**
 * What a command came to. `act`: it finished, with its moves (none, where the command was already so) and its line. `cannotRecord`: the
 * model said the tools cannot carry it out; any moves it made are dropped. `unfinished`: the loop stopped without either.
 */
export type PersistReading =
    | { kind: 'act'; moves: ProposedMove[]; narration: string }
    | { kind: 'cannotRecord'; reason: string }
    | { kind: 'unfinished'; stop: ToolLoopStopKind }

export const readPersistResult = ({ moves, end }: PersistResult, stop: ToolLoopStopKind): PersistReading => {
    if (end === undefined) {
        return { kind: 'unfinished', stop }
    }
    return 'narration' in end ? { kind: 'act', moves, narration: end.narration } : { kind: 'cannotRecord', reason: end.cannotRecord }
}

/** The reader: the try-to-persist node's output, read. */
export const readPersist = codeNode({
    version: 1,
    run: ({ attempt }: { attempt: OutputOf<typeof tryToPersistNode> }) => ({ value: readPersistResult(attempt.result, attempt.stop) }),
})
