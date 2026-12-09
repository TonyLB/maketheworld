import { fannedQuestion, fannedResult, gradeFannedRow, plannedRow, type AnyFannedPiece } from '../../pieceProbe/fannedPiece'
import { combineTriage } from './combine'
import { triageCorpus } from './corpus'
import { fixtureHandles, triageGroundingCells } from './grounding'
import type { NamedEntry, Verdict } from './groundingLines'
import { triageGroundingOnParse } from './groundingOnParse'
import {
    FOLD_BY_TAG, foldEntry, gradeSuitability, parseSuitabilityOptions, triageSuitability, triageSuitabilityCells, type SuitabilityOptions,
    type TriageSuitability,
} from './suitability'
import { GS3B_BATCHES, gs3bSuitabilityOptions, PLACEHOLDER_SUITS_TEXTS, savedBatchBody } from './suitabilityFixture'
import { groundingOf } from './triage'

const piece = triageSuitability as unknown as AnyFannedPiece
const match = triageGroundingOnParse as unknown as AnyFannedPiece

const PARSE_T28 = 'Mentions: stir {named(target): the coffee}.\nIn full: stir {named(target): the coffee} with {added(tool): something for stirring the coffee}.'
const MATCH_T28: Record<string, string> = {
    1: '- [coffee1] yes, it is the coffee.',
    2: '- [spoon1] yes, a spoon stirs.\n- [fork1] maybe, a fork could stir.\n- [knife1] no, a knife cuts.',
}

/** Options holding T-28's parse reply and its match replies by key. */
const optionsFor = (replies: Record<string, string> = MATCH_T28, extra: Partial<SuitabilityOptions> = {}): SuitabilityOptions => ({
    upstream: { triageParse: { 'T-28': [PARSE_T28] }, triageGroundingOnParse: { 'T-28': [replies] } }, texts: PLACEHOLDER_SUITS_TEXTS, ...extra,
})

/** A row's calls, planned, or the test fails naming its problems. */
const callsOf = async (cell: string, options: unknown) => {
    const planned = await plannedRow(piece, cell, options, 1)
    if ('problems' in planned) {
        throw new Error(planned.problems.join('; '))
    }
    return planned.calls
}

/** T-28's result on suitability replies by key. */
const resultOf = async (replies: { key: string; answer: string }[], matchReplies: Record<string, string> = MATCH_T28) => {
    const result = await fannedResult(piece, 'T-28', optionsFor(matchReplies), 1, replies)
    if ('problems' in result) {
        throw new Error(result.problems.join('; '))
    }
    return result.value as TriageSuitability
}

const verdict = (handle: string, value: Verdict['verdict']): Verdict => ({ handle, verdict: value, reason: 'r' })

