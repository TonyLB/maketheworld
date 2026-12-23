import type { ContentBlock } from '@aws-sdk/client-bedrock-runtime'

import { toolSpecProblems, type LoopTool, type ToolStep } from '../../../llm/toolLoop'
import type { PersistToolsState } from '../../../dataSource/actions/tryToPersist/persistTools'
import { DEFAULT_PERSIST_WORDING } from '../../../dataSource/actions/tryToPersist/persistWording'
import { persistPlanText, persistSceneOf } from '../../../dataSource/actions/tryToPersist/tryToPersistNode'
import { sceneFixture } from '../../../dataSource/positions/ludicCache/sceneFixtures'
import { renderPrompt, type ConverseTools, type ConverseToolsCall } from '../../../llm/graph'
import { outcomeOf, runTemplate, type RunResult, type SlotOutcome } from '../../../llm/graph/run'
import { checklistOfEntries, type CriteriaState } from './criteriaStateTools'
import { tryToPersistPlans } from './corpusPlans'
import { entryLabelsOf, planChecklistToolsFor, planEntries, tryToPersistPlanChecklistNode, type PlanEntry } from './planChecklist'
import { tryToPersistPrimedNode } from './persistCriteria'
import { tryToPersistPlanChecklistTemplate } from './template'
import { tryToPersistStudyNode, type StudyWording, type TryToPersistStudyConfig } from './studyNode'

const studyWording: StudyWording = {
    changePositions: { description: 'Records.', changes: 'The changes.', id: 'A name.', thing: 'The thing.', newPlace: 'Where.', placement: 'How.' },
    markMet: { description: 'Marks met.', met: 'The met.', entry: 'Its id.', dependsUpon: 'Its changes.' },
    markMethod: { description: 'Marks method.', steps: 'The steps.', entry: 'Its id.', why: 'Why.' },
    cannotMeet: { description: 'Ends.', entries: 'The unmeetable.', entry: 'Its id.', reason: 'Why.' },
    narrate: { description: 'Narrates.' },
}
const config: TryToPersistStudyConfig = {
    ...tryToPersistStudyNode.config, wording: DEFAULT_PERSIST_WORDING, studyTools: 'planChecklist', studyScene: 'executor', studyActor: 'handle', studyWording,
}
const tools = planChecklistToolsFor(config)
const [change, markMet, markMethod, cannotMeet, narrate] = tools

const persistScene = async (fixture: string) => {
    const { roomId, actorId, graphs, names, exits } = sceneFixture(fixture)
    return persistSceneOf({ roomId, actorId, graphs, names, ...(exits !== undefined ? { exits } : {}) })
}

/** A plan's checklist on a fixture's world, as the loop starts it. */
const startOf = async (fixture: string, plan: string): Promise<CriteriaState<PlanEntry>> => {
    const scene = await persistScene(fixture)
    return { world: scene.world, handles: scene.handles, moves: [], ...checklistOfEntries(planEntries(tryToPersistPlans[plan])) } as CriteriaState<PlanEntry>
}

const textOf = (step: ToolStep<PersistToolsState>): string => {
    if (!('text' in step)) {
        throw new Error(`no text: ${JSON.stringify(step)}`)
    }
    return step.text
}
const stateOf = (step: ToolStep<PersistToolsState>): CriteriaState<PlanEntry> => {
    if ('error' in step) {
        throw new Error(`refused: ${step.error}`)
    }
    return step.state as CriteriaState<PlanEntry>
}
const errorOf = (step: ToolStep<PersistToolsState>): string => {
    if (!('error' in step)) {
        throw new Error('accepted')
    }
    return step.error
}
const linesOf = (step: ToolStep<PersistToolsState>): string[] => textOf(step).split('\n\nThe scene now:\n\n')[0].split('\n\n')[0].split('\n')
const phaseOf = (step: ToolStep<PersistToolsState>): string => textOf(step).split('\n\n').slice(-1)[0]
const statusOf = (state: CriteriaState) => Object.fromEntries(state.checklist.map(({ name, status }) => [name, status]))

