import type { ContentBlock } from '@aws-sdk/client-bedrock-runtime'

import { Plan, type ActionPlan } from '../../../dataSource/actions/actionPlan/actionPlan'
import { PersistPlan } from '../../../dataSource/actions/tryToPersist/persistPlan'
import { dropDurabilityOnRevision } from '../../../dataSource/actions/tryToPersist/durabilityHook'
import type { PersistToolsState } from '../../../dataSource/actions/tryToPersist/persistTools'
import { DEFAULT_PERSIST_WORDING } from '../../../dataSource/actions/tryToPersist/persistWording'
import { persistSceneOf, type PersistReading } from '../../../dataSource/actions/tryToPersist/tryToPersistNode'
import { sceneFixture } from '../../../dataSource/positions/ludicCache/sceneFixtures'
import { renderPrompt, type ConverseTools } from '../../../llm/graph'
import { outcomeOf, runTemplate, type RunResult, type SlotOutcome } from '../../../llm/graph/run'
import { toolSpecProblems, type ToolStep } from '../../../llm/toolLoop'
import { tryToPersistEffects, tryToPersistPlans } from './corpusPlans'
import { lastingSplitRank, lastingSplitToolsFor, tryToPersistLastingSplitNode, type LastingSplitState } from './lastingSplit'
import { CLASSIFY_BINDER } from './classifyBinder'
import { entriesOf } from './criteriaStateTools'
import { claimsOf } from './pairedMoves'
import { planEntriesIn } from './planChecklist'
import { netPlacementOf, placementOf, tryToPersistLastingSplitTemplate } from './template'
import { tryToPersistStudyNode, type StudyWording, type TryToPersistStudyConfig } from './studyNode'

const studyWording: StudyWording = {
    changePositions: { description: 'Records.', changes: 'The changes.', thing: 'The thing.', newPlace: 'Where.', placement: 'How.', marksMet: 'The entries it carries out.' },
    assertPositions: { description: 'Asserts.', assertions: 'The assertions.', thing: 'The thing.', place: 'Where.', placement: 'How.', marksMet: 'The entries it carries out.' },
    outsideTheRecord: { description: 'Outside.', entries: 'The entries.', kind: 'The kind.' },
    cannotMeet: { description: 'Ends.', entries: 'The unmeetable.', entry: 'Its id.', reason: 'Why.' },
    narrate: { description: 'Narrates.' },
}
const config: TryToPersistStudyConfig = {
    ...tryToPersistStudyNode.config, wording: DEFAULT_PERSIST_WORDING, studyTools: 'lastingSplit', studyScene: 'executor', studyActor: 'handle', studyWording,
}
const tools = lastingSplitToolsFor(config)
const [change, assert, outside, cannotMeet, narrate] = tools

const persistScene = async (fixture: string) => {
    const { roomId, actorId, graphs, names, exits } = sceneFixture(fixture)
    return persistSceneOf({ roomId, actorId, graphs, names, ...(exits !== undefined ? { exits } : {}) })
}

/** A case's plan, classified by its hand verdicts. */
const classified = (plan: string): ActionPlan => PersistPlan.classified(tryToPersistPlans[plan], tryToPersistEffects[plan])

const startOf = async (fixture: string, plan: string): Promise<LastingSplitState> => {
    const inputs = { scene: await persistScene(fixture), actorName: 'Robin', plan: classified(plan) }
    return tryToPersistLastingSplitNode.tools.initial(inputs, config as never) as LastingSplitState
}

const textOf = (step: ToolStep<PersistToolsState>): string => {
    if (!('text' in step)) {
        throw new Error(`no text: ${JSON.stringify(step)}`)
    }
    return step.text
}
const stateOf = (step: ToolStep<PersistToolsState>): LastingSplitState => {
    if ('error' in step) {
        throw new Error(`refused: ${step.error}`)
    }
    return step.state as LastingSplitState
}
const linesOf = (step: ToolStep<PersistToolsState>): string[] => textOf(step).split('\n\nThe scene now:\n\n')[0].split('\n\n')[0].split('\n')
const statusOf = (state: PersistToolsState) => Object.fromEntries(planEntriesIn(state).map(({ name, status }) => [name, status]))
/** The claims of refused changes, by entry id, as the state holds them on the plan. */
const claimsIn = (state: PersistToolsState) => claimsOf(entriesOf(state as LastingSplitState))
const move = (thing: string, newPlace: string, placement: string, marksMet: unknown) => ({ thing, newPlace, placement, marksMet })
const holds = (thing: string, place: string, placement: string, marksMet: unknown) => ({ thing, place, placement, marksMet })

