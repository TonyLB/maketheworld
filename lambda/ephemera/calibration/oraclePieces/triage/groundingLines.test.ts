import { readBraceItems, readGroundingLines, readNamedLine, type GroundingLines, type NamedEntry } from '../../../dataSource/actions/triage/groundingLines'
import { savedReplies, savedReply } from './savedBatches'

const G11 = 'triage-G11-rep-results.json'
const G11_FULL = 'triage-G11-2-results.json'
const G13B = 'triage-G13b-1-results.json'
const G14A = 'triage-G14a-rep-results.json'

/** The lines, read, or the test fails with the problems: each slot as the text it spans and what its entry gives. */
const slotsOf = (reply: string): string[] => {
    const read = readGroundingLines(reply)
    if ('problems' in read) {
        throw new Error(read.problems.join('; '))
    }
    return read.slots.map(({ start, end, braced, entry }) => `${read.inFull.slice(start, end)} => ${[...entry.candidates, ...(entry.improvised ? ['improvised'] : [])].join(' or ')}${braced ? '' : ' (unbraced)'}`)
}

const linesOf = (reply: string): GroundingLines => {
    const read = readGroundingLines(reply)
    if ('problems' in read) {
        throw new Error(read.problems.join('; '))
    }
    return read
}

describe('the grounding reply\'s lines', () => {
    describe('read from G14a\'s replies (clean lines, the teas, the run-on)', () => {
        it('reads every reply that gives its lines, and finds none in a reply of a block alone', () => {
            const read = savedReplies(G14A).map(({ cell, repeat, answer }) => [`${cell} r${repeat}`, 'problems' in readGroundingLines(answer) ? 'problems' : 'read'])
            expect(read.filter(([, outcome]) => outcome === 'problems').map(([id]) => id)).toEqual(['T-3 r1', 'T-3 r2', 'T-3 r3', 'T-24 r2', 'T-24 r3'])
            expect(readGroundingLines(savedReply(G14A, 'T-3'))).toEqual({ problems: ['no "In full:" line', 'no "Named:" or "Considered:" line'] })
        })

        it('reads an entry whose words the sentence holds without a brace as a slot there, tallied', () => {
            expect(slotsOf(savedReply(G14A, 'T-10'))).toEqual([
                'tea => tea1 or tea2 (unbraced)',
                '{something to pour it from} => teapot1',
                '{the cup} => cup1',
            ])
            expect(linesOf(savedReply(G14A, 'T-10')).unbraced).toBe(1)
            expect(slotsOf(savedReply(G14A, 'T-31'))).toEqual(['tea => tea2 (unbraced)', '{the teapot} => teapot1', '{the cup} => cup1'])
            expect(linesOf(savedReply(G14A, 'T-11')).unbraced).toBe(0)
        })

        it('reads an entry in final form as its candidates, in the order written', () => {
            expect(slotsOf(savedReply(G14A, 'T-25', 2))).toEqual(['{the tea} => tea1 or tea2', '{something to pour it from} => teapot1 or cup1'])
        })

        it('takes the reply\'s first lines, never a run-on\'s invented example after its block (GR-2)', () => {
            const runOn = savedReply(G14A, 'T-24', 1)
            expect(runOn).toContain('with {a cloth}')
            expect(linesOf(runOn).inFull).toBe('pick up {the cup}')
            expect(slotsOf(runOn)).toEqual(['{the cup} => cup1'])
        })
    })

    describe('read from G13b\'s replies (the messy forms)', () => {
        it('reads "### " headings with the value on the next line, pairing a brace with its entry whatever article either has', () => {
            expect(savedReply(G13B, 'T-10')).toContain('### In full:\npour {tea}')
            expect(slotsOf(savedReply(G13B, 'T-10'))).toEqual(['{tea} => tea2', '{the teapot} => teapot1', '{the cup} => cup1'])
        })

        it('reads bold labels', () => {
            expect(savedReply(G13B, 'T-17')).toContain('**In full:** pick up {the cup}.')
            expect(slotsOf(savedReply(G13B, 'T-17'))).toEqual(['{the cup} => cup1'])
        })

        it('reads a quoted handle, and drops the empty pair a trailing "; " leaves', () => {
            expect(savedReply(G13B, 'T-2')).toContain('"the table": ["table1"]; ')
            expect(slotsOf(savedReply(G13B, 'T-2'))).toEqual(['{the table} => table1'])
        })

        it('reads a handle the reply gives its own improvised thing as improvised, with no candidate (GR-1: code mints it)', () => {
            expect(savedReply(G13B, 'T-14')).toContain('[cloth1], improvised (perhaps from your bag)')
            expect(slotsOf(savedReply(G13B, 'T-14'))).toEqual(['{the table} => table1', '{something to wipe it with} => improvised'])
        })

        it('reads lines given as a list after the block, their values quoted', () => {
            expect(savedReply(G13B, 'T-1')).toContain('- **In full:** "pick up {the cup}"')
            expect(slotsOf(savedReply(G13B, 'T-1'))).toEqual(['{the cup} => cup1'])
        })

        it('gives one entry to each brace with its words, however often the sentence writes it', () => {
            expect(slotsOf(savedReply(G13B, 'T-13'))).toEqual(['{the teapot} => teapot1', '{the table} => table1', '{the table} => table1', '{a screwdriver} => improvised'])
        })

        it('finds no lines in a reply of a block alone', () => {
            expect(readGroundingLines(savedReply(G13B, 'T-9'))).toEqual({ problems: ['no "In full:" line', 'no "Named:" or "Considered:" line'] })
        })
    })

    describe('G11\'s "Named:" listing', () => {
        const namedOf = (reply: string) => readNamedLine(/^Named: (.*)$/m.exec(reply)?.[1] ?? '')

        it('reads candidates joined by "or", in the order written', () => {
            expect(namedOf(savedReply(G11, 'T-24', 1))).toEqual([{ words: 'the cup', candidates: ['cup1', 'cup2'], improvised: false }])
            expect(namedOf(savedReply(G11, 'T-24', 3))).toEqual([{ words: 'the cup', candidates: ['cup2', 'cup1'], improvised: false }])
            expect(namedOf(savedReply(G11, 'T-10', 1))).toEqual([
                { words: 'the cup', candidates: ['cup1'], improvised: false },
                { words: 'tea', candidates: ['tea1', 'tea2'], improvised: false },
            ])
        })

        it('reads "or improvised" and "not here"', () => {
            expect(namedOf(savedReply(G11_FULL, 'T-22'))).toContainEqual({ words: 'something sharp', candidates: ['hammer1'], improvised: true })
            expect(readNamedLine('"the table": [table1]; "a cloth": not here.')).toEqual([
                { words: 'the table', candidates: ['table1'], improvised: false },
                { words: 'a cloth', candidates: [], improvised: true },
            ])
            expect(readNamedLine('"something sharp": improvised')).toEqual([{ words: 'something sharp', candidates: [], improvised: true }])
        })

        it('reads past a trailing remark in round brackets, the line\'s outlet, a handle in it never a candidate (G15\'s examples)', () => {
            expect(readNamedLine('"the gap": [gap1]; "something to hang from": [vine1] (not [rock1], which hangs from nothing).')).toEqual([
                { words: 'the gap', candidates: ['gap1'], improvised: false },
                { words: 'something to hang from', candidates: ['vine1'], improvised: false },
            ])
            expect(readNamedLine('"something to unlock it with": improvised (not [spade1], which is for digging).'))
                .toEqual([{ words: 'something to unlock it with', candidates: [], improvised: true }])
            expect(readNamedLine('"something heavy": [stool1] or improvised (perhaps too light).'))
                .toEqual([{ words: 'something heavy', candidates: ['stool1'], improvised: true }])
            expect(readNamedLine('"a cloth": [cloth1], improvised (a cloth to hold [cup1] with).'))
                .toEqual([{ words: 'a cloth', candidates: [], improvised: true }])
        })

        it('names a pair it can\'t read, and a line with none', () => {
            expect(readNamedLine('"the cup": the red one; "the table": [table1]')).toEqual({ problems: ['"Named:" entry not read: "the cup": the red one'] })
            expect(readNamedLine('[cup1]')).toEqual({ problems: ['"Named:" entry not read: [cup1]'] })
            expect(readNamedLine(' ; ')).toEqual({ problems: ['"Named:" has no entries'] })
        })

        it('leaves a reply with "Mentions:" and no "In full:" to its block (GR-3)', () => {
            expect(readGroundingLines(savedReply(G11, 'T-24', 1))).toEqual({ problems: ['no "In full:" line'] })
        })
    })

    describe('its own cases', () => {
        it('reads a value wrapped onto the next line, up to a blank line or the next label', () => {
            const reply = 'In full: pour {the tea}\nfrom {something to pour it from}.\nNamed: "the tea": [tea1] or [tea2];\n"something to pour it from": [teapot1].\nNeeds: nothing.\n'
            expect(slotsOf(reply)).toEqual(['{the tea} => tea1 or tea2', '{something to pour it from} => teapot1'])
            expect(linesOf(reply).inFull).toBe('pour {the tea} from {something to pour it from}')
        })

        it('spans an article written before a brace, when the entry\'s words begin with it', () => {
            const read = linesOf('In full: slide the {saucer} across {the table}.\nNamed: "the saucer": [saucer1]; "the table": [table1].')
            expect(read.slots.map(({ start, end, words }) => [read.inFull.slice(start, end), words])).toEqual([['the {saucer}', 'saucer'], ['{the table}', 'the table']])
        })

        it('pairs a tagged brace with its entry whatever article follows the tag, and spans an article written before it (G35 on)', () => {
            const reply = 'In full: slide the {named(target): saucer} off {named(place): a table} with {added: the pole}.\nConsidered:\n"named(target): the saucer":\n- [saucer1] yes, it is the saucer.\n"named(place): the table":\n- [table1] yes, it is the table.\n"added: a pole":\n- [pole1] yes, it is a pole.\n'
            expect(slotsOf(reply)).toEqual(['the {named(target): saucer} => saucer1', '{named(place): a table} => table1', '{added: the pole} => pole1'])
        })

        it('still requires the tag to match', () => {
            expect(readGroundingLines('In full: pick up {named(target): the cup}.\nConsidered:\n"class(target): the cup":\n- [cup1] yes, it is the cup.\n')).toEqual({
                problems: ['{named(target): the cup} has no entry in "Considered:"', '"Considered:" gives "class(target): the cup", which "In full:" doesn\'t say'],
            })
        })

        it('reads G40\'s article slips: outside the brace (T-32), and "a" in the brace for "the" in the heading (T-13)', () => {
            expect(slotsOf(savedReply('triage-G40-2-results.json', 'T-32'))).toEqual(['the {named(target): saucer} => saucer1', 'the {named(place): table} => table1'])
            expect(slotsOf(savedReply('triage-G40w-sweep-results.json', 'T-13', 1))).toEqual([
                '{named(target): the teapot} => teapot1',
                '{named(place): the table} => table1',
                '{named(tool): a screwdriver} => improvised',
            ])
        })

        it('names a brace with no entry, an entry the sentence doesn\'t say, and words given two ways', () => {
            expect(readGroundingLines('In full: put {the cup} on {the table}.\nNamed: "the cup": [cup1].')).toEqual({ problems: ['{the table} has no entry in "Named:"'] })
            expect(readGroundingLines('In full: pick up {the cup}.\nNamed: "the cup": [cup1]; "the saucer": [saucer1].')).toEqual({ problems: ['"Named:" gives "the saucer", which "In full:" doesn\'t say'] })
            expect(readGroundingLines('In full: pick up {the cup}.\nNamed: "the cup": [cup1]; "cup": [cup2].')).toEqual({ problems: ['"Named:" gives "the cup" twice, differently'] })
        })

        it('pairs a brace clarified with what it is for, "(for …)", with its entry clarified or not, and keeps the player\'s words alone (G45)', () => {
            const sharp = '"class(tool): something sharp":\n- [knife1] yes, it is sharp.\n'
            const clarified = 'In full: trim {named(target): the wick} with {class(tool): something sharp (for trimming the wick)}.\nConsidered:\n"named(target): the wick":\n- [wick1] yes, it is the wick.\n'
            const read = linesOf(clarified + sharp)
            expect(read.slots.map(({ words, entry }) => [words, entry.words, entry.candidates.join('|')])).toEqual([
                ['named(target): the wick', 'named(target): the wick', 'wick1'],
                ['class(tool): something sharp', 'class(tool): something sharp', 'knife1'],
            ])
            expect(read.inFull.slice(read.slots[1].start, read.slots[1].end)).toBe('{class(tool): something sharp (for trimming the wick)}')
            expect(slotsOf(clarified + '"class(tool): something sharp (for trimming the wick)":\n- [knife1] yes, it is sharp.\n'))
                .toEqual(['{named(target): the wick} => wick1', '{class(tool): something sharp (for trimming the wick)} => knife1'])
        })

        it('sets aside a player\'s own "(for …)" as a clarification, one or several, but no other bracketed words', () => {
            expect(slotsOf('In full: trim {named(target): the wick} with {class(tool): something sharp (for the wick) (For trimming it)}.\nConsidered:\n"named(target): the wick":\n- [wick1] yes, it is the wick.\n"class(tool): something sharp":\n- [knife1] yes, it is sharp.\n'))
                .toEqual(['{named(target): the wick} => wick1', '{class(tool): something sharp (for the wick) (For trimming it)} => knife1'])
            expect(readGroundingLines('In full: trim {named(target): the wick} with {class(tool): something sharp (to trim it)}.\nConsidered:\n"named(target): the wick":\n- [wick1] yes, it is the wick.\n"class(tool): something sharp":\n- [knife1] yes, it is sharp.\n'))
                .toEqual({ problems: ['{class(tool): something sharp (to trim it)} has no entry in "Considered:"', '"Considered:" gives "class(tool): something sharp", which "In full:" doesn\'t say'] })
        })

        it('reads the same words given twice alike as one entry', () => {
            expect(slotsOf('In full: pick up {the cup}.\nNamed: "the cup": [cup1]; "the cup": [cup1].')).toEqual(['{the cup} => cup1'])
        })

        it('never reads the block, even where it holds the only lines', () => {
            expect(readGroundingLines('```json\n{"says": "pick up [cup1]"}\n```\n')).toEqual({ problems: ['no "In full:" line', 'no "Named:" or "Considered:" line'] })
            expect(readGroundingLines('```\nIn full: pick up {the cup}.\nNamed: "the cup": [cup1].\n```')).toEqual({ problems: ['no "In full:" line', 'no "Named:" or "Considered:" line'] })
        })
    })
    describe('the Considered block (GR-6; its layout L3, from G20)', () => {
        const G20C_1 = 'triage-G20c-1-results.json'
        const G20C_2 = 'triage-G20c-2-results.json'
        const G20CR_1 = 'triage-G20cr-1-results.json'
        const G20CW_2 = 'triage-G20cw-2-results.json'

        /** A reply in the block's layout: the sentence, then each brace's words and its items. */
        const l3 = (inFull: string, braces: Record<string, string[]>): string =>
            `In full: ${inFull}\nConsidered:\n${Object.entries(braces).map(([words, items]) => `"${words}":\n${items.map((item) => `- ${item}`).join('\n')}`).join('\n')}\n`

        /** The entry of a one-brace block, or its problems. */
        const entryOf = (words: string, items: string[]): NamedEntry | { problems: string[] } => {
            const read = readGroundingLines(l3(`pick up {${words}}.`, { [words]: items }))
            return 'problems' in read ? read : read.slots[0].entry
        }
        const counted = (words: string, items: string[]) => {
            const entry = entryOf(words, items)
            return 'problems' in entry ? entry : { candidates: entry.candidates, improvised: entry.improvised }
        }

        it('reads G20\'s replies: a clean one, T-24\'s cups joined, T-40\'s knife joined by the spoon\'s maybe, the fork struck', () => {
            expect(slotsOf(savedReply(G20C_1, 'T-4'))).toEqual(['{the cup} => cup1', '{the table} => table1'])
            expect(slotsOf(savedReply(G20C_1, 'T-24'))[0]).toBe('{the cup} => cup1 or cup2')
            const knife = linesOf(savedReply(G20C_2, 'T-40')).slots[1].entry
            expect(knife).toMatchObject({ candidates: ['knife1', 'spoon1'], improvised: false })
            expect(knife.considered?.map(({ handle, verdict }) => `${handle} ${verdict}`)).toEqual(['knife1 yes', 'spoon1 maybe', 'fork1 no'])
        })

        it('reads a brace given twice alike as one, and refuses one judged again differently (G20)', () => {
            expect(slotsOf(savedReply(G20C_2, 'T-30'))).toEqual(['{the saucer} => saucer1', '{the hammer} => hammer1'])
            expect(slotsOf(savedReply(G20CW_2, 'T-33'))).toEqual(['{the spoon} => spoon1', '{the mug} => mug1'])
            // G20cr's T-10 judged the teas again, tea1 now a maybe: under the revised count both read as [tea1 | tea2], so as one
            expect(slotsOf(savedReply(G20CR_1, 'T-10'))).toEqual(['{tea} => tea1 or tea2', '{the cup} => cup1'])
            const twice = 'In full: pick up {the cup}.\nConsidered:\n"the cup":\n- [cup1] yes, it is a cup.\n- [cup2] yes, it is a cup too.\n"the cup":\n- [cup1] yes, it is a cup.\n- [cup2] no, it is not the one.\n'
            expect(readGroundingLines(twice)).toEqual({ problems: ['"Considered:" gives "the cup" twice, differently'] })
            expect(readGroundingLines(savedReply(G20CR_1, 'T-8'))).toEqual({ problems: ['"Considered:" gives [table1] two verdicts'] })
        })

        it('counts GR-6\'s examples: yeses joined, and nothing but a no improvised with no candidate', () => {
            expect(counted('the cup', ['[cup1] yes, it is a cup.', '[cup2] yes, it is a cup too.'])).toEqual({ candidates: ['cup1', 'cup2'], improvised: false })
            expect(counted('something to pour it from', ['[teapot1] yes, it holds the tea.', '[cup1] yes, it holds tea too.', '[saucer1] no, it holds nothing.']))
                .toEqual({ candidates: ['teapot1', 'cup1'], improvised: false })
            expect(counted('something sharp', ['[cup1] no, it has no edge.', 'nothing else here.'])).toEqual({ candidates: [], improvised: true })
        })

        it('joins a maybe beside a yes, in the order written (grounding commits only where the words leave one thing), and improvises on maybes alone', () => {
            expect(counted('something sharp', ['[hammer1] maybe, its claw has an edge.', '[knife1] yes, it is a blade.'])).toEqual({ candidates: ['hammer1', 'knife1'], improvised: false })
            expect(counted('the cup', ['[cup1] yes, it is the cup.', '[cup2] maybe, it is a cup too, but the command does not specify which one.'])).toEqual({ candidates: ['cup1', 'cup2'], improvised: false })
            expect(counted('something sharp', ['[hammer1] maybe, its claw has an edge.', '[cup1] no, it has no edge.'])).toEqual({ candidates: ['hammer1'], improvised: true })
        })

        it('keeps each verdict with its reason, for grading, a ";" inside a reason included', () => {
            expect(entryOf('the cup', ['[cup1] yes, it holds tea; so it can be lifted.', '[saucer1] no, it is flat.'])).toEqual({
                words: 'the cup', candidates: ['cup1'], improvised: false,
                considered: [{ handle: 'cup1', verdict: 'yes', reason: 'it holds tea; so it can be lifted' }, { handle: 'saucer1', verdict: 'no', reason: 'it is flat' }],
            })
        })

        it('reads the verdict in any case, bold, or after a colon or dash; the heading bold or as "### "; items as "* "; blank lines between', () => {
            expect(counted('the cup', ['[cup1]: **Yes** — it fits.', '[cup2] - No: it is not here.'])).toEqual({ candidates: ['cup1'], improvised: false })
            const reply = 'In full: put {the cup} on {the table}.\n\n**Considered:**\n\n"the cup":\n* [cup1] yes, it is the cup.\n\n"the table":\n* [table1] yes, it is the table.\n'
            expect(slotsOf(reply)).toEqual(['{the cup} => cup1', '{the table} => table1'])
            expect(slotsOf(reply.replace('**Considered:**', '### Considered:'))).toEqual(['{the cup} => cup1', '{the table} => table1'])
        })

        it('reads "nothing else here", a reason after it or none, but never an item that goes on to judge a thing (G19a T-28)', () => {
            expect(counted('the cloth', ['nothing else here, as the scene does not mention a cloth.'])).toEqual({ candidates: [], improvised: true })
            expect(entryOf('something to stir it with', ['nothing here is explicitly a stirrer, but [spoon1] maybe, it may be used to stir.']))
                .toEqual({ problems: ['"Considered:" thing not read: nothing here is explicitly a stirrer, but [spoon1] maybe, it may be used to stir'] })
        })

        it('ends the block at the first line that is neither a brace nor an item, and reads nothing after a second "In full:" (GR-2)', () => {
            expect(slotsOf(`${l3('pick up {the cup}.', { 'the cup': ['[cup1] yes, it is the cup.'] })}So the cup is picked up.\n- [cup2] yes, a stray item.\n`)).toEqual(['{the cup} => cup1'])
            const runOn = `${l3('pick up {the cup}.', { 'the cup': ['[cup1] yes, it fits.'] })}\nIn full: pick up {the cup} with {a cloth}.\nConsidered:\n"a cloth":\n- [cloth1] yes.\n`
            expect(slotsOf(runOn)).toEqual(['{the cup} => cup1'])
        })

        it('reads only its own layout: a labelled line (G18, G19) and a line per brace under the heading (G20\'s L2) are refused', () => {
            expect(readGroundingLines('In full: pick up {the cup}.\nConsidered: "the cup": [cup1] yes, it is the cup.'))
                .toEqual({ problems: ['"Considered:" takes its braces on the lines below it, one thing judged to a "- " line'] })
            expect(readGroundingLines('In full: pick up {the cup}.\nConsidered:\n"the cup": [cup1] yes, it is the cup.'))
                .toEqual({ problems: ['"Considered:" has no brace under it'] })
        })

        it('names a thing not read, one thing judged twice, several handles under one verdict, a brace judging nothing, and an item before any brace', () => {
            expect(entryOf('the cup', ['[cup1] probably.'])).toEqual({ problems: ['"Considered:" thing not read: [cup1] probably'] })
            expect(entryOf('the cup', ['[cup1] yes.', '[cup1] no.'])).toEqual({ problems: ['"Considered:" gives [cup1] two verdicts'] })
            expect(entryOf('the cup', ['[cup1 | cup2] yes.'])).toEqual({ problems: ['"Considered:" gives [cup1 | cup2] one verdict; each thing takes its own'] })
            expect(entryOf('the cup', [])).toEqual({ problems: ['"Considered:" judges nothing for "the cup"'] })
            expect(readGroundingLines('In full: pick up {the cup}.\nConsidered:\n- [cup1] yes.\n"the cup":\n- [cup1] yes.'))
                .toEqual({ problems: ['"Considered:" item before any brace: [cup1] yes'] })
        })

        it('refuses "Named:" and "Considered:" both given, and names a brace the block doesn\'t judge', () => {
            expect(readGroundingLines(`Named: "the cup": [cup1].\n${l3('pick up {the cup}.', { 'the cup': ['[cup1] yes.'] })}`))
                .toEqual({ problems: ['"Named:" and "Considered:" both given'] })
            expect(readGroundingLines(l3('put {the cup} on {the table}.', { 'the cup': ['[cup1] yes.'] })))
                .toEqual({ problems: ['{the table} has no entry in "Considered:"'] })
        })
    })

    describe('the "Implicit:" line (G61 on: the outlet for a clause the act needs nothing from, apart from the sentence)', () => {
        const cup = '"named(target): the cup":\n- [cup1] yes, it is the cup.\n'
        const after = (implicit: string, extra = ''): string => `Mentions: pick up {named(target): the cup}.\nIn full: pick up {named(target): the cup}.\nImplicit: ${implicit}\nConsidered:\n${cup}${extra}`
        const before = (implicit: string): string => `Mentions: pick up {named(target): the cup}.\nImplicit: ${implicit}\nIn full: pick up {named(target): the cup}.\nConsidered:\n${cup}`

        it('reads the line after "In full:" or before it, the sentence as written, its braces counted', () => {
            expect(readGroundingLines(after('from {implicit(place): where it sits}'))).toMatchObject({ inFull: 'pick up {named(target): the cup}', implicit: ['where it sits'], unbraced: 0 })
            expect(readGroundingLines(before('from {implicit(place): where it sits}'))).toMatchObject({ inFull: 'pick up {named(target): the cup}', implicit: ['where it sits'] })
            expect(slotsOf(after('from {implicit(place): where it sits}'))).toEqual(['{named(target): the cup} => cup1'])
        })

        it('reads each brace on the line, with or without a part, and only the braces', () => {
            expect(linesOf(after('from {implicit: where it sits}, with {implicit(tool): the hands}')).implicit).toEqual(['where it sits', 'the hands'])
        })

        it('counts none where there is no line, or no brace on it', () => {
            expect(linesOf(`In full: pick up {named(target): the cup}.\nConsidered:\n${cup}`).implicit).toEqual([])
            expect(linesOf(after('none')).implicit).toEqual([])
        })

        it('reads the first line where a reply runs on', () => {
            expect(linesOf(`${after('from {implicit(place): where it sits}')}\nImplicit: from {implicit(place): somewhere else}\n`).implicit).toEqual(['where it sits'])
        })

        it('refuses an implicit brace written in "In full:", while the outlet is developed (the user, 2026-12-06)', () => {
            expect(readGroundingLines(`In full: pick up {named(target): the cup} from {implicit(place): where it sits}.\nConsidered:\n${cup}`))
                .toEqual({ problems: ['"In full:" holds an implicit brace, {implicit(place): where it sits}, which goes on its own "Implicit:" line'] })
        })

        it('refuses an entry that judges an implicit brace, while the outlet is developed (the user, 2026-12-06)', () => {
            expect(readGroundingLines(after('from {implicit: where it sits}', '"implicit: where it sits":\n- [table1] yes, the cup is on it.\n')))
                .toEqual({ problems: ['"Considered:" judges "implicit: where it sits", an implicit brace, which takes no entry'] })
        })

        it('leaves the word "implicit" alone outside a tag', () => {
            const rule = 'Mentions: read {named(target): the implicit rule}.\nIn full: read {named(target): the implicit rule}.\nConsidered:\n"named(target): the implicit rule":\n- [rule1] yes, it is the rule.\n'
            expect(readGroundingLines(rule)).toMatchObject({ inFull: 'read {named(target): the implicit rule}', implicit: [] })
        })
    })
})

