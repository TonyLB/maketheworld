import { triageCells } from './triage'
import { renderTriage } from './singleCallReply'
import { triageCorpus } from './corpus'
import { gradeTriageReach, groundedHandles, renderTriageReach, triageReach, triageReachCells, triageReachGradedCells } from './reach'
import { triageReachContract } from '../../../dataSource/actions/triage/reach'

const lines = 'Possible: yes.\nSupposing it done: [saucer1] is off [table1].\nAffected:\n- [cup1] may fall with it.'
const fenced = (object: unknown, after = ''): string => `${lines}\n\n\`\`\`json\n${JSON.stringify(object)}\n\`\`\`${after}`

describe('triage\'s reach alone', () => {
    beforeEach(() => {
        jest.spyOn(console, 'log').mockImplementation(() => {})
        jest.spyOn(console, 'info').mockImplementation(() => {})
    })
    afterEach(() => jest.restoreAllMocks())

    const shownOf = async (id: string) => ({ input: triageReachCells[id].inputs, rendered: await renderTriageReach(triageReachCells[id]) })

    describe('its contract', () => {
        it('reads "affects", the scene\'s handles, each bracketed, once each, or none', async () => {
            const shown = await shownOf('T-32')
            expect(triageReachContract.parse(fenced({ affects: ['[cup1]', ' [tea1] ', '[cup1]'] }), shown)).toEqual({ value: [{ handle: 'cup1' }, { handle: 'tea1' }] })
            expect(triageReachContract.parse(fenced({ affects: [] }), shown)).toEqual({ value: [] })
        })

        it('reads "affects" classed, each handle to "inherent", "additional" or "stable"', async () => {
            const shown = await shownOf('T-32')
            expect(triageReachContract.parse(fenced({ affects: { '[saucer1]': 'inherent', ' [cup1] ': 'additional', '[table1]': 'stable' } }), shown)).toEqual({ value: [
                { handle: 'saucer1', class: 'inherent' },
                { handle: 'cup1', class: 'additional' },
                { handle: 'table1', class: 'stable' },
            ] })
            expect(triageReachContract.parse(fenced({ affects: {} }), shown)).toEqual({ value: [] })
        })

        it('refuses a class not one of the three, and a classed handle the scene doesn\'t have', async () => {
            const shown = await shownOf('T-32')
            expect(triageReachContract.parse(fenced({ affects: { '[saucer1]': 'inherent', '[cup1]': 'falls', '[tea1]': ['additional'] } }), shown)).toEqual({ problems: [
                '[cup1] has "falls", not "inherent", "additional" or "stable"',
                '[tea1] has ["additional"], not "inherent", "additional" or "stable"',
            ] })
            expect(triageReachContract.parse(fenced({ affects: { '[hand1]': 'inherent', cup1: 'stable' } }), shown)).toEqual({ problems: ['"affects" has "cup1", not one handle in brackets', '[hand1] is not in the scene'] })
        })

        it('reads the first block alone, and none a reply runs on to after it', async () => {
            const runOn = '\n\n---\n\nPossible: yes.\n\n```json\n{"affects": ["[table1]"]}\n```\n\n---\n\n```json\n{"aff'
            expect(triageReachContract.parse(fenced({ affects: [] }, runOn), await shownOf('T-32'))).toEqual({ value: [] })
        })

        it('refuses a handle the scene doesn\'t have, an entry that is no one handle, anything beside "affects", and no block', async () => {
            const shown = await shownOf('T-32')
            expect(triageReachContract.parse(fenced({ affects: ['[hand1]'] }), shown)).toEqual({ problems: ['[hand1] is not in the scene'] })
            expect(triageReachContract.parse(fenced({ affects: ['cup1', '[cup1 | saucer1]'] }), shown)).toEqual({ problems: ['"affects" has "cup1", not one handle in brackets', '"affects" has "[cup1 | saucer1]", not one handle in brackets'] })
            expect(triageReachContract.parse(fenced({ affects: [], follows: 'nothing else' }), shown)).toEqual({ problems: ['has "follows", beside "affects"'] })
            expect(triageReachContract.parse(fenced({ affects: '[cup1]' }), shown)).toEqual({ problems: ['"affects" is neither a list nor an object'] })
            expect(triageReachContract.parse(lines, shown)).toEqual({ problems: ['no JSON block'] })
        })
    })

    describe('its grade', () => {
        it('is "may" when a thing affected is one the row\'s groundings don\'t name, with the things listed and those unnamed beside it', async () => {
            const { rendered } = await shownOf('T-32')
            expect(gradeTriageReach(fenced({ affects: ['[saucer1]', '[cup1]', '[tea1]'] }), triageReachCells['T-32'], rendered)).toEqual({ answer: 'may', aspects: { affects: 'cup1, saucer1, tea1', unnamed: 'cup1, tea1' } })
        })

        it('is "nothing" when every thing affected is named, or none is', async () => {
            const { rendered } = await shownOf('T-3')
            expect(gradeTriageReach(fenced({ affects: ['[saucer1]', '[table1]'] }), triageReachCells['T-3'], rendered)).toEqual({ answer: 'nothing', aspects: { affects: 'saucer1, table1', unnamed: 'none' } })
            expect(gradeTriageReach(fenced({ affects: [] }), triageReachCells['T-3'], rendered)).toEqual({ answer: 'nothing', aspects: { affects: 'none', unnamed: 'none' } })
        })

        it('is "may" on a classed reply with a thing additional, or a thing inherent the groundings don\'t name, with each class beside it', async () => {
            const { rendered } = await shownOf('T-32')
            expect(gradeTriageReach(fenced({ affects: { '[saucer1]': 'inherent', '[cup1]': 'additional' } }), triageReachCells['T-32'], rendered)).toEqual({
                answer: 'may',
                aspects: { affects: 'cup1, saucer1', unnamed: 'cup1', inherent: 'saucer1', additional: 'cup1', stable: 'none' },
            })
            expect(gradeTriageReach(fenced({ affects: { '[saucer1]': 'inherent', '[cup1]': 'inherent' } }), triageReachCells['T-32'], rendered)).toMatchObject({ answer: 'may' })
        })

        it('is "nothing" on a classed reply whose additional things are none and inherent things named, whatever it holds stable', async () => {
            const { rendered } = await shownOf('T-2')
            expect(gradeTriageReach(fenced({ affects: { '[table1]': 'inherent', '[saucer1]': 'stable', '[cup1]': 'stable' } }), triageReachCells['T-2'], rendered)).toEqual({
                answer: 'nothing',
                aspects: { affects: 'table1', unnamed: 'none', inherent: 'table1', additional: 'none', stable: 'cup1, saucer1' },
            })
        })

        it('finds each cell\'s row by its fixture and command, which no two rows share', () => {
            const keys = Object.values(triageCorpus).map(({ fixture, command }) => `${fixture}: ${command}`)
            expect(new Set(keys).size).toBe(keys.length)
        })

        it('names what any of a row\'s groundings names, a joined reference\'s each', () => {
            expect(groundedHandles(triageCorpus['T-10'])).toEqual(['tea1', 'tea2', 'cup1', 'teapot1'])
            expect(groundedHandles(triageCorpus['T-24'])).toEqual(['cup1', 'cup2'])
        })

        it('grades each graded row right when it lists the row\'s unnamed things on a "may", and only the named ones on a "nothing"', async () => {
            const wrong = (await Promise.all(triageReachGradedCells.map(async (id) => {
                const { rendered } = await shownOf(id)
                const named = groundedHandles(triageCorpus[id])
                const things = [...rendered.matchAll(/\[([a-z]+[0-9]+)\]/g)].map(([, handle]) => handle).filter((handle, at, all) => all.indexOf(handle) === at)
                const affects = triageCorpus[id].expect.readReach === 'may' ? things.filter((handle) => !named.includes(handle)).slice(0, 1) : named.filter((handle) => things.includes(handle))
                const grade = gradeTriageReach(fenced({ affects: affects.map((handle) => `[${handle}]`) }), triageReachCells[id], rendered)
                return 'answer' in grade && grade.answer === triageReachCells[id].expected ? [] : [id]
            }))).flat()
            expect(wrong).toEqual([])
        })

        it('grades each graded row right classed: an unnamed thing additional on a "may", and on a "nothing" the named things inherent, every other thing stable', async () => {
            const wrong = (await Promise.all(triageReachGradedCells.map(async (id) => {
                const { rendered } = await shownOf(id)
                const named = groundedHandles(triageCorpus[id])
                const things = [...rendered.matchAll(/\[([a-z]+[0-9]+)\]/g)].map(([, handle]) => handle).filter((handle, at, all) => all.indexOf(handle) === at)
                const affects = triageCorpus[id].expect.readReach === 'may'
                    ? Object.fromEntries(things.filter((handle) => !named.includes(handle)).slice(0, 1).map((handle) => [`[${handle}]`, 'additional']))
                    : Object.fromEntries(things.map((handle) => [`[${handle}]`, named.includes(handle) ? 'inherent' : 'stable']))
                const grade = gradeTriageReach(fenced({ affects }), triageReachCells[id], rendered)
                return 'answer' in grade && grade.answer === triageReachCells[id].expected ? [] : [id]
            }))).flat()
            expect(wrong).toEqual([])
        })
    })

    describe('its cells', () => {
        it('are triage\'s, with its inputs, each expecting the row\'s reach and no aspect', () => {
            expect(Object.entries(triageReachCells).map(([id, { inputs }]) => [id, inputs])).toEqual(Object.entries(triageCells).map(([id, { inputs }]) => [id, inputs]))
            expect(Object.values(triageReachCells).filter((cell) => 'expectedAspects' in cell)).toEqual([])
            expect(Object.entries(triageReachCells).filter(([id, { expected }]) => expected !== triageCorpus[id].expect.readReach)).toEqual([])
        })

        it('leave the acts that can\'t be done ungraded, to tally when a payload names them, and grade the rest', () => {
            expect(Object.keys(triageReachCells).filter((id) => !triageReachGradedCells.includes(id))).toEqual(['T-5', 'T-6', 'T-7', 'T-8'])
            expect(triageReachGradedCells).toHaveLength(38)
        })
    })

    describe('its view', () => {
        it('is the drags render: what moving a secured end drags along said, and what a securing spares left out', async () => {
            const rendered = await renderTriageReach(triageReachCells['T-9'])
            expect(rendered).toContain('Moving [teapot1] away from [table1] drags [table1] with it, or breaks [teapot1] free.')
            expect(rendered).toContain('When [table1] moves, what is on it moves with it, unless the motion slides or tips it off.')
            expect(rendered).not.toMatch(/glued|goes wherever|takes \[|violation|\(rule /)
        })

        it('is triage\'s render where the scene has no securing', async () => {
            expect(await renderTriageReach(triageReachCells['T-28'])).toBe(await renderTriage(triageCells['T-28']))
        })

        it('without the carry sentence, says what is on or in each thing and the drags, and nothing about what goes along', async () => {
            const [carried, bare] = await Promise.all([
                renderTriageReach(triageReachCells['T-9']),
                renderTriageReach(triageReachCells['T-9'], { scene: 'withoutCarry' }),
            ])
            expect(bare).toContain('- [table1] Table (a small round tea table) is in the Parlour. On it are [saucer1] and [teapot1]. In everything the scene doesn\'t say,')
            expect(bare).toContain('Moving [teapot1] away from [table1] drags [table1] with it, or breaks [teapot1] free.')
            expect(bare).not.toMatch(/moves with it|unless the motion/)
            expect(bare.split('\n').filter((line) => !line.startsWith('- '))).toEqual(carried.split('\n').filter((line) => !line.startsWith('- ')))
        })

        it('takes the scene arm as its one option, `consequencesCaused` by default', () => {
            expect(triageReach.parseOptions(undefined)).toEqual({ scene: 'consequencesCaused' })
            expect(triageReach.parseOptions({})).toEqual({ scene: 'consequencesCaused' })
            expect(triageReach.parseOptions({ scene: 'withoutCarry' })).toEqual({ scene: 'withoutCarry' })
            for (const bad of [{ scene: 'judge' }, { scene: 'withoutCarry', cells: ['T-1'] }, 'withoutCarry', null]) {
                expect(triageReach.parseOptions(bad)).toBe('triageReach\'s options must be { scene?: \'consequencesCaused\' | \'withoutCarry\' }')
            }
        })
    })
})
