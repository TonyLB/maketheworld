import { readConsideredLine, readGroundingLines, readNamedLine, type GroundingLines } from './groundingLines'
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

        it('names a brace with no entry, an entry the sentence doesn\'t say, and words given two ways', () => {
            expect(readGroundingLines('In full: put {the cup} on {the table}.\nNamed: "the cup": [cup1].')).toEqual({ problems: ['{the table} has no entry in "Named:"'] })
            expect(readGroundingLines('In full: pick up {the cup}.\nNamed: "the cup": [cup1]; "the saucer": [saucer1].')).toEqual({ problems: ['"Named:" gives "the saucer", which "In full:" doesn\'t say'] })
            expect(readGroundingLines('In full: pick up {the cup}.\nNamed: "the cup": [cup1]; "cup": [cup2].')).toEqual({ problems: ['"Named:" gives "the cup" twice, differently'] })
        })

        it('reads the same words given twice alike as one entry', () => {
            expect(slotsOf('In full: pick up {the cup}.\nNamed: "the cup": [cup1]; "the cup": [cup1].')).toEqual(['{the cup} => cup1'])
        })

        it('never reads the block, even where it holds the only lines', () => {
            expect(readGroundingLines('```json\n{"says": "pick up [cup1]"}\n```\n')).toEqual({ problems: ['no "In full:" line', 'no "Named:" or "Considered:" line'] })
            expect(readGroundingLines('```\nIn full: pick up {the cup}.\nNamed: "the cup": [cup1].\n```')).toEqual({ problems: ['no "In full:" line', 'no "Named:" or "Considered:" line'] })
        })
    })
    describe('the Considered lines (GR-6; synthetic, no reply in this shape yet)', () => {
        const counted = (value: string) => {
            const read = readConsideredLine(value)
            return 'problems' in read ? read : { candidates: read.candidates, improvised: read.improvised }
        }

        it('counts GR-6\'s examples: yeses joined, and nothing but a no improvised with no candidate', () => {
            expect(counted('"the cup": [cup1] yes, the player\'s words fit it; [cup2] yes, the player\'s words fit it too.'))
                .toEqual({ candidates: ['cup1', 'cup2'], improvised: false })
            expect(counted('"something to pour it from": [teapot1] yes, it holds the tea; [cup1] yes, it holds tea too; [saucer1] no, it holds nothing.'))
                .toEqual({ candidates: ['teapot1', 'cup1'], improvised: false })
            expect(counted('"something sharp": [cup1] no, it has no edge; nothing else here.')).toEqual({ candidates: [], improvised: true })
        })

        it('drops a maybe beside a yes, and improvises on maybes alone, each kept as a candidate for the gloss', () => {
            expect(counted('"something sharp": [hammer1] maybe, its claw has an edge; [knife1] yes, it is a blade.')).toEqual({ candidates: ['knife1'], improvised: false })
            expect(counted('"something sharp": [hammer1] maybe, its claw has an edge; [cup1] no, it has no edge.')).toEqual({ candidates: ['hammer1'], improvised: true })
        })

        it('keeps each verdict with its reason, for grading', () => {
            expect(readConsideredLine('"the cup": [cup1] yes, it is a cup; [saucer1] no, it is flat.')).toEqual({
                words: 'the cup', candidates: ['cup1'], improvised: false,
                considered: [{ handle: 'cup1', verdict: 'yes', reason: 'it is a cup' }, { handle: 'saucer1', verdict: 'no', reason: 'it is flat' }],
            })
        })

        it('reads the verdict in any case, bold, or after a colon or dash, and keeps a ";" inside a reason', () => {
            expect(counted('"the cup": [cup1]: **Yes** — it fits; [cup2] - No: it is not here.')).toEqual({ candidates: ['cup1'], improvised: false })
            expect(readConsideredLine('"the cup": [cup1] yes, it holds tea; so it can be lifted.')).toMatchObject({
                considered: [{ handle: 'cup1', verdict: 'yes', reason: 'it holds tea; so it can be lifted' }],
            })
        })

        it('reads "nothing else here", a reason after it or none, but never a piece that goes on to judge a thing (G19a T-28, T-15)', () => {
            expect(readConsideredLine('"something to stir it with": nothing here is explicitly a stirrer, but [spoon1] maybe, it may be used to stir; nothing else here.'))
                .toEqual({ problems: ['"Considered:" thing not read: nothing here is explicitly a stirrer, but [spoon1] maybe, it may be used to stir'] })
            expect(counted('"something sharp": [cup1] no, it has no edge; Nothing else here.')).toEqual({ candidates: [], improvised: true })
            expect(counted('"the cloth": nothing else here, as the scene does not mention a cloth.')).toEqual({ candidates: [], improvised: true })
        })

        it('names a thing not read, one thing judged twice, several handles under one verdict, and a line judging nothing', () => {
            expect(readConsideredLine('"the cup": [cup1] probably.')).toEqual({ problems: ['"Considered:" thing not read: [cup1] probably'] })
            expect(readConsideredLine('"the cup": [cup1] yes; [cup1] no.')).toEqual({ problems: ['"Considered:" gives [cup1] two verdicts'] })
            expect(readConsideredLine('"the cup": [cup1 | cup2] yes.')).toEqual({ problems: ['"Considered:" gives [cup1 | cup2] one verdict; each thing takes its own'] })
            expect(readConsideredLine('"the cup":')).toEqual({ problems: ['"Considered:" judges nothing for "the cup"'] })
            expect(readConsideredLine('[cup1] yes.')).toEqual({ problems: ['"Considered:" line not read: [cup1] yes.'] })
        })

        it('reads one line for each brace, in any form the labels took, and pairs each with its brace', () => {
            const reply = 'Mentions: pour {tea} into {the cup}.\nIn full: pour {tea} from {something to pour it from} into {the cup}.\n'
                + 'Considered: "tea": [tea1] yes, it is tea; [tea2] yes, it is tea too.\n'
                + '**Considered:** "something to pour it from": [teapot1] yes, it holds tea, so tea can be poured from it.\n'
                + '### Considered:\n"the cup": [cup1] yes, the player\'s words fit it.\n'
            expect(slotsOf(reply)).toEqual(['{tea} => tea1 or tea2', '{something to pour it from} => teapot1', '{the cup} => cup1'])
        })

        it('reads no "Considered:" line after a second "In full:" (a run-on\'s invented example, GR-2)', () => {
            const reply = 'In full: pick up {the cup}.\nConsidered: "the cup": [cup1] yes, it fits.\n\nIn full: pick up {the cup} with {a cloth}.\nConsidered: "a cloth": [cloth1] yes.\n'
            expect(slotsOf(reply)).toEqual(['{the cup} => cup1'])
        })

        it('refuses "Named:" and "Considered:" both given, and names a brace no line judges', () => {
            expect(readGroundingLines('In full: pick up {the cup}.\nNamed: "the cup": [cup1].\nConsidered: "the cup": [cup1] yes.'))
                .toEqual({ problems: ['"Named:" and "Considered:" both given'] })
            expect(readGroundingLines('In full: put {the cup} on {the table}.\nConsidered: "the cup": [cup1] yes.'))
                .toEqual({ problems: ['{the table} has no entry in "Considered:"'] })
        })
    })
})
