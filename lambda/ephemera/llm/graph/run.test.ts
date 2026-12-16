import { codeNode, list, listed, mapListed, promptNode, zipListed, type Converse, type ConverseCall, type Listed, type PromptOutput } from './nodes'
import { outcomeOf, runTemplate, type Candidate, type RunResult, type SlotOutcome } from './run'
import { slotId } from './slotsFor'
import { defineTemplate } from './template'

// A small template of Fm3h's form: a prompt and its reader, a list started in code, a list prompt and its list reader, a predicate that
// skips elements, a fold over two lists. The fake model answers from the prompt text alone.

type Roles = { scene: readonly string[]; command: string }
type MatchForm = 'twoField' | 'json'
type Brace = { words: string; things: string[] }

const base = { model: 'NovaMicro' as const, temperature: 0.1, maxTokens: 100 }

const parse = promptNode({
    config: base,
    render: ({ command }: { scene: readonly string[]; command: string }) => `PARSE ${command}`,
    form: () => 'json' as const,
})
const readParse = codeNode({
    version: 1,
    run: ({ payload }: { payload: PromptOutput<'json'> }) => {
        const words = JSON.parse(payload.reply) as unknown
        return Array.isArray(words) ? { value: words as string[] } : { problems: ['the parse is not a list'] }
    },
})
const braces = codeNode({ version: 1, run: ({ parse: words }: { parse: string[] }) => ({ value: listed(words, (each, index) => ({ key: `b${index}`, words: each })) }) })
const match = list(promptNode({
    config: { ...base, form: 'twoField' as MatchForm },
    render: ({ brace, scene }: { brace: string; scene: readonly string[] }, { form }) => `MATCH ${form} ${brace} IN ${scene.join(',')}`,
    form: ({ form }) => form,
}), 'brace')
const readMatch = list(codeNode({
    version: 1,
    run: ({ payload }: { payload: PromptOutput<MatchForm> }) => ({
        value: payload.form === 'twoField'
            ? payload.reply.split(';').filter((line) => line.startsWith('yes:')).map((line) => line.slice(4))
            : (JSON.parse(payload.reply) as { things: string[] }).things,
    }),
}), 'payload')
const matched = codeNode({ version: 1, run: ({ entries }: { entries: Listed<string[]> }) => ({ value: mapListed(entries, (things, of): Brace => ({ words: String(of.words), things })) }) })
const suitability = list(
    promptNode({ config: base, render: ({ brace }: { brace: Brace }) => `SUITS ${brace.words}: ${brace.things.join(',')}` }),
    'brace',
    (brace) => brace.things.length > 0,
)
const readSuits = list(codeNode({ version: 1, run: ({ payload }: { payload: PromptOutput }) => ({ value: payload.reply }) }), 'payload')
const fold = codeNode({
    version: 1,
    run: ({ entries, verdicts }: { entries: Listed<string[]>; verdicts: Listed<string> }) =>
        zipListed(entries, verdicts, (entry, verdict) => ({
            of: entry.of,
            things: 'absent' in entry ? [] : entry.value,
            verdict: 'absent' in verdict ? 'none asked' : verdict.value,
        })),
})

const template = defineTemplate<Roles>()({
    parse: { node: parse, inputs: { scene: { root: 'scene' }, command: { root: 'command' } } },
    readParse: { node: readParse, inputs: { payload: { node: 'parse' } } },
    braces: { node: braces, inputs: { parse: { node: 'readParse' } } },
    match: { node: match, inputs: { brace: { node: 'braces' }, scene: { root: 'scene' } } },
    readMatch: { node: readMatch, inputs: { payload: { node: 'match' } } },
    matched: { node: matched, inputs: { entries: { node: 'readMatch' } } },
    suitability: { node: suitability, inputs: { brace: { node: 'matched' } } },
    readSuits: { node: readSuits, inputs: { payload: { node: 'suitability' } } },
    fold: { node: fold, inputs: { entries: { node: 'readMatch' }, verdicts: { node: 'readSuits' } } },
})

