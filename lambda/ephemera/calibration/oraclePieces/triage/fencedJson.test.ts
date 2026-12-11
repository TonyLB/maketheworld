import { readFencedVerdicts } from './fencedJson'

const fence = (body: string, lang = 'json') => `\`\`\`${lang}\n${body}\n\`\`\``

describe('a fenced suitability reply (focusedGrounding Slice 4, arm C)', () => {
    it('reads each handle\'s verdict from the fenced object after the reasoning, the reasoning not read', () => {
        const reply = `A jar is a usual thing to carry. A stiff plank does not bend: {it would split}.\n\n${fence('{\n  "jar1": "yes",\n  "[plank1]": "No"\n}')}`
        expect(readFencedVerdicts(reply)).toEqual([
            { handle: 'jar1', verdict: 'yes', reason: '' },
            { handle: 'plank1', verdict: 'no', reason: '' },
        ])
    })

    it('reads the first fenced object, untagged or tagged json, and nothing after it', () => {
        const reply = `Reasons.\n${fence('not json', 'text')}\n${fence('{ "jar1": "maybe" }', '')}\n</example>\n<example>\n${fence('{ "hat1": "no" }')}`
        expect(readFencedVerdicts(reply)).toEqual([{ handle: 'jar1', verdict: 'maybe', reason: '' }])
    })

    it.each<[string, string, string[]]>([
        ['no fenced object', 'Reasons.\n{ "jar1": "yes" }', ['no fenced JSON object']],
        ['an object that is not one of handles', fence('{ "jar1": ["yes"] }'), ['[jar1]\'s verdict ["yes"] is not yes, maybe or no']],
        ['no thing', fence('{ }'), ['no thing judged']],
        ['a verdict other than yes, maybe or no', fence('{ "jar1": "likely" }'), ['[jar1]\'s verdict "likely" is not yes, maybe or no']],
        ['several handles in one key', fence('{ "jar1, jar2": "yes" }'), ['[jar1, jar2] gives several things one verdict; each thing takes its own']],
    ])('refuses %s, named', (_, reply, problems) => {
        expect(readFencedVerdicts(reply)).toEqual({ problems })
    })

    it('refuses a fenced object that does not parse, named', () => {
        const read = readFencedVerdicts(fence('{ "jar1": "yes", }'))
        expect('problems' in read && read.problems[0].startsWith('the fenced JSON doesn\'t parse:')).toBe(true)
    })
})
