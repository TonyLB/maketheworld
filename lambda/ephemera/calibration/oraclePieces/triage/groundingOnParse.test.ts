import { gradeFannedRow, plannedRow, type AnyFannedPiece } from '../../pieceProbe/fannedPiece'
import { gradeTriageGrounding, renderTriageGrounding, triageGroundingCells } from './grounding'
import { readGroundingLines } from './groundingLines'
import { judgedSentence, parseGroundingOnParseOptions, triageGroundingOnParse, type GroundingOnParseOptions } from './groundingOnParse'
import { G60_BASE_BATCHES, g60Upstream } from './groundingOnParseFixture'
import { triageParseContract } from './parse'
import { savedReplies } from './savedBatches'

const piece = triageGroundingOnParse as unknown as AnyFannedPiece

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

        it.each<[string, unknown]>([
            ['no options', undefined],
            ['another key', { upstream: { triageParse: { 'T-1': ['x'] } }, scene: 'explicit' }],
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
            expect(grade).toMatchObject({ answer: 'cup1, improvised', aspects: { suits: 'yes 1, maybe 0, no 1', suitsMissing: '1' } })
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
