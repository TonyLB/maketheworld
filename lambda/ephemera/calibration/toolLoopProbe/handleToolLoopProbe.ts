//
// The tool-loop probe's event (calibration/AGENT.md, "Tool-loop probe"): whether Nova Micro can use tools at all. Each case's command is put to the
// model over `teaTable`'s scene, with the stub `move` tool, through the tool loop (`llm/toolLoop.ts`), `repeats` times; each run is graded
// by code (`toolLoopGrade.ts`) and the batch against the bar. Every refusal happens before the first call. Read-only: Bedrock alone.
//
import type { Message } from '@aws-sdk/client-bedrock-runtime'
import { bedrockToolLoopRound } from '../../llm/bedrockToolLoopRound'
import { isNovaModel, novaModelToBedrockModelId, type NovaModel } from '../../llm/novaModel'
import { runToolLoop, type ToolLoopRound } from '../../llm/toolLoop'
import { renderScene } from '../../dataSource/actions/sceneProse'
import { viewedSceneModel } from '../../dataSource/actions/sceneProse/viewedSceneModel'
import { buildSceneFixture, sceneFixture } from '../../dataSource/positions/ludicCache/sceneFixtures'
import { calibrationJsonResponse } from '../calibrationResponse'
import { explicitScene } from '../../dataSource/actions/sceneProse/sceneView'
import { textHash } from '../textHash'
import { moveToolSpec, stubMoveTool } from './stubMoveTool'
import { barOf, gradeRun, type RunGrade } from './toolLoopGrade'
import { TOOL_LOOP_FIXTURE, toolLoopCases, type ToolLoopCase } from './toolLoopCases'

export type ToolLoopProbeEvent = {
    type: 'ToolLoopProbe'
    /** Case IDs; all of them by default. */
    cases?: unknown
    /** Default 3. */
    repeats?: unknown
    /** Default `NovaMicro`. */
    model?: unknown
    /** The most rounds a run makes; default 5. */
    maxRounds?: unknown
    /** Default 0, with `topK` 1: Nova's greedy decoding for tool use. */
    temperature?: unknown
    topK?: unknown
    /** The scene's render: `explicit` (default) or `D`, the compact tree. */
    scene?: unknown
}

export type ToolLoopProbeDeps = { round?: ToolLoopRound; cases?: Record<string, ToolLoopCase> }

export const TOOL_LOOP_SCENES = ['explicit', 'D'] as const
export type ToolLoopScene = (typeof TOOL_LOOP_SCENES)[number]

/** Each round waits at most this long; a run's rounds go one after another, and runs go side by side, inside the Lambda's 120 s. */
export const TOOL_LOOP_ROUND_TIMEOUT_MS = 15_000
export const TOOL_LOOP_MAX_TOKENS = 1024
const MAX_ROUNDS_CAP = 5
/** A batch's cap on runs, all made concurrently. */
export const TOOL_LOOP_RUN_CAP = 30

export type PreparedToolLoopProbe = {
    cases: string[]; repeats: number; model: NovaModel; maxRounds: number; temperature: number; topK: number; scene: ToolLoopScene
}

const isStrings = (value: unknown): value is string[] => Array.isArray(value) && value.every((entry) => typeof entry === 'string')

/** What a payload runs, or a refusal. Makes no call. */
export const prepareToolLoopProbe = (event: ToolLoopProbeEvent, deps: ToolLoopProbeDeps = {}): PreparedToolLoopProbe | string => {
    const caseIds = Object.keys(deps.cases ?? toolLoopCases)
    const { cases = caseIds, repeats = 3, model = 'NovaMicro', maxRounds = MAX_ROUNDS_CAP, temperature = 0, topK = 1, scene = 'explicit' } = event
    if (!isStrings(cases) || cases.length === 0 || !cases.every((id) => caseIds.includes(id))) {
        return `cases must be a non-empty list of case IDs: ${caseIds.join(', ')}`
    }
    if (typeof repeats !== 'number' || !Number.isInteger(repeats) || repeats < 1) {
        return 'repeats must be an integer of at least 1'
    }
    if (!isNovaModel(model)) {
        return 'model must be a NovaModel (NovaMicro or Nova2Lite)'
    }
    if (typeof maxRounds !== 'number' || !Number.isInteger(maxRounds) || maxRounds < 1 || maxRounds > MAX_ROUNDS_CAP) {
        return `maxRounds must be an integer from 1 to ${MAX_ROUNDS_CAP}, so a run fits the Lambda's timeout`
    }
    if (typeof temperature !== 'number' || temperature < 0 || temperature > 1) {
        return 'temperature must be a number from 0 to 1'
    }
    if (typeof topK !== 'number' || !Number.isInteger(topK) || topK < 1) {
        return 'topK must be an integer of at least 1'
    }
    if (!(TOOL_LOOP_SCENES as readonly unknown[]).includes(scene)) {
        return `scene must be one of: ${TOOL_LOOP_SCENES.join(', ')}`
    }
    const unique = [...new Set(cases)]
    const runs = unique.length * repeats
    return runs > TOOL_LOOP_RUN_CAP
        ? `${unique.length} cases x ${repeats} repeats = ${runs} runs, over the cap of ${TOOL_LOOP_RUN_CAP}; trim cases or repeats`
        : { cases: unique, repeats, model, maxRounds, temperature, topK, scene: scene as ToolLoopScene }
}

