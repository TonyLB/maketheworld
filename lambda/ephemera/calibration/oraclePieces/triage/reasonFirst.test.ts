import { boundReply, readReasonFirst } from './reasonFirst'

describe('a reason-first suitability reply (focusedGrounding Slice 4, arm A)', () => {
    it('bounds a reply\'s lines between <reply> and </reply>', () => {
        expect(boundReply(['- [jar1] a jar carries well.', '  Verdict: yes'])).toBe('<reply>\n- [jar1] a jar carries well.\n  Verdict: yes\n</reply>')
    })

    it('reads each thing\'s reasoning, on as many lines as it takes, and its verdict', () => {
        const reply = [
            '<reply>',
            '- [jar1] a jar is a usual thing to carry.',
            '  Verdict: yes',
            '- [plank1] a stiff plank does not bend.',
            '  It would split before it folded.',
            '  - even forced, it would break.',
            '  Verdict: **no**',
            '</reply>',
        ].join('\n')
        expect(readReasonFirst(reply)).toEqual([
            { handle: 'jar1', verdict: 'yes', reason: 'a jar is a usual thing to carry.' },
            { handle: 'plank1', verdict: 'no', reason: 'a stiff plank does not bend. It would split before it folded. - even forced, it would break.' },
        ])
    })

    it('reads past text before the first item, and nothing after </reply>', () => {
        const reply = 'Here are my verdicts.\n<reply>\nThe acts judged:\n- [jar1] usual.\nVerdict: yes\n</reply>\n<lesson>More.</lesson>\n- [hat1] odd.\nVerdict: no'
        expect(readReasonFirst(reply)).toEqual([{ handle: 'jar1', verdict: 'yes', reason: 'usual.' }])
    })

    it('reads a reply that leaves out <reply> from its start, to </reply>', () => {
        const reply = 'My verdicts:\n- [jar1] usual.\n  Verdict: yes\n</reply>\n</reply>\n- [hat1] odd.\nVerdict: no'
        expect(readReasonFirst(reply)).toEqual([{ handle: 'jar1', verdict: 'yes', reason: 'usual.' }])
    })

    it('ends the items, with no </reply>, at the first line after a closed item that is neither an item nor a verdict', () => {
        const reply = '<reply>\n- [jar1] usual.\nVerdict: maybe, though odd\nThe verdict is so because jars are common.\n- [hat1] odd.\nVerdict: no'
        expect(readReasonFirst(reply)).toEqual([{ handle: 'jar1', verdict: 'maybe', reason: 'usual.' }])
    })

    it.each<[string, string, string[]]>([
        ['no item', '<reply>\n</reply>', ['no thing judged']],
        ['an item with no verdict, closed by the next', '<reply>\n- [jar1] usual.\n- [hat1] odd.\nVerdict: no\n</reply>', ['[jar1] has no "Verdict:" line']],
        ['the last item with no verdict', '<reply>\n- [jar1] usual.\n</reply>', ['[jar1] has no "Verdict:" line']],
        ['a verdict with no item open', '<reply>\n- [jar1] usual.\nVerdict: yes\nVerdict: no\n</reply>', ['"Verdict:" line with no thing open before it: Verdict: no']],
        ['a verdict with no yes, maybe or no', '<reply>\n- [jar1] usual.\nVerdict: likely\n</reply>', ['[jar1]\'s "Verdict:" gives no yes, maybe or no', '[jar1] has no "Verdict:" line']],
        ['a thing judged twice', '<reply>\n- [jar1] usual.\nVerdict: yes\n- [jar1] again.\nVerdict: no\n</reply>', ['[jar1] is judged twice']],
        ['several handles under one item', '<reply>\n- [jar1 | jar2] usual.\nVerdict: yes\n</reply>', ['[jar1 | jar2] gives several things one verdict; each thing takes its own']],
    ])('refuses %s, named', (_, reply, problems) => {
        expect(readReasonFirst(reply)).toEqual({ problems })
    })
})
