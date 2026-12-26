//
// Triage's nodes for the graph library (llm/graph/AGENT.md), the production path (G41's): the branch, reach and
// grounding calls, each with its reader, and the join of the three. Each takes the scene as a `SceneModel` and the player's command; the
// grounding's contract takes the full scene's handles from the same model (`sceneHandlesOf`), so no handle list rides beside it.
//
// A prompt node's built-in configuration is G41's (Micro at 0.1, its maximum tokens, its scene wording, and its instructions from
// instructions.ts), so a run with no configuration given runs what the g41 keep measured. The triage study runs these same nodes under its
// arms' configurations (calibration/oraclePieces/triage/graphTemplates.ts), so the study measures what production runs.
//
// Reach is read on the live grounding, since production has no corpus row's expected groundings: `readReach` takes the grounding on an optional port, and with none, refused or never asked,
// it refuses, so the join leaves reach's kind out.
//
import { codeNode, promptNode, type NodeResult, type PromptConfigBase, type PromptOutput } from '../../../llm/graph'
import type { SceneModel } from '../../positions/ludicCache/sceneModel'
import { identityOf, memberNamed, type BinderIdentity } from '../actionPlan/planBinder'
import { renderBranch, TRIAGE_BRANCH_MAX_TOKENS, triageBranchContract, type TriageBranchOptions, type TriageBranchVerdict } from './branch'
import { renderGrounding, sceneHandlesOf, TRIAGE_GROUNDING_BINDER, TRIAGE_GROUNDING_BINDERS, type TriageGrounding } from './grounding'
import { TRIAGE_G41_BRANCH_INSTRUCTIONS, TRIAGE_G41_GROUNDING_INSTRUCTIONS, TRIAGE_G41_REACH_INSTRUCTIONS } from './instructions'
import { joinTriage, type Joined } from './join'
import { readReach, renderReach, TRIAGE_REACH_MAX_TOKENS, triageReachContract, type ReachRead, type TriageReachOptions } from './reach'
import { TRIAGE_MAX_TOKENS, triageStepOf } from './triage'

/** What every triage node reads: the scene, whole, and the player's command. */
export type TriagePorts = { scene: SceneModel; command: string }

/** A triage prompt's configuration: its instructions beside the model's settings. */
export type TriagePromptConfig = PromptConfigBase & { instructions: string }
export type TriageBranchConfig = TriagePromptConfig & TriageBranchOptions
export type TriageReachConfig = TriagePromptConfig & TriageReachOptions

const G41 = { model: 'NovaMicro', temperature: 0.1 } as const

const instructions = ({ instructions: text }: TriagePromptConfig): string => text

/** What a reader checks a reply against: the render without the instructions, as the model saw the scene. */
const shownOf = ({ body, render }: PromptOutput): string => body ?? render

// --- the branch ---

export const TRIAGE_BRANCH_CONFIG: TriageBranchConfig = { ...G41, maxTokens: TRIAGE_BRANCH_MAX_TOKENS, instructions: TRIAGE_G41_BRANCH_INSTRUCTIONS, scene: 'consequencesSuppressed' }

export const branchNode = promptNode({
    config: TRIAGE_BRANCH_CONFIG,
    render: ({ scene, command }: TriagePorts, { scene: wording }: TriageBranchConfig) => renderBranch({ ...triageStepOf(command), scene }, { scene: wording }),
    instructions,
})

/** The branch's reply, read by its contract: its verdict, the kind among it. */
export const readBranchNode = codeNode({
    version: 1,
    run: ({ payload, command }: { payload: PromptOutput; command: string }): NodeResult<TriageBranchVerdict> =>
        triageBranchContract.parse(payload.reply, { input: triageStepOf(command), rendered: shownOf(payload) }),
})

// --- the grounding ---

export const TRIAGE_GROUNDING_CONFIG: TriagePromptConfig = { ...G41, maxTokens: TRIAGE_MAX_TOKENS, instructions: TRIAGE_G41_GROUNDING_INSTRUCTIONS }

/** The grounding alone (the G series): one call grounds the whole step, over the scene without its securing, with no parse. */
export const groundingNode = promptNode({
    config: TRIAGE_GROUNDING_CONFIG,
    render: ({ scene, command }: TriagePorts) => renderGrounding({ ...triageStepOf(command), scene }),
    instructions,
})

export type BuildGroundingConfig = { binder: BinderIdentity }

/** The built-in configuration names production's member (its named default: calibration AGENT.md, "Plan binders, one family"), by name and version. */
export const BUILD_GROUNDING_CONFIG: BuildGroundingConfig = { binder: identityOf(TRIAGE_GROUNDING_BINDER) }

/** The grounding's reply, read by the member the configuration names, on what it was shown, the full scene's handles known. */
export const buildGroundingNode = codeNode({
    version: 1,
    config: BUILD_GROUNDING_CONFIG,
    run: ({ payload, scene, command }: { payload: PromptOutput } & TriagePorts, { binder }: BuildGroundingConfig): NodeResult<TriageGrounding> =>
        memberNamed(TRIAGE_GROUNDING_BINDERS, binder).contract.parse(payload.reply, {
            input: { ...triageStepOf(command), sceneHandles: sceneHandlesOf(scene) },
            rendered: shownOf(payload),
        }),
})

// --- reach ---

export const TRIAGE_REACH_CONFIG: TriageReachConfig = { ...G41, maxTokens: TRIAGE_REACH_MAX_TOKENS, instructions: TRIAGE_G41_REACH_INSTRUCTIONS, scene: 'withoutCarry' }

export const reachNode = promptNode({
    config: TRIAGE_REACH_CONFIG,
    render: ({ scene, command }: TriagePorts, { scene: wording }: TriageReachConfig) => renderReach({ ...triageStepOf(command), scene }, { scene: wording }),
    instructions,
})

/** Reach's reply, read by its contract, then on the live grounding (`readReach`); with no grounding, refused. */
export const readReachNode = codeNode({
    version: 1,
    optional: ['grounding'],
    run: ({ payload, grounding, command }: { payload: PromptOutput; grounding?: TriageGrounding; command: string }): NodeResult<ReachRead> => {
        const parsed = triageReachContract.parse(payload.reply, { input: triageStepOf(command), rendered: shownOf(payload) })
        if ('problems' in parsed) {
            return parsed
        }
        const read = readReach(parsed.value, grounding)
        return read === undefined ? { problems: ['no grounding: reach is read on the grounding'] } : { value: read }
    },
})

// --- the join ---

/** The join of the three: an arm with no answer left out, so the join says whether that matters. */
export const joinNode = codeNode({
    version: 1,
    optional: ['branch', 'grounding', 'reach'],
    run: ({ branch, grounding, reach, scene }: { branch?: TriageBranchVerdict; grounding?: TriageGrounding; reach?: ReachRead; scene: SceneModel }): NodeResult<Joined> => ({
        value: joinTriage({
            ...(branch === undefined ? {} : { branch: branch.kind }),
            ...(grounding === undefined ? {} : { grounding: { plan: grounding.plan, ...(grounding.involved === undefined ? {} : { involved: grounding.involved }) } }),
            ...(reach === undefined ? {} : { reach: reach.answer }),
        }, scene),
    }),
})
