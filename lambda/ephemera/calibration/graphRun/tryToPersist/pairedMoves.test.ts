import type { ContentBlock } from '@aws-sdk/client-bedrock-runtime'

import { toolSpecProblems, type LoopTool, type ToolStep } from '../../../llm/toolLoop'
import type { PersistToolsState } from '../../../dataSource/actions/tryToPersist/persistTools'
import { DEFAULT_PERSIST_WORDING } from '../../../dataSource/actions/tryToPersist/persistWording'
import { persistSceneOf } from '../../../dataSource/actions/tryToPersist/tryToPersistNode'
import { sceneFixture } from '../../../dataSource/positions/ludicCache/sceneFixtures'
import { renderPrompt, type ConverseTools, type ConverseToolsCall } from '../../../llm/graph'
import { outcomeOf, runTemplate, type RunResult, type SlotOutcome } from '../../../llm/graph/run'
import { checklistOfEntries } from './criteriaStateTools'
import { tryToPersistPlans } from './corpusPlans'
import { pairedMovesToolsFor, tryToPersistPairedMovesNode, type PairedMovesState } from './pairedMoves'
import { planChecklistToolsFor, planEntries, tryToPersistPlanChecklistNode } from './planChecklist'
import { tryToPersistPrimedNode } from './persistCriteria'
import { tryToPersistPairedMovesTemplate } from './template'
import { tryToPersistStudyNode, type StudyWording, type TryToPersistStudyConfig } from './studyNode'

const studyWording: StudyWording = {
    changePositions: { description: 'Records.', changes: 'The changes.', thing: 'The thing.', newPlace: 'Where.', placement: 'How.', marksMet: 'The entries it carries out.' },
    alreadyHolds: { description: 'Checks off what holds.', entries: 'The entries.', entry: 'Its id.', why: 'Why.' },
    markMethod: { description: 'Marks method.', steps: 'The steps.', entry: 'Its id.', why: 'Why.' },
    cannotMeet: { description: 'Ends.', entries: 'The unmeetable.', entry: 'Its id.', reason: 'Why.' },
    narrate: { description: 'Narrates.' },
}
const config: TryToPersistStudyConfig = {
    ...tryToPersistStudyNode.config, wording: DEFAULT_PERSIST_WORDING, studyTools: 'pairedMoves', studyScene: 'executor', studyActor: 'handle', studyWording,
}
const tools = pairedMovesToolsFor(config)
const [change, alreadyHolds, markMethod, cannotMeet, narrate] = tools

const persistScene = async (fixture: string) => {
    const { roomId, actorId, graphs, names, exits } = sceneFixture(fixture)
    return persistSceneOf({ roomId, actorId, graphs, names, ...(exits !== undefined ? { exits } : {}) })
}

/** A plan's checklist on a fixture's world, as the loop starts it, the actor with its handle. */
const startOf = async (fixture: string, plan: string): Promise<PairedMovesState> => {
    const scene = await persistScene(fixture)
    const inputs = { scene, actorName: 'Robin', plan: tryToPersistPlans[plan] }
    return tryToPersistPairedMovesNode.tools.initial(inputs, config as never) as PairedMovesState
}

const textOf = (step: ToolStep<PersistToolsState>): string => {
    if (!('text' in step)) {
        throw new Error(`no text: ${JSON.stringify(step)}`)
    }
    return step.text
}
const stateOf = (step: ToolStep<PersistToolsState>): PairedMovesState => {
    if ('error' in step) {
        throw new Error(`refused: ${step.error}`)
    }
    return step.state as PairedMovesState
}
const errorOf = (step: ToolStep<PersistToolsState>): string => {
    if (!('error' in step)) {
        throw new Error('accepted')
    }
    return step.error
}
const linesOf = (step: ToolStep<PersistToolsState>): string[] => textOf(step).split('\n\nThe scene now:\n\n')[0].split('\n\n')[0].split('\n')
const phaseOf = (step: ToolStep<PersistToolsState>): string => textOf(step).split('\n\n').slice(-1)[0]
const statusOf = (state: PairedMovesState) => Object.fromEntries(state.checklist.map(({ name, status }) => [name, status]))
const move = (thing: string, newPlace: string, placement: string, marksMet: unknown) => ({ thing, newPlace, placement, marksMet })

