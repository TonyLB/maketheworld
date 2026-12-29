import { CachePointType } from '@aws-sdk/client-bedrock-runtime'
import { canonicalJson, shortHash } from './canonical'
import { codeNode, list, listed, promptNode, renderPrompt, toolLoopNode, type Converse, type ConverseCall, type Listed } from './nodes'
import { converseContent, converseCost, outcomeOf, runTemplate, sumCost, type RunResult, type SlotOutcome } from './run'
import { slotId } from './slotsFor'
import { defineTemplate } from './template'

// The durabilityFanOut plan's Slice 1: a render in cached segments (DF-1), cache tokens and a list's own wall time in a call's cost, and
// the warm-first order (DF-2 (i)).

const base = { model: 'NovaMicro' as const, temperature: 0.1, maxTokens: 10 }

describe('a render in segments (DF-1)', () => {
    const plain = promptNode({ config: base, render: ({ text }: { text: string }) => text })
    const parts = promptNode({ config: base, render: ({ text }: { text: string }) => ({ system: 'SYSTEM', user: text }) })
    const segmented = promptNode({ config: base, render: ({ text }: { text: string }) => ({ segments: ['HEAD\n\n', 'PLAN\n\n', text] }) })

    it('hashes a render without segments exactly as before they existed', async () => {
        expect((await renderPrompt(plain, { text: 'ask' }, base)).renderHash).toBe(shortHash(canonicalJson({ system: undefined, prompt: 'ask' })))
        expect((await renderPrompt(parts, { text: 'ask' }, base)).renderHash).toBe(shortHash(canonicalJson({ system: 'SYSTEM', prompt: 'ask' })))
    })

    it('gives the segments joined with no separator as its text, under user delivery, and hashes apart from its joined twin', async () => {
        const rendered = await renderPrompt(segmented, { text: 'LEAF' }, base)
        expect(rendered).toMatchObject({ render: 'HEAD\n\nPLAN\n\nLEAF', prompt: 'HEAD\n\nPLAN\n\nLEAF', delivery: 'user', segments: ['HEAD\n\n', 'PLAN\n\n', 'LEAF'] })
        expect(rendered.system).toBeUndefined()
        expect(rendered.renderHash).not.toBe((await renderPrompt(plain, { text: 'HEAD\n\nPLAN\n\nLEAF' }, base)).renderHash)
    })

    it('puts a draft\'s instructions at the head of the first segment', async () => {
        const instructed = promptNode({ ...segmented, instructions: () => 'DRAFT' })
        const rendered = await renderPrompt(instructed, { text: 'LEAF' }, base)
        expect(rendered.segments).toEqual(['DRAFT\n\nHEAD\n\n', 'PLAN\n\n', 'LEAF'])
        expect(rendered.body).toBe('HEAD\n\nPLAN\n\nLEAF')
    })

    it('sends the segments beside the joined prompt', async () => {
        const calls: ConverseCall[] = []
        const converse: Converse = async (call) => { calls.push(call); return { reply: 'ok' } }
        const template = defineTemplate<{ text: string }>()({ ask: { node: segmented, inputs: { text: { root: 'text' } } } })
        await runTemplate(template, { terminals: ['ask'], combinations: ['C'] }, { combinations: { C: { text: 'LEAF' } }, converse })
        expect(calls).toEqual([expect.objectContaining({ prompt: 'HEAD\n\nPLAN\n\nLEAF', segments: ['HEAD\n\n', 'PLAN\n\n', 'LEAF'] })])
    })

    it('is refused by a tool-loop node', async () => {
        const looped = toolLoopNode({
            config: { ...base, maxRounds: 1 },
            render: () => ({ segments: ['A', 'B'] }),
            tools: { version: 1, initial: () => ({}), tools: [] },
        })
        await expect(renderPrompt(looped, {}, { ...base, maxRounds: 1 })).rejects.toThrow('a tool-loop node\'s render gives segments')
    })
})

