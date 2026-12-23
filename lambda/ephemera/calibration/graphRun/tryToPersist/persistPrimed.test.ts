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
import { tryToPersistStudyNode, type ChangePositionsWording, type StudyWording } from './studyNode'
import { tryToPersistPlans } from './corpusPlans'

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
        const rendered = await renderPrompt(tryToPersistPrimedNode, { scene, actorName: 'Robin', plan: tryToPersistPlans['TP-1'], criteria }, primedConfig as never)
        expect(rendered.prompt).toContain(`What the action leaves true:\n- [cup1] is on [table1].\n\n${DEFAULT_PERSIST_WORDING.instruction}`)
        const start = tryToPersistPrimedNode.tools.initial({ scene, actorName: 'Robin', plan: tryToPersistPlans['TP-1'], criteria }, primedConfig as never) as PersistToolsState & { criteriaHandles?: string[] }
        expect(start.criteriaHandles).toBeUndefined()
        const tools = (tryToPersistPrimedNode.tools.tools as (c: unknown) => LoopTool<PersistToolsState>[])(primedConfig)
        expect(tools.map(({ spec }) => spec.name)).toEqual(['changePositions', 'finish', 'cannotRecord'])
    })

    it('shows each claim after its name where the criteria are named (CS-3)', async () => {
        const scene = await teaTable()
        const criteria = { criteria: [{ claim: '[cup1] is on [table1].', name: 'cup-on-table' }, { claim: '[cup1] is full.', name: 'cup-full' }], handles: ['cup1', 'table1'] }
        const rendered = await renderPrompt(tryToPersistPrimedNode, { scene, actorName: 'Robin', plan: tryToPersistPlans['TP-1'], criteria }, primedConfig as never)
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
            combinations: { 'C-1': { fixture: 'teaTable', actorName: 'Robin', plan: tryToPersistPlans['TP-1'] } },
            configurations: { attempt: { base: primedConfig } },
            calibration: true, converse, converseTools, now: () => 'now',
        })
        const outcome = (node: string) => outcomeOf(result as Extract<RunResult, { outcomes: unknown }>, 'C-1', node) as SlotOutcome
        expect(calls[2].messages[calls[2].messages.length - 1]).toEqual({ role: 'user', content: [{ text: PRIMED_REMINDER }] })
        expect(outcome('read')).toMatchObject({ status: 'done', output: { kind: 'act', narration: 'Robin puts the cup on the table.' } })
        expect(outcome('placed')).toMatchObject({ status: 'done', output: { kind: 'act', placed: { cup1: 'on table1' } } })
    })
})

