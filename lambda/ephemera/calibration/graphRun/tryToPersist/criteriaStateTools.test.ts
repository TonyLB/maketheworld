import { toolSpecProblems, type ToolStep } from '../../../llm/toolLoop'
import type { PersistToolsState } from '../../../dataSource/actions/tryToPersist/persistTools'
import { DEFAULT_PERSIST_WORDING } from '../../../dataSource/actions/tryToPersist/persistWording'
import { sceneAfter, sceneOf } from '../../../dataSource/actions/tryToPersist/sceneAfter'
import { sceneFixture } from '../../../dataSource/positions/ludicCache/sceneFixtures'
import {
    checklistStart, criteriaStateDone, criteriaStateRank, criteriaStateReminder, criteriaStateToolsFor, type CriteriaListState,
} from './criteriaStateTools'
import { studySceneText, tryToPersistStudyNode, type StudyWording, type TryToPersistStudyConfig } from './studyNode'

const studyWording: StudyWording = {
    changePositions: { description: 'Records.', changes: 'The changes.', id: 'A name.', thing: 'The thing.', newPlace: 'Where.', placement: 'How.' },
    criteriaMet: { description: 'Marks.', met: 'The met.', criterion: 'Its name.', dependsUpon: 'Its changes.' },
    cannotMeet: { description: 'Ends.', criteria: 'The unmeetable.', criterion: 'Its name.', reason: 'Why.' },
    narrate: { description: 'Narrates.' },
}
const config: TryToPersistStudyConfig = {
    ...tryToPersistStudyNode.config, wording: DEFAULT_PERSIST_WORDING, studyTools: 'criteriaState', studyScene: 'executor', studyWording,
}
const [change, criteriaMet, cannotMeet, narrate] = criteriaStateToolsFor(config)

const CRITERIA = [
    { name: 'cup-on-table', claim: '[cup1] is on [table1].' },
    { name: 'saucer-on-cup', claim: '[saucer1] is on [cup1].' },
]

const startOf = async (name: string, criteria = CRITERIA): Promise<CriteriaListState> => {
    const { roomId, actorId, graphs, names, exits } = sceneFixture(name)
    const world = { roomId, actorId, graphs, names, ...(exits !== undefined ? { exits } : {}) }
    return { world, handles: (await sceneOf(world)).handles, moves: [], ...checklistStart(criteria) }
}

const textOf = (step: ToolStep<PersistToolsState>): string => {
    if (!('text' in step)) {
        throw new Error(`no text: ${JSON.stringify(step)}`)
    }
    return step.text
}
const stateOf = (step: ToolStep<PersistToolsState>): CriteriaListState => {
    if ('error' in step) {
        throw new Error(`refused: ${step.error}`)
    }
    return step.state as CriteriaListState
}
const errorOf = (step: ToolStep<PersistToolsState>): string => {
    if (!('error' in step)) {
        throw new Error('accepted')
    }
    return step.error
}
/** An answer's lines before the scene (changePositions), or all but its phase line (criteriaMet). */
const linesOf = (step: ToolStep<PersistToolsState>): string[] => textOf(step).split('\n\nThe scene now:\n\n')[0].split('\n\n')[0].split('\n')
const phaseOf = (step: ToolStep<PersistToolsState>): string => textOf(step).split('\n\n').slice(-1)[0]
const statusOf = (state: CriteriaListState) => Object.fromEntries(state.checklist.map(({ name, status }) => [name, status]))

describe('the criteria-state tools', () => {
    it('are changePositions with an id, criteriaMet, cannotMeet and narrate, within the schema subset Nova reads', () => {
        expect([change, criteriaMet, cannotMeet, narrate].map(({ spec }) => spec.name)).toEqual(['changePositions', 'criteriaMet', 'cannotMeet', 'narrate'])
        expect([change, criteriaMet, cannotMeet, narrate].flatMap(({ spec }) => toolSpecProblems(spec))).toEqual([])
        expect(change.spec.inputSchema.properties.changes).toMatchObject({ items: { properties: { id: { type: 'string', description: 'A name.' } }, required: ['thing', 'newPlace', 'placement'] } })
        expect(narrate.spec.inputSchema.properties).toHaveProperty('narration')
        expect(() => criteriaStateToolsFor({ ...config, studyWording: { ...studyWording, narrate: undefined } })).toThrow(/narrate/)
    })

    it('start from the named criteria, all open; an empty list starts with every criterion met', async () => {
        expect(checklistStart(CRITERIA)).toEqual({
            checklist: [{ name: 'cup-on-table', claim: '[cup1] is on [table1].', status: 'open' }, { name: 'saucer-on-cup', claim: '[saucer1] is on [cup1].', status: 'open' }],
            actions: [],
            refusedIds: {},
        })
        const none = await startOf('teaTable', [])
        expect(stateOf(await narrate.handle(none, { narration: 'Robin looks at the table.' })).end).toEqual({ narration: 'Robin looks at the table.' })
    })
})

