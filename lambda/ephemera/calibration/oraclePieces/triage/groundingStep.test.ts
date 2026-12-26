import { renderTriageGrounding, triageGroundingCells } from './grounding'
import { readGroundingLines, type GroundingLines } from '../../../dataSource/actions/triage/groundingLines'
import { buildGroundingStep } from '../../../dataSource/actions/triage/groundingStep'
import { savedReply } from './savedBatches'
import { TRIAGE_RECORD_BINDER } from '../../../dataSource/actions/triage/triage'

const G11 = 'triage-G11-rep-results.json'
const G11_FULL = 'triage-G11-2-results.json'
const G13B = 'triage-G13b-1-results.json'
const G14A = 'triage-G14a-rep-results.json'

const linesOf = (reply: string): GroundingLines => {
    const read = readGroundingLines(reply)
    if ('problems' in read) {
        throw new Error(read.problems.join('; '))
    }
    return read
}

/** A G11 reply's lines, its `Mentions:` sentence given as `In full:` (G11 braced every thing in `Mentions:`, and wrote no `In full:`). */
const g11Lines = (file: string, cell: string, repeat = 1): GroundingLines => linesOf(savedReply(file, cell, repeat).replace(/^Mentions:/m, 'In full:'))

const built = (reply: string, taken: readonly string[] = []) => buildGroundingStep(linesOf(reply), taken)

