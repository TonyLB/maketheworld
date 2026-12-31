//
// The checklist loops' guards (graphHarness AGENT.md, Versions): scripted call sequences through each checklist node's own tools, from
// its own starting state, snapshotting every answer, a projection of the state after it, and the reminder there. A loop's recorded
// entries keep no calls, so a change to code these nodes share (persist's plan class, the checklist platform, the scheme table) that alters
// any node's answers shows here, and nowhere in a render hash: a failing snapshot means bump that node's `tools.version` by hand, or put
// the behaviour back. The projection, not the raw state, is pinned, so the state's shape may change while its meaning may not.
//
import type { ActionPlan } from '../../../dataSource/actions/actionPlan/actionPlan'
import { PersistPlan } from '../../../dataSource/actions/tryToPersist/persistPlan'
import type { PersistToolsState } from '../../../dataSource/actions/tryToPersist/persistTools'
import { DEFAULT_PERSIST_WORDING } from '../../../dataSource/actions/tryToPersist/persistWording'
import { persistSceneOf, type PersistScene } from '../../../dataSource/actions/tryToPersist/tryToPersistNode'
import { sceneFixture } from '../../../dataSource/positions/ludicCache/sceneFixtures'
import type { LoopTool, ToolCall } from '../../../llm/toolLoop'
import { tryToPersistEffects, tryToPersistPlans } from './corpusPlans'
import { tryToPersistLastingSplitNode } from './lastingSplit'
import { checklistOf, entriesOf, entryMarks } from './criteriaStateTools'
import { claimsOf, tryToPersistPairedMovesNode } from './pairedMoves'
import { tryToPersistPrimedNode } from './persistCriteria'
import { tryToPersistPlanChecklistNode } from './planChecklist'
import { tryToPersistStudyNode, type StudyWording, type TryToPersistStudyConfig } from './studyNode'

const words = {
    changeWithId: { description: 'Records.', changes: 'The changes.', id: 'A name.', thing: 'The thing.', newPlace: 'Where.', placement: 'How.' },
    changeWithMarks: { description: 'Records.', changes: 'The changes.', thing: 'The thing.', newPlace: 'Where.', placement: 'How.', marksMet: 'The entries it carries out.' },
    markMet: { description: 'Marks met.', met: 'The met.', entry: 'Its id.', dependsUpon: 'Its changes.' },
    markMethod: { description: 'Marks method.', steps: 'The steps.', entry: 'Its id.', why: 'Why.' },
    alreadyHolds: { description: 'Checks off what holds.', entries: 'The entries.', entry: 'Its id.', why: 'Why.' },
    assertPositions: { description: 'Asserts.', assertions: 'The assertions.', thing: 'The thing.', place: 'Where.', placement: 'How.', marksMet: 'The entries it carries out.' },
    outsideTheRecord: { description: 'Outside.', entries: 'The entries.', kind: 'The kind.' },
    cannotMeetEntries: { description: 'Ends.', entries: 'The unmeetable.', entry: 'Its id.', reason: 'Why.' },
    criteriaMet: { description: 'Marks.', met: 'The met.', criterion: 'Its name.', dependsUpon: 'Its changes.' },
    cannotMeetCriteria: { description: 'Ends.', criteria: 'The unmeetable.', criterion: 'Its name.', reason: 'Why.' },
    narrate: { description: 'Narrates.' },
}

const configOf = (studyTools: TryToPersistStudyConfig['studyTools'], studyWording: StudyWording, actor = true): TryToPersistStudyConfig => ({
    ...tryToPersistStudyNode.config, wording: DEFAULT_PERSIST_WORDING, studyTools, studyScene: 'executor', ...(actor ? { studyActor: 'handle' as const } : {}), studyWording,
})

/** A node under test: its tools, its starting state for a case, and its reminder. */
type Guarded = {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    node: { tools: { initial: (inputs: any, config: any) => PersistToolsState; tools: any; remind?: (state: PersistToolsState) => string | undefined; rank?: (call: ToolCall) => number } }
    config: TryToPersistStudyConfig
    plan: (id: string) => ActionPlan
    extra?: Record<string, unknown>
    /** Whether the set keeps refused changes' claims (paired moves, the lasting split): the projection shows them only there. */
    claims?: true
}

