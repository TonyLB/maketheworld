import { gradeFannedRow, plannedRow, type AnyFannedPiece } from '../../pieceProbe/fannedPiece'
import { gradeTriageGrounding, renderTriageGrounding, triageGroundingCells } from './grounding'
import { readGroundingLines } from '../../../dataSource/actions/triage/groundingLines'
import { judgedSentence, parseGroundingOnParseOptions, triageGroundingOnParse, type BraceTexts, type GroundingOnParseOptions } from './groundingOnParse'
import { G60_BASE_BATCHES, g60Upstream } from './groundingOnParseFixture'
import { triageParseContract } from './parse'
import { savedReplies } from './savedBatches'

const piece = triageGroundingOnParse as unknown as AnyFannedPiece

/** Texts for every tag and part, each naming itself, so a render shows which were chosen. */
const TEXTS: BraceTexts = {
    tags: { named: 'NAMED TEXT', class: 'CLASS TEXT' },
    parts: { target: 'TARGET TEXT', tool: 'TOOL TEXT', vessel: 'VESSEL TEXT', place: 'PLACE TEXT' },
}

/** Options holding one parse reply for one cell. */
const parsing = (cell: string, reply: string): GroundingOnParseOptions => ({ upstream: { triageParse: { [cell]: [reply] } } })

/** The sentence each call of a row is shown, from its render's last line. */
const sentencesOf = async (cell: string, options: GroundingOnParseOptions): Promise<string[]> => {
    const planned = await plannedRow(piece, cell, options, 1)
    if ('problems' in planned) {
        throw new Error(planned.problems.join('; '))
    }
    return planned.calls.map(({ rendered }) => rendered.slice(rendered.lastIndexOf('\n') + 1))
}

/** Each call's whole render, for a row. */
const renders = async (cell: string, options: GroundingOnParseOptions): Promise<string[]> => {
    const planned = await plannedRow(piece, cell, options, 1)
    if ('problems' in planned) {
        throw new Error(planned.problems.join('; '))
    }
    return planned.calls.map(({ rendered }) => rendered)
}

