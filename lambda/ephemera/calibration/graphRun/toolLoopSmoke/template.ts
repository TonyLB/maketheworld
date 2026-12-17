//
// The tool-loop smoke template (the tool-loop plan's Slice 3, calibration/graphHarness/AGENT.md, "Studies"): the tool-loop probe's case
// run as a graph, so a tool-loop node is run on EphemeraCalibrationFunction before anything relies on it. The scene is built in code from
// the fixture and passed on whole; the prompt node renders it into the probe's prompt and takes it as its tools' starting state, as the
// real node will, beside the case's refusals and the moves the probe's stub `move` tool accepted; a reader gives the moves and how the loop
// stopped. The trace rides on the slot's outcome in the response and is never recorded.
//
import { viewedSceneModel } from '../../../dataSource/actions/sceneProse/viewedSceneModel'
import { buildSceneFixture, sceneFixture } from '../../../dataSource/positions/ludicCache/sceneFixtures'
import type { SceneModel } from '../../../dataSource/positions/ludicCache/sceneModel'
import { codeNode, defineTemplate, toolLoopNode, type ToolLoopOutput } from '../../../llm/graph'
import type { LoopTool } from '../../../llm/toolLoop'
import { explicitScene } from '../../pieceProbe/sceneRenders'
import { toolLoopPrompt } from '../../toolLoopProbe/handleToolLoopProbe'
import { bareHandle, moveToolSpec, stubMoveTool, type StubRefusal } from '../../toolLoopProbe/stubMoveTool'

/** A case as the corpus holds it: the player's command, and the moves the stub refuses for it. */
export type ToolLoopSmokeCase = { command: string; refusals: StubRefusal[] }

export type ToolLoopSmokeRoles = { fixture: string; case: ToolLoopSmokeCase }

/** A move the stub accepted, its handles bare. */
export type SmokeMove = { thing: string; to: string }

/** The tools' state: what the stub checks a move against (the scene, whose things' handles it knows; the case's refusals), and the moves it accepted, in order. */
export type SmokeState = { scene: SceneModel; refusals: readonly StubRefusal[]; moves: SmokeMove[] }

/** The probe's stub, reading the scene's handles and the refusals from its state and adding each move it accepts. */
export const movesTool: LoopTool<SmokeState> = {
    spec: moveToolSpec,
    handle: async (state, input) => {
        const step = await stubMoveTool(Object.keys(state.scene.things), state.refusals).handle(undefined, input)
        return 'error' in step
            ? step
            : { ...step, state: { ...state, moves: [...state.moves, { thing: bareHandle(String(input.thing)), to: bareHandle(String(input.to)) }] } }
    },
}

/** The fixture's scene, built and passed on whole: what the prompt renders and the tools start from. */
const scene = codeNode({
    version: 1,
    run: async ({ fixture: name }: { fixture: string }) => {
        const fixture = sceneFixture(name)
        return { value: (await buildSceneFixture(fixture)).scene({ exits: fixture.exits }).scene as SceneModel }
    },
})

/** The probe's defaults: Micro, greedy decoding, five rounds, the probe's token cap. */
const moves = toolLoopNode({
    config: { model: 'NovaMicro' as const, temperature: 0, topK: 1, maxTokens: 1024, maxRounds: 5 },
    render: ({ scene: shown, case: played }: { scene: SceneModel; case: ToolLoopSmokeCase }) => toolLoopPrompt(explicitScene(viewedSceneModel(shown)), played.command),
    tools: {
        version: 1,
        initial: ({ scene: shown, case: played }: { scene: SceneModel; case: ToolLoopSmokeCase }): SmokeState => ({ scene: shown, refusals: played.refusals, moves: [] }),
        tools: [movesTool],
    },
})

/** The moves made, as `thing→to`, and how the loop stopped. */
const readMoves = codeNode({
    version: 1,
    run: ({ payload }: { payload: ToolLoopOutput<undefined, SmokeState> }) => ({
        value: { moves: payload.endState.moves.map(({ thing, to }) => `${thing}→${to}`), stop: payload.stop, rounds: payload.rounds },
    }),
})

export const toolLoopSmokeTemplate = defineTemplate<ToolLoopSmokeRoles>()({
    scene: { node: scene, inputs: { fixture: { root: 'fixture' } } },
    moves: { node: moves, inputs: { scene: { node: 'scene' }, case: { root: 'case' } } },
    readMoves: { node: readMoves, inputs: { payload: { node: 'moves' } } },
})
