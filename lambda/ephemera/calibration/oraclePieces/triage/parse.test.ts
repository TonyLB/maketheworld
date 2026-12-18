import { readGroundingLines } from '../../../dataSource/actions/triage/groundingLines'
import { gradeTriageParse, renderTriageParse, triageParseCells, triageParseContract } from './parse'
import { savedReplies, savedReply } from './savedBatches'
import { commandOf } from './triage'
import { planFromCommand } from '../../../dataSource/actions/triage/triage'

const cell = (id: string) => triageParseCells[id]

const read = (reply: string, id = 'T-17') => triageParseContract.parse(reply, { input: cell(id).inputs, rendered: '' })

const grade = async (reply: string, id: string) => gradeTriageParse(reply, cell(id), await renderTriageParse(cell(id), undefined))

const aspectsOf = async (reply: string, id: string): Promise<Record<string, string>> => {
    const graded = await grade(reply, id)
    if ('malformed' in graded) {
        throw new Error(graded.malformed)
    }
    return { ...graded.aspects }
}

/** A saved reply cut before its "Considered:" block: the two lines parse writes. */
const cutBeforeConsidered = (reply: string): string => reply.split(/\n(?=Considered:)/)[0]

const G60_RUNS = ['G60', 'G60c2', 'G60c3'] as const
const G60_BASE = G60_RUNS.flatMap((run) => [1, 2].map((part) => `triage-${run}-${part}-results.json`))

/** The run's reply for a cell, whichever of its two payloads holds it. */
const g60Reply = (run: typeof G60_RUNS[number], id: string): string => {
    const found = [1, 2].flatMap((part) => savedReplies(`triage-${run}-${part}-results.json`)).find(({ cell: each }) => each === id)
    if (found === undefined) {
        throw new Error(`${run} has no reply for ${id}`)
    }
    return found.answer
}