describe('triageGroundingOnParse (AGENT.triageParseGrounding.planning.md, Slice 3)', () => {
    beforeEach(() => {
        jest.spyOn(console, 'log').mockImplementation(() => {})
        jest.spyOn(console, 'info').mockImplementation(() => {})
    })
    afterEach(() => jest.restoreAllMocks())

    describe('its options: parse\'s replies, named in every payload', () => {
        it('takes parse\'s replies by cell, a reply per repeat', () => {
            expect(parseGroundingOnParseOptions(parsing('T-1', 'Mentions: x\nIn full: x'))).toEqual(parsing('T-1', 'Mentions: x\nIn full: x'))
        })

        it('takes the scene\'s arm beside them', () => {
            expect(parseGroundingOnParseOptions({ ...parsing('T-1', 'x'), scene: 'explicit' })).toEqual({ ...parsing('T-1', 'x'), scene: 'explicit' })
            expect(parseGroundingOnParseOptions({ ...parsing('T-1', 'x'), scene: 'things' })).toEqual({ ...parsing('T-1', 'x'), scene: 'things' })
        })

        it.each<[string, unknown]>([
            ['no options', undefined],
            ['another key', { upstream: { triageParse: { 'T-1': ['x'] } }, show: 'none' }],
            ['a scene that is no arm', { upstream: { triageParse: { 'T-1': ['x'] } }, scene: 'judge' }],
            ['brace texts missing a part', { upstream: { triageParse: { 'T-1': ['x'] } }, braceTexts: { ...TEXTS, parts: { target: 'a', tool: 'b', vessel: 'c' } } }],
            ['brace texts with a tag parse never writes', { upstream: { triageParse: { 'T-1': ['x'] } }, braceTexts: { ...TEXTS, tags: { ...TEXTS.tags, implicit: 'x' } } }],
            ['an empty added text', { upstream: { triageParse: { 'T-1': ['x'] } }, braceTexts: { ...TEXTS, tags: { ...TEXTS.tags, added: ' ' } } }],
            ['an empty brace text', { upstream: { triageParse: { 'T-1': ['x'] } }, braceTexts: { ...TEXTS, tags: { ...TEXTS.tags, named: ' ' } } }],
            ['another upstream piece', { upstream: { triage: { 'T-1': ['x'] } } }],
            ['a cell with no reply', { upstream: { triageParse: { 'T-1': [] } } }],
        ])('refuses %s', (_, value) => {
            expect(typeof parseGroundingOnParseOptions(value)).toBe('string')
        })
    })

    describe('the fan-out: a call per brace of parse\'s "In full:"', () => {
        it('shows each call the scene and the sentence, only its brace braced and tagged, "added" shown as "class", and no plan', async () => {
            const options = parsing('T-10', 'Mentions: pour {named(target): tea} into {named(place): the cup}.\nIn full: pour {named(target): tea} into {named(place): the cup} from {added(vessel): something for pouring the tea from}.')
            expect(await sentencesOf('T-10', options)).toEqual([
                'The command in full: pour {named(target): tea} into the cup from something for pouring the tea from',
                'The command in full: pour tea into {named(place): the cup} from something for pouring the tea from',
                'The command in full: pour tea into the cup from {class(vessel): something for pouring the tea from}',
            ])
            const planned = await plannedRow(piece, 'T-10', options, 1)
            const [first] = 'problems' in planned ? [] : planned.calls
            expect(first.rendered).toContain('End of scene.')
            expect(first.rendered).not.toContain('The plan:')
        })

        it('shows the things alone by default (TP-11): each thing and its gloss, what the player holds, nothing of what is in or on what', async () => {
            const [first] = await renders('T-17', parsing('T-17', 'Mentions: x\nIn full: pick up {named(target): the cup}.'))
            expect(first).toContain('The things:\n- [table1] Table (a long oak trestle, ring-stained). In everything')
            expect(first).toContain('- [cup1] Cup (a red tin cup, fist-sized, light). In everything')
            expect(first).toContain('- [hammer1] Hammer (a claw hammer with a taped handle) is held by you.')
            expect(first).not.toMatch(/Fiction:|On \[|In \[|is on \[|is in \[|moves with it/)
        })

        it('takes the texts for each tag and part beside them', () => {
            expect(parseGroundingOnParseOptions({ ...parsing('T-1', 'x'), braceTexts: TEXTS })).toEqual({ ...parsing('T-1', 'x'), braceTexts: TEXTS })
        })

        it('shows each call, after its sentence, its phrase alone and the texts for its own tag and part, `added` as `class`', async () => {
            const options = { ...parsing('T-10', 'Mentions: x\nIn full: pour {named(target): tea} into {named(place): the cup} from {added(vessel): something for pouring the tea from}.'), braceTexts: TEXTS }
            const blocks = (await renders('T-10', options)).map((text) => text.slice(text.indexOf('The command in full:')))
            expect(blocks).toEqual([
                'The command in full: pour {named(target): tea} into the cup from something for pouring the tea from\n\nThe phrase: tea\nIts tag, "named": NAMED TEXT\nIts part, "target": TARGET TEXT',
                'The command in full: pour tea into {named(place): the cup} from something for pouring the tea from\n\nThe phrase: the cup\nIts tag, "named": NAMED TEXT\nIts part, "place": PLACE TEXT',
                'The command in full: pour tea into the cup from {class(vessel): something for pouring the tea from}\n\nThe phrase: something for pouring the tea from\nIts tag, "class": CLASS TEXT\nIts part, "vessel": VESSEL TEXT',
            ])
        })

        it('shows no code word where the texts give their own labels: the judged brace bare, its block under the labels (2026-12-08)', async () => {
            const labels = { phrase: 'PHRASE', tag: 'HOW IT NAMES', part: 'ITS PART' }
            const options = { ...parsing('T-10', 'Mentions: x\nIn full: pour {named(target): tea} into {named(place): the cup} from {added(vessel): something for pouring the tea from}.'), braceTexts: { ...TEXTS, labels } }
            const blocks = (await renders('T-10', options)).map((text) => text.slice(text.indexOf('The command in full:')))
            expect(blocks).toEqual([
                'The command in full: pour {tea} into the cup from something for pouring the tea from\n\nPHRASE: tea\nHOW IT NAMES: NAMED TEXT\nITS PART: TARGET TEXT',
                'The command in full: pour tea into {the cup} from something for pouring the tea from\n\nPHRASE: the cup\nHOW IT NAMES: NAMED TEXT\nITS PART: PLACE TEXT',
                'The command in full: pour tea into the cup from {something for pouring the tea from}\n\nPHRASE: something for pouring the tea from\nHOW IT NAMES: CLASS TEXT\nITS PART: VESSEL TEXT',
            ])
        })

        it('takes a text of its own for `added`, and shows it to an added brace alone, the sentence still showing `class` (2026-12-10)', async () => {
            const withAdded = { ...TEXTS, tags: { ...TEXTS.tags, added: 'ADDED TEXT' } }
            expect(parseGroundingOnParseOptions({ ...parsing('T-1', 'x'), braceTexts: withAdded })).toEqual({ ...parsing('T-1', 'x'), braceTexts: withAdded })
            const reply = 'Mentions: x\nIn full: cut {named(target): the rope} with {class(tool): something sharp} on {added(place): something for holding the rope}.'
            const blocks = (await renders('T-27', { ...parsing('T-27', reply), braceTexts: withAdded })).map((text) => text.slice(text.indexOf('The command in full:')))
            expect(blocks.map((block) => block.split('\n').find((line) => line.startsWith('Its tag')))).toEqual([
                'Its tag, "named": NAMED TEXT', 'Its tag, "class": CLASS TEXT', 'Its tag, "class": ADDED TEXT',
            ])
            expect(blocks[2]).toContain('{class(place): something for holding the rope}')
        })

        it('takes labels beside the texts, and refuses labels missing one', () => {
            const labels = { phrase: 'a', tag: 'b', part: 'c' }
            expect(parseGroundingOnParseOptions({ ...parsing('T-1', 'x'), braceTexts: { ...TEXTS, labels } })).toEqual({ ...parsing('T-1', 'x'), braceTexts: { ...TEXTS, labels } })
            expect(typeof parseGroundingOnParseOptions({ ...parsing('T-1', 'x'), braceTexts: { ...TEXTS, labels: { phrase: 'a', tag: 'b' } } })).toBe('string')
        })

        it('takes texts with no parts, and shows each call no part line (a match-only call, focusedGrounding Slice 0)', async () => {
            const { parts: _, ...matchOnly } = TEXTS
            const labels = { phrase: 'PHRASE', tag: 'HOW IT NAMES', part: 'ITS PART' }
            const options = { ...parsing('T-10', 'Mentions: x\nIn full: pour {named(target): tea} into {named(place): the cup} from {added(vessel): something for pouring the tea from}.'), braceTexts: { ...matchOnly, labels } }
            expect(parseGroundingOnParseOptions(options)).toEqual(options)
            const blocks = (await renders('T-10', options)).map((text) => text.slice(text.indexOf('The command in full:')))
            expect(blocks).toEqual([
                'The command in full: pour {tea} into the cup from something for pouring the tea from\n\nPHRASE: tea\nHOW IT NAMES: NAMED TEXT',
                'The command in full: pour tea into {the cup} from something for pouring the tea from\n\nPHRASE: the cup\nHOW IT NAMES: NAMED TEXT',
                'The command in full: pour tea into the cup from {something for pouring the tea from}\n\nPHRASE: something for pouring the tea from\nHOW IT NAMES: CLASS TEXT',
            ])
        })

        it('shows no sentence with `sentence: false`: the things, then the block alone (focusedGrounding\'s Go2)', async () => {
            const { parts: _, ...matchOnly } = TEXTS
            const labels = { phrase: 'PHRASE', tag: 'HOW IT NAMES', part: 'ITS PART' }
            const options = { ...parsing('T-10', 'Mentions: x\nIn full: pour {named(target): tea} into {named(place): the cup} from {added(vessel): something for pouring the tea from}.'), braceTexts: { ...matchOnly, labels }, sentence: false as const }
            expect(parseGroundingOnParseOptions(options)).toEqual(options)
            const rendered = await renders('T-10', options)
            expect(rendered.every((text) => !text.includes('The command in full:'))).toBe(true)
            expect(rendered.map((text) => text.slice(text.indexOf('PHRASE:')))).toEqual([
                'PHRASE: tea\nHOW IT NAMES: NAMED TEXT',
                'PHRASE: the cup\nHOW IT NAMES: NAMED TEXT',
                'PHRASE: something for pouring the tea from\nHOW IT NAMES: CLASS TEXT',
            ])
            const [withSentence] = await renders('T-10', { ...options, sentence: undefined })
            expect(rendered[0]).toEqual(withSentence.replace(/\n\nThe command in full: [^\n]*/, ''))
        })

        it('refuses `sentence` other than false, and `sentence: false` without texts, which would show the phrase nowhere', () => {
            expect(typeof parseGroundingOnParseOptions({ ...parsing('T-1', 'x'), braceTexts: TEXTS, sentence: true })).toBe('string')
            expect(typeof parseGroundingOnParseOptions({ ...parsing('T-1', 'x'), sentence: false })).toBe('string')
        })

        describe('`placement: \'textsFirst\'`: the brace\'s texts before the things, the phrase last (focusedGrounding Slice 1, FG-2)', () => {
            const { parts: _, ...matchOnly } = TEXTS
            const labels = { phrase: 'PHRASE', tag: 'HOW IT NAMES', part: 'ITS PART' }
            const pour = 'Mentions: x\nIn full: pour {named(target): tea} into {named(place): the cup} from {added(vessel): something for pouring the tea from}.'

            it('takes it with texts, and shows the texts first, then the things, then the phrase', async () => {
                const options: GroundingOnParseOptions = { ...parsing('T-10', pour), braceTexts: { ...matchOnly, labels }, sentence: false, placement: 'textsFirst' }
                expect(parseGroundingOnParseOptions(options)).toEqual(options)
                const rendered = await renders('T-10', options)
                expect(rendered.map((text) => [text.slice(0, text.indexOf('\n\n')), text.slice(text.lastIndexOf('\n\n') + 2)])).toEqual([
                    ['HOW IT NAMES: NAMED TEXT', 'PHRASE: tea'],
                    ['HOW IT NAMES: NAMED TEXT', 'PHRASE: the cup'],
                    ['HOW IT NAMES: CLASS TEXT', 'PHRASE: something for pouring the tea from'],
                ])
                expect(rendered.every((text) => text.indexOf('The things:') > text.indexOf('HOW IT NAMES:') && !text.includes('The command in full:'))).toBe(true)
            })

            it('puts the sentence, where shown, between the things and the phrase, and a part line under the tag\'s', async () => {
                const [first] = await renders('T-10', { ...parsing('T-10', pour), braceTexts: TEXTS, placement: 'textsFirst' })
                expect(first.startsWith('Its tag, "named": NAMED TEXT\nIts part, "target": TARGET TEXT\n\n')).toBe(true)
                expect(first.endsWith('\n\nThe command in full: pour {named(target): tea} into the cup from something for pouring the tea from\n\nThe phrase: tea')).toBe(true)
                expect(first.indexOf('The things:')).toBeLessThan(first.indexOf('The command in full:'))
            })

            it('renders every call of a shown tag alike up to the scene, whatever its cell or brace: a prefix that could be cached', async () => {
                const texts = { braceTexts: { ...matchOnly, labels }, sentence: false as const, placement: 'textsFirst' as const }
                const prefix = (text: string) => text.slice(0, text.indexOf('Scene:'))
                const pourCalls = await renders('T-10', { ...parsing('T-10', pour), ...texts })
                const [cut, tool] = await renders('T-27', { ...parsing('T-27', 'Mentions: x\nIn full: cut {named(target): the rope} with {added(tool): something for cutting the rope}.'), ...texts })
                expect(new Set([prefix(pourCalls[0]), prefix(pourCalls[1]), prefix(cut)]).size).toBe(1)
                expect(new Set([prefix(pourCalls[2]), prefix(tool)]).size).toBe(1)
                expect(prefix(cut)).not.toEqual(prefix(tool))
            })

            it('shows a tag text given as records with each example\'s phrase under the call\'s phrase label (Slice 3)', async () => {
                const example = { lesson: 'L.', things: ['[jar1] Jar.'], phrase: 'the jar', reply: ['- [jar1] yes, it is a jar.'] }
                const options: GroundingOnParseOptions = {
                    ...parsing('T-10', pour), braceTexts: { tags: { ...matchOnly.tags, named: { instruction: 'NAMED RULE', examples: [example] } }, labels }, sentence: false, placement: 'textsFirst',
                }
                expect(parseGroundingOnParseOptions(options)).toEqual(options)
                const [first] = await renders('T-10', options)
                expect(first.startsWith('HOW IT NAMES: NAMED RULE\n\n<lesson>L.</lesson>\n<example>\nThe things:\n- [jar1] Jar.\n\nPHRASE: the jar\n\n- [jar1] yes, it is a jar.\n</example>\n\nScene:')).toBe(true)
                expect(typeof parseGroundingOnParseOptions({ ...options, braceTexts: { tags: { ...matchOnly.tags, named: { instruction: 'R', examples: [{ ...example, phrase: '' }] } } } })).toBe('string')
            })

            it('refuses a placement it doesn\'t know, and `textsFirst` without texts', () => {
                expect(typeof parseGroundingOnParseOptions({ ...parsing('T-1', 'x'), braceTexts: TEXTS, placement: 'textsLast' })).toBe('string')
                expect(typeof parseGroundingOnParseOptions({ ...parsing('T-1', 'x'), placement: 'textsFirst' })).toBe('string')
            })
        })

        it('shows no part text for a part parse wasn\'t taught, and no block where the options give no texts', async () => {
            const reply = 'Mentions: x\nIn full: trim {named(target): the wick} {named(whole): of the candle}.'
            const [, second] = await renders('T-22', { ...parsing('T-22', reply), braceTexts: TEXTS })
            expect(second.endsWith('The phrase: of the candle\nIts tag, "named": NAMED TEXT')).toBe(true)
            const [plain] = await renders('T-22', parsing('T-22', reply))
            expect(plain).not.toContain('The phrase:')
        })

        it('shows the explicit render, where the options name it', async () => {
            const [first] = await renders('T-17', { ...parsing('T-17', 'Mentions: x\nIn full: pick up {named(target): the cup}.'), scene: 'explicit' })
            expect(first).toContain('Fiction:\n')
            expect(first).toContain('- [cup1] Cup (a red tin cup, fist-sized, light) is on [saucer1].')
        })

        it('judges a cell on the fixture the options swap in, its grade naming the fixture (TP-13\'s no-teapot probe)', async () => {
            const reply = 'Mentions: x\nIn full: pour {named(target): tea} from {added(vessel): something that holds liquid}.'
            const options: GroundingOnParseOptions = { ...parsing('T-25', reply), fixtures: { 'T-25': 'teaTableNoTeapot' } }
            expect(parseGroundingOnParseOptions(options)).toEqual(options)
            const [, vessel] = await renders('T-25', options)
            expect(vessel).toContain('[cup1] Cup')
            expect(vessel).not.toContain('teapot')
            expect(await renders('T-25', parsing('T-25', reply))).toEqual(expect.arrayContaining([expect.stringContaining('[teapot1] Teapot')]))
            const grade = await gradeFannedRow(piece, 'T-25', options, 1, [
                { key: '1', answer: '- [tea1] yes, it is tea.\n  Suits: yes, it can be poured.' },
                { key: '2', answer: '- [cup1] yes, a cup holds liquid.\n  Suits: yes, it is the only vessel.' },
            ])
            expect(grade).toMatchObject({ answer: 'cup1, tea1', aspects: { fixture: 'teaTableNoTeapot' } })
            expect(await gradeFannedRow(piece, 'T-25', parsing('T-25', reply), 1, [
                { key: '1', answer: '- [tea1] yes, it is tea.\n  Suits: yes, it can be poured.' },
                { key: '2', answer: '- [cup1] yes, a cup holds liquid.\n  Suits: yes.' },
            ])).not.toMatchObject({ aspects: { fixture: expect.anything() } })
        })

        it('refuses a swap to a fixture that does not exist', () => {
            expect(typeof parseGroundingOnParseOptions({ ...parsing('T-25', 'x'), fixtures: { 'T-25': 'nowhere' } })).toBe('string')
        })

        it('makes a call for each brace whose words another brace shares, each shown in its own place', async () => {
            const options = parsing('T-5', 'Mentions: x\nIn full: pour {named(target): the sand} from {named(vessel): the cube} over {named(place): the cube}.')
            expect(await sentencesOf('T-5', options)).toEqual([
                'The command in full: pour {named(target): the sand} from the cube over the cube',
                'The command in full: pour the sand from {named(vessel): the cube} over the cube',
                'The command in full: pour the sand from the cube over {named(place): the cube}',
            ])
        })

        it('refuses the row, before any call, where parse\'s contract refuses its reply', async () => {
            expect(await plannedRow(piece, 'T-1', parsing('T-1', 'In full: pick up {the cup}.'), 1)).toEqual({
                problems: ['triageParse refused: no "Mentions:" line'],
            })
        })

        it('throws, refusing the payload, where the options hold no reply for the row', async () => {
            await expect(plannedRow(piece, 'T-2', parsing('T-1', 'x'), 1)).rejects.toThrow('no triageParse reply for T-2 at repeat 1 in options.upstream')
        })

        it('writes the judged brace with its part, and every other as its words', () => {
            const parsed = triageParseContract.parse('Mentions: x\nIn full: cut {named(target): the rope} with {added: something for cutting the rope}.', { input: triageGroundingCells['T-27'].inputs, rendered: '' })
            expect('value' in parsed && [judgedSentence(parsed.value, 0), judgedSentence(parsed.value, 1)]).toEqual([
                'cut {named(target): the rope} with something for cutting the rope', 'cut the rope with {class: something for cutting the rope}',
            ])
        })
    })

    describe('the fan-in: the row\'s step, each brace its own entry', () => {
        it('builds each brace from its own reply, where two braces share their words (TP-9)', async () => {
            const options = parsing('T-5', 'Mentions: x\nIn full: put {named(target): the cup} on {named(target): the cup}.')
            const grade = await gradeFannedRow(piece, 'T-5', options, 1, [
                { key: '1', answer: '- [cup1] yes, it is the cup.\n  Suits: yes, it can be put.' },
                { key: '2', answer: '- [cup1] no, it is the cup being put.\n  Suits: no, it is the one moved.\n- [saucer1] maybe, it is near.' },
            ])
            expect(grade).toMatchObject({ answer: 'cup1, improvised|saucer1', aspects: { suits: 'yes 1, maybe 0, no 1', suitsMissing: '1' } })
        })

        it('grounds T-35\'s two "the cup"s, the same thing in two roles, each to [cup1]', async () => {
            const options = parsing('T-35', 'Mentions: x\nIn full: whip {named(target): the saucer} out from under {named(place): the cup}, leaving {named(target): the cup} standing.')
            const grade = await gradeFannedRow(piece, 'T-35', options, 1, [
                { key: '1', answer: '- [saucer1] yes, it is the saucer.\n  Suits: yes, it is under the cup.' },
                { key: '2', answer: '- [cup1] yes, it is the cup.\n  Suits: yes, the saucer is under it.' },
                { key: '3', answer: '- [cup1] yes, it is the cup.\n  Suits: yes, it is left standing.' },
            ])
            expect(grade).toMatchObject({ answer: 'cup1, saucer1', aspects: { suits: 'yes 3, maybe 0, no 0' } })
            expect('plan' in grade && grade.plan?.steps[0].says).toBe('whip [saucer1] out from under [cup1], leaving [cup1] standing')
        })

        it('tallies no suitability on a match-only row, where no line was written (focusedGrounding Slice 1)', async () => {
            const options = parsing('T-5', 'Mentions: x\nIn full: put {named(target): the cup} on {named(target): the cup}.')
            const grade = await gradeFannedRow(piece, 'T-5', options, 1, [
                { key: '1', answer: '- [cup1] yes, it is the cup.' },
                { key: '2', answer: '- [cup1] no, it is the cup being put.\n- [saucer1] maybe, it is near.' },
            ])
            expect(grade).toMatchObject({ answer: 'cup1, improvised|saucer1', aspects: { suits: 'none written' } })
            expect('aspects' in grade && grade.aspects).not.toHaveProperty('suitsMissing')
        })

        it('refuses the row on a call whose reply doesn\'t read, naming the call', async () => {
            const options = parsing('T-1', 'Mentions: x\nIn full: pick up {named(target): the cup}.')
            expect(await gradeFannedRow(piece, 'T-1', options, 1, [{ key: '1', answer: 'It is the cup.' }])).toEqual({ malformed: '1: no thing judged for "the cup"' })
        })
    })

    /**
     * G60's base replies, split: each its own parse reply (its "Mentions:" and "In full:", read by parse's contract), and each brace's
     * "Considered:" entry its own call's reply, paired by today's reader. The split's step against the whole reply's (`gradeTriageGrounding`).
     */
    describe('the cross-check: G60\'s saved replies, split into parse\'s and each brace\'s', () => {
        const options = g60Upstream()
        const rows = G60_BASE_BATCHES.flatMap(savedReplies)

        it('builds the same grounding as the whole reply on every row, but where named', async () => {
            const differing = (await Promise.all(rows.map(async ({ cell, answer }) => {
                const known = triageGroundingCells[cell]
                const whole = await gradeTriageGrounding(answer, known, await renderTriageGrounding(known))
                const lines = readGroundingLines(answer)
                const replies = 'problems' in lines ? [] : lines.slots.filter(({ braced }) => braced).map(({ entry }, index) => ({
                    key: String(index + 1),
                    answer: [...(entry.considered ?? []).map(({ handle, verdict, reason }) => `- [${handle}] ${verdict}, ${reason}.`), '- nothing else here.'].join('\n'),
                }))
                const split = await gradeFannedRow(piece, cell, options, 1, replies)
                const outcome = (grade: typeof whole) => ('malformed' in grade ? 'malformed' : grade.answer)
                return [{ cell, same: outcome(whole) === outcome(split), refused: outcome(whole) === 'malformed', text: `${cell}: whole ${outcome(whole)}, split ${outcome(split)}` }]
            }))).flat()
            expect(differing.filter(({ same }) => !same).map(({ text }) => text)).toEqual([])
            // Both refuse T-38 alone: G60's reply wrote "[nothing else here]" in brackets, which the block reader doesn't take.
            expect(differing.filter(({ refused }) => refused).map(({ cell }) => cell)).toEqual(['T-38'])
            expect(differing).toHaveLength(42)
        })
    })
})