const combinations = {
    'T-1': { scene: ['cup', 'teapot'], command: 'pour tea into cup' },
    'T-2': { scene: ['cup'], command: 'BAD' },
}

/** A fake model: parse lists the words of the command after `pour`; match says yes to things whose name is in the brace. */
const fakeModel = () => {
    const calls: ConverseCall[] = []
    const converse: Converse = async (call) => {
        calls.push(call)
        const [verb, ...rest] = call.prompt.split(' ')
        if (verb === 'PARSE') {
            const command = rest.join(' ')
            return { reply: command === 'BAD' ? '"not a list"' : JSON.stringify(['tea', 'into cup']) }
        }
        if (verb === 'MATCH') {
            const [form, ...words] = rest
            const [brace, scene] = words.join(' ').split(' IN ')
            const things = scene.split(',').filter((thing) => brace.includes(thing))
            return { reply: form === 'twoField' ? things.map((thing) => `yes:${thing}`).join(';') : JSON.stringify({ things }) }
        }
        if (verb === 'SUITS') {
            return { reply: 'suits' }
        }
        return { error: `unexpected prompt ${call.prompt}` }
    }
    return { calls, converse }
}

const ran = (result: RunResult) => {
    if ('refusals' in result) {
        throw new Error(result.refusals.join('; '))
    }
    return result
}

const output = (outcome: SlotOutcome | undefined): unknown => (outcome?.status === 'done' ? outcome.output : outcome)

