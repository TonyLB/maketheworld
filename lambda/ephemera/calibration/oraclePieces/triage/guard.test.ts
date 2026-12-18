import type { SceneEntry, SceneHandle, SceneModel, SceneRelation, SceneRelationTarget } from '../../../dataSource/positions/ludicCache/sceneModel'
import { fixtureScene } from '../../imaginationPieces/imaginationScene'
import { planSteps, type ActionPlan } from '../../../dataSource/actions/actionPlan/actionPlan'
import { planFromCommand } from '../../../dataSource/actions/triage/triage'
import { renderTriage, triageContract, type TriageAnswer } from './singleCallReply'
import { triageCorpus, type CorpusGrounding, type CorpusRow } from './corpus'
import { involvedHandles, namesAmbiguous, namesImprovised, namesSecured, saysHandles, securedEnds } from '../../../dataSource/actions/triage/guard'

// The guard's conditions, which the join applies (`join.ts`). Until 2026-12-14 the single call's guard applied them to its answer, and
// these tests read its outcome; they read the conditions now, and what each kind of verdict makes of them is the join's (`join.test.ts`).

/** A reply to the command, as the single call read it (`singleCallReply.ts`): a plan and what its match found, for the conditions to read. */
const answerTo = async (fixture: string, command: string | ActionPlan, reply: object): Promise<TriageAnswer> => {
    const plan = typeof command === 'string' ? planFromCommand(command) : command
    const inputs = { fixture, plan, target: planSteps(plan)[0].path }
    const rendered = await renderTriage({ inputs })
    const parsed = triageContract.parse(`\`\`\`json\n${JSON.stringify(reply)}\n\`\`\``, { input: inputs, rendered })
    if ('problems' in parsed) {
        throw new Error(parsed.problems.join('; '))
    }
    return parsed.value
}

const cloth = { handle: 'cloth1', gloss: 'a cloth suitable for cleaning' }
const screwdriver = { handle: 'screwdriver1', gloss: 'a screwdriver' }
const blade = { handle: 'blade1', gloss: 'something sharp' }
const hearth = { handle: 'hearth1', gloss: 'the hearth, burning' }

/** All three conditions, as the join reads them. */
const conditions = async (fixture: string, answer: TriageAnswer) => ({
    improvised: namesImprovised(answer), ambiguous: namesAmbiguous(answer), secured: namesSecured(answer, await fixtureScene(fixture)),
})
const none = { improvised: false, ambiguous: false, secured: false }