describe('the call\'s content and cost', () => {
    it('sends one text block without segments, and a cache point between each two segments', () => {
        expect(converseContent('ask')).toEqual([{ text: 'ask' }])
        expect(converseContent('ABC', ['A', 'B', 'C'])).toEqual([
            { text: 'A' }, { cachePoint: { type: CachePointType.DEFAULT } }, { text: 'B' }, { cachePoint: { type: CachePointType.DEFAULT } }, { text: 'C' },
        ])
    })

    it('reads the cache tokens from the call\'s usage, and leaves out what it lacks', () => {
        expect(converseCost({ latencyMs: 40, usage: { inputTokens: 12, outputTokens: 2, totalTokens: 14, cacheReadInputTokens: 1100, cacheWriteInputTokens: 0 } }, 90))
            .toEqual({ ms: 90, latencyMs: 40, inputTokens: 12, outputTokens: 2, cacheReadInputTokens: 1100, cacheWriteInputTokens: 0 })
        expect(converseCost({ usage: { inputTokens: 12, outputTokens: 2, totalTokens: 14 } }, 90)).toEqual({ ms: 90, inputTokens: 12, outputTokens: 2 })
    })

    it('sums the cache tokens with the rest', () => {
        expect(sumCost([{ ms: 5, cacheReadInputTokens: 10, cacheWriteInputTokens: 3 }, { ms: 7, cacheReadInputTokens: 20 }, undefined]))
            .toEqual({ ms: 12, cacheReadInputTokens: 30, cacheWriteInputTokens: 3 })
    })
})

describe('a list\'s wall time and order (DF-2 (i))', () => {
    type Roles = { items: readonly string[] }
    const ask = promptNode({ config: base, render: ({ item }: { item: string }) => `ASK ${item}` })
    const items = codeNode({ version: 1, run: ({ items: given }: { items: readonly string[] }) => ({ value: listed(given, (item) => ({ key: item })) }) })
    const templateOf = (order?: 'firstThenRest', when?: (item: string) => boolean) => defineTemplate<Roles>()({
        items: { node: items, inputs: { items: { root: 'items' } } },
        ask: { node: list(ask, 'item', when, order === undefined ? undefined : { order }), inputs: { item: { node: 'items' } } },
    })
    const combinations = { C: { items: ['a', 'b', 'c'] } }
    const ran = (result: RunResult) => {
        if ('refusals' in result) {
            throw new Error(result.refusals.join('; '))
        }
        return result
    }

    /** A fake model that records when each call starts and ends, each taking a few milliseconds. */
    const timed = () => {
        const events: string[] = []
        const converse: Converse = async ({ prompt }) => {
            events.push(`start ${prompt}`)
            await new Promise((resolve) => setTimeout(resolve, 5))
            events.push(`end ${prompt}`)
            return { reply: 'ok', cost: { ms: 5, inputTokens: 3 } }
        }
        return { events, converse }
    }

    it('adds the list\'s own wall time beside its elements\' summed cost', async () => {
        const result = ran(await runTemplate(templateOf(), { terminals: ['ask'], combinations: ['C'] }, { combinations, calibration: true, converse: timed().converse }))
        const outcome = outcomeOf(result, 'C', 'ask') as Extract<SlotOutcome, { status: 'done' }>
        expect(outcome.cost).toEqual({
            ms: 15, inputTokens: 9, wallMs: expect.any(Number),
            calls: ['a', 'b', 'c'].map((key) => ({ of: { key }, startMs: expect.any(Number), endMs: expect.any(Number), cost: { ms: 5, inputTokens: 3 } })),
        })
    })

    it('carries no cost where no element made a call', async () => {
        const first = ran(await runTemplate(templateOf(), { terminals: ['ask'], combinations: ['C'] }, { combinations, calibration: true, converse: timed().converse }))
        const slot = outcomeOf(first, 'C', 'ask') as Extract<SlotOutcome, { status: 'done' }>
        const candidates = { [slotId(slot.key)]: { observedAt: slot.observedAt, output: slot.output } }
        const again = ran(await runTemplate(templateOf(), { terminals: ['ask'], combinations: ['C'] }, { combinations, calibration: true, candidates, converse: timed().converse }))
        expect(outcomeOf(again, 'C', 'ask')).toMatchObject({ origin: 'reused' })
        expect((outcomeOf(again, 'C', 'ask') as { cost?: unknown }).cost).toBeUndefined()
    })

    it('runs every element at once by default', async () => {
        const { events, converse } = timed()
        await runTemplate(templateOf(), { terminals: ['ask'], combinations: ['C'] }, { combinations, converse })
        expect(events.slice(0, 3)).toEqual(['start ASK a', 'start ASK b', 'start ASK c'])
    })

    it('under firstThenRest, runs the first element alone and then the rest at once', async () => {
        const { events, converse } = timed()
        const result = ran(await runTemplate(templateOf('firstThenRest'), { terminals: ['ask'], combinations: ['C'] }, { combinations, calibration: true, converse }))
        expect(events.slice(0, 4)).toEqual(['start ASK a', 'end ASK a', 'start ASK b', 'start ASK c'])
        expect((outcomeOf(result, 'C', 'ask') as { output: Listed<unknown> }).output.map(({ of }) => of)).toEqual([{ key: 'a' }, { key: 'b' }, { key: 'c' }])
    })

    it('records each call\'s start and end against the list\'s, the first ending before the rest start under firstThenRest', async () => {
        const result = ran(await runTemplate(templateOf('firstThenRest'), { terminals: ['ask'], combinations: ['C'] }, { combinations, calibration: true, converse: timed().converse }))
        const { calls = [] } = (outcomeOf(result, 'C', 'ask') as Extract<SlotOutcome, { status: 'done' }>).cost ?? { ms: 0 }
        expect(calls.map(({ of }) => of)).toEqual([{ key: 'a' }, { key: 'b' }, { key: 'c' }])
        calls.forEach(({ startMs, endMs }) => expect(endMs).toBeGreaterThanOrEqual(startMs))
        expect(calls[0].endMs).toBeLessThanOrEqual(Math.min(calls[1].startMs, calls[2].startMs))
    })

    it('passes over an element `when` skips for the next one present', async () => {
        const { events, converse } = timed()
        await runTemplate(templateOf('firstThenRest', (item) => item !== 'a'), { terminals: ['ask'], combinations: ['C'] }, { combinations, converse })
        expect(events).toEqual(['start ASK b', 'end ASK b', 'start ASK c', 'end ASK c'])
    })
})