describe('runTemplate, a whole template in memory', () => {
    it('runs to the terminal, each output labelled by its slot key, `of` carried through a list of a list and a skipped element absent', async () => {
        const { calls, converse } = fakeModel()
        const result = ran(await runTemplate(template, { terminals: ['fold'], combinations: ['T-1'] }, { combinations, calibration: true, converse }))
        expect(result.outcomes['T-1'].map(({ key, status }) => `${key.node}:${status}`)).toEqual([
            'parse:done', 'readParse:done', 'braces:done', 'match:done', 'readMatch:done', 'matched:done', 'suitability:done', 'readSuits:done', 'fold:done',
        ])
        expect(result.outcomes['T-1'].map(({ key }) => key)).toEqual(result.slots.map(({ key }) => key))
        expect(output(outcomeOf(result, 'T-1', 'fold'))).toEqual([
            { of: { key: 'b0', words: 'tea' }, things: [], verdict: 'none asked' },
            { of: { key: 'b1', words: 'into cup' }, things: ['cup'], verdict: 'suits' },
        ])
        expect(output(outcomeOf(result, 'T-1', 'readSuits'))).toEqual([
            { of: { key: 'b0', words: 'tea' }, absent: true },
            { of: { key: 'b1', words: 'into cup' }, value: 'suits' },
        ])
        expect(calls.map(({ prompt }) => prompt.split(' ')[0])).toEqual(['PARSE', 'MATCH', 'MATCH', 'SUITS'])
    })

    it('returns a prompt node\'s raw reply, its render\'s hash and the form tag, and not the render, which lives only during the run', async () => {
        const result = ran(await runTemplate(template, { terminals: ['match'], combinations: ['T-1'] }, { combinations, calibration: true, converse: fakeModel().converse }))
        const [first] = output(outcomeOf(result, 'T-1', 'match')) as Listed<PromptOutput<MatchForm>>
        expect(first).toMatchObject({ of: { key: 'b0', words: 'tea' }, value: { reply: '', delivery: 'user', form: 'twoField', model: 'NovaMicro', temperature: 0.1 } })
        expect('value' in first && first.value.renderHash).toMatch(/^[0-9a-f]{16}$/)
        expect('value' in first && 'render' in first.value).toBe(false)
    })

    describe('the render, for the readers downstream', () => {
        const shown = promptNode({ config: base, render: ({ command }: { command: string }) => `SAY ${command}`, instructions: () => 'RULES' })
        const seen = codeNode({ version: 1, run: ({ payload }: { payload: PromptOutput }) => ({ value: `${payload.render} / ${payload.body ?? ''}` }) })
        const reading = defineTemplate<Roles>()({
            shown: { node: shown, inputs: { command: { root: 'command' } } },
            seen: { node: seen, inputs: { payload: { node: 'shown' } } },
        })
        const request = { terminals: ['seen'], combinations: ['T-1'] }
        const answering = () => {
            const calls: ConverseCall[] = []
            const converse: Converse = async (call) => {
                calls.push(call)
                return { reply: 'ok' }
            }
            return { calls, converse }
        }

        it('gives a reader the render and body of a new call', async () => {
            const result = ran(await runTemplate(reading, request, { combinations, calibration: true, converse: answering().converse }))
            expect(output(outcomeOf(result, 'T-1', 'seen'))).toBe('RULES\n\nSAY pour tea into cup / SAY pour tea into cup')
            expect(output(outcomeOf(result, 'T-1', 'shown'))).not.toHaveProperty('render')
            expect(output(outcomeOf(result, 'T-1', 'shown'))).not.toHaveProperty('body')
        })

        it('gives a reader the render and body of a reused reply, rebuilt by the render check, and a dry run returns a fresh slot\'s render', async () => {
            const first = ran(await runTemplate(reading, request, { combinations, calibration: true, converse: answering().converse }))
            const recorded = outcomeOf(first, 'T-1', 'shown') as Extract<SlotOutcome, { status: 'done' }>
            const candidates = { [slotId(recorded.key)]: { observedAt: recorded.observedAt, output: recorded.output } }
            const { calls, converse } = answering()
            const again = ran(await runTemplate(reading, request, { combinations, calibration: true, converse, candidates }))
            expect(calls).toEqual([])
            expect(output(outcomeOf(again, 'T-1', 'seen'))).toBe('RULES\n\nSAY pour tea into cup / SAY pour tea into cup')
            const dry = ran(await runTemplate(reading, request, { combinations, calibration: true, converse, candidates, dryRun: true }))
            expect(outcomeOf(dry, 'T-1', 'shown')).toMatchObject({ status: 'done', origin: 'reused', renders: [{ render: 'RULES\n\nSAY pour tea into cup', renderHash: recorded.output && (recorded.output as PromptOutput).renderHash }] })
        })
    })

    it('runs a named variant under its configuration, and its reader dispatches on the tag it carries', async () => {
        const { calls, converse } = fakeModel()
        const result = ran(await runTemplate(
            template,
            { terminals: ['readMatch'], combinations: ['T-1'], variants: { match: 'json' } },
            { combinations, calibration: true, converse, configurations: { match: { variants: { json: { ...base, form: 'json' } } } } },
        ))
        expect(outcomeOf(result, 'T-1', 'match')?.key.variant).toBe('json')
        expect(calls[1].prompt).toBe('MATCH json tea IN cup,teapot')
        expect(output(outcomeOf(result, 'T-1', 'readMatch'))).toEqual([
            { of: { key: 'b0', words: 'tea' }, value: [] },
            { of: { key: 'b1', words: 'into cup' }, value: ['cup'] },
        ])
    })

    it('uses a pinned output and does not run it or what it reads', async () => {
        const { calls, converse } = fakeModel()
        const result = ran(await runTemplate(
            template,
            { terminals: ['braces'], combinations: ['T-1'], pins: { readParse: { golden: 'readParse' } } },
            { combinations, calibration: true, converse, pinned: { 'T-1': { readParse: ['teapot'] } } },
        ))
        expect(calls).toEqual([])
        expect(output(outcomeOf(result, 'T-1', 'braces'))).toEqual([{ of: { key: 'b0', words: 'teapot' }, value: 'teapot' }])
    })

    it('refuses the row, not the batch: a reader\'s refusal blocks what reads it in that combination only', async () => {
        const result = ran(await runTemplate(template, { terminals: ['fold'], combinations: ['T-1', 'T-2'] }, { combinations, calibration: true, converse: fakeModel().converse }))
        expect(result.outcomes['T-1'].every(({ status }) => status === 'done')).toBe(true)
        expect(result.outcomes['T-2'].map(({ key, status }) => `${key.node}:${status}`)).toEqual([
            'parse:done', 'readParse:refused', 'braces:blocked', 'match:blocked', 'readMatch:blocked', 'matched:blocked', 'suitability:blocked', 'readSuits:blocked', 'fold:blocked',
        ])
        expect(outcomeOf(result, 'T-2', 'readParse')).toMatchObject({ problems: ['the parse is not a list'] })
        expect(outcomeOf(result, 'T-2', 'fold')).toMatchObject({ by: [{ node: 'readMatch' }, { node: 'readSuits' }] })
    })

    it('records a code node\'s throw and a failed model call as refusals, a list element\'s named by its `of`', async () => {
        const throwing = defineTemplate<Roles>()({
            parse: { node: parse, inputs: { scene: { root: 'scene' }, command: { root: 'command' } } },
            readParse: { node: codeNode({ version: 1, run: (_: { payload: PromptOutput<'json'> }): { value: string[] } => { throw new Error('boom') } }), inputs: { payload: { node: 'parse' } } },
        })
        const thrown = ran(await runTemplate(throwing, { terminals: ['readParse'], combinations: ['T-1'] }, { combinations, calibration: true, converse: fakeModel().converse }))
        expect(outcomeOf(thrown, 'T-1', 'readParse')).toMatchObject({ status: 'refused', problems: ['threw: boom'] })

        const failing: Converse = async (call) => (call.prompt.startsWith('MATCH twoField into') ? { error: 'throttled' } : fakeModel().converse(call))
        const failed = ran(await runTemplate(template, { terminals: ['match'], combinations: ['T-1'] }, { combinations, calibration: true, converse: failing }))
        expect(outcomeOf(failed, 'T-1', 'match')).toMatchObject({ status: 'refused', problems: ['{"key":"b1","words":"into cup"}: model call: throttled'] })
    })

    it('runs a code node with a missing input on an optional port: refused or blocked upstream reads as undefined, recorded as consumed', async () => {
        const join = codeNode({
            version: 1,
            optional: ['words', 'things'],
            run: ({ words, things }: { words?: string[]; things?: Listed<string[]> }) => ({ value: `${words?.length ?? 'no'} words, ${things?.length ?? 'no'} braces` }),
        })
        const strict = codeNode({ version: 1, run: ({ words }: { words: string[] }) => ({ value: words.length }) })
        const joined = defineTemplate<Roles>()({
            parse: { node: parse, inputs: { scene: { root: 'scene' }, command: { root: 'command' } } },
            readParse: { node: readParse, inputs: { payload: { node: 'parse' } } },
            braces: { node: braces, inputs: { parse: { node: 'readParse' } } },
            match: { node: match, inputs: { brace: { node: 'braces' }, scene: { root: 'scene' } } },
            readMatch: { node: readMatch, inputs: { payload: { node: 'match' } } },
            join: { node: join, inputs: { words: { node: 'readParse' }, things: { node: 'readMatch' } } },
            strict: { node: strict, inputs: { words: { node: 'readParse' } } },
        })
        const result = ran(await runTemplate(joined, { terminals: ['join', 'strict'], combinations: ['T-1', 'T-2'] }, { combinations, calibration: true, converse: fakeModel().converse }))
        expect(output(outcomeOf(result, 'T-1', 'join'))).toBe('2 words, 2 braces')
        expect(output(outcomeOf(result, 'T-2', 'join'))).toBe('no words, no braces')
        expect(outcomeOf(result, 'T-2', 'join')).toMatchObject({
            consumed: { words: { entry: { node: 'readParse' }, observedAt: expect.any(String) }, things: { missing: { node: 'readMatch', combination: 'T-2' } } },
        })
        expect(outcomeOf(result, 'T-2', 'strict')).toMatchObject({ status: 'blocked', by: [{ node: 'readParse' }] })
    })

    it('returns slotsFor\'s refusals instead of running', async () => {
        const result = await runTemplate(template, { terminals: ['fold'], combinations: ['T-9'], variants: { match: 'json' } }, { combinations, calibration: true, converse: fakeModel().converse })
        expect(result).toEqual({ refusals: ['variant json of match is not in the arm\'s configuration', 'combination T-9 does not exist'] })
    })
})

