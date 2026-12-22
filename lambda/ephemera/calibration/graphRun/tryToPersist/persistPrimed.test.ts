import type { ContentBlock } from '@aws-sdk/client-bedrock-runtime'

import { DEFAULT_PERSIST_WORDING } from '../../../dataSource/actions/tryToPersist/persistWording'
import type { PersistToolsState } from '../../../dataSource/actions/tryToPersist/persistTools'
import { persistSceneOf } from '../../../dataSource/actions/tryToPersist/tryToPersistNode'
import { sceneFixture } from '../../../dataSource/positions/ludicCache/sceneFixtures'
import { renderPrompt, type ConverseCall, type ConverseTools, type ConverseToolsCall } from '../../../llm/graph'
import { outcomeOf, runTemplate, type RunResult, type SlotOutcome } from '../../../llm/graph/run'
import type { LoopTool } from '../../../llm/toolLoop'
import { PRIMED_REMINDER, tryToPersistPrimedNode } from './persistCriteria'
import { tryToPersistPrimedTemplate } from './template'
import { tryToPersistStudyNode, type ChangePositionsWording } from './studyNode'

const words: ChangePositionsWording = { description: 'Records.', changes: 'The changes.', thing: 'The thing.', newPlace: 'Where.', placement: 'How.' }
/** Run 14's configuration in shape: changePositions, the executor scene, the actor's handle; the command ended by the tools. */
const primedConfig = { ...tryToPersistStudyNode.config, wording: DEFAULT_PERSIST_WORDING, studyTools: 'changePositions', studyWording: { changePositions: words }, studyScene: 'executor', studyActor: 'handle' } as const
const block = (object: unknown) => `Thinking it over.\n\n\`\`\`json\n${JSON.stringify(object)}\n\`\`\``
const teaTable = async () => {
    const { roomId, actorId, graphs, names, exits } = sceneFixture('teaTable')
    return persistSceneOf({ roomId, actorId, graphs, names, ...(exits !== undefined ? { exits } : {}) })
}

describe('the loop primed with the criteria (TC-1 to TC-4)', () => {
    it('shows the claims before the instruction, starts with no criteria on its state, and ends with run 14\'s tools', async () => {
        const scene = await teaTable()
        const criteria = { criteria: [{ claim: '[cup1] is on [table1].' }], handles: ['cup1', 'table1'] }
        const rendered = await renderPrompt(tryToPersistPrimedNode, { scene, actorName: 'Robin', command: 'Put the cup on the table.', criteria }, primedConfig as never)
        expect(rendered.prompt).toContain(`What the action leaves true:\n- [cup1] is on [table1].\n\n${DEFAULT_PERSIST_WORDING.instruction}`)
        const start = tryToPersistPrimedNode.tools.initial({ scene, actorName: 'Robin', command: 'x', criteria }, primedConfig as never) as PersistToolsState & { criteriaHandles?: string[] }
        expect(start.criteriaHandles).toBeUndefined()
        const tools = (tryToPersistPrimedNode.tools.tools as (c: unknown) => LoopTool<PersistToolsState>[])(primedConfig)
        expect(tools.map(({ spec }) => spec.name)).toEqual(['changePositions', 'finish', 'cannotRecord'])
    })

    it('shows each claim after its name where the criteria are named (CS-3)', async () => {
        const scene = await teaTable()
        const criteria = { criteria: [{ claim: '[cup1] is on [table1].', name: 'cup-on-table' }, { claim: '[cup1] is full.', name: 'cup-full' }], handles: ['cup1', 'table1'] }
        const rendered = await renderPrompt(tryToPersistPrimedNode, { scene, actorName: 'Robin', command: 'Put the cup on the table.', criteria }, primedConfig as never)
        expect(rendered.prompt).toContain(`What the action leaves true:\n- cup-on-table: [cup1] is on [table1].\n- cup-full: [cup1] is full.\n\n${DEFAULT_PERSIST_WORDING.instruction}`)
    })

    it('reminds a turn ended with no terminal call, and not one ended by a tool', () => {
        const remind = tryToPersistPrimedNode.tools.remind!
        expect(remind({ end: undefined } as PersistToolsState)).toBe(PRIMED_REMINDER)
        expect(remind({ end: { narration: 'Done.' } } as PersistToolsState)).toBeUndefined()
    })

    it('runs the template: the criteria, the loop reminded once at its turn\'s end, then finishing; the act read', async () => {
        const converse = async (_call: ConverseCall) => ({ reply: block({ criteria: ['[cup1] is on [table1].'] }) })
        const calls: ConverseToolsCall[] = []
        const toolUse = (name: string, input: unknown) => ({ toolUse: { toolUseId: `t${calls.length}`, name, input } }) as ContentBlock
        const converseTools: ConverseTools = async (call) => {
            calls.push(call)
            switch (calls.length) {
                case 1: return { content: [toolUse('changePositions', { changes: [{ thing: 'cup1', newPlace: 'table1', placement: 'on' }] })], stopReason: 'tool_use' }
                case 2: return { content: [{ text: 'The cup is on the table.' }], stopReason: 'end_turn' }
                case 3: return { content: [toolUse('finish', { narration: 'Robin puts the cup on the table.' })], stopReason: 'tool_use' }
                default: return { content: [{ text: 'Done.' }], stopReason: 'end_turn' }
            }
        }
        const result = await runTemplate(tryToPersistPrimedTemplate, { terminals: ['placed'], combinations: ['C-1'] }, {
            combinations: { 'C-1': { fixture: 'teaTable', actorName: 'Robin', command: 'Put the cup on the table.' } },
            configurations: { attempt: { base: primedConfig } },
            calibration: true, converse, converseTools, now: () => 'now',
        })
        const outcome = (node: string) => outcomeOf(result as Extract<RunResult, { outcomes: unknown }>, 'C-1', node) as SlotOutcome
        expect(calls[2].messages[calls[2].messages.length - 1]).toEqual({ role: 'user', content: [{ text: PRIMED_REMINDER }] })
        expect(outcome('read')).toMatchObject({ status: 'done', output: { kind: 'act', narration: 'Robin puts the cup on the table.' } })
        expect(outcome('placed')).toMatchObject({ status: 'done', output: { kind: 'act', placed: { cup1: 'on table1' } } })
    })
})