describe('the guard\'s conditions', () => {
    beforeEach(() => {
        jest.spyOn(console, 'log').mockImplementation(() => {})
        jest.spyOn(console, 'info').mockImplementation(() => {})
    })
    afterEach(() => jest.restoreAllMocks())

    describe('the handles the step names', () => {
        it('are its own, each once, in order, and not its intent\'s, its sub-steps\' or its consequences\'', async () => {
            const { plan } = await answerTo('teaTable', 'pour tea', {
                says: 'pour [tea2] from [teapot1], tipping [teapot1]', intent: '[tea2] is in [cup1]', kind: 'Yes',
                steps: [{ says: 'lift [teapot1] over [saucer1]' }, { says: 'tip [teapot1]' }], consequences: [{ says: '[table1] gets wet' }],
            })
            expect(saysHandles(plan)).toEqual(['tea2', 'teapot1'])
        })
    })

    describe('a step that names an improvised thing', () => {
        it.each<[string, string, string, object, string]>([
            ['a tool the player named', 'teaTable', 'pry the teapot off the table with a screwdriver', screwdriver, 'pry [teapot1] off [table1] with [screwdriver1]'],
            ['a cloth the player named', 'teaTable', 'wipe the table with a cloth', cloth, 'wipe [table1] with [cloth1]'],
            ['a tool named by its type', 'tavern', 'trim the wick of the candle with something sharp', blade, 'trim the wick of [candle1] with [blade1]'],
            ['a thing established with no handle', 'tavern', 'light the candle', hearth, 'light [candle1] from [hearth1]'],
            ['one written bare', 'teaTable', 'wipe the table with a cloth', cloth, 'wipe table1 with cloth1'],
        ])('names one: %s', async (_, fixture, command, improvised, says) => {
            expect(namesImprovised(await answerTo(fixture, command, { improvise: [improvised], says, kind: 'Yes' }))).toBe(true)
        })

        it('names one its plan already held, as well as one its reply improvised', async () => {
            const { plan: held } = await answerTo('teaTable', 'wipe the table', { improvise: [cloth], says: 'wipe [table1]', kind: 'Yes' })
            expect(namesImprovised(await answerTo('teaTable', held, { says: 'wipe [table1] with [cloth1]', kind: 'Yes' }))).toBe(true)
        })
    })

    describe('a step that names none', () => {
        const wipe = { improvise: [cloth], says: 'wipe [table1]', kind: 'Yes' }

        it.each<[string, string, string, object]>([
            ['its things all in the scene', 'teaTable', 'pick up the cup', { says: 'pick up [cup1]', kind: 'Yes' }],
            ['its improvised thing named nowhere', 'teaTable', 'wipe the table', wipe],
            ['one named in the intent alone', 'teaTable', 'wipe the table', { ...wipe, intent: '[cloth1] takes up the spill' }],
            ['one named in a sub-step alone', 'teaTable', 'wipe the table', { ...wipe, steps: [{ says: 'fold [cloth1]' }, { says: 'rub [table1]' }] }],
            ['one named in a consequence alone', 'teaTable', 'wipe the table', { ...wipe, consequences: [{ says: '[cloth1] is wet' }] }],
            ['a step that names nothing', 'twoCups', 'pick up the cup', { says: 'pick up the cup', kind: 'Yes' }],
        ])('%s', async (_, fixture, command, reply) => {
            expect(namesImprovised(await answerTo(fixture, command, reply))).toBe(false)
        })
    })

    describe('what the match found, read beside the step', () => {
        it('is the step\'s handles, then the match\'s, each once', async () => {
            const answer = await answerTo('teaTable', 'pour tea', { match: { inScene: ['[teapot1]', '[tea2]', '[cup1 | saucer1]'] }, says: 'pour [tea2]', kind: 'Defer' })
            expect(involvedHandles(answer)).toEqual(['tea2', 'teapot1', 'cup1', 'saucer1'])
        })

        it.each<[string, string, string, object]>([
            ['a glued teapot the step leaves in words', 'teaTable', 'pick up the teapot', { match: { inScene: ['[teapot1]'] }, says: 'pick up the teapot', kind: 'Yes' }],
            ['a glued teapot\'s pour, the step naming no handle', 'teaTable', 'pour tea into the cup', { match: { inScene: ['[tea2]', '[teapot1]', '[cup1]'] }, says: 'pour tea into the cup', kind: 'Yes' }],
            ['a chained table', 'teaTableChained', 'pick up the table', { match: { inScene: ['[table1]'] }, says: 'pick up the table', kind: 'No', reason: 'it is chained' }],
        ])('lets the securing condition see %s', async (_, fixture, command, reply) => {
            const answer = await answerTo(fixture, command, reply)
            expect(saysHandles(answer.plan)).toEqual([])
            expect(namesSecured(answer, await fixtureScene(fixture))).toBe(true)
        })

        it('names an improvised thing its step leaves out, or an ambiguous reference', async () => {
            const improvised = await answerTo('teaTable', 'wipe the table', { match: { inScene: ['[table1]'], improvised: [cloth] }, says: 'wipe [table1]', kind: 'Yes' })
            expect(namesImprovised(improvised)).toBe(true)
            const ambiguous = await answerTo('twoCups', 'pick up the cup', { match: { inScene: ['[cup1 | cup2]'] }, says: 'pick up the cup', kind: 'Yes' })
            expect(namesAmbiguous(ambiguous)).toBe(true)
        })

        it('meets no condition where it finds nothing they read', async () => {
            const answer = await answerTo('twoCups', 'pick up the cup', { match: { inScene: ['[cup2]'] }, says: 'pick up the cup', kind: 'Yes' })
            expect(await conditions('twoCups', answer)).toEqual(none)
        })
    })

    describe('a step that names a mixed reference, a thing the words might mean or something improvised (the user, 2026-12-08)', () => {
        it('meets both the improvised and the ambiguous condition, each alone', async () => {
            const answer = await answerTo('tavern', 'trim the wick of the candle with something sharp', { improvise: [blade], says: 'trim the wick of [candle1] with [hammer1 | blade1]', kind: 'Yes' })
            expect(namesImprovised(answer)).toBe(true)
            expect(namesAmbiguous(answer)).toBe(true)
        })
    })

    describe('a step that names two or more things the words fit equally well', () => {
        it.each<[string, string, string, object]>([
            ['two cups', 'twoCups', 'pick up the cup', { says: 'pick up [cup1 | cup2]', kind: 'Yes' }],
            ['two teas, beside a thing named plainly', 'teaTable', 'pour tea into the cup', { says: 'pour [tea1 | tea2] into [cup1]', kind: 'Yes' }],
        ])('makes an ambiguous reference: %s', async (_, fixture, command, reply) => {
            expect(namesAmbiguous(await answerTo(fixture, command, reply))).toBe(true)
        })

        it.each<[string, object]>([
            ['one in its intent alone', { says: 'pick up [table1]', intent: '[cup1 | cup2] rides along', kind: 'Yes' }],
            ['one in a sub-step alone', { says: 'pick up [table1]', steps: [{ says: 'steady [cup1 | cup2]' }, { says: 'lift [table1]' }], kind: 'Yes' }],
        ])('makes none where the step itself names: %s', async (_, reply) => {
            expect(namesAmbiguous(await answerTo('twoCups', 'put the table in the cup', reply))).toBe(false)
        })

        it('has every side read by the securing condition', async () => {
            const answer = await answerTo('teaTable', 'pick up the pot', { says: 'pick up [cup1 | teapot1]', kind: 'No', reason: 'it is too hot' })
            expect(saysHandles(answer.plan)).toEqual(['cup1', 'teapot1'])
            expect(namesSecured(answer, await fixtureScene('teaTable'))).toBe(true)
        })
    })

    describe('the things a securing holds', () => {
        const thing = (handle: SceneHandle) => ({ kind: 'thing' as const, handle })
        const glued = (target: SceneRelationTarget): SceneRelation => ({ kind: 'Custom', label: 'glued to', target, secured: true })
        const entry = (handle: SceneHandle, children: SceneEntry[] = []): SceneEntry => ({ kind: 'line', handle, hostingKind: 'On', first: true, elsewhere: [], joins: [], children })
        const handlesOf = (entries: readonly SceneEntry[]): SceneHandle[] => entries.flatMap(({ handle, children }) => [handle, ...handlesOf(children)])
        const sceneOf = (contents: SceneEntry[], relations: Record<SceneHandle, SceneRelation[]>, held: SceneEntry[] = []): SceneModel => ({
            room: {}, contents, concepts: [], held, exits: [],
            things: Object.fromEntries(handlesOf([...contents, ...held]).map((handle) => [handle, { kind: 'Object', relations: relations[handle] ?? [] }])),
        })
        const tray = entry('tray1', [entry('cup1')])

        it.each<[string, SceneModel, SceneHandle[]]>([
            ['none, where nothing is secured', sceneOf([tray], { cup1: [{ kind: 'Custom', label: 'leaning against', target: thing('tray1'), secured: false }, { kind: 'Associated', target: thing('tray1') }] }), []],
            ['the child alone, secured to its host', sceneOf([tray], { cup1: [glued(thing('tray1'))] }), ['cup1']],
            ['the child alone, its host the securing\'s subject', sceneOf([tray], { tray1: [glued(thing('cup1'))] }), ['cup1']],
            ['the child alone, in what the actor holds', sceneOf([], { cup1: [glued(thing('tray1'))] }, [tray]), ['cup1']],
            ['both, side by side', sceneOf([entry('table1'), entry('wall1')], { table1: [{ kind: 'SecuredTo', target: thing('wall1') }] }), ['table1', 'wall1']],
            ['both, where one is the host of the other\'s host', sceneOf([entry('table1', [tray])], { cup1: [glued(thing('table1'))] }), ['cup1', 'table1']],
            ['the subject of one to something not shown', sceneOf([entry('cup1')], { cup1: [glued({ kind: 'notShown' })] }), ['cup1']],
            ['the subject of one to something inside another, and not that other', sceneOf([entry('cup1'), entry('chest1')], { cup1: [glued({ kind: 'inside', handle: 'chest1' })] }), ['cup1']],
            ['not what carries one', sceneOf([tray, entry('wall1')], { cup1: [glued(thing('wall1'))] }), ['cup1', 'wall1']],
            ['one twice secured, once', sceneOf([tray, entry('wall1')], { cup1: [glued(thing('wall1')), glued(thing('tray1'))] }), ['cup1', 'wall1']],
        ])('are %s', (_, scene, ends) => {
            expect(securedEnds(scene)).toEqual(ends)
        })

        it('are those of a fixture\'s ties and bare securings, and of no other relation', async () => {
            expect([...securedEnds(await fixtureScene('dock'))].sort()).toEqual(['barrel1', 'boat1', 'post1'])
            expect(securedEnds(await fixtureScene('teaTable'))).toEqual(['teapot1'])
            expect([...securedEnds(await fixtureScene('teaTableChained'))].sort()).toEqual(['table1', 'teapot1', 'wall1'])
        })
    })

    describe('the corpus, as grounded', () => {
        /** The rows a securing touches, in every one of their groundings. */
        const TOUCHED = ['T-9', 'T-10', 'T-11', 'T-12', 'T-13', 'T-25', 'T-31', 'T-34']
        const groundings = Object.entries(triageCorpus).flatMap(([id, row]) => row.expect.buildGrounding.map((grounding): [string, string, CorpusRow, CorpusGrounding] => [id, grounding.says, row, grounding]))
        const grounded = ({ fixture, command }: CorpusRow, { says, improvise }: CorpusGrounding): Promise<TriageAnswer> => (
            answerTo(fixture, command, { says, kind: 'Yes', ...(improvise === undefined ? {} : { improvise }) })
        )

        it.each(groundings)('%s, "%s": names a secured thing just where a securing touches the row', async (id, _says, row, grounding) => {
            expect(namesSecured(await grounded(row, grounding), await fixtureScene(row.fixture))).toBe(TOUCHED.includes(id))
        })

        it('on an open row, meets a condition where its step names what it improvises, and none where it doesn\'t', async () => {
            const row = triageCorpus['T-21']
            expect(await Promise.all(row.expect.buildGrounding.map(async (grounding) => conditions(row.fixture, await grounded(row, grounding))))).toEqual([{ ...none, improvised: true }, none])
        })

        it('holds no handle but the step\'s own, so a glued source left out of it is missed', async () => {
            const missed = await answerTo('teaTable', 'pour tea into the cup', { says: 'pour [tea2] into [cup1]', steps: [{ says: 'lift [teapot1]' }, { says: 'tip [teapot1] over [cup1]' }], kind: 'Yes' })
            expect(await conditions('teaTable', missed)).toEqual(none)
        })
    })
})
