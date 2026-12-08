import type { PieceCall } from '../../pieceProbe/runPieceProbe'
import { triageCells } from './triage'
import { combinedSummary, combinedText, combineTriage, latestCalls, ownDefer } from './combine'

const fenced = (object: unknown): string => `\`\`\`json\n${JSON.stringify(object)}\n\`\`\``
const call = (cell: string, object: unknown, repeat = 1): PieceCall => ({ cell, repeat, answer: fenced(object) })
const timed = (piece: PieceCall, latencyMs: number): PieceCall => ({ ...piece, cost: { ms: latencyMs + 300, latencyMs } })
const affects = (cell: string, classes: Record<string, string>, repeat = 1): PieceCall => call(cell, { affects: classes }, repeat)

describe('the split, graded from two batches', () => {
    beforeEach(() => {
        jest.spyOn(console, 'log').mockImplementation(() => {})
        jest.spyOn(console, 'info').mockImplementation(() => {})
    })
    afterEach(() => jest.restoreAllMocks())

    it('counts as the branch\'s own defers the rows whose branch alone is "Defer": what the act rests on, since what it sets off is reach\'s', () => {
        expect(Object.keys(triageCells).filter(ownDefer)).toEqual(['T-20', 'T-33', 'T-34', 'T-35'])
    })

    it('runs the guard on the branch\'s kind and the grounding\'s plan, the grounding call\'s own kind set aside', async () => {
        const pairs = await combineTriage(
            [call('T-9', { kind: 'Yes' }), call('T-1', { kind: 'Yes' }), call('T-5', { kind: 'No', reason: 'Far too big.' }), call('T-2', { kind: 'Defer' })],
            [
                call('T-9', { says: 'pick up [teapot1]', kind: 'Yes' }),
                call('T-1', { says: 'pick up [cup1]', kind: 'Yes' }),
                call('T-5', { says: 'put [table1] in [cup1]', kind: 'Yes' }),
                call('T-2', { says: 'pick up [table1]', kind: 'Yes' }),
            ],
        )
        expect(pairs.map(({ cell, after }) => [cell, after])).toEqual([['T-9', 'Defer'], ['T-1', 'Yes'], ['T-5', 'No'], ['T-2', 'Defer']])
        expect(combinedSummary(pairs)).toMatchObject({
            pairs: 4,
            rightAlone: { n: 3, of: 4, cells: ['T-9', 'T-1', 'T-5'] },
            rightAsShown: { n: 2, of: 4, cells: ['T-1', 'T-5'] },
            rightAfterGuard: { n: 3, of: 4, cells: ['T-9', 'T-1', 'T-5'] },
            wrongYesAfterGuard: { n: 0 },
            wrongNo: { n: 0 },
            needlessDefers: { n: 1, of: 4, cells: ['T-2'] },
            ownDefers: { n: 0, of: 0 },
            groundingRight: { n: 4, of: 4 },
            disagreements: { n: 2, of: 4, cells: ['T-5', 'T-2'] },
        })
        expect(combinedText(pairs).split('\n')[0]).toBe('T-9, repeat 1 [Defer, alone Yes]: branch Yes; grounding teapot1 (its own kind Yes); after the guard Defer')
    })

    it('reads a fanned grounding-on-parse row again from its saved replies and its batch\'s options, never from what its run built', async () => {
        const options = { upstream: { triageParse: { 'T-28': ['Mentions: stir {named(target): the coffee}.\nIn full: stir {named(target): the coffee} with {added(tool): something for stirring the coffee}.'] } } }
        const row = {
            cell: 'T-28', repeat: 1, options,
            calls: [{ key: '1', answer: '- [coffee1] yes, it is the coffee.\n  Suits: yes.' }, { key: '2', answer: '- [spoon1] yes, a spoon stirs.\n  Suits: yes.' }],
        }
        const pairs = await combineTriage([call('T-28', { kind: 'Yes' })], [row], 'triageGroundingOnParse')
        expect(pairs[0].after).toBe('Yes')
        expect(combinedSummary(pairs)).toMatchObject({ groundingRight: { n: 1, of: 1, cells: ['T-28'] } })
        expect('plan' in pairs[0].grounding && pairs[0].grounding.plan.steps[0].says).toBe('stir [coffee1] with [spoon1]')
        const lost = await combineTriage([call('T-28', { kind: 'Yes' })], [{ ...row, calls: row.calls.slice(0, 1) }], 'triageGroundingOnParse')
        expect(lost[0].grounding).toEqual({ problems: ['2: no reply saved for this call'] })
    })

    it('reads a grounding-alone batch by its own contract and render: no kind of its own, so no disagreement, and the guard on its plan', async () => {
        const pairs = await combineTriage(
            [call('T-9', { kind: 'Yes' }), call('T-28', { kind: 'Yes' })],
            [call('T-9', { matched: ['[teapot1]'], says: 'pick up [teapot1]' }), call('T-28', { says: 'stir [coffee1] in [mug1] with [spoon1]' })],
            'triageGrounding',
        )
        expect(pairs.map(({ cell, after }) => [cell, after])).toEqual([['T-9', 'Defer'], ['T-28', 'Yes']])
        expect(combinedSummary(pairs)).toMatchObject({ groundingRefused: { n: 0 }, groundingRight: { n: 1, of: 2, cells: ['T-9'] }, disagreements: { n: 0, of: 0 } })
        expect(combinedText(pairs).split('\n')[1]).toBe('T-28, repeat 1 [Yes]: branch Yes; grounding coffee1, mug1, spoon1; after the guard Yes')
        const asTriage = await combineTriage([call('T-9', { kind: 'Yes' })], [call('T-9', { says: 'pick up [teapot1]' })], 'triageGrounding')
        expect(asTriage[0].grounding).not.toHaveProperty('problems')
        const verdictLeaked = await combineTriage([call('T-9', { kind: 'Yes' })], [call('T-9', { says: 'pick up [teapot1]', kind: 'Yes' })], 'triageGrounding')
        expect(verdictLeaked[0].grounding).toEqual({ problems: [expect.stringContaining('"kind"')] })
    })

    it('grades the branch alone where it differs from the branch as shown, either kind where the row accepts both, and prints both', async () => {
        const pairs = await combineTriage([call('T-14', { kind: 'Yes' }), call('T-27', { kind: 'Defer' })], [
            call('T-14', { improvise: [{ handle: '[cloth1]', gloss: 'a cloth' }], says: 'wipe [table1] with [cloth1]', kind: 'Defer' }),
            call('T-27', { says: 'cut [rope1]', kind: 'Defer' }),
        ])
        expect(pairs.map(({ cell, after }) => [cell, after])).toEqual([['T-14', 'Defer'], ['T-27', 'Defer']])
        expect(combinedSummary(pairs)).toMatchObject({
            rightAlone: { n: 2, cells: ['T-14', 'T-27'] }, rightAsShown: { n: 1, cells: ['T-27'] }, rightAfterGuard: { n: 2 }, needlessDefers: { n: 0, of: 1 },
        })
        expect(combinedText(pairs).split('\n')[0]).toBe('T-14, repeat 1 [Defer, alone Yes]: branch Yes; grounding table1, improvised (its own kind Defer); after the guard Defer')
        expect(combinedText(pairs).split('\n')[1]).toMatch(/^T-27, repeat 1 \[Defer, alone Yes or Defer\]: branch Defer;/)
    })

    it('joins an outlet as the kind it stands for, and prints it as written', async () => {
        const pairs = await combineTriage([call('T-16', { kind: 'Consequences' }), call('T-9', { kind: 'Consequences' })], [
            call('T-16', { says: 'tip [table1]', kind: 'Defer' }),
            call('T-9', { says: 'pick up [teapot1]', kind: 'Yes' }),
        ])
        expect(pairs.map(({ cell, after }) => [cell, after])).toEqual([['T-16', 'Yes'], ['T-9', 'Defer']])
        expect(combinedSummary(pairs)).toMatchObject({ rightAlone: { n: 2 } })
        expect(combinedText(pairs).split('\n')[0]).toBe('T-16, repeat 1 [Defer, alone Yes]: branch Consequences (read as Yes); grounding table1 (its own kind Defer); after the guard Yes')
    })

    it('joins on the kind alone, an outcome or outcomes set aside, and prints them after it', async () => {
        const pairs = await combineTriage([call('T-1', { outcome: 'The cup comes up in hand.', kind: 'Simple' })], [call('T-1', { says: 'pick up [cup1]', kind: 'Yes' })])
        expect(pairs.map(({ after }) => after)).toEqual(['Yes'])
        expect(combinedText(pairs)).toBe('T-1, repeat 1 [Yes]: branch Simple (read as Yes) (outcome: The cup comes up in hand.); grounding cup1 (its own kind Yes); after the guard Yes')
        const spread = await combineTriage([call('T-1', { outcomes: ['The player has the cup.', 'The cup slips.'], kind: 'Attempt' })], [call('T-1', { says: 'pick up [cup1]', kind: 'Yes' })])
        expect(combinedText(spread)).toBe('T-1, repeat 1 [Yes]: branch Attempt (read as Defer) (outcomes: The player has the cup. / The cup slips.); grounding cup1 (its own kind Yes); after the guard Defer')
    })

    it('joins a spread\'s kind as code read it, and prints its endings with their marks in place of a "No"\'s reason', async () => {
        const pairs = await combineTriage([call('T-5', { outcomes: [{ ending: 'The table does not fit.', done: false, chance: 'a real chance' }] })], [call('T-5', { says: 'put [table1] in [cup1]', kind: 'Yes' })])
        expect(pairs.map(({ after }) => after)).toEqual(['No'])
        expect(combinedText(pairs)).toBe('T-5, repeat 1 [No]: branch No (endings: The table does not fit. [not done, a real chance]); grounding cup1, table1 (its own kind Yes); after the guard No')
    })

    it('pairs by cell and repeat, and gives a pair with no grounding, or a refused side, no kind after the guard', async () => {
        const pairs = await combineTriage([call('T-1', { kind: 'Yes' }, 2), call('T-2', { kind: 'Sure' })], [call('T-1', { says: 'pick up [cup1]', kind: 'Yes' }), call('T-2', { says: 'pick up [table1]', kind: 'Yes' })])
        expect(pairs.map(({ after }) => after)).toEqual([undefined, undefined])
        expect(pairs[0].grounding).toEqual({ problems: ['no grounding call of this cell and repeat'] })
        expect(combinedSummary(pairs)).toMatchObject({ branchRefused: { n: 1, cells: ['T-2'] }, groundingRefused: { n: 1, cells: ['T-1'] } })
    })

    describe('with reach given, the join of the three', () => {
        const branches = [call('T-1', { kind: 'Yes' }), call('T-16', { kind: 'Yes' }), call('T-9', { kind: 'Yes' }), call('T-5', { kind: 'No', reason: 'Far too big.' })]
        const groundings = [
            call('T-1', { says: 'pick up [cup1]', kind: 'Yes' }),
            call('T-16', { says: 'tip [table1]', kind: 'Yes' }),
            call('T-9', { says: 'pick up [teapot1]', kind: 'Yes' }),
            call('T-5', { says: 'put [table1] in [cup1]', kind: 'Yes' }),
        ]

        it('gives each pair its route, with every rule that applied, and a missing reach no matter where an earlier rule settles it', async () => {
            const pairs = await combineTriage(branches, groundings, 'triage', { calls: [
                affects('T-1', { '[cup1]': 'inherent' }),
                affects('T-16', { '[table1]': 'inherent', '[teapot1]': 'additional' }),
                affects('T-9', { '[teapot1]': 'inherent', '[table1]': 'additional' }),
            ] })
            expect(pairs.map(({ cell, joined }) => [cell, joined])).toEqual([
                ['T-1', { kind: 'Yes', rules: [], missing: [] }],
                ['T-16', { kind: 'Consequences', rules: ['reach'], missing: [] }],
                ['T-9', { kind: 'Defer', rules: ['securing', 'reach'], missing: [] }],
                ['T-5', { kind: 'No', rules: ['branch'], missing: ['reach'] }],
            ])
            expect(pairs[3].reach).toEqual({ problems: ['no reach call of this cell and repeat'] })
            expect(combinedSummary(pairs).route).toMatchObject({
                right: { n: 4, of: 4 }, wrongYes: { n: 0 }, consequencesAsYes: { n: 0, of: 1 }, noRoute: { n: 0 }, wrongRoutes: [],
            })
            expect(combinedText(pairs).split('\n')[1]).toBe(
                'T-16, repeat 1 [Defer, alone Yes, route Consequences]: branch Yes; grounding table1 (its own kind Yes); after the guard Yes; reach may (affects: table1, teapot1); route Consequences [reach]',
            )
            expect(combinedText(pairs).split('\n')[3]).toMatch(/; reach refused \(no reach call of this cell and repeat\); route No \[branch\]$/)
        })

        it('counts a wrong route by kind, and lists it with its rules and each arm\'s own grade', async () => {
            const pairs = await combineTriage(
                [call('T-1', { kind: 'Defer' }), call('T-16', { kind: 'Yes' }), call('T-2', { kind: 'Yes' }), call('T-28', { kind: 'Yes' })],
                [
                    call('T-1', { says: 'pick up [cup1]', kind: 'Yes' }),
                    call('T-16', { says: 'tip [table1]', kind: 'Yes' }),
                    call('T-2', { says: 'pick up [table1]', kind: 'Yes' }),
                    call('T-28', { says: 'stir [coffee1] in [mug1] with [spoon1]', kind: 'Yes' }),
                ],
                'triage',
                { calls: [
                    affects('T-1', { '[cup1]': 'inherent' }),
                    affects('T-16', { '[table1]': 'inherent' }),
                    affects('T-2', { '[table1]': 'inherent', '[cup1]': 'additional' }),
                    { cell: 'T-28', repeat: 1, answer: fenced({ affects: { '[nothing9]': 'inherent' } }) },
                ] },
            )
            const { route } = combinedSummary(pairs)
            expect(route).toMatchObject({
                right: { n: 0, of: 4 },
                wrongYes: { n: 1, cells: ['T-16'] },
                consequencesAsYes: { n: 1, of: 1, cells: ['T-16'] },
                needlessDefer: { n: 1, cells: ['T-1'] },
                needlessConsequences: { n: 1, of: 3, cells: ['T-2'] },
                noRoute: { n: 1, cells: ['T-28'] },
            })
            expect(route?.wrongRoutes).toEqual([
                { cell: 'T-1', repeat: 1, route: 'Yes', kind: 'Defer', rules: ['branch'], missing: [], branchRight: false, groundingRight: true, reachRight: true },
                { cell: 'T-16', repeat: 1, route: 'Consequences', kind: 'Yes', rules: [], missing: [], branchRight: true, groundingRight: true, reachRight: false },
                { cell: 'T-2', repeat: 1, route: 'Yes', kind: 'Consequences', rules: ['reach'], missing: [], branchRight: true, groundingRight: true, reachRight: false },
                { cell: 'T-28', repeat: 1, route: 'Yes', rules: [], missing: ['reach'], branchRight: true, groundingRight: false, reachRight: false },
            ])
            expect(combinedText(pairs).split('\n')[3]).toMatch(/; reach refused \(.*nothing9.*\); route - \(missing reach\)$/)
        })

        it('reads reach on the render its batch ran on', async () => {
            const pairs = await combineTriage([call('T-16', { kind: 'Yes' })], [call('T-16', { says: 'tip [table1]', kind: 'Yes' })], 'triage', {
                calls: [affects('T-16', { '[table1]': 'inherent', '[cup1]': 'additional' })], options: { scene: 'withoutCarry' },
            })
            expect(pairs[0].reach).toEqual({ answer: 'may', affects: 'cup1, table1' })
            expect(pairs[0].joined?.kind).toBe('Consequences')
        })

        it('gives each arm\'s latency, and each cell\'s slowest call where all three have one', async () => {
            const pairs = await combineTriage(
                [timed(call('T-1', { kind: 'Yes' }), 400), timed(call('T-9', { kind: 'Yes' }), 500), timed(call('T-5', { kind: 'No', reason: 'Too big.' }), 600)],
                [timed(call('T-1', { says: 'pick up [cup1]', kind: 'Yes' }), 700), timed(call('T-9', { says: 'pick up [teapot1]', kind: 'Yes' }), 300), timed(call('T-5', { says: 'put [table1] in [cup1]', kind: 'Yes' }), 200)],
                'triage',
                { calls: [timed(affects('T-1', { '[cup1]': 'inherent' }), 900), timed(affects('T-9', { '[teapot1]': 'inherent' }), 800)] },
            )
            expect(pairs[0].latencyMs).toEqual({ branch: 400, grounding: 700, reach: 900 })
            expect(combinedSummary(pairs).route?.latency).toEqual({
                branch: { n: 3, median: 500, max: 600 },
                grounding: { n: 3, median: 300, max: 700 },
                reach: { n: 2, median: 800, max: 900 },
                slowest: { n: 2, median: 800, max: 900 },
            })
        })

        it('leaves the pairs, the counts and the lines as they were without reach', async () => {
            const pairs = await combineTriage(branches, groundings)
            expect(pairs.every((pair) => !('reach' in pair) && !('joined' in pair) && !('latencyMs' in pair))).toBe(true)
            expect(combinedSummary(pairs)).not.toHaveProperty('route')
            expect(combinedText(pairs).split('\n')[1]).toBe('T-16, repeat 1 [Defer, alone Yes]: branch Yes; grounding table1 (its own kind Yes); after the guard Yes')
        })
    })

    it('keeps a later batch\'s call of a cell and repeat over an earlier one\'s, and names what it superseded', () => {
        const stale = call('T-3', { says: 'slide [saucer1]' })
        const fresh = call('T-3', { says: 'slide [saucer1] across [table1]' })
        const other = call('T-1', { says: 'pick up [cup1]' })
        const again = call('T-3', { says: 'slide [saucer1]' }, 2)
        expect(latestCalls([[stale, other, again], [fresh]])).toEqual({ calls: [fresh, other, again], superseded: [stale] })
        expect(latestCalls([[other], [again]])).toEqual({ calls: [other, again], superseded: [] })
    })
})
