import { readGroundingLines, readNamedLine, type GroundingLines, type NamedEntry } from './groundingLines'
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

    describe('implicit braces (G61 on: the outlet for a clause the act needs nothing from)', () => {
        const cup = '"named(target): the cup":\n- [cup1] yes, it is the cup.\n'
        const reply = (inFull: string, extra = ''): string => `Mentions: pick up {named(target): the cup}.\nIn full: ${inFull}\nConsidered:\n${cup}${extra}`

        it('takes the brace out before pairing, whole clause and all, and counts its words', () => {
            const read = readGroundingLines(reply('pick up {named(target): the cup} {implicit: from where it sits}.'), 'pick up the cup')
            expect(read).toMatchObject({ inFull: 'pick up {named(target): the cup}', implicit: ['from where it sits'], unbraced: 0 })
            expect(slotsOf(reply('pick up {named(target): the cup} {implicit: from where it sits}.'))).toEqual(['{named(target): the cup} => cup1'])
        })

        it('reads a part after the tag', () => {
            expect(linesOf(reply('pick up {named(target): the cup} {implicit(place): from where it sits}.')).implicit).toEqual(['from where it sits'])
        })

        it('drops the words leading into it, and those after it at the end, where none is the player\'s (the user, 2026-12-06)', () => {
            expect(readGroundingLines(reply('pick up {named(target): the cup} from {implicit(place): where it sits}.'), 'pick up the cup'))
                .toMatchObject({ inFull: 'pick up {named(target): the cup}' })
            expect(readGroundingLines(reply('pick up {named(target): the cup} {implicit: from} where it sits.'), 'pick up the cup'))
                .toMatchObject({ inFull: 'pick up {named(target): the cup}' })
        })

        it('keeps those words where the player gave one of them, and keeps all of them without the command', () => {
            const crate = 'Mentions: nudge {named(target): the crate} a little to the left.\nIn full: nudge {named(target): the crate} a little to the left {implicit: from where it sits}.\nConsidered:\n"named(target): the crate":\n- [crate1] yes, it is the crate.\n'
            expect(readGroundingLines(crate, 'nudge the crate a little to the left')).toMatchObject({ inFull: 'nudge {named(target): the crate} a little to the left' })
            expect(readGroundingLines(reply('pick up {named(target): the cup} from {implicit: where it sits}.'))).toMatchObject({ inFull: 'pick up {named(target): the cup} from' })
        })

        it('keeps the words between it and a brace after it, which lead into that brace', () => {
            const tool = '"added(tool): for lifting":\n- [tongs1] yes, one would lift with them.\n'
            expect(readGroundingLines(reply('pick up {named(target): the cup} {implicit: from where it sits} with {added(tool): for lifting}.', tool), 'pick up the cup'))
                .toMatchObject({ inFull: 'pick up {named(target): the cup} with {added(tool): for lifting}', implicit: ['from where it sits'] })
        })

        it('takes out two in one sentence', () => {
            expect(readGroundingLines(reply('pick up {named(target): the cup} {implicit: from where it sits} {implicit(tool): with the hands}.'), 'pick up the cup'))
                .toMatchObject({ inFull: 'pick up {named(target): the cup}', implicit: ['from where it sits', 'with the hands'] })
        })

        it('refuses an entry that judges an implicit brace, while the outlet is developed (the user, 2026-12-06)', () => {
            expect(readGroundingLines(reply('pick up {named(target): the cup} {implicit: from where it sits}.', '"implicit: from where it sits":\n- [table1] yes, the cup is on it.\n'), 'pick up the cup'))
                .toEqual({ problems: ['"Considered:" judges "implicit: from where it sits", an implicit brace, which takes no entry'] })
        })

        it('leaves the word "implicit" alone outside a tag, and a sentence with no implicit brace as written', () => {
            const rule = 'Mentions: read {named(target): the implicit rule}.\nIn full: read {named(target): the implicit rule}.\nConsidered:\n"named(target): the implicit rule":\n- [rule1] yes, it is the rule.\n'
            expect(readGroundingLines(rule, 'read the implicit rule')).toMatchObject({ inFull: 'read {named(target): the implicit rule}', implicit: [] })
        })
    })
})