describe('triageSuitability (AGENT.focusedGrounding.planning.md, Slice 2)', () => {
    beforeEach(() => {
        jest.spyOn(console, 'log').mockImplementation(() => {})
        jest.spyOn(console, 'info').mockImplementation(() => {})
    })
    afterEach(() => jest.restoreAllMocks())

    describe('its options', () => {
        it('takes parse\'s replies, the match\'s by key, the part texts, and the arms', () => {
            expect(parseSuitabilityOptions(optionsFor(MATCH_T28, { phrase: 'acts', show: 'whole', scene: 'explicit', others: 'filled' }))).toEqual(
                optionsFor(MATCH_T28, { phrase: 'acts', show: 'whole', scene: 'explicit', others: 'filled' }),
            )
        })

        it.each<[string, unknown]>([
            ['the match\'s replies in the plain form', { ...optionsFor(), upstream: { triageParse: { 'T-28': [PARSE_T28] }, triageGroundingOnParse: { 'T-28': ['- [cup1] yes'] } } }],
            ['no texts', { upstream: optionsFor().upstream }],
            ['texts missing a part', { ...optionsFor(), texts: { parts: { target: 'a', tool: 'b', vessel: 'c' } } }],
            ['an arm it doesn\'t know', { ...optionsFor(), phrase: 'whispered' }],
            ['a show it doesn\'t know', { ...optionsFor(), show: 'some' }],
            ['the match\'s swapped fixtures, which it doesn\'t carry', { ...optionsFor(), fixtures: { 'T-28': 'tavern' } }],
        ])('refuses %s', (_, options) => {
            expect(typeof parseSuitabilityOptions(options)).toBe('string')
        })
    })

    describe('the fan-out: a call per brace with a thing matched', () => {
        it('makes a call for each brace with a "yes" or "maybe", named or added, under the match\'s key, listing those things', async () => {
            expect((await callsOf('T-28', optionsFor())).map(({ key, inputs }) => ({ key, matched: (inputs as { matched: string[] }).matched }))).toEqual([
                { key: '1', matched: ['coffee1'] }, { key: '2', matched: ['spoon1', 'fork1'] },
            ])
        })

        it('makes no call for a brace that matched nothing, and fans in a row with no call at all', async () => {
            const none = { 1: '- [coffee1] no, not this.', 2: '- [knife1] no, a knife cuts.' }
            expect(await callsOf('T-28', optionsFor({ ...MATCH_T28, 2: none[2] }))).toHaveLength(1)
            const planned = await plannedRow(piece, 'T-28', optionsFor(none), 1)
            expect(fannedQuestion(planned)).toBe('(no calls)')
            const result = await resultOf([], none)
            expect(result.plan.steps[0].says).toBe('stir [coffee2] with [something-for-stirring-the-coffee1]')
            expect(result.suitability).toEqual([])
            expect(await gradeFannedRow(piece, 'T-28', optionsFor(none), 1, [])).toMatchObject({ answer: 'right', aspects: { suitsGraded: '0 right, 0 wrong' } })
        })

        it('refuses the row, named as the match\'s, where a brace has no match reply saved or one its contract refuses', async () => {
            expect(await plannedRow(piece, 'T-28', optionsFor({ 1: MATCH_T28[1] }), 1)).toEqual({ problems: ['triageGroundingOnParse has no reply saved for brace 2'] })
            const refused = await plannedRow(piece, 'T-28', optionsFor({ ...MATCH_T28, 2: 'I am not sure.' }), 1)
            expect('problems' in refused && refused.problems[0]).toMatch(/^triageGroundingOnParse refused brace 2: /)
        })

        it('throws, refusing the payload, where the options hold no match replies for the row', async () => {
            await expect(plannedRow(piece, 'T-28', { ...optionsFor(), upstream: { ...optionsFor().upstream, triageGroundingOnParse: {} } }, 1)).rejects.toThrow('no triageGroundingOnParse replies by key for T-28 at repeat 1')
        })

        it('calls under the match\'s keys on every Gs3B row: each brace the match judged with a thing reached', async () => {
            const keys = await Promise.all(GS3B_BATCHES.map(savedBatchBody).flatMap(({ options, read }) => read.map(async ({ cell }) => {
                const matched = await plannedRow(match, cell, options, 1)
                const suited = await plannedRow(piece, cell, gs3bSuitabilityOptions(), 1)
                return { cell, matchKeys: 'problems' in matched ? [] : matched.calls.map(({ key }) => key), suitsKeys: 'problems' in suited ? suited.problems : suited.calls.map(({ key }) => key) }
            })))
            expect(keys).toHaveLength(42)
            keys.forEach(({ matchKeys, suitsKeys }) => expect(suitsKeys.every((key) => matchKeys.includes(key))).toBe(true))
        })
    })

    describe('the render: the part\'s text first, then the matched things\' sub-scene, then the arm', () => {
        it('shows the part text, the sub-scene, and the sentence with only the judged brace braced, by default', async () => {
            const [, tool] = await callsOf('T-28', optionsFor())
            expect(tool.rendered.startsWith('Its part, "tool": The tool text.\n\nScene: ')).toBe(true)
            expect(tool.rendered).toContain('[spoon1]')
            expect(tool.rendered).toContain('[fork1]')
            expect(tool.rendered).not.toContain('[knife1]')
            expect(tool.rendered.endsWith('The command in full: stir the coffee with {something for stirring the coffee}')).toBe(true)
        })

        it('hides the judged brace\'s words, where asked', async () => {
            const [, tool] = await callsOf('T-28', optionsFor(MATCH_T28, { phrase: 'hidden' }))
            expect(tool.rendered.endsWith('The command in full: stir the coffee with {…}')).toBe(true)
        })

        it('writes the acts, one per matched thing, the other braces as their words, or, filled, a brace\'s one match', async () => {
            const [coffee, tool] = await callsOf('T-28', optionsFor(MATCH_T28, { phrase: 'acts' }))
            expect(tool.rendered.endsWith('The acts:\n- stir the coffee with [spoon1]\n- stir the coffee with [fork1]')).toBe(true)
            expect(coffee.rendered.endsWith('The acts:\n- stir [coffee1] with something for stirring the coffee')).toBe(true)
            const [coffeeFilled, toolFilled] = await callsOf('T-28', optionsFor(MATCH_T28, { phrase: 'acts', others: 'filled' }))
            expect(toolFilled.rendered.endsWith('- stir [coffee1] with [spoon1]\n- stir [coffee1] with [fork1]')).toBe(true)
            expect(coffeeFilled.rendered.endsWith('- stir [coffee1] with something for stirring the coffee')).toBe(true)
        })

        it('shows a part text given as records with its examples by the same arm (Slice 3)', async () => {
            const example = { lesson: 'L.', things: ['[peg1] Peg.', '[loaf1] Loaf.'], command: 'drive the peg with {the loaf}', written: ['loaf1'], reply: ['- [loaf1] no, too soft.'] }
            const texts = { parts: { ...PLACEHOLDER_SUITS_TEXTS.parts, tool: { instruction: 'The tool rule.', examples: [example] } } }
            const head = 'Its part, "tool": The tool rule.\n\n<lesson>L.</lesson>\n<example>\nThe things:\n- [peg1] Peg.\n- [loaf1] Loaf.\n\n'
            const tail = '\n\n- [loaf1] no, too soft.\n</example>\n\nScene: '
            const shownBy = async (phrase: SuitabilityOptions['phrase']) => (await callsOf('T-28', { ...optionsFor(MATCH_T28, { phrase }), texts }))[1].rendered
            expect(parseSuitabilityOptions({ ...optionsFor(), texts })).toEqual({ ...optionsFor(), texts })
            expect((await shownBy('acts')).startsWith(`${head}The acts:\n- drive the peg with [loaf1]${tail}`)).toBe(true)
            expect((await shownBy('shown')).startsWith(`${head}The command in full: drive the peg with {the loaf}${tail}`)).toBe(true)
            expect((await shownBy('hidden')).startsWith(`${head}The command in full: drive the peg with {…}${tail}`)).toBe(true)
        })

        it('bounds each example\'s reply between <reply> and </reply> where the texts take the reason-first form (Slice 4, arm A)', async () => {
            const example = { lesson: 'L.', things: ['[loaf1] Loaf.'], command: 'drive the peg with {the loaf}', written: ['loaf1'], reply: ['- [loaf1] too soft to drive a peg.', '  Verdict: no'] }
            const texts = { parts: { ...PLACEHOLDER_SUITS_TEXTS.parts, tool: { instruction: 'The tool rule.', examples: [example] } }, form: 'reasonFirst' as const }
            expect(parseSuitabilityOptions({ ...optionsFor(), texts })).toEqual({ ...optionsFor(), texts })
            const [, tool] = await callsOf('T-28', { ...optionsFor(MATCH_T28, { phrase: 'acts' }), texts })
            expect(tool.rendered).toContain('The acts:\n- drive the peg with [loaf1]\n\n<reply>\n- [loaf1] too soft to drive a peg.\n  Verdict: no\n</reply>\n</example>')
            expect(typeof parseSuitabilityOptions({ ...optionsFor(), texts: { ...texts, form: 'reasonLast' } })).toBe('string')
        })

        it('bounds each example\'s reply between <reply> and </reply> where the texts take the tagged form too (Slice 4, arm B)', async () => {
            const reply = ['<thing>', '<item>loaf1</item>', '<reasoning>too soft to drive a peg.</reasoning>', '<verdict>no</verdict>', '</thing>']
            const example = { lesson: 'L.', things: ['[loaf1] Loaf.'], command: 'drive the peg with {the loaf}', written: ['loaf1'], reply }
            const texts = { parts: { ...PLACEHOLDER_SUITS_TEXTS.parts, tool: { instruction: 'The tool rule.', examples: [example] } }, form: 'thingTags' as const }
            expect(parseSuitabilityOptions({ ...optionsFor(), texts })).toEqual({ ...optionsFor(), texts })
            const [, tool] = await callsOf('T-28', { ...optionsFor(MATCH_T28, { phrase: 'acts' }), texts })
            expect(tool.rendered).toContain(`The acts:\n- drive the peg with [loaf1]\n\n<reply>\n${reply.join('\n')}\n</reply>\n</example>`)
        })

        it.each([
            ['no brace', 'drive the peg with the loaf'],
            ['two braces', 'drive {the peg} with {the loaf}'],
        ])('refuses an example command with %s', (_, command) => {
            const example = { lesson: 'L.', things: ['[loaf1] Loaf.'], command, written: ['loaf1'], reply: ['- [loaf1] no, too soft.'] }
            expect(typeof parseSuitabilityOptions({ ...optionsFor(), texts: { parts: { ...PLACEHOLDER_SUITS_TEXTS.parts, tool: { instruction: 'R', examples: [example] } } } })).toBe('string')
        })

        it('renders every call of a part alike up to the scene, whatever its cell or brace: a prefix that could be cached (FG-2)', async () => {
            const vessels = (await Promise.all(['T-10', 'T-25', 'T-29'].map((cell) => callsOf(cell, gs3bSuitabilityOptions())))).flat()
                .filter(({ rendered }) => rendered.startsWith('Its part, "vessel"'))
            expect(vessels.length).toBeGreaterThan(1)
            expect(new Set(vessels.map(({ rendered }) => rendered.slice(0, rendered.indexOf('Scene:'))))).toEqual(new Set(['Its part, "vessel": The vessel text.\n\n']))
        })
    })

    describe('the contract: one verdict per thing listed', () => {
        const shown = async () => (await callsOf('T-28', optionsFor()))[1]
        const parse = async (reply: string) => {
            const { inputs, rendered } = await shown()
            return triageSuitability.contract.parse(reply, { input: inputs as never, rendered })
        }

        it('reads each thing\'s verdict and reason', async () => {
            expect(await parse('- [spoon1] yes, a spoon stirs.\n- [fork1] maybe, unusual.')).toEqual({ value: [verdict('spoon1', 'yes'), { ...verdict('fork1', 'maybe'), reason: 'unusual' }].map((each, index) => (index === 0 ? { ...each, reason: 'a spoon stirs' } : each)) })
        })

        it.each<[string, string, string]>([
            ['a thing listed and not judged', '- [spoon1] yes, a spoon stirs.', '[fork1] is listed, and not judged'],
            ['a thing judged and not listed', '- [spoon1] yes.\n- [fork1] maybe.\n- [knife1] no.', '[knife1] is judged, and not listed'],
        ])('refuses %s, named', async (_, reply, problem) => {
            expect(await parse(reply)).toEqual({ problems: [problem] })
        })

        it('reads the reasoning and then the verdict, between <reply> and </reply>, where the texts take the reason-first form (Slice 4, arm A)', async () => {
            const texts = { ...PLACEHOLDER_SUITS_TEXTS, form: 'reasonFirst' as const }
            const { inputs, rendered } = (await callsOf('T-28', { ...optionsFor(), texts }))[1]
            const read = (reply: string) => triageSuitability.contract.parse(reply, { input: inputs as never, rendered })
            expect(read('<reply>\n- [spoon1] a spoon stirs.\n  Verdict: yes\n- [fork1] a fork can stir,\n  though seldom.\n  Verdict: maybe\n</reply>')).toEqual({
                value: [{ handle: 'spoon1', verdict: 'yes', reason: 'a spoon stirs.' }, { handle: 'fork1', verdict: 'maybe', reason: 'a fork can stir, though seldom.' }],
            })
            expect(read('<reply>\n- [spoon1] a spoon stirs.\n  Verdict: yes\n</reply>')).toEqual({ problems: ['[fork1] is listed, and not judged'] })
            expect(read('- [spoon1] yes, a spoon stirs.\n- [fork1] maybe, unusual.')).toEqual({ problems: ['[spoon1] has no "Verdict:" line', '[fork1] has no "Verdict:" line'] })
        })

        it('reads the fenced object after the reasoning, where the texts take the fenced form (Slice 4, arm C)', async () => {
            const texts = { ...PLACEHOLDER_SUITS_TEXTS, form: 'fencedJson' as const }
            const { inputs, rendered } = (await callsOf('T-28', { ...optionsFor(), texts }))[1]
            const read = (reply: string) => triageSuitability.contract.parse(reply, { input: inputs as never, rendered })
            expect(read('A spoon stirs; a fork seldom does.\n\n```json\n{ "spoon1": "yes", "fork1": "maybe" }\n```')).toEqual({
                value: [{ handle: 'spoon1', verdict: 'yes', reason: '' }, { handle: 'fork1', verdict: 'maybe', reason: '' }],
            })
            expect(read('```json\n{ "spoon1": "yes" }\n```')).toEqual({ problems: ['[fork1] is listed, and not judged'] })
        })

        it('leaves each example\'s reply unbounded where the texts take the fenced form (Slice 4, arm C)', async () => {
            const reply = ['A loaf is too soft to drive a peg.', '', '```json', '{ "loaf1": "no" }', '```']
            const example = { lesson: 'L.', things: ['[loaf1] Loaf.'], command: 'drive the peg with {the loaf}', written: ['loaf1'], reply }
            const texts = { parts: { ...PLACEHOLDER_SUITS_TEXTS.parts, tool: { instruction: 'The tool rule.', examples: [example] } }, form: 'fencedJson' as const }
            const [, tool] = await callsOf('T-28', { ...optionsFor(MATCH_T28, { phrase: 'acts' }), texts })
            expect(tool.rendered).toContain(`The acts:\n- drive the peg with [loaf1]\n\n${reply.join('\n')}\n</example>`)
        })

        it('reads each thing\'s tags, between <reply> and </reply>, where the texts take the tagged form (Slice 4, arm B)', async () => {
            const texts = { ...PLACEHOLDER_SUITS_TEXTS, form: 'thingTags' as const }
            const { inputs, rendered } = (await callsOf('T-28', { ...optionsFor(), texts }))[1]
            const read = (reply: string) => triageSuitability.contract.parse(reply, { input: inputs as never, rendered })
            const thing = (item: string, reasoning: string, verdict: string) => `<thing>\n<item>${item}</item>\n<reasoning>${reasoning}</reasoning>\n<verdict>${verdict}</verdict>\n</thing>`
            expect(read(`<reply>\n${thing('spoon1', 'a spoon stirs.', 'yes')}\n${thing('fork1', 'a fork can stir,\nthough seldom.', 'maybe')}\n</reply>`)).toEqual({
                value: [{ handle: 'spoon1', verdict: 'yes', reason: 'a spoon stirs.' }, { handle: 'fork1', verdict: 'maybe', reason: 'a fork can stir, though seldom.' }],
            })
            expect(read(`<reply>\n${thing('spoon1', 'a spoon stirs.', 'yes')}\n</reply>`)).toEqual({ problems: ['[fork1] is listed, and not judged'] })
        })
    })

    describe('the fold: each brace\'s match and suitability, by its tag\'s rule (FG-7; the user, 2026-12-09)', () => {
        it('starts from FG-7\'s wording: an added brace folds, a named or class one keeps its match', () => {
            expect(FOLD_BY_TAG).toEqual({ named: 'match', class: 'match', added: 'lower' })
        })

        it.each<[Verdict['verdict'], Verdict['verdict'], Verdict['verdict']]>([
            ['yes', 'yes', 'yes'], ['yes', 'maybe', 'maybe'], ['yes', 'no', 'no'], ['maybe', 'yes', 'maybe'], ['maybe', 'maybe', 'maybe'], ['maybe', 'no', 'no'],
        ])('under "lower", a match %s with suitability %s is %s', (matched, suited, folded) => {
            const entry: NamedEntry = { words: 'w', candidates: ['a1'], improvised: matched === 'maybe', considered: [verdict('a1', matched)] }
            expect(foldEntry(entry, [verdict('a1', suited)], 'lower').considered).toEqual([verdict('a1', folded)])
        })

        it('keeps the entry itself under "match", and rebuilds one under "lower" as the reader would: no "yes" left, the "maybe"s beside something improvised', () => {
            const entry: NamedEntry = { words: 'w', candidates: ['a1', 'b1'], improvised: false, considered: [verdict('a1', 'yes'), verdict('b1', 'maybe'), verdict('c1', 'no')] }
            expect(foldEntry(entry, [verdict('a1', 'no'), verdict('b1', 'yes')], 'match')).toBe(entry)
            expect(foldEntry(entry, [verdict('a1', 'no'), verdict('b1', 'yes')], 'lower')).toEqual({
                words: 'w', candidates: ['b1'], improvised: true, considered: [verdict('a1', 'no'), verdict('b1', 'maybe'), verdict('c1', 'no')],
            })
        })

        it('folds an added brace into the grounding, keeps a named one\'s match, and keeps every suitability verdict', async () => {
            const result = await resultOf([
                { key: '1', answer: '- [coffee1] no, coffee is a drink.' },
                { key: '2', answer: '- [spoon1] no, too small.\n- [fork1] yes, it stirs.' },
            ])
            expect(result.plan.steps[0].says).toBe('stir [coffee1] with [fork1 | something-for-stirring-the-coffee1]')
            expect(result.folded).toEqual(['2 [spoon1] yes to no'])
            expect(result.verdicts.find(({ handle }) => handle === 'coffee1')?.suits).toEqual({ verdict: 'no', reason: 'coffee is a drink' })
            expect(result.suitability.map(({ key, tag, part }) => ({ key, tag, part }))).toEqual([{ key: '1', tag: 'named', part: 'target' }, { key: '2', tag: 'added', part: 'tool' }])
        })

        it('builds the match\'s own grounding where every thing suits, on every Gs3B row the match builds', async () => {
            const rows = GS3B_BATCHES.map(savedBatchBody).flatMap(({ options, read }) => read.map((row) => ({ options, row: row as { cell: string; calls?: { key: string; answer?: string }[] } })))
            const compared = await Promise.all(rows.map(async ({ options, row: { cell, calls = [] } }) => {
                const own = await fannedResult(match, cell, options, 1, calls)
                const planned = await plannedRow(piece, cell, gs3bSuitabilityOptions(), 1)
                if ('problems' in own || 'problems' in planned) {
                    return { cell, skipped: true }
                }
                const replies = planned.calls.map(({ key, inputs }) => ({ key, answer: (inputs as { matched: string[] }).matched.map((handle) => `- [${handle}] yes, it suits.`).join('\n') }))
                const folded = await fannedResult(piece, cell, gs3bSuitabilityOptions(), 1, replies)
                return { cell, same: 'value' in folded && groundingOf((folded.value as TriageSuitability).plan) === groundingOf((own.value as TriageSuitability).plan) }
            }))
            expect(compared.filter((each) => 'same' in each && !each.same)).toEqual([])
            expect(compared.filter((each) => 'same' in each).length).toBeGreaterThan(30)
        })
    })

    describe('the grade: suitability\'s own, against the corpus\'s `suits` (the user, 2026-12-09)', () => {
        const result = (suitability: TriageSuitability['suitability']): TriageSuitability => ({
            plan: { steps: [{ path: 'step1', says: 'stir [coffee1] with [spoon1]' }] } as never, verdicts: [], suitability, folded: [],
        })
        const cell = triageSuitabilityCells['T-28']

        it('is right where every graded verdict is accepted, and wrong, naming each, where one isn\'t', () => {
            expect(gradeSuitability(result([{ key: '2', tag: 'added', part: 'tool', verdicts: [verdict('spoon1', 'yes'), verdict('fork1', 'maybe')] }]), cell)).toMatchObject({
                answer: 'right', aspects: { suitsGraded: '2 right, 0 wrong', suitsWrong: 'none' },
            })
            expect(gradeSuitability(result([{ key: '2', tag: 'added', part: 'tool', verdicts: [verdict('spoon1', 'no'), verdict('fork1', 'maybe')] }]), cell)).toMatchObject({
                answer: 'wrong', aspects: { suitsGraded: '1 right, 1 wrong', suitsWrong: '2 tool [spoon1] no (accepts yes)' },
            })
        })

        it('tallies, ungraded, a thing the row doesn\'t list, a part it has no entry for, and two braces of one part', () => {
            const grade = gradeSuitability(result([
                { key: '1', tag: 'named', part: 'target', verdicts: [verdict('coffee1', 'yes')] },
                { key: '2', tag: 'added', part: 'tool', verdicts: [verdict('box1', 'no')] },
                { key: '3', tag: 'added', part: 'tool', verdicts: [verdict('spoon1', 'yes')] },
            ]), cell)
            expect(grade).toMatchObject({
                answer: 'right',
                aspects: { suitsGraded: '1 right, 0 wrong', suitsUnlisted: '2 tool [box1] no', partNotExpected: '1 target [coffee1] yes', partShared: 'tool' },
            })
        })

        it('grades a row with `suits` against "right", and the folded grounding as an aspect; a row with none is tallied', () => {
            expect(triageSuitabilityCells['T-28']).toMatchObject({ expected: 'right', expectedAspects: { grounding: triageGroundingCells['T-28'].expected } })
            expect(triageSuitabilityCells['T-3'].expected).toBeUndefined()
            expect(gradeSuitability(result([]), cell)).toMatchObject({ aspects: { grounding: groundingOf(result([]).plan) } })
        })
    })

    it('is joined as a grounding piece, read again from its saved replies and its batch\'s options', async () => {
        const row = { cell: 'T-28', repeat: 1, options: optionsFor(), calls: [{ key: '1', answer: '- [coffee1] yes, coffee.' }, { key: '2', answer: '- [spoon1] yes, stirs.\n- [fork1] no, tines.' }] }
        const pairs = await combineTriage([{ cell: 'T-28', repeat: 1, answer: '```json\n{ "kind": "Yes" }\n```' }], [row], 'triageSuitability')
        expect('plan' in pairs[0].grounding && pairs[0].grounding.plan.steps[0].says).toBe('stir [coffee1] with [spoon1]')
    })
})

describe('the corpus\'s expected suitability (approved by the user, 2026-12-09)', () => {
    beforeEach(() => {
        jest.spyOn(console, 'log').mockImplementation(() => {})
        jest.spyOn(console, 'info').mockImplementation(() => {})
    })
    afterEach(() => jest.restoreAllMocks())

    it('names only things in its row\'s scene', async () => {
        const strays = await Promise.all(Object.entries(triageCorpus).map(async ([id, { fixture, suits }]) => {
            const handles = await fixtureHandles(fixture)
            return Object.values(suits ?? {}).flatMap((things) => Object.keys(things ?? {})).filter((handle) => !handles.includes(handle)).map((handle) => `${id}: ${handle}`)
        }))
        expect(strays.flat()).toEqual([])
    })
})