describe('the lasting-split tools', () => {
    it('are changePositions with marksMet, assertPositions, outsideTheRecord, cannotMeet and narrate, with no markMethod or alreadyHolds, within the schema subset Nova reads', () => {
        expect(tools.map(({ spec }) => spec.name)).toEqual(['changePositions', 'assertPositions', 'outsideTheRecord', 'cannotMeet', 'narrate'])
        expect(outside.spec.inputSchema).toMatchObject({ required: ['entries', 'kind'], properties: { kind: { enum: ['in space', 'relative to another'] } } })
        const { outsideTheRecord: _o, ...noOutside } = studyWording
        expect(() => lastingSplitToolsFor({ ...config, studyWording: noOutside })).toThrow(/outsideTheRecord/)
        expect(tools.flatMap(({ spec }) => toolSpecProblems(spec))).toEqual([])
        expect(assert.spec.inputSchema.properties.assertions).toMatchObject({ items: { required: ['thing', 'place', 'placement', 'marksMet'] } })
        expect(() => lastingSplitToolsFor({ ...config, studyWording: { ...studyWording, markMethod: { description: 'd', steps: 's', entry: 'e', why: 'w' } } })).toThrow(/none for alreadyHolds or markMethod/)
        const { assertPositions: _a, ...noAssert } = studyWording
        expect(() => lastingSplitToolsFor({ ...config, studyWording: noAssert })).toThrow(/assertPositions/)
        expect(() => lastingSplitToolsFor({ ...config, studyTools: 'pairedMoves' })).toThrow(/lastingSplit/)
    })

    it('rank an assertion and outsideTheRecord with changePositions, so a round runs them in call order', () => {
        expect(['changePositions', 'assertPositions', 'outsideTheRecord', 'cannotMeet', 'narrate'].map((name) => lastingSplitRank({ name, input: {} } as never))).toEqual([0, 0, 0, 2, 3])
    })

    it('carry out the plan\'s step on its change, keeping edge (a), then narrate', async () => {
        const start = await startOf('teaTable', 'TP-1')
        const moved = await change.handle(start, { changes: [move('cup1', 'table1', 'on', ['s1'])] })
        expect(linesOf(moved)).toEqual(['Moved: [cup1] from [saucer1] onto [table1]. Carries out: s1.'])
        expect(planEntriesIn(stateOf(moved))[0]).toEqual(expect.not.objectContaining({ dependsUpon: expect.anything() }))
        const unnamed = await change.handle(start, { changes: [{ thing: 'cup1', newPlace: 'table1', placement: 'on' }] })
        expect(textOf(unnamed).split('\n\n')[0]).toBe('Not recorded: Change 1: marksMet must name the steps or consequences this change carries out, by their ids.\nNothing was changed.')
        expect(stateOf(await narrate.handle(stateOf(moved), { narration: 'Robin puts the cup on the table.' })).end).toEqual({ narration: 'Robin puts the cup on the table.' })
    })

    it('record a round trip step by step, the set-back reopening nothing, how the mug is turned is answered outside the record', async () => {
        const start = await startOf('sideboard', 'TP-19.pbp')
        expect(statusOf(start)).toEqual({ s1: 'open', s2: 'open', c1: 'open', s3: 'open', s4: 'open' })
        const held = stateOf(await change.handle(start, { changes: [move('mug1', 'robin1', 'held', ['s1'])] }))
        const poured = stateOf(await change.handle(held, { changes: [move('coffee1', 'cup1', 'in', ['c1'])] }))
        const turned = await outside.handle(poured, { entries: ['s2', 's3'], kind: 'in space' })
        expect(textOf(turned)).toBe('Outside the record: s2, s3 (how a thing is placed in space).\n\nStill to answer: s4.')
        expect(stateOf(turned).moves).toEqual(poured.moves)
        expect(planEntriesIn(stateOf(turned)).filter(({ name }) => name === 's2' || name === 's3').map(({ why }) => why)).toEqual(['how a thing is placed in space', 'how a thing is placed in space'])
        const back = await change.handle(stateOf(turned), { changes: [move('mug1', 'sideboard1', 'on', ['s4'])] })
        expect(linesOf(back)).toEqual(['Moved: [mug1] from [robin1] onto [sideboard1]. Carries out: s4.'])
        expect(statusOf(stateOf(back))).toEqual({ s1: 'met', s2: 'met', c1: 'met', s3: 'met', s4: 'met' })
    })

    it('refuse outsideTheRecord whole on any fault, answering nothing: no entries, a kind off the list, an unknown or answered entry, a claimed one (rule 3)', async () => {
        const start = await startOf('sideboard', 'TP-19.pbp')
        const answer = async (state: LastingSplitState, input: Record<string, unknown>) => textOf(await outside.handle(state, input)).split('\n\n')[0]
        expect(await answer(start, { entries: [], kind: 'in space' })).toBe('Not answered: entries must be a list of the ids of the steps and consequences the record doesn\'t keep, as the plan shows them.\nNothing was answered.')
        expect(await answer(start, { entries: ['s2'], kind: 'broken' })).toBe('Not answered: kind must be one of: in space, relative to another.\nNothing was answered.')
        expect(await answer(start, { entries: ['s2', 's9'], kind: 'in space' })).toMatch(/^Not answered: .*s9.*\nNothing was answered\.$/)
        const tilted = stateOf(await outside.handle(start, { entries: ['s2'], kind: 'in space' }))
        expect(await answer(tilted, { entries: ['s2'], kind: 'relative to another' })).toBe('Not answered: Already answered: s2.\nNothing was answered.')
        const claimed = stateOf(await change.handle(start, { changes: [move('mug1', 'coffee1', 'on', ['s3'])] }))
        expect(await answer(claimed, { entries: ['s2', 's3'], kind: 'in space' })).toMatch(/^Not answered: s3 was claimed by a change that was not recorded \(.*\); record a change that carries it out, or answer it with cannotMeet\.\nNothing was answered\.$/)
        expect(statusOf(stateOf(await outside.handle(claimed, { entries: ['s2', 's3'], kind: 'in space' })))).toMatchObject({ s2: 'open', s3: 'open' })
        // TP-8's break is no kind on the list, so it is still cannotMeet's.
        const broken = await startOf('teaTable', 'TP-8')
        expect(await answer(broken, { entries: ['s1'], kind: 'broken' })).toMatch(/^Not answered: kind must be one of/)
    })

    it('answer an assertion that holds by carrying out its entries, and one that doesn\'t by where the thing is', async () => {
        const start = await startOf('teaTable', 'TP-3')
        const held = await assert.handle(start, { assertions: [holds('cup1', 'saucer1', 'on', ['s1'])] })
        expect(linesOf(held)).toEqual(['Holds: [cup1] on [saucer1]. Carries out: s1.'])
        expect(statusOf(stateOf(held))).toEqual({ s1: 'met' })
        expect(stateOf(held).moves).toEqual([])
        expect(linesOf(await assert.handle(stateOf(held), { assertions: [holds('cup1', 'saucer1', 'on', ['s1'])] }))).toEqual(['Holds: [cup1] on [saucer1]. Already answered: s1.'])
        const wrong = await assert.handle(start, { assertions: [holds('cup1', 'table1', 'on', ['s1']), holds('spoon1', 'saucer1', 'on', ['s1'])] })
        expect(linesOf(wrong)).toEqual([
            'Does not hold: [cup1] is on [saucer1]. Still to answer: s1.',
            'Does not hold: There is no [spoon1] in the scene. Still to answer: s1.',
        ])
        // Under the actor's handle a place naming nothing refuses the whole call, as for a change (L-23).
        expect(textOf(await assert.handle(start, { assertions: [holds('cup1', 'shelf1', 'on', ['s1'])] })).split('\n\n')[0]).toBe('Not answered: Assertion 1: There is no [shelf1] in the scene.\nNothing was answered.')
        expect(statusOf(stateOf(wrong))).toEqual({ s1: 'open' })
        expect(claimsIn(stateOf(wrong))).toEqual({})
        const malformed = await assert.handle(start, { assertions: [{ thing: 'cup1', place: 'saucer1', placement: 'on' }] })
        expect(textOf(malformed).split('\n\n')[0]).toBe('Not answered: Assertion 1: marksMet must name the steps or consequences this assertion carries out, by their ids.\nNothing was answered.')
        expect(textOf(await assert.handle(start, { assertions: [{ thing: 'cup1', placement: 'on', marksMet: ['s1'] }] })).split('\n\n')[0])
            .toBe('Not answered: Assertion 1: thing, place and placement must each be given as a string.\nNothing was answered.')
    })

    it('test an assertion in the record as the changes recorded before it leave it', async () => {
        const start = await startOf('teaTable', 'TP-2.expanded')
        const before = await assert.handle(start, { assertions: [holds('cup1', 'table1', 'on', ['s1'])] })
        expect(linesOf(before)).toEqual(['Does not hold: [cup1] is on [saucer1]. Still to answer: s1.'])
        const moved = stateOf(await change.handle(start, { changes: [move('cup1', 'table1', 'on', ['s1'])] }))
        const after = await assert.handle(moved, { assertions: [holds('tea1', 'cup1', 'in', ['c1'])] })
        expect(linesOf(after)).toEqual(['Holds: [tea1] in [cup1]. Carries out: c1.'])
        expect(statusOf(stateOf(after))).toEqual({ s1: 'met', c1: 'met', s2: 'open' })
    })

    it('refuse an assertion on an entry a refused change claimed (rule 3), leaving cannotMeet', async () => {
        const start = await startOf('teaTable', 'TP-5')
        const refused = stateOf(await change.handle(start, { changes: [move('spoon1', 'saucer1', 'on', ['s1'])] }))
        expect(Object.keys(claimsIn(refused))).toEqual(['s1'])
        const asserted = await assert.handle(refused, { assertions: [holds('cup1', 'saucer1', 'on', ['s1'])] })
        expect(linesOf(asserted)).toEqual([
            'Holds: [cup1] on [saucer1].',
            expect.stringMatching(/^Not answered: s1 was claimed by a change that was not recorded \(.+\); record a change that carries it out, or answer it with cannotMeet\.$/),
        ])
        expect(statusOf(stateOf(asserted))).toEqual({ s1: 'open' })
        expect(stateOf(await cannotMeet.handle(stateOf(asserted), { entries: [{ entry: 's1', reason: 'There is no spoon.' }] })).end).toEqual({ cannotRecord: 's1: There is no spoon.' })
    })
})