/** Every prompt slot's output of a run, as the candidates a later run is offered (what the local side sends from the working set). */
const candidatesOf = (result: Extract<RunResult, { outcomes: unknown }>): Record<string, Candidate> => Object.fromEntries(
    Object.values(result.outcomes).flat().flatMap((outcome) => (outcome.status === 'done' && outcome.origin !== 'code'
        ? [[slotId(outcome.key), { observedAt: outcome.observedAt, output: outcome.output }]]
        : [])),
)

describe('the target executor: candidates, the dry run, provenance and the calibration setting', () => {
    const request = { terminals: ['fold'], combinations: ['T-1'] }
    const first = async () => ran(await runTemplate(template, request, { combinations, calibration: true, converse: fakeModel().converse, now: () => 'first' }))

    it('reuses a fresh candidate with no call, keeping its observation time, and still runs every code node', async () => {
        const candidates = candidatesOf(await first())
        const { calls, converse } = fakeModel()
        const second = ran(await runTemplate(template, request, { combinations, calibration: true, converse, candidates, now: () => 'second' }))
        expect(calls).toEqual([])
        expect(second.outcomes['T-1'].map((outcome) => `${outcome.key.node}:${outcome.status === 'done' ? outcome.origin : outcome.status}`)).toEqual([
            'parse:reused', 'readParse:code', 'braces:code', 'match:reused', 'readMatch:code', 'matched:code', 'suitability:reused', 'readSuits:code', 'fold:code',
        ])
        expect(outcomeOf(second, 'T-1', 'parse')).toMatchObject({ observedAt: 'first' })
        expect(outcomeOf(second, 'T-1', 'readParse')).toMatchObject({ observedAt: 'second' })
    })

    it('calls again where the render changed, the model or the temperature differs', async () => {
        const candidates = candidatesOf(await first())
        const changed = fakeModel()
        await runTemplate(template, request, { combinations, converse: changed.converse, candidates, configurations: { match: { base: { ...base, form: 'json' } } } })
        // Match's renders changed, so it calls again; its reader reads the same things from the json form, so suitability's render is the
        // same, and it is reused: a change upstream costs no call where it changes nothing a model is shown.
        expect(changed.calls.map(({ prompt }) => prompt.split(' ')[0])).toEqual(['MATCH', 'MATCH'])
        const hotter = fakeModel()
        await runTemplate(template, request, { combinations, converse: hotter.converse, candidates, configurations: { parse: { base: { ...base, temperature: 0.7 } } } })
        expect(hotter.calls.map(({ prompt }) => prompt.split(' ')[0])).toEqual(['PARSE'])
    })

    it('reuses a list prompt\'s matching elements and calls only the changed one, giving a new entry for the whole list', async () => {
        const candidates = candidatesOf(await first())
        const matchId = Object.keys(candidates).find((id) => id.startsWith('match|')) as string
        const [tea, cup] = candidates[matchId].output as Listed<PromptOutput<MatchForm>>
        const tampered = { ...candidates, [matchId]: { ...candidates[matchId], output: [tea, { ...cup, value: { ...(cup as { value: PromptOutput<MatchForm> }).value, renderHash: 'old' } }] } }
        const { calls, converse } = fakeModel()
        const result = ran(await runTemplate(template, request, { combinations, calibration: true, converse, candidates: tampered, now: () => 'second' }))
        expect(calls.map(({ prompt }) => prompt)).toEqual(['MATCH twoField into cup IN cup,teapot'])
        expect(outcomeOf(result, 'T-1', 'match')).toMatchObject({ status: 'done', origin: 'new', observedAt: 'second' })
    })

    it('makes no calls in a dry run: fresh candidates flow on, a stale prompt slot blocks what reads it', async () => {
        const candidates = candidatesOf(await first())
        const fresh = fakeModel()
        const allFresh = ran(await runTemplate(template, request, { combinations, calibration: true, converse: fresh.converse, candidates, dryRun: true }))
        expect(fresh.calls).toEqual([])
        expect(allFresh.outcomes['T-1'].every(({ status }) => status === 'done')).toBe(true)
        const none = fakeModel()
        const noCandidates = ran(await runTemplate(template, request, { combinations, calibration: true, converse: none.converse, dryRun: true }))
        expect(none.calls).toEqual([])
        expect(noCandidates.outcomes['T-1'].map(({ key, status }) => `${key.node}:${status}`).slice(0, 3)).toEqual(['parse:stale', 'readParse:blocked', 'braces:blocked'])
        expect(outcomeOf(noCandidates, 'T-1', 'parse')).toMatchObject({ renders: [{ render: 'PARSE pour tea into cup', renderHash: expect.any(String) }] })
    })

    it('gives a stale list prompt the renders of its changed elements alone, each with its element', async () => {
        const candidates = candidatesOf(await first())
        const matchId = Object.keys(candidates).find((id) => id.startsWith('match|')) as string
        const [tea, cup] = candidates[matchId].output as Listed<PromptOutput<MatchForm>>
        const tampered = { ...candidates, [matchId]: { ...candidates[matchId], output: [tea, { ...cup, value: { ...(cup as { value: PromptOutput<MatchForm> }).value, renderHash: 'old' } }] } }
        const result = ran(await runTemplate(template, request, { combinations, calibration: true, converse: fakeModel().converse, candidates: tampered, dryRun: true }))
        expect(outcomeOf(result, 'T-1', 'match')).toEqual({
            key: expect.anything(),
            status: 'stale',
            renders: [{ of: { key: 'b1', words: 'into cup' }, render: 'MATCH twoField into cup IN cup,teapot', renderHash: expect.any(String) }],
        })
    })

    it('records what each slot consumed, its code version and configuration hash', async () => {
        const result = ran(await runTemplate(
            template,
            { terminals: ['braces'], combinations: ['T-1'] },
            {
                combinations, calibration: true, converse: fakeModel().converse, now: () => 'now',
                elements: { 'T-1': { scene: { element: 'parlour', version: 'v2' }, command: { element: 'T-1', version: 'v1' } } },
            },
        ))
        const parseOutcome = outcomeOf(result, 'T-1', 'parse')
        expect(parseOutcome).toMatchObject({
            origin: 'new',
            consumed: { scene: { root: 'scene', element: 'parlour', version: 'v2' }, command: { root: 'command', element: 'T-1', version: 'v1' } },
        })
        expect(parseOutcome && 'codeVersion' in parseOutcome ? parseOutcome.codeVersion : 'none').toBe('none')
        expect(outcomeOf(result, 'T-1', 'readParse')).toMatchObject({ codeVersion: 1, consumed: { payload: { entry: parseOutcome?.key, observedAt: 'now' } } })
        const pinned = ran(await runTemplate(
            template,
            { terminals: ['braces'], combinations: ['T-1'], pins: { readParse: { golden: 'readParse' } } },
            { combinations, converse: fakeModel().converse, pinned: { 'T-1': { readParse: ['teapot'] } }, pinVersions: { 'T-1': { readParse: 3 } } },
        ))
        expect(outcomeOf(pinned, 'T-1', 'braces')).toMatchObject({ consumed: { parse: { golden: 'readParse', version: 3 } } })
        expect(outcomeOf(pinned, 'T-1', 'braces')).toHaveProperty('configHash', expect.stringMatching(/^[0-9a-f]{16}$/))
    })

    it('returns only the terminals without the calibration setting, as production runs', async () => {
        const result = ran(await runTemplate(template, request, { combinations, converse: fakeModel().converse }))
        expect(result.outcomes['T-1'].map(({ key }) => key.node)).toEqual(['fold'])
    })

    it('refuses a slot whose call would pass the call cap', async () => {
        const { calls, converse } = fakeModel()
        const result = ran(await runTemplate(template, { terminals: ['match'], combinations: ['T-1'] }, { combinations, converse, maxCalls: 2 }))
        expect(calls).toHaveLength(2)
        expect(outcomeOf(result, 'T-1', 'match')).toMatchObject({ status: 'refused', problems: [expect.stringContaining('call cap (2) is reached')] })
    })
})
