//
// The oracle's pieces as hops on the graph library (calibration/graphHarness/AGENT.md, "The oracle study").
// A hop is one ask from an orchestrator's side, a state and a request in and a result out; on the harness it is a small template
// whose roots are the state and the request (the composition probe's `PieceState` and `PieceRequest`, `piecePart.ts`), so any of its
// nodes can be probed, pinned or tuned alone.
//
// `playByPlay` is two nodes: the prompt, and its reader. Building the piece's inputs from the state and the request is the piece's own
// `part.inputs`, called inside each node, since as a node of its own its output would only repeat the roots; and applying the result to
// the state is the reader's merge, so the reader's output is the new state's plan. A hop with real code on either side (the rule cell's
// relevance and window) has it as nodes.
//
import { codeNode, defineTemplate, promptNode, type NodeResult, type PromptOutput } from '../../llm/graph'
import type { DraftConfig } from '../oraclePieces/triage/graphNodes'
import type { PieceRequest, PieceState } from '../pieceProbe/piecePart'
import {
    PLAY_BY_PLAY_MAX_TOKENS, PLAY_BY_PLAY_OPTIONS, PLAY_BY_PLAY_BINDER, PLAY_BY_PLAY_BINDERS, playByPlay, renderPlayByPlay, type PlayByPlayInputs, type PlayByPlayOptions,
} from '../imaginationPieces/playByPlay'
import { Plan, type ActionPlan } from '../../dataSource/actions/actionPlan/actionPlan'
import { contractOf, identityOf, memberNamed, type BinderIdentity } from '../../dataSource/actions/actionPlan/planBinder'

/** A hop's roots: the state it reads, and the request it answers. */
export type HopRoles = { state: PieceState; request: PieceRequest }

/**
 * The piece's inputs from the state and the request, as the composition probe builds them. The state is a corpus root, read back from JSON,
 * so its plan is taken in here (`Plan.from`), the template's one port for it.
 */
export const playByPlayInputsOf = (state: PieceState, request: PieceRequest): PlayByPlayInputs => {
    if (playByPlay.part === undefined) {
        throw new Error('playByPlay declares no part')
    }
    return playByPlay.part.inputs({ ...state, plan: Plan.from(state.plan) }, request)
}

/** The prompt node's configuration: its draft's instructions, the model's settings, and the piece's scene wording. */
export type PlayByPlayConfig = DraftConfig & PlayByPlayOptions

/**
 * The built-in configuration, as the piece probe ran the piece: Micro at 0.1, its cap, the default wording, and no instructions; an arm's
 * `config/` gives a draft's (`graph-arm draft`).
 */
export const PLAY_BY_PLAY_CONFIG: PlayByPlayConfig = {
    model: 'NovaMicro', temperature: 0.1, maxTokens: PLAY_BY_PLAY_MAX_TOKENS, instructions: '', ...PLAY_BY_PLAY_OPTIONS,
}

/** The ask: the piece's render of the state and the request, after the draft's instructions, as the piece probe sent it (`promptFor`). */
export const playByPlayPrompt = promptNode({
    config: PLAY_BY_PLAY_CONFIG,
    render: ({ state, request }: HopRoles, { scene }: PlayByPlayConfig) =>
        renderPlayByPlay({ inputs: playByPlayInputsOf(state, request), lookFor: '', source: '' }, { scene }),
    instructions: ({ instructions }: PlayByPlayConfig) => instructions,
})

/** The reader's configuration: which of the play-by-play's members reads the reply (the actionPlanClasses plan's AC-1). */
export type ReadPlayByPlayConfig = { binder: BinderIdentity }

/** The built-in configuration names production's member, the one the piece probe ran, by name and version. */
export const READ_PLAY_BY_PLAY_CONFIG: ReadPlayByPlayConfig = { binder: identityOf(PLAY_BY_PLAY_BINDER) }

/**
 * The reply, read by the member the configuration names, on the render it was shown (without the instructions, as the probe's check
 * read it): the step record merged into the state's plan, which is the new state's plan.
 */
export const readPlayByPlay = codeNode({
    version: 1,
    config: READ_PLAY_BY_PLAY_CONFIG,
    run: ({ payload, state, request }: { payload: PromptOutput } & HopRoles, { binder }: ReadPlayByPlayConfig): NodeResult<ActionPlan> =>
        contractOf(memberNamed(PLAY_BY_PLAY_BINDERS, binder)).parse(payload.reply, { input: playByPlayInputsOf(state, request), rendered: payload.body ?? payload.render }),
})

const roots = { state: { root: 'state' }, request: { root: 'request' } } as const

export const playByPlayTemplate = defineTemplate<HopRoles>()({
    playByPlay: { node: playByPlayPrompt, inputs: roots },
    readPlayByPlay: { node: readPlayByPlay, inputs: { payload: { node: 'playByPlay' }, ...roots } },
})
