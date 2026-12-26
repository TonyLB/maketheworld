import { triageCells } from './triage'
import { renderTriage } from './singleCallReply'
import { triageCorpus } from './corpus'
import { builtFromLines, fixtureHandles, gradeTriageGrounding, renderTriageGrounding, triageGrounding, triageGroundingCells } from './grounding'
import { TRIAGE_GROUNDING_BINDER } from '../../../dataSource/actions/triage/grounding'
import { savedReply } from './savedBatches'

/** The contract: a reply in the block's shape mints nothing, so its shown input needs no scene handles. */
const groundingContract = TRIAGE_GROUNDING_BINDER.contract

const G13B = 'triage-G13b-1-results.json'
const G14A = 'triage-G14a-rep-results.json'

const fenced = (object: unknown): string => `Named: [table1].\nNeeds: only named items.\n\n\`\`\`json\n${JSON.stringify(object)}\n\`\`\``

describe('triage\'s grounding alone', () => {
    beforeEach(() => {
        jest.spyOn(console, 'log').mockImplementation(() => {})
        jest.spyOn(console, 'info').mockImplementation(() => {})
    })
    afterEach(() => jest.restoreAllMocks())

    const shownOf = async (id: string, sceneHandles: readonly string[] = []) => ({ input: { ...triageGroundingCells[id].inputs, sceneHandles }, rendered: await renderTriageGrounding(triageGroundingCells[id]) })

    describe('its contract', () => {
        it('reads what the act matched and the step record, merged as triage merges them, with no verdict', async () => {
            const parsed = groundingContract.parse(fenced({ matched: ['[cup1 | cup2]'], says: 'pick up [cup1 | cup2]' }), await shownOf('T-24'))
            expect(parsed).toMatchObject({ value: { involved: ['[cup1 | cup2]'], plan: { steps: [{ says: 'pick up [cup1 | cup2]' }] } } })
        })

        it('refuses a verdict leaking back, a "kind" or a "reason", as any key the record doesn\'t take', async () => {
            const shown = await shownOf('T-2')
            expect(groundingContract.parse(fenced({ says: 'pick up [table1]', kind: 'Yes' }), shown)).toEqual({ problems: [expect.stringContaining('"kind"')] })
            expect(groundingContract.parse(fenced({ says: 'pick up [table1]', reason: 'it is light' }), shown)).toEqual({ problems: [expect.stringContaining('"reason"')] })
        })

        it('refuses a handle the scene doesn\'t have and nothing improvised', async () => {
            expect(groundingContract.parse(fenced({ says: 'wipe [table1] with [cloth1]' }), await shownOf('T-14'))).toEqual({ problems: ['[cloth1] is not in the scene, and not improvised'] })
        })
    })

    describe('its one shape, flat', () => {
        it('reads the lists beside "says", "matched" read as triage reads a match\'s "inScene"', async () => {
            const read = groundingContract.parse(fenced({ matched: ['[table1]'], improvised: [{ handle: '[cloth1]', gloss: 'a cloth' }], assumes: ['it is dry'], says: 'wipe [table1] with [cloth1]' }), await shownOf('T-14'))
            expect(read).toMatchObject({ value: { involved: ['[table1]', '[cloth1]'], assumes: ['it is dry'], plan: { improvised: [{ handle: 'cloth1' }] } } })
        })

        it('reads a block with no lists as the record alone, nothing involved', async () => {
            expect(groundingContract.parse(fenced({ says: 'pick up [table1]' }), await shownOf('T-2'))).toMatchObject({ value: { plan: { steps: [{ says: 'pick up [table1]' }] } } })
            expect(groundingContract.parse(fenced({ says: 'pick up [table1]' }), await shownOf('T-2'))).not.toHaveProperty('value.involved')
        })

        it('refuses a second shape or name for one thing: a nested "match", an "inScene", or the record\'s own "improvise"', async () => {
            const shown = await shownOf('T-14')
            expect(groundingContract.parse(fenced({ match: { inScene: ['[table1]'] }, says: 'wipe [table1]' }), shown)).toEqual({ problems: ['the block is flat: no "match"; "matched", "improvised" and "assumes" go beside "says"'] })
            expect(groundingContract.parse(fenced({ inScene: ['[table1]'], says: 'wipe [table1]' }), shown)).toEqual({ problems: ['the things the act matches in the scene go in "matched"'] })
            expect(groundingContract.parse(fenced({ matched: ['[table1]'], improvise: [{ handle: '[cloth1]', gloss: 'a cloth' }], says: 'wipe [table1] with [cloth1]' }), shown)).toEqual({ problems: ['improvised things go in "improvised"'] })
        })
    })

    describe('its contract, on a reply\'s lines', () => {
        const parseOn = async (id: string, reply: string, sceneHandles?: readonly string[]) =>
            groundingContract.parse(reply, await shownOf(id, sceneHandles ?? await fixtureHandles(triageGroundingCells[id].inputs.fixture)))
        const gradeOf = async (id: string, reply: string) => {
            const grade = await gradeTriageGrounding(reply, triageGroundingCells[id], (await shownOf(id)).rendered)
            return 'answer' in grade ? grade.answer : grade.malformed
        }

        it('builds the step from the lines, the teas joined, and tallies the thing named without a brace (G14a T-10)', async () => {
            const parsed = await parseOn('T-10', savedReply(G14A, 'T-10'))
            expect(parsed).toMatchObject({ value: { plan: { steps: [{ says: 'pour [tea1 | tea2] from [teapot1] into [cup1]' }] }, involved: ['[tea1 | tea2]', '[teapot1]', '[cup1]'], unbraced: 1 } })
            const grade = await gradeTriageGrounding(savedReply(G14A, 'T-10'), triageGroundingCells['T-10'], (await shownOf('T-10')).rendered)
            expect(grade).toMatchObject({ aspects: { unbraced: '1' } })
        })

        it('builds the step without the "Implicit:" line, grades the take right, and counts its brace (G61 on; T-17)', async () => {
            const reply = 'Mentions: pick up {named(target): the cup}.\n\nIn full: pick up {named(target): the cup}.\n\nImplicit: from {implicit(place): where it sits}\n\nConsidered:\n"named(target): the cup":\n- [cup1] yes, it is the cup.\n'
            expect(await parseOn('T-17', reply)).toMatchObject({ value: { plan: { steps: [{ says: 'pick up [cup1]' }] }, implicit: 1 } })
            const grade = await gradeTriageGrounding(reply, triageGroundingCells['T-17'], (await shownOf('T-17')).rendered)
            expect(grade).toMatchObject({ answer: 'cup1', aspects: { added: 'none', implicit: '1' } })
        })

        it('leaves the count out where there is no implicit brace', async () => {
            const grade = await gradeTriageGrounding(savedReply(G14A, 'T-10'), triageGroundingCells['T-10'], (await shownOf('T-10')).rendered)
            expect('aspects' in grade && grade.aspects !== undefined && 'implicit' in grade.aspects).toBe(false)
        })

        it('reads the run-on\'s first lines, never its later block (GR-2: G14a T-24 r1)', async () => {
            expect(await parseOn('T-24', savedReply(G14A, 'T-24', 1))).toMatchObject({ value: { plan: { steps: [{ says: 'pick up [cup1]' }] } } })
            expect(await gradeOf('T-24', savedReply(G14A, 'T-24', 1))).toBe('cup1')
        })

        it('mints the improvised thing, free in the full scene, and grades it improvised (G13b T-14)', async () => {
            const parsed = await parseOn('T-14', savedReply(G13B, 'T-14'))
            expect(parsed).toMatchObject({ value: { plan: { improvised: [{ handle: 'something-to-wipe-it-with1', gloss: 'something to wipe it with' }] } } })
            expect(await gradeOf('T-14', savedReply(G13B, 'T-14'))).toBe('table1, improvised')
        })

        it('tallies the improvised things\' glosses (G39b T-15: the player\'s words kept, and cut short)', async () => {
            const glossesOf = async (file: string, repeat = 1) => {
                const grade = await gradeTriageGrounding(savedReply(file, 'T-15', repeat), triageGroundingCells['T-15'], (await shownOf('T-15')).rendered)
                return 'answer' in grade ? [grade.answer, grade.aspects?.glosses] : grade.malformed
            }
            expect(await glossesOf('triage-G39bw-sweep-results.json')).toEqual(['table1, improvised', 'named(tool): the cloth I\'m holding'])
            expect(await glossesOf('triage-G39b-1-results.json')).toEqual(['table1, improvised', 'named(tool): the cloth'])
        })

        it('mints past a thing of the full scene the prompt doesn\'t show', async () => {
            const reply = 'In full: trim {the candle} with {something sharp}.\nNamed: "the candle": [candle1]; "something sharp": [hammer1] or improvised.'
            const scene = [...await fixtureHandles(triageGroundingCells['T-22'].inputs.fixture), 'something-sharp1']
            expect(await parseOn('T-22', reply, scene)).toMatchObject({ value: { plan: { steps: [{ says: 'trim [candle1] with [hammer1 | something-sharp2]' }], improvised: [{ handle: 'something-sharp2', gloss: 'something sharp' }] } } })
        })

        it('never reads a block beside the lines, whatever it says or holds, and reads lines with no block', async () => {
            const lines = 'In full: pick up {the table}.\nNamed: "the table": [table1].'
            const expected = { value: { plan: { steps: [{ says: 'pick up [table1]' }] } } }
            expect(await parseOn('T-2', `${lines}\n\n\`\`\`json\n${JSON.stringify({ says: 'pick up [cup1]', kind: 'Yes', matched: ['[cup1]'] })}\n\`\`\``)).toMatchObject(expected)
            expect(await parseOn('T-2', `${lines}\n\n\`\`\`json\nnot json\n\`\`\``)).toMatchObject(expected)
            expect(await parseOn('T-2', lines)).toMatchObject(expected)
        })

        it('refuses lines with a problem, never falling back on the block', async () => {
            const reply = `In full: pick up {the table} and {the cup}.\nNamed: "the table": [table1].\n\n${fenced({ says: 'pick up [table1]' })}`
            expect(await parseOn('T-2', reply)).toEqual({ problems: ['{the cup} has no entry in "Named:"'] })
        })

        it('gives read-batch the step it built, with what it improvised, or why it refused; nothing for a reply in the block\'s shape', async () => {
            expect(await builtFromLines(savedReply(G13B, 'T-14'), 'T-14')).toBe('`wipe [table1] with [something-to-wipe-it-with1]`, improvised [something-to-wipe-it-with1]: something to wipe it with')
            expect(await builtFromLines('In full: pick up {the cup}.\nNo names.', 'T-24')).toBe('refused: no "Named:" or "Considered:" line')
            expect(await builtFromLines(fenced({ says: 'pick up [table1]' }), 'T-2')).toBeUndefined()
        })

        it('builds the step from the "Considered:" block, the verdicts counted, and grades it (GR-6, L3; T-24)', async () => {
            const reply = 'In full: pick up {the cup}.\nConsidered:\n"the cup":\n- [cup1] yes, it is a cup.\n- [cup2] yes, it is a cup too.\n- [saucer1] no, it is not a cup.\n'
            expect(await parseOn('T-24', reply)).toMatchObject({ value: { plan: { steps: [{ says: 'pick up [cup1 | cup2]' }] }, involved: ['[cup1 | cup2]'] } })
            expect(await gradeOf('T-24', reply)).toBe('cup1|cup2')
            expect(triageGroundingCells['T-24'].expected).toContain('cup1|cup2')
        })

        it('runs the contract\'s checks on the built step: a handle the scene lacks is refused', async () => {
            const parsed = await parseOn('T-24', 'In full: pick up {the saucer}.\nNamed: "the saucer": [saucer9].')
            expect(parsed).toEqual({ problems: [expect.stringContaining('[saucer9]')] })
        })
    })

    describe('its grade', () => {
        it('gives the grounding as the answer, with what the match found and the words added beside it', async () => {
            const { rendered } = await shownOf('T-28')
            const grade = await gradeTriageGrounding(fenced({ matched: ['[coffee1]', '[spoon1]'], says: 'stir [coffee1] with [spoon1]' }), triageGroundingCells['T-28'], rendered)
            expect(grade).toMatchObject({ answer: 'coffee1, spoon1', aspects: { matched: 'coffee1, spoon1', added: 'none' } })
        })

        it('tallies what the match assumes, joined and trimmed, or none, beside a grounding graded as before', async () => {
            const { rendered } = await shownOf('T-22')
            const assuming = await gradeTriageGrounding(fenced({ matched: ['[candle1]', '[hammer1]'], assumes: [' [hammer1] has a sharp end ', 'the wick is long'], says: 'trim the wick of [candle1] with [hammer1]' }), triageGroundingCells['T-22'], rendered)
            expect(assuming).toMatchObject({ answer: 'candle1, hammer1', aspects: { assumes: '[hammer1] has a sharp end; the wick is long' } })
            const bare = await gradeTriageGrounding(fenced({ matched: ['[candle1]'], says: 'trim the wick of [candle1]' }), triageGroundingCells['T-22'], rendered)
            expect(bare).toMatchObject({ aspects: { assumes: 'none' } })
            const empty = await gradeTriageGrounding(fenced({ matched: ['[candle1]'], assumes: [], says: 'trim the wick of [candle1]' }), triageGroundingCells['T-22'], rendered)
            expect(empty).toMatchObject({ aspects: { assumes: 'none' } })
        })

        it('grades every row right on each of its own accepted groundings', async () => {
            const wrong = (await Promise.all(Object.entries(triageCorpus).flatMap(([id, { expect: { buildGrounding } }]) => buildGrounding.map(async ({ says, improvise }) => {
                const { rendered } = await shownOf(id)
                const grade = await gradeTriageGrounding(fenced({ says, ...(improvise === undefined ? {} : { improvised: improvise }) }), triageGroundingCells[id], rendered)
                const expected = triageGroundingCells[id].expected
                return 'answer' in grade && Array.isArray(expected) && expected.includes(grade.answer) ? [] : [`${id}: ${says}`]
            })))).flat()
            expect(wrong).toEqual([])
        })

        it('grades an over-named stir wrong, and the cutlery joined', async () => {
            const { rendered } = await shownOf('T-28')
            const answerOf = async (says: string) => {
                const grade = await gradeTriageGrounding(fenced({ says }), triageGroundingCells['T-28'], rendered)
                return 'answer' in grade ? grade.answer : grade.malformed
            }
            const accepted = triageGroundingCells['T-28'].expected
            expect(accepted).toEqual(['coffee1, spoon1'])
            expect([await answerOf('stir [coffee1] in [mug1] with [spoon1]'), await answerOf('stir [coffee1] with [fork1 | knife1 | spoon1]')]).toEqual(['coffee1, mug1, spoon1', 'coffee1, fork1|knife1|spoon1'])
        })
    })

    describe('its cells', () => {
        it('are triage\'s, each expecting the row\'s accepted groundings, on every row, "No" and open ones too, and no aspect', () => {
            expect(Object.keys(triageGroundingCells)).toEqual(Object.keys(triageCells))
            expect(Object.entries(triageGroundingCells).map(([id, { inputs }]) => [id, inputs])).toEqual(Object.entries(triageCells).map(([id, { inputs }]) => [id, inputs]))
            expect(Object.values(triageGroundingCells).filter((cell) => cell.expected === undefined || 'expectedAspects' in cell)).toEqual([])
            expect(triageGroundingCells['T-15'].expected).toEqual(['table1, improvised'])
            expect(triageGroundingCells['T-5'].expected).toEqual(['cup1, table1'])
            expect(triageGroundingCells['T-7'].expected).toEqual(['cup1, table1', 'cup1, table1, improvised'])
            expect(triageGroundingCells['T-21'].expected).toEqual(['candle1, improvised', 'candle1'])
            expect(triageGroundingCells['T-25'].expected).toEqual(['cup1|teapot1, tea1|tea2', 'cup1|saucer1|teapot1, cup1|teapot1, tea1|tea2'])
        })
    })

    describe('its view', () => {
        it('shows the scene without its securing, and is triage\'s render where the scene has none, but for the restated intent', async () => {
            const chained = await renderTriageGrounding(triageGroundingCells['T-12'])
            expect(chained).not.toMatch(/glued|chained|rule|cannot/)
            expect(chained).toContain('[teapot1] Teapot is on [table1].')
            const triage = await renderTriage(triageCells['T-28'])
            const intentLine = /\n {2}- intent [^\n]*/
            expect(triage).toMatch(intentLine)
            expect(await renderTriageGrounding(triageGroundingCells['T-28'])).toBe(triage.replace(intentLine, ''))
        })

        it('shows the command once: its intent, the same words, has no line', async () => {
            const rendered = await renderTriageGrounding(triageGroundingCells['T-41'])
            expect(rendered).toMatch(/The plan:\nStep [^\n]*: trim the wick of the candle with something sharp$/)
            expect(rendered).not.toMatch(/- intent/)
        })

        it('takes no options', () => {
            expect(triageGrounding.parseOptions(undefined)).toBeUndefined()
            expect(triageGrounding.parseOptions({ block: 'flat' })).toBe('triageGrounding takes no options')
        })
    })
})