describe('the plan\'s checklist entries (CS-8, CS-10)', () => {
    it('are one step for a base plan, the plan\'s own', () => {
        expect(planEntries(tryToPersistPlans['TP-1'])).toEqual([{ name: 's1', path: tryToPersistPlans['TP-1'].steps[0].path, kind: 'step', says: 'put [cup1] on [table1]', ownStep: true, status: 'open' }])
    })

    it('number sub-steps under their step and consequences within theirs, in render order', () => {
        const names = (plan: string) => planEntries(tryToPersistPlans[plan]).map(({ name, kind, says }) => `${name} ${kind}: ${says}`)
        expect(names('TP-19.pbp')).toEqual([
            's1 step: pour [coffee1] from [mug1] into [cup1]',
            's1.1 step: pick up [mug1]',
            's1.2 step: tilt [mug1] over [cup1]',
            's1.2.c1 consequence: [coffee1] is in [cup1]',
            's1.3 step: turn [mug1] upright',
            's1.4 step: set [mug1] back on [sideboard1]',
        ])
        expect(names('TP-2.expanded')).toEqual([
            's1 step: put [saucer1] on [cup1]',
            's1.1 step: take [cup1] off [saucer1] and put it on [table1]',
            's1.1.c1 consequence: [tea1] stays in [cup1]',
            's1.2 step: put [saucer1] on top of [cup1]',
        ])
        expect(names('TP-8.deferred')).toEqual([
            's1 step: Break [cup1]',
            's1.c1 consequence: [cup1] breaks into [cup-pieces1]',
            's1.c2 consequence: [tea1] spills onto [saucer1]',
        ])
    })

    it('label the plan\'s render, intents and improvised things shown without ids', () => {
        const pbp = tryToPersistPlans['TP-19.pbp']
        expect(persistPlanText(pbp, { entryLabels: entryLabelsOf(planEntries(pbp)) })).toBe([
            'Step s1: pour [coffee1] from [mug1] into [cup1]',
            '  - intent: Pour the coffee from the mug into the cup.',
            '  - step s1.1: pick up [mug1]',
            '    - intent: [mug1] is held',
            '  - step s1.2: tilt [mug1] over [cup1]',
            '    - intent: the coffee pours out',
            '    - consequence s1.2.c1: [coffee1] is in [cup1]',
            '  - step s1.3: turn [mug1] upright',
            '    - intent: [mug1] is upright',
            '  - step s1.4: set [mug1] back on [sideboard1]',
            '    - intent: [mug1] rests on [sideboard1]',
        ].join('\n'))
        const deferred = tryToPersistPlans['TP-8.deferred']
        expect(persistPlanText(deferred, { entryLabels: entryLabelsOf(planEntries(deferred)) }).split('\n')[0]).toMatch(/^Improvise \[cup-pieces1\]: /)
        expect(persistPlanText(tryToPersistPlans['TP-1'], { entryLabels: entryLabelsOf(planEntries(tryToPersistPlans['TP-1'])) })).toBe('Step s1: put [cup1] on [table1]\n  - intent: Put the cup on the table.')
    })
})