describe('the primed loop under criteriaState (the criteriaState plan)', () => {
    const studyWording: StudyWording = {
        changePositions: { ...words, id: 'A name.' },
        criteriaMet: { description: 'Marks.', met: 'The met.', criterion: 'Its name.', dependsUpon: 'Its changes.' },
        cannotMeet: { description: 'Ends.', criteria: 'The unmeetable.', criterion: 'Its name.', reason: 'Why.' },
        narrate: { description: 'Narrates.' },
    }
    const checklistConfig = { ...primedConfig, studyTools: 'criteriaState', studyWording } as const
    const named = { criteria: [{ claim: '[cup1] is on [table1].', name: 'cup-on-table' }], handles: ['cup1', 'table1'] }

    it('starts from the named criteria as a checklist, with the actor\'s handle; refuses unnamed criteria; an empty list starts all met', async () => {
        const scene = await teaTable()
        const inputs = { scene, actorName: 'Robin', plan: tryToPersistPlans['TP-1'], criteria: named }
        const start = tryToPersistPrimedNode.tools.initial(inputs, checklistConfig as never) as PersistToolsState & { checklist?: unknown; actor?: unknown }
        expect(start.checklist).toEqual([{ name: 'cup-on-table', claim: '[cup1] is on [table1].', status: 'open' }])
        expect(start.actor).toEqual({ handle: 'robin1', name: 'Robin' })
        expect(() => tryToPersistPrimedNode.tools.initial({ ...inputs, criteria: { criteria: [{ claim: '[cup1] is on [table1].' }], handles: [] } }, checklistConfig as never))
            .toThrow(/named criteria/)
        const none = tryToPersistPrimedNode.tools.initial({ ...inputs, criteria: { criteria: [], handles: [] } }, checklistConfig as never) as PersistToolsState & { checklist?: unknown }
        expect(none.checklist).toEqual([])
        const tools = (tryToPersistPrimedNode.tools.tools as (c: unknown) => LoopTool<PersistToolsState>[])(checklistConfig)
        expect(tools.map(({ spec }) => spec.name)).toEqual(['changePositions', 'criteriaMet', 'cannotMeet', 'narrate'])
    })

    it('leaves every other configuration\'s starting state as it was, and its render hash apart from the checklist\'s', async () => {
        const scene = await teaTable()
        const inputs = { scene, actorName: 'Robin', plan: tryToPersistPlans['TP-1'], criteria: named }
        expect(tryToPersistPrimedNode.tools.initial(inputs, primedConfig as never)).toEqual(tryToPersistStudyNode.tools.initial(inputs, primedConfig as never))
        const before = await renderPrompt(tryToPersistPrimedNode, inputs, primedConfig as never)
        const checklist = await renderPrompt(tryToPersistPrimedNode, inputs, checklistConfig as never)
        expect(before.prompt).toBe(checklist.prompt)
        expect(before.renderHash).not.toBe(checklist.renderHash)
        expect(() => (tryToPersistStudyNode.tools.tools as (c: unknown) => unknown)(checklistConfig)).toThrow(/primed template only/)
    })

    it('runs the template in one round: moves, marks and narrate together, ranked, then stopped by code; the act read', async () => {
        const converse = async (_call: ConverseCall) => ({ reply: block({ criteria: [{ claim: '[cup1] is on [table1].', name: 'cup-on-table' }] }) })
        const calls: ConverseToolsCall[] = []
        const toolUse = (id: string, name: string, input: unknown) => ({ toolUse: { toolUseId: id, name, input } }) as ContentBlock
        const converseTools: ConverseTools = async (call) => {
            calls.push(call)
            return {
                content: [
                    toolUse('n', 'narrate', { narration: 'Robin puts the cup on the table.' }),
                    toolUse('m', 'criteriaMet', { met: [{ criterion: 'cup-on-table', dependsUpon: ['cup-to-table'] }] }),
                    toolUse('c', 'changePositions', { changes: [{ id: 'cup-to-table', thing: 'cup1', newPlace: 'table1', placement: 'on' }] }),
                ],
                stopReason: 'tool_use',
            }
        }
        const result = await runTemplate(tryToPersistPrimedTemplate, { terminals: ['placed'], combinations: ['C-1'] }, {
            combinations: { 'C-1': { fixture: 'teaTable', actorName: 'Robin', plan: tryToPersistPlans['TP-1'] } },
            configurations: { attempt: { base: checklistConfig } },
            calibration: true, converse, converseTools, now: () => 'now',
        })
        const outcome = (node: string) => outcomeOf(result as Extract<RunResult, { outcomes: unknown }>, 'C-1', node) as SlotOutcome
        expect(calls).toHaveLength(1)
        expect(outcome('attempt')).toMatchObject({ status: 'done', output: { stop: 'done', rounds: 1 } })
        expect(outcome('read')).toMatchObject({ status: 'done', output: { kind: 'act', narration: 'Robin puts the cup on the table.' } })
        expect(outcome('placed')).toMatchObject({ status: 'done', output: { kind: 'act', placed: { cup1: 'on table1' } } })
    })

    it('reminds a turn ended with the checklist open by what it needs, and the old reminder elsewhere', async () => {
        const scene = await teaTable()
        const start = tryToPersistPrimedNode.tools.initial({ scene, actorName: 'Robin', plan: tryToPersistPlans['TP-1'], criteria: named }, checklistConfig as never)
        expect(tryToPersistPrimedNode.tools.remind!(start)).toBe('Still open: cup-on-table. Settle each with criteriaMet or cannotMeet.')
        expect(tryToPersistPrimedNode.tools.remind!({ end: undefined } as PersistToolsState)).toBe(PRIMED_REMINDER)
    })
})
