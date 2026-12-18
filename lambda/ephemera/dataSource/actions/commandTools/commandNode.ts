//
// The command node: a tool-loop prompt node that carries out a player's command with the command tools, and its reader. The node shows the
// scene in the explicit render, says who "you" is, gives the command and the instruction, and starts the tools from the scene's world and
// handles. Its output is the moves and how the command ended (`PromptTools.result`), never the whole state, which carries the world. The
// reader turns that, and how the loop stopped, into what the command came to: an act, a refusal to record, or a loop that never ended.
//
import { codeNode, toolLoopNode, type OutputOf, type ToolLoopStopKind } from '../../../llm/graph'
import type { SceneWorld } from '../../positions/ludicCache/sceneWorld'
import type { SceneHandleTable, SceneModel } from '../../positions/ludicCache/sceneModel'
import type { ProposedMove } from '../../positions/manipulation/proposedMoves'
import { commandTools, type CommandEnd, type CommandToolsState } from './commandTools'
import { explicitSceneText, sceneOf } from './sceneAfter'

/** A scene as the command node takes it: the world it folds from, the scene folded, and its handles, which the tools keep. */
export type CommandScene = { world: SceneWorld; scene: SceneModel; handles: SceneHandleTable }

/** The world folded into the scene the node shows and the handles its tools start from. */
export const commandSceneOf = async (world: SceneWorld): Promise<CommandScene> => {
    const { scene, handles } = await sceneOf(world)
    return { world, scene, handles }
}

export type CommandInputs = {
    scene: CommandScene
    /** The actor's name, which the scene does not give (it says "you"): the narration line names the actor by it. */
    actorName: string
    command: string
}

export const COMMAND_INSTRUCTION = 'Carry out the player\'s command with the tools. When the moves are made, call `finish` with one sentence saying what happened. If the tools cannot carry it out, call `cannotRecord` with the reason.'

/** The prompt: the scene, who "you" is, the command, the instruction. Nothing on how to format a call (Nova's tool-use guidance). */
export const commandPrompt = (sceneText: string, actorName: string, command: string): string => [
    sceneText,
    `In the scene, "you" is ${actorName}, the player's character.`,
    `The player's command: ${command}`,
    COMMAND_INSTRUCTION,
].join('\n\n')

/** What the node outputs of its tools' end state: the moves accepted, and how the command ended, where it did. */
export type CommandResult = { moves: ProposedMove[]; end?: CommandEnd }

const commandResult = ({ moves, end }: CommandToolsState): CommandResult => ({ moves, ...(end !== undefined ? { end } : {}) })

/** Micro, greedy decoding, the probe's token cap, and six rounds: stage 1's five, and the finishing call. */
export const commandNode = toolLoopNode({
    config: { model: 'NovaMicro' as const, temperature: 0, topK: 1, maxTokens: 1024, maxRounds: 6 },
    render: ({ scene, actorName, command }: CommandInputs) => commandPrompt(explicitSceneText(scene.scene), actorName, command),
    tools: {
        version: 1,
        initial: ({ scene }: CommandInputs): CommandToolsState => ({ world: scene.world, handles: scene.handles, moves: [] }),
        tools: commandTools,
        result: commandResult,
    },
})

/**
 * What a command came to. `act`: it finished, with its moves (none, where the command was already so) and its line. `cannotRecord`: the
 * model said the tools cannot carry it out; any moves it made are dropped. `unfinished`: the loop stopped without either.
 */
export type CommandReading =
    | { kind: 'act'; moves: ProposedMove[]; narration: string }
    | { kind: 'cannotRecord'; reason: string }
    | { kind: 'unfinished'; stop: ToolLoopStopKind }

export const readCommandResult = ({ moves, end }: CommandResult, stop: ToolLoopStopKind): CommandReading => {
    if (end === undefined) {
        return { kind: 'unfinished', stop }
    }
    return 'narration' in end ? { kind: 'act', moves, narration: end.narration } : { kind: 'cannotRecord', reason: end.cannotRecord }
}

/** The reader: the command node's output, read. */
export const readCommand = codeNode({
    version: 1,
    run: ({ attempt }: { attempt: OutputOf<typeof commandNode> }) => ({ value: readCommandResult(attempt.result, attempt.stop) }),
})