describe('the paired-moves tools', () => {
    it('are changePositions with marksMet and no id, alreadyHolds, markMethod, cannotMeet over entries and narrate, within the schema subset Nova reads', () => {
        expect(tools.map(({ spec }) => spec.name)).toEqual(['changePositions', 'alreadyHolds', 'markMethod', 'cannotMeet', 'narrate'])
        expect(tools.flatMap(({ spec }) => toolSpecProblems(spec))).toEqual([])
        expect(change.spec.inputSchema.properties.changes).toMatchObject({
            items: { properties: { marksMet: { type: 'array', items: { type: 'string' }, description: 'The entries it carries out.' } }, required: ['thing', 'newPlace', 'placement', 'marksMet'] },
        })
        expect((change.spec.inputSchema.properties.changes as { items: { properties: Record<string, unknown> } }).items.properties.id).toBeUndefined()
        expect(alreadyHolds.spec.inputSchema).toMatchObject({ properties: { entries: { items: { required: ['entry', 'why'] } } }, required: ['entries'] })
        const { marksMet: _k, ...noMarks } = studyWording.changePositions!
        expect(() => pairedMovesToolsFor({ ...config, studyWording: { ...studyWording, changePositions: noMarks } })).toThrow(/with marksMet, without id/)
        expect(() => pairedMovesToolsFor({ ...config, studyWording: { ...studyWording, changePositions: { ...studyWording.changePositions!, id: 'i' } } })).toThrow(/with marksMet, without id/)
        expect(() => pairedMovesToolsFor({ ...config, studyTools: 'planChecklist' })).toThrow(/pairedMoves/)
    })

    it('check off the plan\'s step on the change that carries it out, the phase line naming what remains, then narrate', async () => {
        const start = await startOf('teaTable', 'TP-1')
        expect(start.claims).toEqual({})
        const moved = await change.handle(start, { changes: [move('cup1', 'table1', 'on', ['s1'])] })
        expect(linesOf(moved)).toEqual(['Moved: [cup1] from [saucer1] onto [table1]. Met: s1.'])
        expect(phaseOf(moved)).toBe('Every step and consequence is checked off, so the record is complete. Call narrate with one sentence saying what happens.')
        expect(stateOf(moved).checklist[0]).toMatchObject({ status: 'met', dependsUpon: ['change 1'] })
        expect(stateOf(await narrate.handle(stateOf(moved), { narration: 'Robin puts the cup on the table.' })).end).toEqual({ narration: 'Robin puts the cup on the table.' })
    })

    it('refuse a whole call whose change names no entry, an empty list, or an id no entry has, with nothing changed', async () => {
        const start = await startOf('teaTable', 'TP-1')
        const answers = await Promise.all([
            change.handle(start, { changes: [{ thing: 'cup1', newPlace: 'table1', placement: 'on' }] }),
            change.handle(start, { changes: [move('cup1', 'table1', 'on', [])] }),
            change.handle(start, { changes: [move('cup1', 'table1', 'on', ['s1']), move('saucer1', 'table1', 'on', ['s9'])] }),
        ])
        expect(answers.map((answer) => textOf(answer).split('\n\n')[0])).toEqual([
            'Not recorded: Change 1: marksMet must name the steps or consequences this change carries out, by their ids.\nNothing was changed.',
            'Not recorded: Change 1: marksMet must name the steps or consequences this change carries out, by their ids.\nNothing was changed.',
            'Not recorded: Change 2: No entry is s9.\nNothing was changed.',
        ])
        answers.forEach((answer) => {
            expect(stateOf(answer).moves).toEqual([])
            expect(statusOf(stateOf(answer))).toEqual({ s1: 'open' })
            expect(stateOf(answer).claims).toEqual({})
        })
    })

    it('check off with alreadyHolds, its why kept, and let an already-so change check off its entry (PM-2)', async () => {
        const start = await startOf('teaTable', 'TP-3')
        const held = await alreadyHolds.handle(start, { entries: [{ entry: 's1', why: '[cup1] is already on [saucer1].' }, { entry: 's9', why: 'x' }] })
        expect(linesOf(held)).toEqual(['Holds: s1.', 'No entry is s9.'])
        expect(stateOf(held).checklist[0]).toMatchObject({ status: 'met', why: '[cup1] is already on [saucer1].' })
        expect(linesOf(await alreadyHolds.handle(stateOf(held), { entries: [{ entry: 's1', why: 'again' }] }))).toEqual(['Already checked off: s1.'])
        expect(errorOf(await alreadyHolds.handle(start, { entries: [{ entry: 's1' }] }))).toBe('Entry 1: entry and why must each be given as a string. Nothing was checked off.')
        const already = await change.handle(start, { changes: [move('cup1', 'saucer1', 'on', ['s1'])] })
        expect(linesOf(already)).toEqual(['Already so: [cup1] on [saucer1]. Met: s1.'])
        expect(stateOf(already).checklist[0]).toMatchObject({ status: 'met', dependsUpon: [] })
    })

    it('leave a refused change\'s entries open and claimed, refusing alreadyHolds on them (rule 3), until cannotMeet ends it', async () => {
        const start = await startOf('teaTable', 'TP-5')
        const refused = await change.handle(start, { changes: [move('spoon1', 'saucer1', 'on', ['s1'])] })
        const [line] = linesOf(refused)
        expect(line).toMatch(/^Not recorded: .+ Still open: s1\.$/)
        expect(Object.keys(stateOf(refused).claims)).toEqual(['s1'])
        const held = await alreadyHolds.handle(stateOf(refused), { entries: [{ entry: 's1', why: 'x' }] })
        expect(linesOf(held)).toEqual([expect.stringMatching(/^Not checked off: s1 was claimed by a change that was not recorded \(.+\); record a change that carries it out, or mark it with cannotMeet\.$/)])
        expect(statusOf(stateOf(held))).toEqual({ s1: 'open' })
        expect(stateOf(await cannotMeet.handle(stateOf(held), { entries: [{ entry: 's1', reason: 'There is no spoon.' }] })).end).toEqual({ cannotRecord: 's1: There is no spoon.' })
    })

    it('clear a claim when a later change carries the entry out, an entry already checked off answered so', async () => {
        const start = await startOf('teaTable', 'TP-2')
        const refused = stateOf(await change.handle(start, { changes: [move('saucer1', 'cup1', 'on', ['s1'])] }))
        expect(Object.keys(refused.claims)).toEqual(['s1'])
        const both = await change.handle(refused, { changes: [move('saucer1', 'cup1', 'on', ['s1']), move('cup1', 'table1', 'on', ['s1'])] })
        expect(linesOf(both)).toEqual(['Moved: [cup1] from [saucer1] onto [table1]. Met: s1.', 'Moved: [saucer1] from [table1] onto [cup1]. Already checked off: s1.'])
        expect(stateOf(both).claims).toEqual({})
    })

    it('reopen an entry a later change supersedes (CS-7, keyed by change), and take method for the step it reopens', async () => {
        const start = await startOf('sideboard', 'TP-19.pbp')
        const held = stateOf(await change.handle(start, { changes: [move('mug1', 'robin1', 'held', ['s1.1'])] }))
        expect(statusOf(held)).toMatchObject({ 's1.1': 'met' })
        const back = await change.handle(held, { changes: [move('mug1', 'sideboard1', 'on', ['s1.4'])] })
        expect(linesOf(back)).toEqual(['Moved: [mug1] from [robin1] onto [sideboard1]. Met: s1.4.', 'Reopened: s1.1; [mug1] has moved since.'])
        expect(statusOf(stateOf(back))).toEqual({ s1: 'open', 's1.1': 'open', 's1.2': 'open', 's1.2.c1': 'open', 's1.3': 'open', 's1.4': 'met' })
        const [first, second] = stateOf(back).actions
        expect(first).toMatchObject({ id: 'change 1', supersededBy: 'change 2' })
        expect(second).toEqual({ id: 'change 2', writes: first.writes })
        const method = await markMethod.handle(stateOf(back), { steps: [{ entry: 's1.1', why: '[mug1] is set back by s1.4.' }, { entry: 's1', why: 'x' }] })
        expect(linesOf(method)).toEqual(['Method: s1.1.', 'Not marked: s1 is the plan\'s own step; mark it with a change\'s marksMet, alreadyHolds or cannotMeet.'])
        expect(errorOf(await narrate.handle(stateOf(method), { narration: 'x' }))).toBe('Not ended. Still open: s1, s1.2, s1.2.c1, s1.3. Check off each with a change\'s marksMet, alreadyHolds, markMethod or cannotMeet first.')
    })
})