describe('a sample\'s cold-start marker (DF-3)', () => {
    const segmented = promptNode({ config: base, render: ({ text }: { text: string }) => ({ segments: ['HEAD\n\n', text] }) })
    const plain = promptNode({ config: base, render: ({ text }: { text: string }) => text })
    const template = defineTemplate<{ text: string }>()({
        ask: { node: segmented, inputs: { text: { root: 'text' } } },
        plain: { node: plain, inputs: { text: { root: 'text' } } },
    })
    const runWith = async (cacheMarker?: string) => {
        const calls: ConverseCall[] = []
        const converse: Converse = async (call) => { calls.push(call); return { reply: 'ok' } }
        const result = await runTemplate(template, { terminals: ['ask', 'plain'], combinations: ['C'] }, {
            combinations: { C: { text: 'LEAF' } }, converse, calibration: true, ...(cacheMarker === undefined ? {} : { cacheMarker }),
        })
        if ('refusals' in result) {
            throw new Error(result.refusals.join('; '))
        }
        return { calls, result }
    }

    it('heads a segmented call\'s first segment with the trial and combination, in the call only', async () => {
        const marked = await runWith('t.0')
        const unmarked = await runWith()
        expect(marked.calls.find(({ segments }) => segments !== undefined)).toMatchObject({
            prompt: '[trial t.0:C]\n\nHEAD\n\nLEAF', segments: ['[trial t.0:C]\n\nHEAD\n\n', 'LEAF'],
        })
        expect(marked.calls.find(({ segments }) => segments === undefined)?.prompt).toBe('LEAF')
        const output = (result: Exclude<RunResult, { refusals: string[] }>, node: string) => (outcomeOf(result, 'C', node) as { output: unknown }).output
        expect(output(marked.result, 'ask')).toEqual(output(unmarked.result, 'ask'))
    })
})
