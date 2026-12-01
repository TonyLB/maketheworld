import { readGroundingLines, readNamedLine, type GroundingLines } from './groundingLines'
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
            expect(readGroundingLines(savedReply(G14A, 'T-3'))).toEqual({ problems: ['no "In full:" line', 'no "Named:" line'] })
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
            expect(readGroundingLines(savedReply(G13B, 'T-9'))).toEqual({ problems: ['no "In full:" line', 'no "Named:" line'] })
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
            expect(readGroundingLines('```json\n{"says": "pick up [cup1]"}\n```\n')).toEqual({ problems: ['no "In full:" line', 'no "Named:" line'] })
            expect(readGroundingLines('```\nIn full: pick up {the cup}.\nNamed: "the cup": [cup1].\n```')).toEqual({ problems: ['no "In full:" line', 'no "Named:" line'] })
        })
    })
})