const GUARDED: Record<string, Guarded> = {
    planChecklist: {
        node: tryToPersistPlanChecklistNode,
        config: configOf('planChecklist', { changePositions: words.changeWithId, markMet: words.markMet, markMethod: words.markMethod, cannotMeet: words.cannotMeetEntries, narrate: words.narrate }),
        plan: (id) => tryToPersistPlans[id],
    },
    pairedMoves: {
        node: tryToPersistPairedMovesNode,
        config: configOf('pairedMoves', { changePositions: words.changeWithMarks, alreadyHolds: words.alreadyHolds, markMethod: words.markMethod, cannotMeet: words.cannotMeetEntries, narrate: words.narrate }),
        plan: (id) => tryToPersistPlans[id],
        claims: true,
    },
    lastingSplit: {
        node: tryToPersistLastingSplitNode,
        config: configOf('lastingSplit', { changePositions: words.changeWithMarks, assertPositions: words.assertPositions, outsideTheRecord: words.outsideTheRecord, cannotMeet: words.cannotMeetEntries, narrate: words.narrate }),
        plan: (id) => PersistPlan.classified(tryToPersistPlans[id], tryToPersistEffects[id]),
        claims: true,
    },
    criteriaState: {
        node: tryToPersistPrimedNode,
        config: configOf('criteriaState', { changePositions: words.changeWithId, criteriaMet: words.criteriaMet, cannotMeet: words.cannotMeetCriteria, narrate: words.narrate }, false),
        plan: (id) => tryToPersistPlans[id],
        extra: {
            criteria: {
                criteria: [{ name: 'cup-on-table', claim: '[cup1] is on [table1].' }, { name: 'saucer-on-cup', claim: '[saucer1] is on [cup1].' }],
                handles: ['cup1', 'table1', 'saucer1'],
            },
        },
    },
}

type Call = [tool: string, input: Record<string, unknown>]
type Script = { name: string; fixture: string; plan: string; calls: Call[] }

const move = (thing: string, newPlace: string, placement: string, marksMet?: unknown) => ({ thing, newPlace, placement, ...(marksMet === undefined ? {} : { marksMet }) })
const named = (id: string, thing: string, newPlace: string, placement: string) => ({ id, thing, newPlace, placement })
const holds = (thing: string, place: string, placement: string, marksMet: unknown) => ({ thing, place, placement, marksMet })