describe('readBraceItems: a reply to one brace (AGENT.triageParseGrounding.planning.md, TP-9)', () => {
    it('reads each thing judged with its "Suits:" line, counted as a "Considered:" brace is', () => {
        const reply = '- [tea1] yes, it is tea.\n  Suits: no, tea is poured from the teapot, and this tea is in the cup.\n- [tea2] yes, it is tea.\n  Suits: yes, it is the tea in the teapot.\n'
        expect(readBraceItems(reply, 'tea')).toEqual({
            words: 'tea', candidates: ['tea1', 'tea2'], improvised: false,
            considered: [
                { handle: 'tea1', verdict: 'yes', reason: 'it is tea', suits: { verdict: 'no', reason: 'tea is poured from the teapot, and this tea is in the cup' } },
                { handle: 'tea2', verdict: 'yes', reason: 'it is tea', suits: { verdict: 'yes', reason: 'it is the tea in the teapot' } },
            ],
        })
    })

    it('takes a "Suits:" line at any indent, bold or not, and the item forms the block takes', () => {
        const reply = '- [knife1]: **Maybe** — it may be sharp.\n**Suits:** yes, a knife trims a wick.\n* [spoon1] no, a spoon is blunt.\n    suits: no, it cannot cut.'
        const read = readBraceItems(reply, 'something sharp') as NamedEntry
        expect(read).toMatchObject({ candidates: ['knife1'], improvised: true })
        expect(read.considered?.map(({ handle, suits }) => [handle, suits?.verdict])).toEqual([['knife1', 'yes'], ['spoon1', 'no']])
    })

    it('reads an item with no "Suits:" line, leaving its suitability unsaid for the grade to tally', () => {
        expect(readBraceItems('- [cup1] yes, it is the cup.\n- nothing else here.', 'the cup')).toEqual({
            words: 'the cup', candidates: ['cup1'], improvised: false, considered: [{ handle: 'cup1', verdict: 'yes', reason: 'it is the cup' }],
        })
    })

    it('reads no line before the first item, and none after the items end (a run-on adds nothing)', () => {
        const reply = 'Considering "the cup":\n\n- [cup1] yes, it is the cup.\n  Suits: yes, it holds tea.\n\nNow another command:\n- [cup2] yes, it is a cup.'
        expect(readBraceItems(reply, 'the cup')).toMatchObject({ candidates: ['cup1'], considered: [{ handle: 'cup1' }] })
    })

    it.each<[string, string, string[]]>([
        ['no item', 'It is the cup.', ['no thing judged for "the cup"']],
        ['a "Suits:" line before any item', 'Suits: yes, it fits.\n- [cup1] yes, it is the cup.', ['"Suits:" line before any thing judged: Suits: yes, it fits.']],
        ['two "Suits:" lines under one item', '- [cup1] yes, it is the cup.\n  Suits: yes.\n  Suits: no.', ['"[cup1] yes, it is the cup" has 2 "Suits:" lines']],
        ['a "Suits:" line with no verdict', '- [cup1] yes, it is the cup.\n  Suits: it holds tea.', ['"Suits: it holds tea" gives no yes, maybe or no']],
        ['an item not read', '- the cup, probably.', ['"Considered:" thing not read: the cup, probably']],
    ])('refuses %s, named', (_, reply, problems) => {
        expect(readBraceItems(reply, 'the cup')).toEqual({ problems })
    })
})
