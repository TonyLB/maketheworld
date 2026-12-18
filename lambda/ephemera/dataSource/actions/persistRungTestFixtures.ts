//
// Fakes for the try-to-persist rung's tests (persistRung.test.ts, the handler's payoff test): triage's three calls answered by their
// instructions, the executor's rounds from a script, and storage answered from a scene fixture's world, as the stored-world test does.
//
import type { ContentBlock } from '@aws-sdk/client-bedrock-runtime'

import type { Converse, ConverseTools, ConverseToolsCall } from '../../llm/graph'
import { buildLudicCache } from '../positions/ludicCache/fold'
import { sceneFixture } from '../positions/ludicCache/sceneFixtures'
import { worldDeps, type SceneWorld } from '../positions/ludicCache/sceneWorld'
import { TRIAGE_G41_BRANCH_INSTRUCTIONS, TRIAGE_G41_GROUNDING_INSTRUCTIONS, TRIAGE_G41_REACH_INSTRUCTIONS } from './triage/instructions'

/** G41's replies to "put the cup on the table" in teaTable (the g41 keep's, row T-4): a "Yes". */
export const TRIAGE_YES = {
    branch: '```json\n{\n  "outcomes": [\n    "The player puts the cup on the table (done, a natural outcome)."\n  ]\n}\n```',
    grounding: 'Mentions: put {named(target): the cup} on {named(place): the table}.\n\nIn full: put {named(target): the cup} on {named(place): the table}.\n\nConsidered:\n"named(target): the cup":\n- [cup1] yes, it is the cup.\n"named(place): the table":\n- [table1] yes, it is the table.',
    reach: 'Affected:\n- Inherent: [cup1] is placed on [table1].\n\n```json\n{\n  "affects": {\n    "[cup1]": "inherent",\n    "[saucer1]": "stable"\n  }\n}\n```',
}

export type TriageReplies = typeof TRIAGE_YES

export const NO_REASON = 'The cup is glued to the saucer.'

/** The branch says it can't be done, with a reason. */
export const TRIAGE_NO: TriageReplies = { ...TRIAGE_YES, branch: `\`\`\`json\n{ "kind": "No", "reason": "${NO_REASON}" }\n\`\`\`` }

/** The branch leaves it to a more complicated judgment. */
export const TRIAGE_DEFER: TriageReplies = { ...TRIAGE_YES, branch: '```json\n{ "kind": "Defer" }\n```' }

/** Reach says the saucer moves too, beyond the step: "something may follow". */
export const TRIAGE_MAY: TriageReplies = { ...TRIAGE_YES, reach: 'Affected:\n- Inherent: [cup1] is placed on [table1].\n\n```json\n{\n  "affects": {\n    "[cup1]": "inherent",\n    "[saucer1]": "additional"\n  }\n}\n```' }

/** The grounding unreadable: the join is two arms short. */
export const TRIAGE_NO_GROUNDING: TriageReplies = { ...TRIAGE_YES, grounding: 'no grounding here' }

/** Which of triage's prompts a text is, by its instructions; undefined for any other. */
export const triagePromptOf = (prompt: string): keyof TriageReplies | undefined => (
    prompt.startsWith(TRIAGE_G41_BRANCH_INSTRUCTIONS) ? 'branch'
        : prompt.startsWith(TRIAGE_G41_REACH_INSTRUCTIONS) ? 'reach'
        : prompt.startsWith(TRIAGE_G41_GROUNDING_INSTRUCTIONS) ? 'grounding'
        : undefined
)

/** A model answering each triage prompt from `replies`, recording the prompts it was sent. */
export const fakeTriage = (replies: TriageReplies) => {
    const prompts: string[] = []
    const converse: Converse = async ({ prompt }) => {
        prompts.push(prompt)
        const which = triagePromptOf(prompt)
        return which === undefined ? { error: 'unexpected prompt' } : { reply: replies[which], cost: { ms: 1, inputTokens: 10, outputTokens: 5 } }
    }
    return { prompts, converse }
}

/** One scripted round: tool calls to make, or the turn's end. */
export type Scripted = { calls: { name: string; input: Record<string, unknown> }[] } | 'end'

/** Fake rounds answering from a script, one entry a round; a round past the script ends the turn. */
export const scripted = (script: readonly Scripted[]) => {
    const calls: ConverseToolsCall[] = []
    const converseTools: ConverseTools = async (call) => {
        calls.push(call)
        const step = script[calls.length - 1] ?? 'end'
        if (step === 'end') {
            return { content: [{ text: 'Done.' }], stopReason: 'end_turn' }
        }
        const content: ContentBlock[] = step.calls.map(({ name, input }, index) => ({ toolUse: { toolUseId: `t${calls.length}-${index}`, name, input: input as ContentBlock.ToolUseMember['toolUse']['input'] } }) as ContentBlock)
        return { content: [{ text: '<thinking>working</thinking>' }, ...content], stopReason: 'tool_use' }
    }
    return { calls, converseTools }
}

export const move = (input: Record<string, unknown>) => ({ name: 'move', input })
export const finish = (narration: string) => ({ name: 'finish', input: { narration } })
export const cannotRecord = (reason: string) => ({ name: 'cannotRecord', input: { reason } })

/** TP-1's run: the cup onto the table, and the line. */
export const TP1_SCRIPT: Scripted[] = [{ calls: [move({ thing: 'cup1', to: 'table1', how: 'on' })] }, { calls: [finish('Robin puts the cup on the table.')] }]

export const fixtureWorld = (name: string): SceneWorld => {
    const { roomId, actorId, graphs, names, exits } = sceneFixture(name)
    return { roomId, actorId, graphs, names, ...(exits !== undefined ? { exits } : {}) }
}

/** Storage as a fixture's world: the graph memo, the names, and the room's stored row, folded as `buildSceneWorld` folds it. */
export const storageOf = (world: SceneWorld) => {
    const deps = worldDeps(world, 'The stored fixture')
    return {
        getLudicGraph: deps.getLudicGraph,
        getComponentAggregate: deps.getComponentAggregate,
        readLudicCacheWithOutcome: async (roomId: Parameters<typeof buildLudicCache>[0]) => ({ cache: (await buildLudicCache(roomId, [], deps)).cache, outcome: 'hit' as const }),
    }
}