const SCRIPTS: Record<string, Script[]> = {
    planChecklist: [
        { name: 'met on its change, then narrate', fixture: 'teaTable', plan: 'TP-1', calls: [
            ['narrate', { narration: 'Too soon.' }],
            ['changePositions', { changes: [named('cup-to-table', 'cup1', 'table1', 'on')] }],
            ['markMet', { met: [{ entry: 's9', dependsUpon: [] }, { entry: 's1', dependsUpon: ['nothing-so-named'] }] }],
            ['markMet', { met: [{ entry: 's1', dependsUpon: ['cup-to-table'] }] }],
            ['markMet', { met: [{ entry: 's1', dependsUpon: [] }] }],
            ['narrate', { narration: 'Robin puts the cup on the table.' }],
            ['changePositions', { changes: [named('again', 'cup1', 'the floor', 'floor')] }],
        ] },
        { name: 'a met entry reopened by a later change', fixture: 'teaTable', plan: 'TP-1', calls: [
            ['changePositions', { changes: [named('cup-to-table', 'cup1', 'table1', 'on')] }],
            ['markMet', { met: [{ entry: 's1', dependsUpon: ['cup-to-table'] }] }],
            ['changePositions', { changes: [named('cup-down', 'cup1', 'the floor', 'floor')] }],
            ['markMet', { met: [{ entry: 's1', dependsUpon: ['cup-to-table'] }] }],
            ['markMet', { met: 'not a list' }],
        ] },
        { name: 'method marks and their refusals', fixture: 'sideboard', plan: 'TP-19.pbp', calls: [
            ['markMethod', { steps: [{ entry: 's1.1', why: 'The mug is set back by s1.4.' }, { entry: 's1', why: 'x' }, { entry: 's1.2.c1', why: 'x' }, { entry: 's9', why: 'x' }] }],
            ['markMethod', { steps: [{ entry: 's1.1', why: 'again' }] }],
            ['markMethod', { steps: [{ entry: 's1.3' }] }],
            ['markMethod', { steps: ['s1.2', 's1.3', 's1.4'].map((entry) => ({ entry, why: 'No lasting place.' })) }],
            ['narrate', { narration: 'x' }],
            ['markMet', { met: [{ entry: 's1', dependsUpon: [] }, { entry: 's1.2.c1', dependsUpon: [] }] }],
            ['narrate', { narration: 'Robin pours the coffee.' }],
        ] },
        { name: 'cannotMeet over entries', fixture: 'teaTable', plan: 'TP-8.deferred', calls: [
            ['cannotMeet', { entries: [{ entry: 's7', reason: 'x' }] }],
            ['cannotMeet', { entries: [{ entry: 's1', reason: 'No position breaks a cup.' }, { entry: 's1.c1', reason: 'The pieces are not in the scene.' }] }],
            ['narrate', { narration: 'x' }],
        ] },
    ],
    pairedMoves: [
        { name: 'checked off by its change, refusals of marksMet', fixture: 'teaTable', plan: 'TP-1', calls: [
            ['changePositions', { changes: [move('cup1', 'table1', 'on')] }],
            ['changePositions', { changes: [move('cup1', 'table1', 'on', [])] }],
            ['changePositions', { changes: [move('cup1', 'table1', 'on', ['s1']), move('saucer1', 'table1', 'on', ['s9'])] }],
            ['narrate', { narration: 'Too soon.' }],
            ['changePositions', { changes: [move('cup1', 'table1', 'on', ['s1'])] }],
            ['narrate', { narration: 'Robin puts the cup on the table.' }],
        ] },
        { name: 'alreadyHolds, and an already-so change', fixture: 'teaTable', plan: 'TP-3', calls: [
            ['alreadyHolds', { entries: [{ entry: 's1' }] }],
            ['alreadyHolds', { entries: [{ entry: 's1', why: '[cup1] is already on [saucer1].' }, { entry: 's9', why: 'x' }] }],
            ['alreadyHolds', { entries: [{ entry: 's1', why: 'again' }] }],
            ['changePositions', { changes: [move('cup1', 'saucer1', 'on', ['s1'])] }],
        ] },
        { name: 'a claim refusing alreadyHolds, then cannotMeet', fixture: 'teaTable', plan: 'TP-5', calls: [
            ['changePositions', { changes: [move('spoon1', 'saucer1', 'on', ['s1'])] }],
            ['alreadyHolds', { entries: [{ entry: 's1', why: 'x' }] }],
            ['cannotMeet', { entries: [{ entry: 's1', reason: 'There is no spoon.' }] }],
        ] },
        { name: 'a claim cleared by a later change', fixture: 'teaTable', plan: 'TP-2', calls: [
            ['changePositions', { changes: [move('saucer1', 'cup1', 'on', ['s1'])] }],
            ['changePositions', { changes: [move('saucer1', 'cup1', 'on', ['s1']), move('cup1', 'table1', 'on', ['s1'])] }],
        ] },
        { name: 'supersession, and method for any step', fixture: 'sideboard', plan: 'TP-19.pbp', calls: [
            ['changePositions', { changes: [move('mug1', 'robin1', 'held', ['s1'])] }],
            ['changePositions', { changes: [move('mug1', 'sideboard1', 'on', ['s4'])] }],
            ['markMethod', { steps: [{ entry: 's1', why: '[mug1] is set back by s4.' }, { entry: 'c1', why: 'x' }] }],
            ['markMethod', { steps: [] }],
            ['markMethod', { steps: [{ entry: 's2' }] }],
            ['narrate', { narration: 'x' }],
        ] },
    ],
    lastingSplit: [
        { name: 'carried out by its change, then narrate', fixture: 'teaTable', plan: 'TP-1', calls: [
            ['changePositions', { changes: [move('cup1', 'table1', 'on')] }],
            ['narrate', { narration: 'Too soon.' }],
            ['changePositions', { changes: [move('cup1', 'table1', 'on', ['s1'])] }],
            ['narrate', { narration: 'Robin puts the cup on the table.' }],
        ] },
        { name: 'a round trip with no supersession, how the mug is turned is outside the record', fixture: 'sideboard', plan: 'TP-19.pbp', calls: [
            ['changePositions', { changes: [move('mug1', 'robin1', 'held', ['s1'])] }],
            ['outsideTheRecord', { entries: ['s2'], kind: 'in space' }],
            ['changePositions', { changes: [move('coffee1', 'cup1', 'in', ['c1'])] }],
            ['outsideTheRecord', { entries: ['s3'], kind: 'in space' }],
            ['changePositions', { changes: [move('mug1', 'sideboard1', 'on', ['s4'])] }],
            ['narrate', { narration: 'Robin pours the coffee.' }],
        ] },
        { name: 'outsideTheRecord\'s refusals, each answering nothing', fixture: 'sideboard', plan: 'TP-19.pbp', calls: [
            ['outsideTheRecord', { entries: [], kind: 'in space' }],
            ['outsideTheRecord', { entries: ['s2'], kind: 'broken' }],
            ['outsideTheRecord', { entries: ['s2', 's9'], kind: 'in space' }],
            ['changePositions', { changes: [move('mug1', 'coffee1', 'on', ['s3'])] }],
            ['outsideTheRecord', { entries: ['s2', 's3'], kind: 'in space' }],
            ['outsideTheRecord', { entries: ['s2'], kind: 'in space' }],
            ['outsideTheRecord', { entries: ['s2'], kind: 'relative to another' }],
        ] },
        { name: 'a break, a change to the thing itself, so cannotMeet\'s', fixture: 'teaTable', plan: 'TP-8', calls: [
            ['outsideTheRecord', { entries: ['s1'], kind: 'broken' }],
            ['cannotMeet', { entries: [{ entry: 's1', reason: 'No position breaks a cup.' }] }],
        ] },
        { name: 'assertions that hold and that don\'t', fixture: 'teaTable', plan: 'TP-3', calls: [
            ['assertPositions', { assertions: [holds('cup1', 'table1', 'on', ['s1']), holds('spoon1', 'saucer1', 'on', ['s1'])] }],
            ['assertPositions', { assertions: [holds('cup1', 'shelf1', 'on', ['s1'])] }],
            ['assertPositions', { assertions: [{ thing: 'cup1', place: 'saucer1', placement: 'on' }] }],
            ['assertPositions', { assertions: [holds('cup1', 'saucer1', 'on', ['s1'])] }],
            ['assertPositions', { assertions: [holds('cup1', 'saucer1', 'on', ['s1'])] }],
        ] },
        { name: 'an assertion after a change, and one refused by a claim', fixture: 'teaTable', plan: 'TP-5', calls: [
            ['changePositions', { changes: [move('spoon1', 'saucer1', 'on', ['s1'])] }],
            ['assertPositions', { assertions: [holds('cup1', 'saucer1', 'on', ['s1'])] }],
            ['cannotMeet', { entries: [{ entry: 's1', reason: 'There is no spoon.' }] }],
        ] },
    ],
    criteriaState: [
        { name: 'met on recorded changes, refusals by criterion', fixture: 'teaTable', plan: 'TP-1', calls: [
            ['changePositions', { changes: [named('cup-to-table', 'cup1', 'table1', 'on'), named('teapot-down', 'teapot1', 'the floor', 'floor')] }],
            ['criteriaMet', { met: [
                { criterion: 'cup-on-table', dependsUpon: ['cup-to-table'] },
                { criterion: 'saucer-on-cup', dependsUpon: ['teapot-down', 'saucer-to-cup'] },
                { criterion: 'cup-on-tabel', dependsUpon: [] },
                { criterion: 'cup-on-table', dependsUpon: [] },
            ] }],
            ['narrate', { narration: 'Too soon.' }],
            ['criteriaMet', { met: [{ criterion: 'saucer-on-cup', dependsUpon: [] }] }],
            ['narrate', { narration: 'Robin tidies up.' }],
        ] },
        { name: 'ids shared, reused and refused', fixture: 'teaTable', plan: 'TP-1', calls: [
            ['changePositions', { changes: [named('move-it', 'cup1', 'table1', 'on'), named('move-it', 'saucer1', 'table1', 'on')] }],
            ['changePositions', { changes: [named('cup-up', 'cup1', 'table1', 'sideways')] }],
            ['changePositions', { changes: [named('cup-to-table', 'cup1', 'table1', 'on')] }],
            ['changePositions', { changes: [named('cup-to-table', 'saucer1', 'table1', 'on')] }],
        ] },
        { name: 'supersession reopening a criterion', fixture: 'teaTable', plan: 'TP-1', calls: [
            ['changePositions', { changes: [named('cup-to-table', 'cup1', 'table1', 'on')] }],
            ['criteriaMet', { met: [{ criterion: 'cup-on-table', dependsUpon: ['cup-to-table'] }] }],
            ['changePositions', { changes: [named('cup-down', 'cup1', 'the floor', 'floor')] }],
            ['criteriaMet', { met: [{ criterion: 'cup-on-table', dependsUpon: ['cup-to-table'] }] }],
            ['changePositions', { changes: [move('cup1', 'table1', 'on')] }],
        ] },
        { name: 'cannotMeet', fixture: 'teaTable', plan: 'TP-1', calls: [
            ['criteriaMet', { met: [{ criterion: 'cup-on-table' }] }],
            ['cannotMeet', { criteria: [{ criterion: 'saucer-on-cup', reason: 'The saucer stays.' }] }],
            ['changePositions', { changes: [named('late', 'cup1', 'table1', 'on')] }],
        ] },
    ],
}

