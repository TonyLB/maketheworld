import { isTaughtText, isTaughtTextsFor, renderTaught, type TaughtExampleBase } from './taughtText'

type Example = TaughtExampleBase & { phrase: string }
const isExample = (value: unknown): value is Example => typeof (value as { phrase?: unknown })?.phrase === 'string'
const EXAMPLE: Example = { lesson: 'A lesson.', things: ['[jar1] Jar.', '[hat1] Hat.'], phrase: 'the jar', reply: ['- [jar1] yes, it is a jar.', '- [hat1] no, it is a hat.'] }

describe('taught texts (focusedGrounding Slice 3)', () => {
    it('renders a string as it is', () => {
        expect(renderTaught<Example>('One text.', () => 'unused')).toBe('One text.')
    })

    it('renders a record as its instruction, then each example as its lesson, its things, the piece\'s lines and its reply', () => {
        expect(renderTaught({ instruction: 'The rule.', examples: [EXAMPLE, { ...EXAMPLE, lesson: 'Another.' }] }, ({ phrase }) => `P: ${phrase}`)).toBe([
            'The rule.',
            '<lesson>A lesson.</lesson>\n<example>\nThe things:\n- [jar1] Jar.\n- [hat1] Hat.\n\nP: the jar\n\n- [jar1] yes, it is a jar.\n- [hat1] no, it is a hat.\n</example>',
            '<lesson>Another.</lesson>\n<example>\nThe things:\n- [jar1] Jar.\n- [hat1] Hat.\n\nP: the jar\n\n- [jar1] yes, it is a jar.\n- [hat1] no, it is a hat.\n</example>',
        ].join('\n\n'))
    })

    it('takes a non-empty string, or an instruction and examples each passing the piece\'s check', () => {
        expect(isTaughtText('A text.', isExample)).toBe(true)
        expect(isTaughtText({ instruction: 'The rule.', examples: [EXAMPLE] }, isExample)).toBe(true)
    })

    it.each([
        ['an empty string', ' '],
        ['no examples', { instruction: 'The rule.', examples: [] }],
        ['an empty instruction', { instruction: '', examples: [EXAMPLE] }],
        ['an example the piece refuses', { instruction: 'The rule.', examples: [{ ...EXAMPLE, phrase: 3 }] }],
        ['a field it doesn\'t know', { instruction: 'The rule.', examples: [EXAMPLE], note: 'x' }],
    ])('refuses %s', (_, value) => {
        expect(isTaughtText(value, isExample)).toBe(false)
    })

    it('takes a record of texts holding exactly the keys given', () => {
        expect(isTaughtTextsFor({ a: 'A.', b: { instruction: 'B.', examples: [EXAMPLE] } }, ['a', 'b'], isExample)).toBe(true)
        expect(isTaughtTextsFor({ a: 'A.' }, ['a', 'b'], isExample)).toBe(false)
    })
})