describe('the plan-checklist tools', () => {
    it('are changePositions with an id, markMet, markMethod, cannotMeet over entries and narrate, within the schema subset Nova reads', () => {
        expect(tools.map(({ spec }) => spec.name)).toEqual(['changePositions', 'markMet', 'markMethod', 'cannotMeet', 'narrate'])
        expect(tools.flatMap(({ spec }) => toolSpecProblems(spec))).toEqual([])
        expect(markMet.spec.inputSchema.properties.met).toMatchObject({ items: { required: ['entry', 'dependsUpon'] } })
        expect(markMethod.spec.inputSchema.properties.steps).toMatchObject({ items: { properties: { why: { type: 'string', description: 'Why.' } }, required: ['entry', 'why'] } })
        expect(cannotMeet.spec.inputSchema).toMatchObject({ properties: { entries: { items: { required: ['entry', 'reason'] } } }, required: ['entries'] })
        expect(() => planChecklistToolsFor({ ...config, studyWording: { ...studyWording, cannotMeet: { description: 'd', criteria: 'c', criterion: 'n', reason: 'r' } } })).toThrow(/cannotMeet \(over entries\)/)
        expect(() => planChecklistToolsFor({ ...config, studyTools: 'criteriaState' })).toThrow(/planChecklist/)
    })

    it('mark the plan\'s step met on its change in one round, the phase line naming what remains, then narrate', async () => {
        const start = await startOf('teaTable', 'TP-1')
        const moved = await change.handle(start, { changes: [{ id: 'cup-to-table', thing: 'cup1', newPlace: 'table1', placement: 'on' }] })
        expect(phaseOf(moved)).toBe('Still open: s1.')
        const met = await markMet.handle(stateOf(moved), { met: [{ entry: 's1', dependsUpon: ['cup-to-table'] }] })
        expect(linesOf(met)).toEqual(['Met: s1.'])
        expect(phaseOf(met)).toBe('Every step and consequence is marked, so the record is complete. Call narrate with one sentence saying what happens.')
        expect(stateOf(await narrate.handle(stateOf(met), { narration: 'Robin puts the cup on the table.' })).end).toEqual({ narration: 'Robin puts the cup on the table.' })
    })

    it('answer markMet\'s refusals by entry, and a mark with no changes as already holding (CS-11)', async () => {
        const start = await startOf('teaTable', 'TP-3')
        const step = await markMet.handle(start, { met: [{ entry: 's9', dependsUpon: [] }, { entry: 's1', dependsUpon: ['cup-on-saucer'] }] })
        expect(linesOf(step)).toEqual(['No entry is s9.', 'Still open: s1: no change is named cup-on-saucer.'])
        const held = await markMet.handle(stateOf(step), { met: [{ entry: 's1', dependsUpon: [] }] })
        expect(linesOf(held)).toEqual(['Met: s1.'])
        expect(linesOf(await markMet.handle(stateOf(held), { met: [{ entry: 's1', dependsUpon: [] }] }))).toEqual(['Already marked: s1.'])
        expect(errorOf(await markMet.handle(start, { met: [{ criterion: 's1', dependsUpon: [] }] }))).toBe('Entry 1: entry must be a step\'s or consequence\'s id, as the plan shows it, given as a string.')
    })

    it('mark a sub-step method with its why, refuse the plan\'s own step and a consequence, and count method as marked (CS-9)', async () => {
        const start = await startOf('sideboard', 'TP-19.pbp')
        const step = await markMethod.handle(start, { steps: [
            { entry: 's1.1', why: 'The mug is set back by s1.4.' },
            { entry: 's1', why: 'x' },
            { entry: 's1.2.c1', why: 'x' },
            { entry: 's9', why: 'x' },
        ] })
        expect(linesOf(step)).toEqual([
            'Method: s1.1.',
            'Not marked: s1 is the plan\'s own step; mark it with markMet or cannotMeet.',
            'Not marked: s1.2.c1 is a consequence; mark it with markMet or cannotMeet.',
            'No entry is s9.',
        ])
        expect(phaseOf(step)).toBe('Still open: s1, s1.2, s1.2.c1, s1.3, s1.4.')
        const state = stateOf(step)
        expect(state.checklist.find(({ name }) => name === 's1.1')).toMatchObject({ status: 'method', why: 'The mug is set back by s1.4.' })
        expect(linesOf(await markMethod.handle(state, { steps: [{ entry: 's1.1', why: 'again' }] }))).toEqual(['Already marked: s1.1.'])
        expect(errorOf(await markMethod.handle(state, { steps: [{ entry: 's1.3' }] }))).toBe('Entry 1: entry and why must each be given as a string. Nothing was marked.')
        // Every sub-step method, the step and its consequence met: narrate is accepted.
        const methods = stateOf(await markMethod.handle(state, { steps: ['s1.2', 's1.3', 's1.4'].map((entry) => ({ entry, why: 'No lasting place.' })) }))
        expect(errorOf(await narrate.handle(methods, { narration: 'x' }))).toBe('Not ended. Still open: s1, s1.2.c1. Mark each with markMet, markMethod or cannotMeet first.')
        const marked = stateOf(await markMet.handle(methods, { met: [{ entry: 's1', dependsUpon: [] }, { entry: 's1.2.c1', dependsUpon: [] }] }))
        expect(statusOf(marked)).toEqual({ s1: 'met', 's1.1': 'method', 's1.2': 'method', 's1.2.c1': 'met', 's1.3': 'method', 's1.4': 'method' })
        expect(stateOf(await narrate.handle(marked, { narration: 'Robin pours the coffee.' })).end).toEqual({ narration: 'Robin pours the coffee.' })
    })

    it('end with cannotMeet over entries, its reasons joined by entry, and refuse an unknown entry with nothing ended', async () => {
        const start = await startOf('teaTable', 'TP-8.deferred')
        expect(errorOf(await cannotMeet.handle(start, { entries: [{ entry: 's7', reason: 'x' }] }))).toBe('No entry is s7. Nothing was ended.')
        const ended = stateOf(await cannotMeet.handle(start, { entries: [{ entry: 's1', reason: 'No position breaks a cup.' }, { entry: 's1.c1', reason: 'The pieces are not in the scene.' }] }))
        expect(ended.end).toEqual({ cannotRecord: 's1: No position breaks a cup.; s1.c1: The pieces are not in the scene.' })
        expect(statusOf(ended)).toMatchObject({ s1: 'cannotMeet', 's1.c1': 'cannotMeet', 's1.c2': 'open' })
    })
})

