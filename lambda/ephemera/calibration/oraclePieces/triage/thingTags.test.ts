import { readThingTags } from './thingTags'

const thing = (item: string, reasoning: string, verdict: string) => `<thing>\n<item>${item}</item>\n<reasoning>${reasoning}</reasoning>\n<verdict>${verdict}</verdict>\n</thing>`

describe('a tagged suitability reply (focusedGrounding Slice 4, arm B)', () => {
    it('reads each thing\'s item, reasoning and verdict, the reasoning on as many lines as it takes', () => {
        const reply = ['<reply>', thing('jar1', 'a jar is a usual thing to carry.', 'yes'), thing('[plank1]', 'a stiff plank does not bend.\nIt would split first.', '**no**'), '</reply>'].join('\n')
        expect(readThingTags(reply)).toEqual([
            { handle: 'jar1', verdict: 'yes', reason: 'a jar is a usual thing to carry.' },
            { handle: 'plank1', verdict: 'no', reason: 'a stiff plank does not bend. It would split first.' },
        ])
    })

    it('reads past text before the first thing, and nothing after </reply>', () => {
        const reply = `Here they are.\n<reply>\n${thing('jar1', 'usual.', 'yes')}\n</reply>\n</example>\n<lesson>More.</lesson>\n${thing('hat1', 'odd.', 'no')}`
        expect(readThingTags(reply)).toEqual([{ handle: 'jar1', verdict: 'yes', reason: 'usual.' }])
    })

    it('reads a reply that leaves out <reply> from its start', () => {
        expect(readThingTags(`${thing('jar1', 'usual.', 'maybe, though odd')}\n</reply>\n</reply>`)).toEqual([{ handle: 'jar1', verdict: 'maybe', reason: 'usual.' }])
    })

    it('ends the things, with no </reply>, at the first text between two of them', () => {
        const reply = `<reply>\n${thing('jar1', 'usual.', 'yes')}\n</example>\n<example>\n${thing('hat1', 'odd.', 'no')}`
        expect(readThingTags(reply)).toEqual([{ handle: 'jar1', verdict: 'yes', reason: 'usual.' }])
    })

    it('reads a field or a thing left unclosed up to the next tag', () => {
        const reply = '<reply>\n<thing>\n<item>jar1\n<reasoning>usual.\n<verdict>yes\n<thing>\n<item>hat1</item>\n<reasoning>odd.</reasoning>\n<verdict>no</verdict>\n</reply>'
        expect(readThingTags(reply)).toEqual([{ handle: 'jar1', verdict: 'yes', reason: 'usual.' }, { handle: 'hat1', verdict: 'no', reason: 'odd.' }])
    })

    it('reads the handle from <candidate> in the candidate variant, and names its tag when it is missing', () => {
        const reply = '<reply>\n<thing>\n<candidate>[jar1]</candidate>\n<reasoning>usual.</reasoning>\n<verdict>yes</verdict>\n</thing>\n</reply>'
        expect(readThingTags(reply, 'candidate')).toEqual([{ handle: 'jar1', verdict: 'yes', reason: 'usual.' }])
        expect(readThingTags(reply)).toEqual({ problems: ['a <thing> with no <item>: <candidate>[jar1]</candidate> <reasoning>usual.</reasoning> <verdict>yes</verdic'] })
    })

    it.each<[string, string, string[]]>([
        ['no thing', '<reply>\n</reply>', ['no thing judged']],
        ['a thing with no item', '<reply>\n<thing><reasoning>usual.</reasoning><verdict>yes</verdict></thing>\n</reply>', ['a <thing> with no <item>: <reasoning>usual.</reasoning><verdict>yes</verdict>']],
        ['a thing with no verdict', '<reply>\n<thing><item>jar1</item><reasoning>usual.</reasoning></thing>\n</reply>', ['[jar1] has no <verdict>']],
        ['a verdict with no yes, maybe or no', `<reply>\n${thing('jar1', 'usual.', 'likely')}\n</reply>`, ['[jar1]\'s <verdict> gives no yes, maybe or no']],
        ['a thing judged twice', `<reply>\n${thing('jar1', 'usual.', 'yes')}\n${thing('jar1', 'again.', 'no')}\n</reply>`, ['[jar1] is judged twice']],
        ['several handles in one item', `<reply>\n${thing('jar1, jar2', 'usual.', 'yes')}\n</reply>`, ['[jar1, jar2] gives several things one verdict; each thing takes its own']],
    ])('refuses %s, named', (_, reply, problems) => {
        expect(readThingTags(reply)).toEqual({ problems })
    })
})