const scenes = new Map<string, Promise<PersistScene>>()
const sceneOf = (fixture: string): Promise<PersistScene> => {
    if (!scenes.has(fixture)) {
        const { roomId, actorId, graphs, names, exits } = sceneFixture(fixture)
        scenes.set(fixture, persistSceneOf({ roomId, actorId, graphs, names, ...(exits !== undefined ? { exits } : {}) }))
    }
    return scenes.get(fixture) as Promise<PersistScene>
}

/**
 * What the guards pin of a state: each entry's mark by its id (status, what it rests on, `why`), the claims of refused changes, the
 * change record (`actions`, `refusedIds`), the moves and how the command ended. Read through this one function, so a new state shape
 * changes the reading here and nowhere in the snapshots.
 */
const projection = (state: PersistToolsState, withClaims: boolean): Record<string, unknown> => {
    const checked = checklistOf(state)
    const checklist = entriesOf(checked)
    return {
        marks: Object.fromEntries(entryMarks(checklist).map(({ name, mark: { status, dependsUpon, why } }) => [name, {
            status, ...(dependsUpon === undefined ? {} : { dependsUpon }), ...(why === undefined ? {} : { why }),
        }])),
        ...(withClaims ? { claims: claimsOf(checklist) } : {}),
        actions: checked.actions,
        refusedIds: checked.refusedIds,
        moves: state.moves,
        ...(state.end === undefined ? {} : { end: state.end }),
    }
}