describe('the paired-moves node and template', () => {
    it('renders the plan with entry ids, starts every entry open with no claims, and reminds by what the checklist needs', async () => {
        const scene = await persistScene('sideboard')
        const inputs = { scene, actorName: 'Robin', plan: tryToPersistPlans['TP-19.pbp'] }
        const rendered = await renderPrompt(tryToPersistPairedMovesNode, inputs, config as never)
        expect(rendered.prompt).toContain('The plan:\nStep s1: pour [coffee1] from [mug1] into [cup1]\n')
        expect(rendered.prompt).toContain(`- intent: [mug1] rests on [sideboard1]\n\n${DEFAULT_PERSIST_WORDING.instruction}`)
        const start = tryToPersistPairedMovesNode.tools.initial(inputs, config as never) as PairedMovesState & { actor?: unknown }
        expect(start).toMatchObject({ ...checklistOfEntries(planEntries(tryToPersistPlans['TP-19.pbp'])), claims: {}, actor: { handle: 'robin1', name: 'Robin' } })
        expect(tryToPersistPairedMovesNode.tools.remind!(start)).toBe('Still open: s1, s1.1, s1.2, s1.2.c1, s1.3, s1.4. Check off each with a change\'s marksMet, alreadyHolds, markMethod or cannotMeet.')
    })

    it('runs pairedMoves only, and no other node runs it', async () => {
        const scene = await persistScene('teaTable')
        const inputs = { scene, actorName: 'Robin', plan: tryToPersistPlans['TP-1'] }
        expect(() => tryToPersistPairedMovesNode.tools.initial(inputs, { ...config, studyTools: 'planChecklist' } as never)).toThrow(/pairedMoves/)
        expect(() => (tryToPersistStudyNode.tools.tools as (c: unknown) => unknown)(config)).toThrow(/paired-moves template only/)
        expect(() => (tryToPersistPrimedNode.tools.tools as (c: unknown) => LoopTool<PersistToolsState>[])(config)).toThrow(/paired-moves template only/)
        expect(() => tryToPersistPlanChecklistNode.tools.initial(inputs, config as never)).toThrow(/planChecklist/)
        expect(() => planChecklistToolsFor(config)).toThrow(/planChecklist/)
    })

    it('runs the template in one round: a change checking off its entries, method marks and narrate together, ranked, then stopped by code', async () => {
        const calls: ConverseToolsCall[] = []
        const toolUse = (id: string, name: string, input: unknown) => ({ toolUse: { toolUseId: id, name, input } }) as ContentBlock
        const converseTools: ConverseTools = async (call) => {
            calls.push(call)
            return {
                content: [
                    toolUse('n', 'narrate', { narration: 'Robin pours the coffee into the cup.' }),
                    toolUse('w', 'markMethod', { steps: ['s1.1', 's1.2', 's1.3', 's1.4'].map((entry) => ({ entry, why: 'The mug ends where it began.' })) }),
                    toolUse('c', 'changePositions', { changes: [move('coffee1', 'cup1', 'in', ['s1', 's1.2.c1'])] }),
                ],
                stopReason: 'tool_use',
            }
        }
        const result = await runTemplate(tryToPersistPairedMovesTemplate, { terminals: ['placed'], combinations: ['C-1'] }, {
            combinations: { 'C-1': { fixture: 'sideboard', actorName: 'Robin', plan: tryToPersistPlans['TP-19.pbp'] } },
            configurations: { attempt: { base: config } },
            calibration: true, converse: async () => ({ reply: '' }), converseTools, now: () => 'now',
        })
        const outcome = (node: string) => outcomeOf(result as Extract<RunResult, { outcomes: unknown }>, 'C-1', node) as SlotOutcome
        expect(calls).toHaveLength(1)
        expect(outcome('attempt')).toMatchObject({ status: 'done', output: { stop: 'done', rounds: 1 } })
        expect(outcome('read')).toMatchObject({ status: 'done', output: { kind: 'act', narration: 'Robin pours the coffee into the cup.' } })
        expect(outcome('placed')).toMatchObject({ status: 'done', output: { kind: 'act', placed: { coffee1: 'in cup1' } } })
    })
})