describe('triage\'s parse alone (AGENT.triageParseGrounding.planning.md, Slice 1)', () => {
    beforeEach(() => {
        jest.spyOn(console, 'log').mockImplementation(() => {})
        jest.spyOn(console, 'info').mockImplementation(() => {})
    })
    afterEach(() => jest.restoreAllMocks())

    describe('the render', () => {
        it('shows the command alone on every cell, one line: no plan, no scene, no handle', async () => {
            const rendered = await Promise.all(Object.values(triageParseCells).map(async (each) => [await renderTriageParse(each, undefined), commandOf(each.inputs)]))
            expect(rendered.filter(([text, command]) => text !== `The command: ${command}`)).toEqual([])
        })

        it('gives the step\'s words, without its id, standing or intent', async () => {
            expect(await renderTriageParse(cell('T-17'), undefined)).toBe('The command: pick up the cup')
        })

        it('throws on a target that names no step', async () => {
            await expect(renderTriageParse({ inputs: { fixture: 'tavern', plan: planFromCommand('pick up the cup'), target: 'nowhere' } }, undefined)).rejects.toThrow('names no step')
        })
    })

    describe('the contract', () => {
        it('reads both lines, and each brace of "In full:" with its tag, part, words and span', () => {
            const reply = 'Mentions: trim {named(target): the wick}.\n\nIn full: trim {named(target): the wick} with {added(tool): something sharp (for trimming the wick)}.'
            const parsed = read(reply)
            expect(parsed).toEqual({ value: {
                mentions: 'trim {named(target): the wick}',
                inFull: 'trim {named(target): the wick} with {added(tool): something sharp (for trimming the wick)}',
                braces: [
                    { tag: 'named', part: 'target', words: 'the wick', start: 5, end: 30 },
                    { tag: 'added', part: 'tool', words: 'something sharp (for trimming the wick)', start: 36, end: 90 },
                ],
            } })
            if ('value' in parsed) {
                expect(parsed.value.braces.map(({ start, end }) => parsed.value.inFull.slice(start, end))).toEqual(['{named(target): the wick}', '{added(tool): something sharp (for trimming the wick)}'])
            }
        })

        it('reads a brace without a part, and lines written as headings or in bold', () => {
            expect(read('### Mentions:\neat {named: the apple}\n\n**In full:** eat {named: the apple}.')).toEqual({ value: {
                mentions: 'eat {named: the apple}', inFull: 'eat {named: the apple}', braces: [{ tag: 'named', words: 'the apple', start: 4, end: 22 }],
            } })
        })

        it('reads the first "In full:", and nothing after the lines: a "Considered:" block, a run-on', () => {
            const reply = 'Mentions: grab {named(target): the lantern}.\nIn full: grab {named(target): the lantern}.\nConsidered:\n"named(target): the lantern":\n- [lantern1] yes, it is the lantern.\n\nMentions: eat {named(target): the soup}.\nIn full: eat {named(target): the soup} with {added(tool): for eating}.'
            expect(read(reply)).toEqual({ value: expect.objectContaining({ inFull: 'grab {named(target): the lantern}' }) })
        })

        it.each([
            ['no "Mentions:"', 'In full: grab {named(target): the lantern}.', ['no "Mentions:" line']],
            ['no "In full:"', 'Mentions: grab {named(target): the lantern}.', ['no "In full:" line']],
            ['neither', 'grab the lantern', ['no "Mentions:" line', 'no "In full:" line']],
            ['a brace with no tag', 'Mentions: grab {named(target): the lantern}.\nIn full: grab {the lantern}.', ['"In full:" brace {the lantern} has no tag']],
            ['an implicit brace', 'Mentions: take {named(target): the egg}.\nIn full: take {named(target): the egg} from {implicit(place): where it is}.', ['"In full:" brace {implicit(place): where it is} is tagged "implicit", not one of named, class, added']],
        ])('refuses %s, named', (_, reply, problems) => {
            expect(read(reply)).toEqual({ problems })
        })
    })

    describe('the grade', () => {
        it('answers with the sentence, and tallies what was added, not carried and dropped', async () => {
            expect(await grade('Mentions: pick up {named(target): the cup}.\nIn full: pick up {named(target): the cup}.', 'T-17')).toEqual({
                answer: 'pick up {named(target): the cup}', aspects: { added: 'none', notCarried: 'none', dropped: 'none' },
            })
        })

        it('tallies invented parts and run-ons, where there are any', async () => {
            const reply = 'Mentions: pick up {named(target): the cup}.\nIn full: pick up {named(target): the cup} from {added(source): where it is}.\nIn full: pick up {named(target): the cup}.'
            expect(await aspectsOf(reply, 'T-17')).toEqual({ added: 'added(source): where it is', notCarried: 'none', dropped: 'none', parts: 'source', runOns: '1' })
        })

        it('tallies no part for a vessel, one of the taught parts', async () => {
            const reply = 'Mentions: pour {named(target): tea}.\nIn full: pour {named(target): tea} from {added(vessel): something for pouring the tea}.'
            expect(await aspectsOf(reply, 'T-25')).toEqual({ added: 'added(vessel): something for pouring the tea', notCarried: 'none', dropped: 'none' })
        })

        it('carries a brace whatever its case or article, and names one changed', async () => {
            expect(await aspectsOf('Mentions: pick up {named(target): the cup}.\nIn full: pick up {Named(target): cup}.', 'T-17')).toEqual(expect.objectContaining({ notCarried: 'none' }))
            expect(await aspectsOf('Mentions: pick up {named(target): the cup}.\nIn full: pick up {class(target): the cup}.', 'T-17')).toEqual(expect.objectContaining({ notCarried: 'named(target): the cup' }))
        })
    })

    describe('G60\'s saved replies, read as parse\'s', () => {
        it('read the same "In full:" as the grounding reader, reply for reply, and none is refused', async () => {
            const replies = G60_BASE.flatMap((file) => savedReplies(file).map((reply) => ({ ...reply, file })))
            expect(replies.length).toBeGreaterThan(120)
            const differing = replies.flatMap(({ file, cell: id, repeat, answer }) => {
                const parsed = read(answer, id)
                if ('problems' in parsed) {
                    return [`${file} ${id} r${repeat}: refused, ${parsed.problems.join('; ')}`]
                }
                const lines = readGroundingLines(answer)
                return 'problems' in lines || lines.inFull === parsed.value.inFull ? [] : [`${file} ${id} r${repeat}: ${parsed.value.inFull}`]
            })
            expect(differing).toEqual([])
        })

        it('T-17, T-18, T-37: a place added to the take in every run', async () => {
            const added = await Promise.all(['T-17', 'T-18', 'T-37'].flatMap((id) => G60_RUNS.map(async (run) => (await aspectsOf(cutBeforeConsidered(g60Reply(run, id)), id)).added)))
            expect(added.filter((each) => !each.startsWith('added(place): where'))).toEqual([])
        })

        it('T-10: the source added in every run', async () => {
            const added = await Promise.all(G60_RUNS.map(async (run) => (await aspectsOf(cutBeforeConsidered(g60Reply(run, 'T-10')), 'T-10')).added))
            expect(added).toEqual(Array(3).fill('added(place): for pouring the tea from'))
        })

        it('T-29: the player\'s cup not carried in two runs, its place added in its stead', async () => {
            const aspects = await Promise.all(G60_RUNS.map(async (run) => aspectsOf(cutBeforeConsidered(g60Reply(run, 'T-29')), 'T-29')))
            expect(aspects.map(({ notCarried, dropped }) => [notCarried, dropped])).toEqual([['none', 'none'], ['named(target): the cup', 'cup'], ['named(target): the cup', 'cup']])
        })

        it('T-1: nothing added', async () => {
            expect(await aspectsOf(cutBeforeConsidered(savedReply('triage-G60-1-results.json', 'T-1')), 'T-1')).toEqual({ added: 'none', notCarried: 'none', dropped: 'none' })
        })
    })
})