describe('the plan-checklist node and template', () => {
    it('renders the plan with entry ids, starts every entry open, and reminds by what the checklist needs', async () => {
        const scene = await persistScene('sideboard')
        const inputs = { scene, actorName: 'Robin', plan: tryToPersistPlans['TP-19.pbp'] }
        const rendered = await renderPrompt(tryToPersistPlanChecklistNode, inputs, config as never)
        expect(rendered.prompt).toContain('The plan:\nStep s1: pour [coffee1] from [mug1] into [cup1]\n')
        expect(rendered.prompt).toContain('    - consequence s1.2.c1: [coffee1] is in [cup1]\n')
        expect(rendered.prompt).toContain(`- intent: [mug1] rests on [sideboard1]\n\n${DEFAULT_PERSIST_WORDING.instruction}`)
        expect(rendered.prompt).not.toContain('What the action leaves true')
        const start = tryToPersistPlanChecklistNode.tools.initial(inputs, config as never) as CriteriaState<PlanEntry> & { actor?: unknown }
        expect(statusOf(start)).toEqual({ s1: 'open', 's1.1': 'open', 's1.2': 'open', 's1.2.c1': 'open', 's1.3': 'open', 's1.4': 'open' })
        expect(start.actor).toEqual({ handle: 'robin1', name: 'Robin' })
        expect(tryToPersistPlanChecklistNode.tools.remind!(start)).toBe('Still open: s1, s1.1, s1.2, s1.2.c1, s1.3, s1.4. Mark each with markMet, markMethod or cannotMeet.')
        const done = { ...start, checklist: start.checklist.map((entry) => ({ ...entry, status: 'met' as const })) }
        expect(tryToPersistPlanChecklistNode.tools.remind!(done)).toBe('Every step and consequence is marked. Call narrate with one sentence saying what happens.')
    })

    it('runs planChecklist only, and no other node runs it', async () => {
        const scene = await persistScene('teaTable')
        const inputs = { scene, actorName: 'Robin', plan: tryToPersistPlans['TP-1'] }
        expect(() => tryToPersistPlanChecklistNode.tools.initial(inputs, { ...config, studyTools: 'criteriaState' } as never)).toThrow(/planChecklist/)
        expect(() => (tryToPersistStudyNode.tools.tools as (c: unknown) => unknown)(config)).toThrow(/plan-checklist template only/)
        expect(() => (tryToPersistPrimedNode.tools.tools as (c: unknown) => LoopTool<PersistToolsState>[])(config)).toThrow(/plan-checklist template only/)
    })

    it('runs the template in one round: a move, method and met marks and narrate together, ranked, then stopped by code; the act read', async () => {
        const calls: ConverseToolsCall[] = []
        const toolUse = (id: string, name: string, input: unknown) => ({ toolUse: { toolUseId: id, name, input } }) as ContentBlock
        const converseTools: ConverseTools = async (call) => {
            calls.push(call)
            return {
                content: [
                    toolUse('n', 'narrate', { narration: 'Robin pours the coffee into the cup.' }),
                    toolUse('m', 'markMet', { met: [{ entry: 's1', dependsUpon: ['coffee-to-cup'] }, { entry: 's1.2.c1', dependsUpon: ['coffee-to-cup'] }] }),
                    toolUse('w', 'markMethod', { steps: ['s1.1', 's1.2', 's1.3', 's1.4'].map((entry) => ({ entry, why: 'The mug ends where it began.' })) }),
                    toolUse('c', 'changePositions', { changes: [{ id: 'coffee-to-cup', thing: 'coffee1', newPlace: 'cup1', placement: 'in' }] }),
                ],
                stopReason: 'tool_use',
            }
        }
        const result = await runTemplate(tryToPersistPlanChecklistTemplate, { terminals: ['placed'], combinations: ['C-1'] }, {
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