describe('the grounding\'s step, built from its lines', () => {
    describe('with an "Implicit:" line (G61 on)', () => {
        it('builds the step from the sentence alone, nothing improvised', () => {
            const reply = 'In full: pick up {named(target): the cup}.\nImplicit: from {implicit(place): where it sits}\nConsidered:\n"named(target): the cup":\n- [cup1] yes, it is the cup.\n'
            const read = readGroundingLines(reply)
            if ('problems' in read) {
                throw new Error(read.problems.join('; '))
            }
            expect(buildGroundingStep(read, [])).toEqual({ says: 'pick up [cup1]', matched: ['[cup1]'], improvised: [] })
        })
    })

    describe('from saved replies', () => {
        it('joins the candidates "Named:" lists for one brace, in the order written (T-24)', () => {
            expect(buildGroundingStep(g11Lines(G11, 'T-24', 1), [])).toEqual({ says: 'pick up [cup1 | cup2]', matched: ['[cup1 | cup2]'], improvised: [] })
            expect(buildGroundingStep(g11Lines(G11, 'T-24', 3), [])).toEqual({ says: 'pick up [cup2 | cup1]', matched: ['[cup2 | cup1]'], improvised: [] })
        })

        it('replaces an unbraced slot\'s words in place, and joins the teas (G14a T-10, T-25)', () => {
            expect(buildGroundingStep(linesOf(savedReply(G14A, 'T-10')), [])).toEqual({
                says: 'pour [tea1 | tea2] from [teapot1] into [cup1]',
                matched: ['[tea1 | tea2]', '[teapot1]', '[cup1]'],
                improvised: [],
            })
            expect(buildGroundingStep(linesOf(savedReply(G14A, 'T-25', 2)), []).says).toBe('pour [tea1 | tea2] from [teapot1 | cup1]')
        })

        it('mints a handle for "or improvised" from the brace\'s words, beside the thing doubted: a mixed reference (T-22)', () => {
            expect(buildGroundingStep(g11Lines(G11_FULL, 'T-22'), ['candle1', 'hammer1'])).toEqual({
                says: 'trim [candle1] of [candle1] with [hammer1 | something-sharp1]',
                matched: ['[candle1]', '[hammer1]'],
                improvised: [{ handle: 'something-sharp1', gloss: 'something sharp' }],
            })
        })

        it('mints from the brace, never the handle a reply gave its own improvised thing (G13b T-14, GR-1)', () => {
            expect(buildGroundingStep(linesOf(savedReply(G13B, 'T-14')), ['table1', 'cloth1'])).toEqual({
                says: 'wipe [table1] with [something-to-wipe-it-with1]',
                matched: ['[table1]'],
                improvised: [{ handle: 'something-to-wipe-it-with1', gloss: 'something to wipe it with' }],
            })
        })
    })

    describe('its own cases', () => {
        it('replaces an article written before a brace with the brace', () => {
            expect(built('In full: slide the {saucer} across {the table}.\nNamed: "the saucer": [saucer1]; "the table": [table1].').says).toBe('slide [saucer1] across [table1]')
        })

        it('replaces an article written before a tagged brace with the brace (G40 T-32)', () => {
            expect(buildGroundingStep(linesOf(savedReply('triage-G40-2-results.json', 'T-32')), []).says).toBe('slide [saucer1] off [table1]')
        })

        it('gives a brace written twice one minted handle', () => {
            expect(built('In full: tie {a rope} to {the post}, then pull {a rope}.\nNamed: "a rope": improvised; "the post": [post1].')).toEqual({
                says: 'tie [rope1] to [post1], then pull [rope1]',
                matched: ['[post1]'],
                improvised: [{ handle: 'rope1', gloss: 'a rope' }],
            })
        })

        it('glosses a thing improvised with its words alone, each thing "Named:" doubted kept in the reference beside it', () => {
            expect(built('In full: cut {the rope} with {something sharp}.\nNamed: "the rope": [rope1]; "something sharp": [knife1] or [hammer1] or improvised.'))
                .toEqual({ says: 'cut [rope1] with [knife1 | hammer1 | something-sharp1]', matched: ['[rope1]', '[knife1 | hammer1]'], improvised: [{ handle: 'something-sharp1', gloss: 'something sharp' }] })
        })

        it('mints past a handle the scene holds but the model wasn\'t shown, and past one minted already', () => {
            const reply = 'In full: prise {something sharp} under {something sharp!}.\nNamed: "something sharp": improvised; "something sharp!": improvised.'
            expect(built(reply, ['something-sharp1']).improvised.map(({ handle }) => handle)).toEqual(['something-sharp2', 'something-sharp3'])
        })

        it('passes a handle the scene lacks on as written, for the contract to refuse', async () => {
            const step = built('In full: pick up {the saucer}.\nNamed: "the saucer": [saucer9].')
            expect(step).toEqual({ says: 'pick up [saucer9]', matched: ['[saucer9]'], improvised: [] })
            const cell = triageGroundingCells['T-24']
            const shown = { input: cell.inputs, rendered: await renderTriageGrounding(cell) }
            const merged = TRIAGE_RECORD_BINDER.write({ record: { says: step.says }, match: { inScene: step.matched, improvised: step.improvised } }, shown)
            expect('problems' in merged ? merged.problems.join('; ') : 'merged').toContain('[saucer9]')
        })

        it('builds a block the contract\'s merge takes, a minted thing included (T-22)', async () => {
            const step = buildGroundingStep(g11Lines(G11_FULL, 'T-22'), ['candle1', 'hammer1'])
            const cell = triageGroundingCells['T-22']
            const shown = { input: cell.inputs, rendered: await renderTriageGrounding(cell) }
            const merged = TRIAGE_RECORD_BINDER.write({ record: { says: step.says }, match: { inScene: step.matched, improvised: step.improvised } }, shown)
            expect('problems' in merged ? merged.problems : merged.value.plan).toMatchObject({ steps: [{ says: 'trim [candle1] of [candle1] with [hammer1 | something-sharp1]' }], improvised: [{ handle: 'something-sharp1', gloss: 'something sharp', standing: expect.any(String) }] })
        })
    })
    describe('from the "Considered:" block, the verdicts counted (GR-6; L3)', () => {
        /** A reply in the block's layout: the sentence, then each brace's words and its items. */
        const l3 = (inFull: string, braces: Record<string, string[]>): string =>
            `In full: ${inFull}\nConsidered:\n${Object.entries(braces).map(([words, items]) => `"${words}":\n${items.map((item) => `- ${item}`).join('\n')}`).join('\n')}\n`

        it('joins the yeses (T-24)', () => {
            expect(built(l3('pick up {the cup}.', { 'the cup': ['[cup1] yes, it is a cup.', '[cup2] yes, it is a cup too.'] })))
                .toEqual({ says: 'pick up [cup1 | cup2]', matched: ['[cup1 | cup2]'], improvised: [] })
        })

        it('gives the one yes among several judged (T-40), and the yeses among a no (T-39)', () => {
            expect(built(l3('cut {the candle} with {something sharp}.', {
                'the candle': ['[candle1] yes, it is the candle.'],
                'something sharp': ['[knife1] yes, it has a blade.', '[fork1] no, it has no edge.', '[spoon1] no, it has no edge.'],
            })).says).toBe('cut [candle1] with [knife1]')
            expect(built(l3('pour {the coffee} from {the mug} into {something empty}.', {
                'the coffee': ['[coffee1] yes, it is coffee.'],
                'the mug': ['[mug1] yes, it is the mug.'],
                'something empty': ['[jug1] yes, it holds nothing.', '[teapot1] yes, it holds nothing.', '[cup1] no, it holds tea.'],
            })).says).toBe('pour [coffee1] from [mug1] into [jug1 | teapot1]')
        })

        it('joins a maybe beside a yes into the reference (G21\'s T-24: a wrong Yes under the old count)', () => {
            expect(built(l3('pick up {the cup}.', { 'the cup': ['[cup1] yes, it is the cup.', '[cup2] maybe, it is a cup too, but the command does not specify which one.'] })).says)
                .toBe('pick up [cup1 | cup2]')
        })

        it('improvises on maybes alone, the maybes beside the minted thing (a mixed reference), and on no yes and no maybe with the words alone', () => {
            expect(built(l3('trim {the candle} with {something sharp}.', {
                'the candle': ['[candle1] yes, it is the candle.'],
                'something sharp': ['[hammer1] maybe, its claw may have an edge.', '[cup1] no, it has no edge.'],
            }))).toEqual({ says: 'trim [candle1] with [hammer1 | something-sharp1]', matched: ['[candle1]', '[hammer1]'], improvised: [{ handle: 'something-sharp1', gloss: 'something sharp' }] })
            expect(built(l3('unlock {the chest} with {something to unlock it with}.', {
                'the chest': ['[chest1] yes, it is the chest.'],
                'something to unlock it with': ['[spade1] no, it cannot turn a lock.', 'nothing else here.'],
            })).improvised).toEqual([{ handle: 'something-to-unlock-it-with1', gloss: 'something to unlock it with' }])
        })

        it('mints and glosses from the player\'s words alone, a clarification set aside, and replaces the whole brace (G45)', () => {
            expect(built(l3('trim {the candle} with {something sharp (for trimming the wick)}.', {
                'the candle': ['[candle1] yes, it is the candle.'],
                'something sharp (for trimming the wick)': ['[hammer1] maybe, its claw may have an edge.'],
            }))).toEqual({ says: 'trim [candle1] with [hammer1 | something-sharp1]', matched: ['[candle1]', '[hammer1]'], improvised: [{ handle: 'something-sharp1', gloss: 'something sharp' }] })
        })
    })
})