describe('changePositions with ids (CS-4, CS-7)', () => {
    it('names each change by its id, records it with what it writes, and ends with the scene and the phase line, last', async () => {
        const step = await change.handle(await startOf('teaTable'), {
            changes: [{ id: 'saucer-to-cup', thing: 'saucer1', newPlace: 'cup1', placement: 'on' }, { id: 'cup-to-table', thing: 'cup1', newPlace: 'table1', placement: 'on' }],
        })
        expect(linesOf(step)).toEqual(['Moved (cup-to-table): [cup1] from [saucer1] onto [table1].', 'Moved (saucer-to-cup): [saucer1] from [table1] onto [cup1].'])
        const state = stateOf(step)
        expect(state.actions).toEqual([{ id: 'cup-to-table', writes: ['placeOf:OBJECT#Cup'] }, { id: 'saucer-to-cup', writes: ['placeOf:OBJECT#Saucer'] }])
        const after = await sceneAfter(state.world, state.moves, state.handles)
        if (after.verdict !== 'legal') {
            throw new Error('the accepted changes no longer dry-run')
        }
        // The scene in the executor render (the scene wrapper), and the phase line after it (build note (a)).
        expect(textOf(step)).toBe(`${linesOf(step).join('\n')}\n\nThe scene now:\n\n${studySceneText('executor')(after.scene)}\n\nStill open: cup-on-table, saucer-on-cup.`)
    })

    it('record a change already so, depending on it allowed, writing nothing; a change with no id is recorded and cannot be named', async () => {
        const step = await change.handle(await startOf('teaTable'), {
            changes: [{ id: 'tea-in-cup', thing: 'tea1', newPlace: 'cup1', placement: 'in' }, { id: '', thing: 'cup1', newPlace: 'table1', placement: 'on' }],
        })
        expect(linesOf(step)).toEqual(['Already so (tea-in-cup): [tea1] in [cup1].', 'Moved: [cup1] from [saucer1] onto [table1].'])
        expect(stateOf(step).actions).toEqual([{ id: 'tea-in-cup', writes: [] }])
    })

    it('refuse both changes sharing an id in one call, and one whose id names a recorded change, and go on with the others', async () => {
        const start = await startOf('teaTable')
        const step = await change.handle(start, {
            changes: [
                { id: 'move-it', thing: 'cup1', newPlace: 'table1', placement: 'on' },
                { id: 'move-it', thing: 'spoon1', newPlace: 'you', placement: 'held' },
                { id: 'tea-in-cup', thing: 'tea1', newPlace: 'cup1', placement: 'in' },
            ],
        })
        expect(linesOf(step)).toEqual([
            'Already so (tea-in-cup): [tea1] in [cup1].',
            'Not recorded (move-it): two changes are named move-it; give each its own name.',
            'Not recorded (move-it): two changes are named move-it; give each its own name.',
        ])
        const state = stateOf(step)
        expect(state.moves).toEqual([])
        expect(state.refusedIds).toEqual({ 'move-it': 'two changes are named move-it; give each its own name.' })
        const again = await change.handle(state, { changes: [{ id: 'tea-in-cup', thing: 'cup1', newPlace: 'table1', placement: 'on' }] })
        expect(linesOf(again)).toEqual(['Not recorded (tea-in-cup): tea-in-cup already names a recorded change; give this one a new name.'])
        // A refusal against a recorded id keeps nothing: the recorded change still answers to its name (build note (d)).
        expect(stateOf(again).refusedIds).toEqual(state.refusedIds)
        // An id refused before may be used again, and recording it clears its refusal (CS-4 (b)).
        const reused = stateOf(await change.handle(state, { changes: [{ id: 'move-it', thing: 'cup1', newPlace: 'table1', placement: 'on' }] }))
        expect(reused.refusedIds).toEqual({})
        expect(reused.actions.map(({ id }) => id)).toEqual(['tea-in-cup', 'move-it'])
    })

    it('keep a refused change\'s reason under its id, and a call refused whole against each id it gives', async () => {
        const start = await startOf('teaTable')
        const refused = stateOf(await change.handle(start, { changes: [{ id: 'teapot-down', thing: 'teapot1', newPlace: 'the floor', placement: 'floor' }] }))
        expect(refused.refusedIds['teapot-down']).toMatch(/^\[teapot1\] cannot be moved/)
        const whole = await change.handle(start, { changes: [{ id: 'cup-up', thing: 'cup1', newPlace: 'table1', placement: 'sideways' }] })
        expect(linesOf(whole)).toEqual(['Not recorded: Change 1: placement must be on, in, held or floor.', 'Nothing was changed.'])
        expect(stateOf(whole).refusedIds).toEqual({ 'cup-up': 'Change 1: placement must be on, in, held or floor.' })
        expect(phaseOf(whole)).toBe('Still open: cup-on-table, saucer-on-cup.')
    })

    it('supersede an earlier change writing the same place, reopening the criteria resting on it, with or without an id of its own', async () => {
        const start = await startOf('teaTable')
        const placed = stateOf(await change.handle(start, { changes: [{ id: 'cup-to-table', thing: 'cup1', newPlace: 'table1', placement: 'on' }] }))
        const marked = stateOf(await criteriaMet.handle(placed, { met: [{ criterion: 'cup-on-table', dependsUpon: ['cup-to-table'] }] }))
        expect(statusOf(marked)).toEqual({ 'cup-on-table': 'met', 'saucer-on-cup': 'open' })
        const moved = await change.handle(marked, { changes: [{ id: 'cup-down', thing: 'cup1', newPlace: 'the floor', placement: 'floor' }] })
        expect(linesOf(moved)).toEqual(['Moved (cup-down): [cup1] from [table1] to the floor.', 'Reopened: cup-on-table, which rested on cup-to-table; [cup1] has moved since.'])
        const reopened = stateOf(moved)
        expect(statusOf(reopened)).toEqual({ 'cup-on-table': 'open', 'saucer-on-cup': 'open' })
        expect(reopened.actions).toEqual([{ id: 'cup-to-table', writes: ['placeOf:OBJECT#Cup'], supersededBy: 'cup-down' }, { id: 'cup-down', writes: ['placeOf:OBJECT#Cup'] }])
        // A mark on the superseded change stays open (build note (c)).
        expect(linesOf(await criteriaMet.handle(reopened, { met: [{ criterion: 'cup-on-table', dependsUpon: ['cup-to-table'] }] })))
            .toEqual(['Still open: cup-on-table: cup-to-table was superseded by cup-down.'])
        const unnamed = await change.handle(marked, { changes: [{ thing: 'cup1', newPlace: 'the floor', placement: 'floor' }] })
        expect(linesOf(unnamed)).toEqual(['Moved: [cup1] from [table1] to the floor.', 'Reopened: cup-on-table, which rested on cup-to-table; [cup1] has moved since.'])
        expect(stateOf(unnamed).actions).toEqual([{ id: 'cup-to-table', writes: ['placeOf:OBJECT#Cup'], supersededBy: 'a later change' }])
    })
})