describe('the lasting-split node and template', () => {
    it('renders a classified plan with its passing steps as happens lines, starts on its lasting entries, and reminds with its tools', async () => {
        const inputs = { scene: await persistScene('sideboard'), actorName: 'Robin', plan: classified('TP-19.pbp') }
        const { prompt } = await renderPrompt(tryToPersistLastingSplitNode, inputs, config as never)
        expect(prompt).toContain('  - step s2: tilt [mug1] over [cup1]\n')
        expect(prompt).toContain('    - consequence c1: [coffee1] is in [cup1]\n')
        expect(prompt).toContain('  - step s3: turn [mug1] upright\n')
        expect(prompt).toContain('  - step s4: set [mug1] back on [sideboard1]\n')
        const passing = { ...inputs, plan: PersistPlan.classified(tryToPersistPlans['TP-19.pbp'], { ...tryToPersistEffects['TP-19.pbp'], 'tilt-mug1-over': 'transient' }) }
        expect((await renderPrompt(tryToPersistLastingSplitNode, passing, config as never)).prompt).toContain('  - in passing, tilt [mug1] over [cup1]\n')
        const start = tryToPersistLastingSplitNode.tools.initial(inputs, config as never)
        expect(tryToPersistLastingSplitNode.tools.remind!(start)).toBe('Still to answer: s1, s2, c1, s3, s4. Answer each with changePositions, assertPositions, outsideTheRecord or cannotMeet.')
    })

    it('refuses an unclassified plan, and runs lastingSplit only, which no other node runs', async () => {
        const inputs = { scene: await persistScene('teaTable'), actorName: 'Robin', plan: tryToPersistPlans['TP-1'] }
        expect(() => tryToPersistLastingSplitNode.tools.initial(inputs, config as never)).toThrow(/not classified/)
        await expect(renderPrompt(tryToPersistLastingSplitNode, inputs, config as never)).rejects.toThrow(/not classified/)
        const ok = { ...inputs, plan: classified('TP-1') }
        expect(() => tryToPersistLastingSplitNode.tools.initial(ok, { ...config, studyTools: 'pairedMoves' } as never)).toThrow(/lastingSplit/)
        expect(() => (tryToPersistStudyNode.tools.tools as (c: unknown) => unknown)(config)).toThrow(/lasting-split template only/)
    })

    it('grades on production\'s netting: a round trip done or ignored the same, a thing not returned listed', async () => {
        const scene = await persistScene('sideboard')
        const id = (handle: string) => scene.handles.find((entry) => entry.handle === handle)!.id as never
        const mug = { moved: id('mug1'), from: id('sideboard1'), to: scene.world.actorId, }
        const back = { moved: id('mug1'), from: scene.world.actorId, to: id('sideboard1'), hostingKind: 'On' as const }
        const pour = { moved: id('coffee1'), from: id('mug1'), to: id('cup1'), hostingKind: 'In' as const }
        const act = (moves: unknown[]): PersistReading => ({ kind: 'act', moves, narration: 'n' }) as unknown as PersistReading
        expect(netPlacementOf(scene, act([mug, pour, back]))).toEqual({ kind: 'act', placed: { coffee1: 'in cup1' } })
        expect(netPlacementOf(scene, act([pour]))).toEqual({ kind: 'act', placed: { coffee1: 'in cup1' } })
        expect(placementOf(scene, act([mug, pour, back]))).toEqual({ kind: 'act', placed: { mug1: 'on sideboard1', coffee1: 'in cup1' } })
        expect(netPlacementOf(scene, act([mug, pour]))).toEqual({ kind: 'act', placed: { mug1: 'you', coffee1: 'in cup1' } })
        expect(netPlacementOf(scene, { kind: 'cannotRecord', reason: 'r' } as PersistReading)).toEqual({ kind: 'cannotRecord' })
    })

    it('runs the template in one round: the plan classified, changes and an assertion in call order, the round trip graded net, then stopped by code', async () => {
        const toolUse = (id: string, name: string, input: unknown) => ({ toolUse: { toolUseId: id, name, input } }) as ContentBlock
        const converseTools: ConverseTools = async () => ({
            content: [
                toolUse('n', 'narrate', { narration: 'Robin pours the coffee into the cup.' }),
                toolUse('a', 'changePositions', { changes: [move('mug1', 'robin1', 'held', ['s1'])] }),
                toolUse('b', 'changePositions', { changes: [move('coffee1', 'cup1', 'in', ['c1'])] }),
                toolUse('h', 'assertPositions', { assertions: [holds('mug1', 'robin1', 'held', ['s1'])] }),
                toolUse('o', 'outsideTheRecord', { entries: ['s2', 's3'], kind: 'in space' }),
                toolUse('c', 'changePositions', { changes: [move('mug1', 'sideboard1', 'on', ['s4'])] }),
            ],
            stopReason: 'tool_use',
        })
        const run = (effects: unknown) => runTemplate(tryToPersistLastingSplitTemplate, { terminals: ['placed'], combinations: ['C-1'] }, {
            combinations: { 'C-1': { fixture: 'sideboard', actorName: 'Robin', plan: tryToPersistPlans['TP-19.pbp'], effects } },
            configurations: { attempt: { base: config } },
            calibration: true, converse: async () => ({ reply: '' }), converseTools, now: () => 'now',
        })
        const result = await run(tryToPersistEffects['TP-19.pbp'])
        const outcome = (node: string) => outcomeOf(result as Extract<RunResult, { outcomes: unknown }>, 'C-1', node) as SlotOutcome
        expect(outcome('attempt')).toMatchObject({ status: 'done', output: { stop: 'done', rounds: 1 } })
        expect(outcome('read')).toMatchObject({ status: 'done', output: { kind: 'act', narration: 'Robin pours the coffee into the cup.' } })
        expect(outcome('placed')).toMatchObject({ status: 'done', output: { kind: 'act', placed: { coffee1: 'in cup1' } } })
        // The template's hook section: the classified plan carries persist's merge hook, and writes the same plain form as before hooks.
        const classifiedOutput = (outcome('classify') as Extract<SlotOutcome, { output: unknown }>).output as Plan
        expect(classifiedOutput.hooks).toEqual([dropDurabilityOnRevision])
        expect(JSON.stringify(classifiedOutput)).toBe(JSON.stringify(PersistPlan.classified(tryToPersistPlans['TP-19.pbp'], tryToPersistEffects['TP-19.pbp'])))
        const { 'tilt-mug1-over': _t, ...unclassified } = tryToPersistEffects['TP-19.pbp']
        const refused = await run(unclassified)
        expect(outcomeOf(refused as Extract<RunResult, { outcomes: unknown }>, 'C-1', 'classify')).toMatchObject({ status: 'refused', problems: [expect.stringMatching(/no verdict for tilt-mug1-over/)] })
        // Persist's own plan class, written by the binder the built-in configuration names; a verdict for no step refuses the node too.
        expect(classifiedOutput).toBeInstanceOf(PersistPlan)
        expect(tryToPersistLastingSplitTemplate.nodes.classify.node.config).toEqual({ binder: { name: 'classify', version: CLASSIFY_BINDER.version } })
        const stray = await run({ ...tryToPersistEffects['TP-19.pbp'], 'no-such-step': 'transient' })
        expect(outcomeOf(stray as Extract<RunResult, { outcomes: unknown }>, 'C-1', 'classify')).toMatchObject({ status: 'refused', problems: [expect.stringMatching(/classify "no-such-step" names no step/)] })
    })
})

