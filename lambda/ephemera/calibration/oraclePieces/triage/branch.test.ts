import { renderTriage, triageCells } from './triage'
import { gradeTriageBranch, readEnding, renderTriageBranch, spreadKind, triageBranch, triageBranchCells, triageBranchContract, triageBranchReading } from './branch'

const fenced = (object: unknown): string => `\`\`\`json\n${JSON.stringify(object)}\n\`\`\``
const shown = { input: triageCells['T-1'].inputs, rendered: '' }

describe('triage\'s branch alone', () => {
    it('reads the kind, in any case, and the reason on "No" alone', () => {
        expect(triageBranchContract.parse(fenced({ kind: 'yes' }), shown)).toEqual({ value: { kind: 'Yes' } })
        expect(triageBranchContract.parse(fenced({ kind: 'Defer', reason: 'dropped' }), shown)).toEqual({ value: { kind: 'Defer' } })
        expect(triageBranchContract.parse(fenced({ kind: 'No', reason: ' Far too heavy. ' }), shown)).toEqual({ value: { kind: 'No', reason: 'Far too heavy.' } })
    })

    it('refuses a "No" with no reason, an unknown kind, no block, and anything written beside the verdict', () => {
        expect(triageBranchContract.parse(fenced({ kind: 'No' }), shown)).toEqual({ problems: ['"No" has no non-empty string "reason"'] })
        expect(triageBranchContract.parse(fenced({ kind: 'Maybe' }), shown)).toEqual({ problems: ['kind "Maybe" is not one of No, Yes, Defer, Consequences, Capability, Simple, Impossible, Attempt'] })
        expect(triageBranchContract.parse('Yes', shown)).toEqual({ problems: ['no JSON block'] })
        expect(triageBranchContract.parse(fenced({ says: 'lift [table1]', kind: 'Yes' }), shown)).toEqual({ problems: ['has "says", beside "kind", "reason", "outcome" and "outcomes"'] })
    })

    it('reads an outlet as the kind it stands for, in any case, and keeps it beside: "Consequences" as "Yes", "Capability" as "Defer"', () => {
        expect(triageBranchContract.parse(fenced({ reason: 'It may be too heavy.', kind: 'Capability' }), shown)).toEqual({ value: { kind: 'Defer', outlet: 'Capability' } })
        expect(triageBranchContract.parse(fenced({ kind: 'simple' }), shown)).toEqual({ value: { kind: 'Yes', outlet: 'Simple' } })
        expect(triageBranchContract.parse(fenced({ kind: 'Attempt' }), shown)).toEqual({ value: { kind: 'Defer', outlet: 'Attempt' } })
        expect(triageBranchContract.parse(fenced({ reason: ' Far too big. ', kind: 'Impossible' }), shown)).toEqual({ value: { kind: 'No', reason: 'Far too big.', outlet: 'Impossible' } })
        expect(triageBranchContract.parse(fenced({ kind: 'Impossible' }), shown)).toEqual({ problems: ['"No" has no non-empty string "reason"'] })
        expect(triageBranchContract.parse(fenced({ reason: 'The cup slides off.', kind: ' consequences ' }), shown)).toEqual({ value: { kind: 'Yes', outlet: 'Consequences' } })
        expect(triageBranchContract.parse(fenced({ kind: 'Consequences', extra: 1 }), shown)).toEqual({ problems: ['has "extra", beside "kind", "reason", "outcome" and "outcomes"'] })
    })

    it('keeps an outcome beside the verdict, trimmed, and refuses one that is no non-empty string', () => {
        expect(triageBranchContract.parse(fenced({ outcome: ' It might not hold. ', kind: 'Attempt' }), shown)).toEqual({ value: { kind: 'Defer', outlet: 'Attempt', outcome: 'It might not hold.' } })
        expect(triageBranchContract.parse(fenced({ outcome: 'It cannot fit.', kind: 'Impossible', reason: 'Far too big.' }), shown)).toEqual({ value: { kind: 'No', reason: 'Far too big.', outlet: 'Impossible', outcome: 'It cannot fit.' } })
        expect(triageBranchContract.parse(fenced({ outcome: 'It opens.', kind: 'Yes' }), shown)).toEqual({ value: { kind: 'Yes', outcome: 'It opens.' } })
        expect(triageBranchContract.parse(fenced({ outcome: ' ', kind: 'Yes' }), shown)).toEqual({ problems: ['"outcome" is not a non-empty string'] })
        expect(triageBranchContract.parse(fenced({ outcome: 3, kind: 'Yes' }), shown)).toEqual({ problems: ['"outcome" is not a non-empty string'] })
    })

    it('keeps the outcomes beside the verdict, each trimmed, and refuses an empty list or one with an entry that is no non-empty string', () => {
        expect(triageBranchContract.parse(fenced({ outcomes: [' The player swings across. ', 'The vine gives way.'], kind: 'Attempt' }), shown)).toEqual({ value: { kind: 'Defer', outlet: 'Attempt', outcomes: ['The player swings across.', 'The vine gives way.'] } })
        expect(triageBranchContract.parse(fenced({ outcomes: [], kind: 'Simple' }), shown)).toEqual({ problems: ['"outcomes" is not a list of non-empty strings'] })
        expect(triageBranchContract.parse(fenced({ outcomes: ['It opens.', ''], kind: 'Simple' }), shown)).toEqual({ problems: ['"outcomes" is not a list of non-empty strings'] })
        expect(triageBranchContract.parse(fenced({ outcomes: 'It opens.', kind: 'Simple' }), shown)).toEqual({ problems: ['"outcomes" is not a list of non-empty strings'] })
    })

    it('reads an ending in either form, its marks in any case, and nothing else', () => {
        const swings = { ending: 'The player swings across.', done: true, chance: 'a real chance' }
        expect(readEnding('The player swings across (done, a real chance).')).toEqual({ ...swings, ending: 'The player swings across' })
        expect(readEnding(' The player swings across. ( Done , A Stretch ) ')).toEqual({ ...swings, chance: 'a stretch' })
        expect(readEnding('The vine gives way (not done, a real chance)')).toEqual({ ending: 'The vine gives way', done: false, chance: 'a real chance' })
        expect(readEnding({ ending: ' The player swings across. ', done: true, chance: 'A real chance' })).toEqual(swings)
        expect(readEnding('The player swings across (a real chance).')).toBeUndefined()
        expect(readEnding('(done, a real chance)')).toBeUndefined()
        expect(readEnding('The player swings across (done, likely).')).toBeUndefined()
        expect(readEnding({ ending: 'It opens.', done: 'yes', chance: 'a real chance' })).toBeUndefined()
        expect(readEnding({ ending: 'It opens.', done: true, chance: 'a real chance', note: 1 })).toBeUndefined()
    })

    it('reads B16\'s chance words as the side each stands for, with or without "a", and keeps the word as written', () => {
        expect(readEnding('The spoon misses the mug (not done, a natural outcome).')).toEqual({ ending: 'The spoon misses the mug', done: false, chance: 'a real chance', mark: 'a natural outcome' })
        expect(readEnding('The cup is too hot (not done, Contrived outcome)')).toEqual({ ending: 'The cup is too hot', done: false, chance: 'a stretch', mark: 'contrived outcome' })
        expect(readEnding('The spoon misses (not done, could  well happen).')).toEqual({ ending: 'The spoon misses', done: false, chance: 'a real chance', mark: 'could well happen' })
        expect(readEnding({ ending: 'The cup is too hot.', done: false, chance: 'far-fetched' })).toEqual({ ending: 'The cup is too hot.', done: false, chance: 'a stretch', mark: 'far-fetched' })
        expect(readEnding('The spoon misses (not done, plausible outcome).')).toBeUndefined()
    })

    it('reads the kind from the real chances: every one the step done "Yes", some "Defer", none or no real chance "No"', () => {
        const ending = (done: boolean, chance: 'a real chance' | 'a stretch') => ({ ending: 'x', done, chance })
        expect(spreadKind([ending(true, 'a real chance'), ending(true, 'a real chance')])).toBe('Yes')
        expect(spreadKind([ending(true, 'a real chance'), ending(false, 'a stretch')])).toBe('Yes')
        expect(spreadKind([ending(true, 'a real chance'), ending(false, 'a real chance')])).toBe('Defer')
        expect(spreadKind([ending(false, 'a real chance'), ending(true, 'a stretch')])).toBe('No')
        expect(spreadKind([ending(true, 'a stretch')])).toBe('No')
    })

    it('leaves the kind to code where the reply writes none, the real chances standing in as a "No"\'s reason', () => {
        expect(triageBranchContract.parse(fenced({ outcomes: ['The spoon lands in the mug (done, a real chance).', 'The spoon misses (not done, a real chance).'] }), shown)).toEqual({
            value: { kind: 'Defer', endings: [{ ending: 'The spoon lands in the mug', done: true, chance: 'a real chance' }, { ending: 'The spoon misses', done: false, chance: 'a real chance' }] },
        })
        expect(triageBranchContract.parse(fenced({ outcomes: [{ ending: 'The anvil stays as it is.', done: false, chance: 'a real chance' }, { ending: 'It folds.', done: true, chance: 'a stretch' }] }), shown)).toEqual({
            value: { kind: 'No', reason: 'The anvil stays as it is.', endings: [{ ending: 'The anvil stays as it is.', done: false, chance: 'a real chance' }, { ending: 'It folds.', done: true, chance: 'a stretch' }] },
        })
        expect(triageBranchContract.parse(fenced({ outcomes: ['It cannot fit (not done, a stretch).'] }), shown)).toMatchObject({ value: { kind: 'No', reason: 'It cannot fit' } })
    })

    it('refuses a spread with an unmarked ending, mixed forms, an empty list, or anything beside it', () => {
        expect(triageBranchContract.parse(fenced({ outcomes: ['It opens (done, a real chance).', 'It sticks (a stretch).'] }), shown)).toEqual({ problems: ['ending 2 is not a marked string or an { ending, done, chance } object'] })
        expect(triageBranchContract.parse(fenced({ outcomes: ['It opens (done, a real chance).', { ending: 'It sticks.', done: false, chance: 'a stretch' }] }), shown)).toEqual({ problems: ['"outcomes" mixes strings and objects'] })
        expect(triageBranchContract.parse(fenced({ outcomes: [] }), shown)).toEqual({ problems: ['"outcomes" is not a non-empty list'] })
        expect(triageBranchContract.parse(fenced({ outcomes: ['It opens (done, a real chance).'], reason: 'Easy.' }), shown)).toEqual({ problems: ['has "reason", beside "outcomes", with the kind left to code'] })
    })

    it('reads for a person: a cell by its command, a spread as its endings with their marks, a kind with what is beside it', () => {
        expect(triageBranchReading.title?.('T-33')).toBe('toss the spoon into the mug')
        expect(triageBranchReading.reply?.(fenced({ outcomes: ['The spoon misses (not done, a natural outcome).', { ending: 'It lands.', done: true, chance: 'a real chance' }] }))).toEqual(['- The spoon misses: *not done, a natural outcome*', '- It lands: *done, a real chance*'])
        expect(triageBranchReading.reply?.(fenced({ outcomes: ['The spoon misses (not done, a natural outcome).'] }))).toEqual(['- The spoon misses: *not done, a natural outcome*'])
        expect(triageBranchReading.reply?.(fenced({ outcome: 'It opens.', kind: 'Impossible', reason: 'Too big.' }))).toEqual(['- outcome: It opens.', '- **kind:** Impossible', '- reason: Too big.'])
        expect(triageBranchReading.reply?.('no block')).toBeUndefined()
    })

    it('grades the kind as code reads it, with the kind as written beside it, or the form problems', () => {
        expect(gradeTriageBranch(fenced({ kind: 'Defer' }), triageBranchCells['T-9'], '')).toEqual({ answer: 'Defer', aspects: { said: 'Defer' } })
        expect(gradeTriageBranch(fenced({ kind: 'Consequences' }), triageBranchCells['T-16'], '')).toEqual({ answer: 'Yes', aspects: { said: 'Consequences' } })
        expect(gradeTriageBranch(fenced({ kind: 'No' }), triageBranchCells['T-9'], '')).toEqual({ malformed: '"No" has no non-empty string "reason"' })
    })

    it('takes triage\'s cells and inputs, and no aspect, since the guard\'s kind and the grounding are the combination\'s', () => {
        expect(Object.keys(triageBranchCells)).toEqual(Object.keys(triageCells))
        expect(Object.values(triageBranchCells).filter((cell) => 'expectedAspects' in cell)).toEqual([])
        expect(Object.entries(triageBranchCells).map(([id, { inputs }]) => [id, inputs])).toEqual(Object.entries(triageCells).map(([id, { inputs }]) => [id, inputs]))
    })

    it('expects the branch alone: as shown, but "Yes" where the "Defer" is the guard\'s (what the scene lacks, which thing is meant, or a securing) or reach\'s (something beyond the aim), and either where the guard defers on every grounding', () => {
        const differs = Object.keys(triageCells).filter((id) => triageBranchCells[id].expected !== triageCells[id].expected)
        expect(differs).toEqual(['T-9', 'T-10', 'T-11', 'T-12', 'T-13', 'T-14', 'T-16', 'T-22', 'T-24', 'T-25', 'T-26', 'T-27', 'T-29', 'T-30', 'T-31', 'T-36', 'T-37', 'T-38', 'T-39', 'T-41', 'T-42'])
        const either = ['T-22', 'T-27', 'T-41', 'T-42']
        expect(differs.map((id) => [triageCells[id].expected, triageBranchCells[id].expected])).toEqual(differs.map((id) => ['Defer', either.includes(id) ? ['Yes', 'Defer'] : 'Yes']))
    })

    describe('its wording', () => {
        beforeEach(() => {
            jest.spyOn(console, 'log').mockImplementation(() => {})
            jest.spyOn(console, 'info').mockImplementation(() => {})
        })
        afterEach(() => jest.restoreAllMocks())

        it('takes no options, or a scene arm of its own wording', () => {
            expect(triageBranch.parseOptions(undefined)).toEqual({ scene: 'conditions' })
            expect(triageBranch.parseOptions({ scene: 'actsEnabled' })).toEqual({ scene: 'actsEnabled' })
            expect(triageBranch.parseOptions({ scene: 'consequencesSuppressed' })).toEqual({ scene: 'consequencesSuppressed' })
            expect(triageBranch.parseOptions({ scene: 'plainCarry' })).toEqual({ scene: 'plainCarry' })
            expect(triageBranch.parseOptions({ scene: 'relationsOnly' })).toEqual({ scene: 'relationsOnly' })
            expect(triageBranch.parseOptions({ scene: 'judge' })).toBe("triageBranch's options must be { scene?: 'conditions' | 'actsEnabled' | 'consequencesSuppressed' | 'plainCarry' | 'relationsOnly' }")
            expect(triageBranch.parseOptions({ scene: 'actsEnabled', more: 1 })).toBe("triageBranch's options must be { scene?: 'conditions' | 'actsEnabled' | 'consequencesSuppressed' | 'plainCarry' | 'relationsOnly' }")
        })

        it('under plainCarry states each carry as the fact alone, with no exception, and keeps a securing\'s "however"', async () => {
            const text = await renderTriageBranch(triageBranchCells['T-3'], { scene: 'plainCarry' })
            expect(text).toContain('When [saucer1] moves, what is on it moves with it. In everything')
            expect(text).toContain('[table1] takes [teapot1] with it, however [table1] is moved.')
            expect(text).not.toMatch(/unless the motion/)
        })

        it('under relationsOnly states what is on or in each thing and a securing\'s take, and no carry sentence', async () => {
            const text = await renderTriageBranch(triageBranchCells['T-3'], { scene: 'relationsOnly' })
            expect(text).toContain('[saucer1] Saucer is on [table1]. On it is [cup1]. In everything')
            expect(text).toContain('[table1] takes [teapot1] with it, however [table1] is moved.')
            expect(text).not.toMatch(/moves with it/)
        })

        it('renders as triage by default, and under actsEnabled states what each securing lets things do, and nothing it forbids', async () => {
            const cell = triageBranchCells['T-12']
            expect(await renderTriageBranch(cell, { scene: 'conditions' })).toBe(await renderTriage(cell))
            const carried = await renderTriageBranch(cell, { scene: 'actsEnabled' })
            expect(carried).toContain('[table1] is chained to [wall1]. When [wall1] moves, [table1] goes with it.')
            expect(carried).toContain('[teapot1] is glued to [table1], so it goes wherever [table1] goes, even when [table1] is tipped.')
            expect(carried).not.toMatch(/violation|as usual|\(rule /)
        })

        it('under consequencesSuppressed states each securing on its taker\'s line, as what moving the taker does, with no fact word', async () => {
            const taken = await renderTriageBranch(triageBranchCells['T-12'], { scene: 'consequencesSuppressed' })
            expect(taken).toContain('[wall1] takes [table1] with it, however [wall1] is moved.')
            expect(taken).toContain('[table1] takes [teapot1] with it, however [table1] is moved.')
            expect(taken).not.toMatch(/glued|chained|bolted|wired|tied|violation|\(rule /)
        })
    })
})