describe('the checklist loops\' guards', () => {
    describe.each(Object.keys(GUARDED))('%s', (key) => {
        const { node, config, plan, extra, claims } = GUARDED[key]
        const tools: LoopTool<PersistToolsState>[] = typeof node.tools.tools === 'function' ? node.tools.tools(config) : node.tools.tools
        const toolNamed = (name: string): LoopTool<PersistToolsState> => {
            const found = tools.find(({ spec }) => spec.name === name)
            if (found === undefined) {
                throw new Error(`${key} has no tool ${name}`)
            }
            return found
        }

        it('has its tools, in order and ranked', () => {
            expect(tools.map(({ spec }) => [spec.name, node.tools.rank?.({ toolUseId: spec.name, name: spec.name, input: {} })])).toMatchSnapshot()
        })

        it.each(SCRIPTS[key].map((script) => [script.name, script] as const))('%s', async (_name, { fixture, plan: id, calls }) => {
            let state = node.tools.initial({ scene: await sceneOf(fixture), actorName: 'Robin', plan: plan(id), ...extra }, config)
            const steps: unknown[] = [{ start: projection(state, claims === true), reminder: node.tools.remind?.(state) }]
            for (const [tool, input] of calls) {
                const step = await toolNamed(tool).handle(state, input)
                if ('error' in step) {
                    steps.push({ call: tool, error: step.error })
                    continue
                }
                state = step.state
                steps.push({ call: tool, answer: 'text' in step ? step.text : step.json, state: projection(state, claims === true), reminder: node.tools.remind?.(state) })
            }
            expect(steps).toMatchSnapshot()
        })
    })
})