describe('criteriaMet (CS-2, CS-4 (c))', () => {
    it('marks a criterion met on recorded changes, or on none where the scene shows it, and answers every other entry', async () => {
        const start = await startOf('teaTable')
        const placed = stateOf(await change.handle(start, {
            changes: [{ id: 'cup-to-table', thing: 'cup1', newPlace: 'table1', placement: 'on' }, { id: 'teapot-down', thing: 'teapot1', newPlace: 'the floor', placement: 'floor' }],
        }))
        const step = await criteriaMet.handle(placed, {
            met: [
                { criterion: 'cup-on-table', dependsUpon: ['cup-to-table'] },
                { criterion: 'saucer-on-cup', dependsUpon: ['teapot-down', 'saucer-to-cup'] },
                { criterion: 'cup-on-tabel', dependsUpon: [] },
                { criterion: 'cup-on-table', dependsUpon: [] },
            ],
        })
        expect(linesOf(step)).toEqual([
            'Met: cup-on-table.',
            'Still open: saucer-on-cup: teapot-down was not recorded ([teapot1] cannot be moved: it, or something on or in it, is fastened to something that would stay behind); no change is named saucer-to-cup.',
            'No criterion is named cup-on-tabel.',
            'Already met: cup-on-table.',
        ])
        expect(phaseOf(step)).toBe('Still open: saucer-on-cup.')
        expect(textOf(step)).not.toContain('The scene now:')
        const state = stateOf(step)
        expect(state.checklist[0]).toEqual({ name: 'cup-on-table', claim: '[cup1] is on [table1].', status: 'met', dependsUpon: ['cup-to-table'] })
        const all = await criteriaMet.handle(state, { met: [{ criterion: 'saucer-on-cup', dependsUpon: [] }] })
        expect(linesOf(all)).toEqual(['Met: saucer-on-cup.'])
        expect(phaseOf(all)).toBe('Every criterion is met, so the record is complete. Call narrate with one sentence saying what happens.')
    })

    it('refuses a malformed call whole, leaving the state as it was: a dependsUpon missing is not an empty list', async () => {
        const start = await startOf('teaTable')
        expect(errorOf(await criteriaMet.handle(start, { met: 'cup-on-table' }))).toMatch(/^met must be a list/)
        expect(errorOf(await criteriaMet.handle(start, { met: [{ criterion: 'cup-on-table' }] }))).toMatch(/^Entry 1: dependsUpon must be a list/)
        expect(errorOf(await criteriaMet.handle(start, { met: [{ dependsUpon: [] }] }))).toMatch(/^Entry 1: criterion must be/)
    })
})