describe('the lasting split with its stubs and gated cannotMeet (the criteriaState plan, Slice 4g)', () => {
    const { cannotMeet: _entryReason, ...unstubbed } = studyWording
    const stubbedWording: StudyWording = {
        ...unstubbed,
        cannotMeet: { description: 'Ends, for refused entries.', entries: 'The refused.' },
        changeThing: { description: 'Changes what a thing is.', thing: 'The thing.', change: 'The change.', marksMet: 'The entries.' },
        setState: { description: 'Sets a state.', thing: 'The thing.', state: 'The state.', marksMet: 'The entries.' },
        relate: { description: 'Relates.', thing: 'The thing.', other: 'The other.', relation: 'The relation.', marksMet: 'The entries.' },
        unrelate: { description: 'Unrelates.', thing: 'The thing.', other: 'The other.', marksMet: 'The entries.' },
    }
    const stubbed: TryToPersistStudyConfig = { ...config, studyWording: stubbedWording }
    const stubbedTools = lastingSplitToolsFor(stubbed)
    const named = (name: string) => stubbedTools.find(({ spec }) => spec.name === name)!
    const [sChange, , , changeThing, setState, relate, unrelate, gated] = stubbedTools
    const stubbedStart = async (fixture: string, plan: string): Promise<LastingSplitState> => {
        const inputs = { scene: await persistScene(fixture), actorName: 'Robin', plan: classified(plan) }
        return tryToPersistLastingSplitNode.tools.initial(inputs, stubbed as never) as LastingSplitState
    }
    const errorOf = (step: ToolStep<PersistToolsState>): string => {
        if (!('error' in step)) {
            throw new Error(`not refused: ${JSON.stringify(step)}`)
        }
        return step.error
    }

    it('are the four stubs beside the scene\'s tools, cannotMeet by id alone, within the schema subset Nova reads; the stubs and the ids-only cannotMeet come together', () => {
        expect(stubbedTools.map(({ spec }) => spec.name)).toEqual(['changePositions', 'assertPositions', 'outsideTheRecord', 'changeThing', 'setState', 'relate', 'unrelate', 'cannotMeet', 'narrate'])
        expect(stubbedTools.flatMap(({ spec }) => toolSpecProblems(spec))).toEqual([])
        expect(named('relate').spec.inputSchema).toMatchObject({ required: ['thing', 'other', 'relation', 'marksMet'] })
        expect(named('unrelate').spec.inputSchema).toMatchObject({ required: ['thing', 'other', 'marksMet'] })
        expect(named('cannotMeet').spec.inputSchema).toMatchObject({ required: ['entries'], properties: { entries: { type: 'array' } } })
        const { setState: _s, ...threeStubs } = stubbedWording
        expect(() => lastingSplitToolsFor({ ...config, studyWording: threeStubs })).toThrow(/all four; missing setState/)
        expect(() => lastingSplitToolsFor({ ...config, studyWording: { ...stubbedWording, cannotMeet: studyWording.cannotMeet } })).toThrow(/stubs come with cannotMeet by id alone/)
        expect(() => lastingSplitToolsFor({ ...config, studyWording: { ...studyWording, cannotMeet: stubbedWording.cannotMeet } })).toThrow(/stubs come with cannotMeet by id alone/)
        expect(['changeThing', 'setState', 'relate', 'unrelate', 'cannotMeet'].map((name) => lastingSplitRank({ name, input: {} } as never))).toEqual([2, 2, 2, 2, 2])
    })

    it('end the command on a stub, writing nothing, the entries marked cannotMeet with code\'s reason (CS-14 (b))', async () => {
        const start = await stubbedStart('teaTable', 'TP-8')
        const broken = await changeThing.handle(start, { thing: '[cup1]', change: 'breaks into pieces', marksMet: ['s1'] })
        expect(textOf(broken)).toBe('Ended with nothing changed: there\'s no way to record a change to [cup1] yet (breaks into pieces). Answers: s1.')
        expect(stateOf(broken).end).toEqual({ cannotRecord: 's1: there\'s no way to record a change to [cup1] yet (breaks into pieces)' })
        expect(stateOf(broken).moves).toEqual([])
        expect(planEntriesIn(stateOf(broken))[0]).toMatchObject({ status: 'cannotMeet', why: 'there\'s no way to record a change to [cup1] yet (breaks into pieces)' })
        expect(errorOf(await gated.handle(stateOf(broken), { entries: ['s1'] }))).toMatch(/already ended/)
        expect(textOf(await setState.handle(start, { thing: 'cup1', state: 'full', marksMet: ['s1'] }))).toBe('Ended with nothing changed: there\'s no way to record [cup1]\'s state yet (full). Answers: s1.')
        expect(textOf(await relate.handle(start, { thing: 'cup1', other: 'saucer1', relation: 'glued to', marksMet: ['s1'] }))).toBe('Ended with nothing changed: there\'s no way to record [cup1] glued to [saucer1] yet. Answers: s1.')
    })

    it('end a relation the record shows with unrelate, the relation read from the record; refuse one it doesn\'t for the scene, claiming the entries', async () => {
        const start = await stubbedStart('teaTable', 'TP-4')
        expect(textOf(await unrelate.handle(start, { thing: 'table1', other: 'teapot1', marksMet: ['s1'] })))
            .toBe('Ended with nothing changed: there\'s no way to record [teapot1] no longer glued to [table1] yet. Answers: s1.')
        const none = await unrelate.handle(start, { thing: 'cup1', other: 'table1', marksMet: ['s1'] })
        expect(textOf(none)).toBe('Not ended: The record shows nothing joining [cup1] and [table1]. Still to answer: s1.')
        expect(claimsIn(stateOf(none))).toEqual({ s1: 'The record shows nothing joining [cup1] and [table1].' })
        expect(stateOf(none).end).toBeUndefined()
    })

    it('refuse a stub for its shape with no claim, and for a handle the scene lacks with one', async () => {
        const start = await stubbedStart('teaTable', 'TP-8')
        const shapes = [
            { thing: 'cup1', marksMet: ['s1'] },
            { thing: 'cup1', change: 'breaks', marksMet: [] },
            { thing: 'cup1', change: 'breaks', marksMet: ['s9'] },
        ]
        const answers = await Promise.all(shapes.map((input) => changeThing.handle(start, input)))
        expect(answers.map(textOf)).toEqual([
            'Not ended: change must be given as a string.',
            'Not ended: marksMet must name the steps or consequences this carries out, by their ids.',
            expect.stringMatching(/^Not ended: .*s9/),
        ])
        answers.forEach((answer) => expect(claimsIn(stateOf(answer))).toEqual({}))
        const missing = await changeThing.handle(start, { thing: 'vase1', change: 'breaks', marksMet: ['s1'] })
        expect(textOf(missing)).toBe('Not ended: There is no [vase1] in the scene. Still to answer: s1.')
        expect(claimsIn(stateOf(missing))).toEqual({ s1: 'There is no [vase1] in the scene.' })
    })

    it('gate cannotMeet on an attempt (CS-15): refused whole while any entry it names is unclaimed; accepted on a claim, with the record\'s reason', async () => {
        const start = await stubbedStart('teaTable', 'TP-5')
        expect(errorOf(await gated.handle(start, { entries: ['s1'] })))
            .toBe('Not ended: s1 hasn\'t been refused by the record. Try a change for it first, or answer it with changeThing, setState, relate or unrelate. cannotMeet answers only what the record has refused.')
        expect(errorOf(await gated.handle(start, { entries: [] }))).toMatch(/^Not ended: entries must be a list/)
        const refused = stateOf(await sChange.handle(start, { changes: [move('spoon1', 'saucer1', 'on', ['s1'])] }))
        const claim = claimsIn(refused).s1
        expect(claim).toBe('There is no [spoon1] in the scene.')
        const ended = await gated.handle(refused, { entries: ['s1'] })
        expect(textOf(ended)).toBe('Ended with nothing changed: s1 (There is no [spoon1] in the scene).')
        expect(stateOf(ended).end).toEqual({ cannotRecord: 's1: There is no [spoon1] in the scene' })
        expect(planEntriesIn(stateOf(ended))[0]).toMatchObject({ status: 'cannotMeet', why: 'There is no [spoon1] in the scene' })
    })

    it('claim the entries of a change refused whole for the scene (an unknown place), and none for a call refused for its shape', async () => {
        const start = await stubbedStart('teaTable', 'TP-2.expanded')
        const scene = await sChange.handle(start, { changes: [move('cup1', 'table1', 'on', ['s1']), move('saucer1', 'shelf1', 'on', ['s2'])] })
        expect(textOf(scene).split('\n\n')[0]).toBe('Not recorded: Change 2: There is no [shelf1] in the scene. Still to answer: s2.\nNothing was changed.')
        expect(claimsIn(stateOf(scene))).toEqual({ s2: 'Change 2: There is no [shelf1] in the scene.' })
        expect(stateOf(scene).moves).toEqual([])
        expect(errorOf(await gated.handle(stateOf(scene), { entries: ['s1', 's2'] }))).toMatch(/^Not ended: s1 hasn't been refused by the record/)
        const shape = await sChange.handle(start, { changes: [move('cup1', 'table1', 'on', ['s1']), { thing: 'saucer1', newPlace: 'cup1', placement: 'on' }] })
        expect(claimsIn(stateOf(shape))).toEqual({})
        // Without the stubs (drafts 38 to 42), a scene refusal claims nothing, as before.
        const old = await change.handle(await startOf('teaTable', 'TP-2.expanded'), { changes: [move('saucer1', 'shelf1', 'on', ['s2'])] })
        expect(claimsIn(stateOf(old))).toEqual({})
    })

    it('remind with the stubs named', async () => {
        const start = await stubbedStart('teaTable', 'TP-8')
        expect(tryToPersistLastingSplitNode.tools.remind!(start)).toBe('Still to answer: s1. Answer each with changePositions, assertPositions, outsideTheRecord, changeThing, setState, relate, unrelate or cannotMeet.')
        expect(errorOf(await named('narrate').handle(start, { narration: 'Robin breaks the cup.' }))).toMatch(/changeThing, setState, relate, unrelate or cannotMeet first\.$/)
    })
})