const INSTRUCTION = 'Carry out the command in the scene with the tools you have. When it is done, or cannot be done, say so in one sentence.'

/** A case's prompt: the scene, the player's command, and what to do with it. Nothing about how to call a tool (Nova's guidance). */
export const toolLoopPrompt = (sceneText: string, command: string): string => `${sceneText}\n\nThe player's command: ${command}\n\n${INSTRUCTION}`

/** The fixture's scene in the asked render, and its handles, bare. */
export const toolLoopScene = async (scene: ToolLoopScene): Promise<{ text: string; handles: string[] }> => {
    const fixture = sceneFixture(TOOL_LOOP_FIXTURE)
    const built = (await buildSceneFixture(fixture)).scene({ exits: fixture.exits })
    return {
        text: scene === 'D' ? renderScene(built.scene, 'D') : explicitScene(viewedSceneModel(built.scene)),
        handles: built.handles.map(({ handle }) => handle),
    }
}

type Run = { case: string; repeat: number; text: string; grade: RunGrade; stop: unknown; trace: unknown }

export async function handleToolLoopProbe(event: ToolLoopProbeEvent, deps: ToolLoopProbeDeps = {}) {
    const prepared = prepareToolLoopProbe(event, deps)
    if (typeof prepared === 'string') {
        return calibrationJsonResponse(400, { error: prepared })
    }
    const { cases, repeats, model, maxRounds, temperature, topK, scene } = prepared
    const allCases = deps.cases ?? toolLoopCases
    const { text: sceneText, handles } = await toolLoopScene(scene)
    const round = deps.round ?? bedrockToolLoopRound({
        modelId: novaModelToBedrockModelId(model), maxTokens: TOOL_LOOP_MAX_TOKENS, temperature, topK, timeoutMs: TOOL_LOOP_ROUND_TIMEOUT_MS,
    })
    const asked = cases.flatMap((id) => Array.from({ length: repeats }, (_, repeat) => ({ id, repeat: repeat + 1 })))
    const runs = await Promise.all(asked.map(async ({ id, repeat }): Promise<Run> => {
        const testCase = allCases[id]
        const messages: Message[] = [{ role: 'user', content: [{ text: toolLoopPrompt(sceneText, testCase.command) }] }]
        const result = await runToolLoop({ messages, tools: [stubMoveTool(handles, testCase.refusals)], maxRounds, round })
        return { case: id, repeat, text: result.text, grade: gradeRun(testCase, handles, result), stop: result.stop, trace: result.trace }
    }))
    const ofCase = (id: string) => runs.filter((run) => run.case === id)
    const count = <K extends string>(keys: readonly K[]) => keys.reduce<Partial<Record<K, number>>>((counts, key) => ({ ...counts, [key]: (counts[key] ?? 0) + 1 }), {})
    return calibrationJsonResponse(200, {
        model,
        temperature,
        topK,
        maxRounds,
        repeats,
        scene: { render: scene, fixture: TOOL_LOOP_FIXTURE, hash: textHash(sceneText) },
        tool: moveToolSpec,
        bar: barOf(runs.map(({ grade }) => grade)),
        cases: cases.map((id) => ({
            case: id,
            command: allCases[id].command,
            lines: allCases[id].lines,
            outcomes: count(ofCase(id).map(({ grade }) => grade.outcome)),
        })),
        runs: runs.map(({ case: id, repeat, text, grade: { outcome, aspects, tallies, calls }, stop, trace }) => ({
            case: id, repeat, outcome, text, aspects, tallies, calls, stop, trace,
        })),
        prompt: { first: toolLoopPrompt(sceneText, allCases[cases[0]].command) },
    })
}