describe('cannotMeet and narrate: the outcome in code (CS-6)', () => {
    it('cannotMeet ends the command with nothing changed, its reason the criteria\'s, and the loop is done', async () => {
        const placed = stateOf(await change.handle(await startOf('teaTable'), { changes: [{ id: 'cup-to-table', thing: 'cup1', newPlace: 'table1', placement: 'on' }] }))
        const step = await cannotMeet.handle(placed, {
            criteria: [{ criterion: 'saucer-on-cup', reason: 'The saucer is glued.' }, { criterion: 'cup-on-table', reason: 'It needs the saucer.' }],
        })
        const state = stateOf(step)
        expect(state.end).toEqual({ cannotRecord: 'saucer-on-cup: The saucer is glued.; cup-on-table: It needs the saucer.' })
        expect(statusOf(state)).toEqual({ 'cup-on-table': 'cannotMeet', 'saucer-on-cup': 'cannotMeet' })
        expect(criteriaStateDone(state)).toBe(true)
        expect(criteriaStateDone(placed)).toBe(false)
        expect(errorOf(await narrate.handle(state, { narration: 'Robin tries.' }))).toMatch(/already ended/)
    })

    it('cannotMeet refuses an unknown name, an entry without its reason, and an empty list, ending nothing', async () => {
        const start = await startOf('teaTable')
        expect(errorOf(await cannotMeet.handle(start, { criteria: [{ criterion: 'cup-on-tabel', reason: 'No.' }] }))).toBe('No criterion is named cup-on-tabel. Nothing was ended.')
        expect(errorOf(await cannotMeet.handle(start, { criteria: [{ criterion: 'cup-on-table', reason: ' ' }] }))).toMatch(/^Entry 1: criterion and reason/)
        expect(errorOf(await cannotMeet.handle(start, { criteria: [] }))).toMatch(/^criteria must be a list/)
    })

    it('narrate is refused while a criterion is open, and is finish once every one is met, its handle check kept', async () => {
        const start = await startOf('teaTable', [CRITERIA[0]])
        expect(errorOf(await narrate.handle(start, { narration: 'Robin moves the cup.' })))
            .toBe('Not ended. Still open: cup-on-table. Settle each with criteriaMet or cannotMeet first.')
        const placed = stateOf(await change.handle(start, { changes: [{ id: 'cup-to-table', thing: 'cup1', newPlace: 'table1', placement: 'on' }] }))
        const met = stateOf(await criteriaMet.handle(placed, { met: [{ criterion: 'cup-on-table', dependsUpon: ['cup-to-table'] }] }))
        expect(errorOf(await narrate.handle(met, { narration: 'Robin moves [cup1].' }))).toMatch(/by its handle/)
        const ended = stateOf(await narrate.handle(met, { narration: 'Robin moves the cup to the table.' }))
        expect(ended.end).toEqual({ narration: 'Robin moves the cup to the table.' })
        expect(criteriaStateDone(ended)).toBe(true)
    })
})

describe('the round and the reminder', () => {
    it('ranks the scene\'s calls first, then the marks, then the ends', () => {
        expect(['narrate', 'cannotMeet', 'criteriaMet', 'changePositions', 'finish'].map((name) => criteriaStateRank({ toolUseId: 't', name, input: {} }))).toEqual([3, 2, 1, 0, 0])
    })

    it('reminds a turn ended with criteria open, or every one met, and nothing where there is no checklist or the command ended', async () => {
        const start = await startOf('teaTable')
        expect(criteriaStateReminder(start)).toBe('Still open: cup-on-table, saucer-on-cup. Settle each with criteriaMet or cannotMeet.')
        const none = await startOf('teaTable', [])
        expect(criteriaStateReminder(none)).toBe('Every criterion is met. Call narrate with one sentence saying what happens.')
        expect(criteriaStateReminder({ ...none, end: { narration: 'Done.' } })).toBeUndefined()
        const { checklist: _c, actions: _a, refusedIds: _r, ...plain } = start
        expect(criteriaStateReminder(plain)).toBeUndefined()
    })
})
