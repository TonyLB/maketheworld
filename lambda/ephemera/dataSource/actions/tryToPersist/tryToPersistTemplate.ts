//
// The try-to-persist node as production runs it (steelThreadPipeline Slice 4): the node and its reader over a scene the caller already
// built (`persistSceneFromCache`), run once per command by the rung (`../persistRung.ts`). The study's template is its own
// (calibration/graphRun/tryToPersist/template.ts): it folds a fixture into the scene with a code node, ahead of these same two nodes.
//
import { defineTemplate, outcomeOf, runTemplate, type ConverseCost, type ConverseTools, type SlotOutcome } from '../../../llm/graph'
import type { TriageGrounding } from '../triage/grounding'
import { readPersist, tryToPersistNode, type PersistReading, type TryToPersistInputs } from './tryToPersistNode'

export const tryToPersistTemplate = defineTemplate<TryToPersistInputs>()({
    attempt: { node: tryToPersistNode, inputs: { scene: { root: 'scene' }, actorName: { root: 'actorName' }, command: { root: 'command' } } },
    read: { node: readPersist, inputs: { attempt: { node: 'attempt' } } },
})

/** What a run came to: the reading, or why there is none; and the loop's cost, where it ran. */
export type PersistExecution = ({ reading: PersistReading } | { problems: string[] }) & { cost?: ConverseCost }

const COMMAND = 'command'

/**
 * Runs the try-to-persist node on one command. `grounding` is triage's, taken and not read: the executor ignores it today, and a later
 * grounding (Fm3h's or its successor's) reaches it here with no rewiring (steelThreadPipeline STP-1).
 */
export const executePersist = async (
    { scene, actorName, command }: TryToPersistInputs & { grounding?: TriageGrounding },
    { converseTools }: { converseTools?: ConverseTools } = {},
): Promise<PersistExecution> => {
    const result = await runTemplate(tryToPersistTemplate, { terminals: ['read', 'attempt'], combinations: [COMMAND] }, {
        combinations: { [COMMAND]: { scene, actorName, command } },
        converse: async () => ({ error: 'the try-to-persist template makes no single calls' }),
        ...(converseTools === undefined ? {} : { converseTools }),
    })
    if ('refusals' in result) {
        return { problems: result.refusals }
    }
    const attempt = outcomeOf(result, COMMAND, 'attempt')
    const cost = attempt !== undefined && 'cost' in attempt && attempt.cost !== undefined ? { cost: attempt.cost } : {}
    const read: SlotOutcome | undefined = outcomeOf(result, COMMAND, 'read')
    if (read?.status !== 'done') {
        const problems = read === undefined ? ['no read outcome']
            : read.status === 'refused' ? read.problems
            : read.status === 'blocked' ? (attempt?.status === 'refused' ? attempt.problems : [`blocked by ${read.by.map(({ node }) => node).join(', ')}`])
            : ['stale']
        return { problems, ...cost }
    }
    return { reading: read.output as PersistReading, ...cost }
}
