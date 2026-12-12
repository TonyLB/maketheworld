import { listed, listsAlign, mapListed, promptNode, runPromptNode, zipListed, type ConverseCall } from './nodes'

const config = { model: 'Nova2Lite' as const, temperature: 0.1, maxTokens: 50 }

describe('a prompt node run once', () => {
    it('sends a render in parts as system instructions and a user message, and keeps the joined text', async () => {
        const calls: ConverseCall[] = []
        const node = promptNode({ config, render: ({ thing }: { thing: string }) => ({ system: 'You judge.', user: `Is ${thing} tea?` }) })
        const result = await runPromptNode(node, { thing: 'cup' }, config, async (call) => {
            calls.push(call)
            return { reply: 'no' }
        })
        expect(calls).toEqual([{ model: 'Nova2Lite', system: 'You judge.', prompt: 'Is cup tea?', temperature: 0.1, maxTokens: 50 }])
        expect(result).toMatchObject({ value: { reply: 'no', render: 'You judge.\n\nIs cup tea?', delivery: 'system', form: undefined } })
    })

    it('hashes what the model was shown, delivery included', async () => {
        const reply = async () => ({ reply: '' })
        const asParts = await runPromptNode(promptNode({ config, render: () => ({ system: 'a', user: 'b' }) }), {}, config, reply)
        const asOne = await runPromptNode(promptNode({ config, render: () => 'a\n\nb' }), {}, config, reply)
        const again = await runPromptNode(promptNode({ config, render: () => 'a\n\nb' }), {}, config, reply)
        const hash = (result: typeof asOne) => ('value' in result ? result.value.renderHash : undefined)
        expect(hash(asParts)).not.toBe(hash(asOne))
        expect(hash(asOne)).toBe(hash(again))
    })
})

describe('lists', () => {
    const words = listed(['tea', 'cup'], (word, index) => ({ key: `b${index}`, word }))

    it('declare each element\'s identity where they start, and keep it and absence through a map', () => {
        const mapped = mapListed([...words, { of: { key: 'b2' }, absent: true as const }], (word) => word.length)
        expect(mapped).toEqual([
            { of: { key: 'b0', word: 'tea' }, value: 3 },
            { of: { key: 'b1', word: 'cup' }, value: 3 },
            { of: { key: 'b2' }, absent: true },
        ])
    })

    it('zip only where they line up, `of` compared whatever its key order', () => {
        const reordered = [{ of: { word: 'tea', key: 'b0' }, value: 1 }, { of: { word: 'cup', key: 'b1' }, value: 2 }]
        expect(listsAlign(words, reordered)).toBe(true)
        expect(zipListed(words, reordered, (a, b) => ('value' in a && 'value' in b ? `${a.value}${b.value}` : ''))).toEqual({ value: ['tea1', 'cup2'] })
        expect(zipListed(words, [...reordered].reverse(), () => '')).toEqual({ problems: ['the two lists do not line up: their elements name different inputs'] })
    })
})
