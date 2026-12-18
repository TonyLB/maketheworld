import { replyJsonObject } from '../../llm/stageContract'
import { planOf, planSteps, type MergeOptions } from '../../dataSource/actions/actionPlan/actionPlan'
import { mergeStepRecord } from '../../dataSource/actions/actionPlan/stepRecord'
import type { ProbeInvoke } from '../sceneReasoning/runSceneReasoningProbe'
import { gradeFannedRow, type AnyFannedPiece } from './fannedPiece'
import { handlePieceProbe } from './handlePieceProbe'
import { joinParts, registerFamily, registerPiece, type PieceView, type RegistryEntry } from './oraclePiece'

/** The test pieces' view: no plan, and no scene, since they render a word. */
const TEST_VIEW: PieceView = { plan: { reads: {} }, scene: { shows: 'none', securing: 'known' } }

/** A toy piece: a cell's inputs are a word, rendered as a line; an empty word is answered `no` by code. */
const TOY = registerPiece<{ word: string }, { shout: boolean }>({
    name: 'toy',
    view: TEST_VIEW,
    answers: ['yes', 'no'],
    cells: {
        A: { inputs: { word: 'apple' }, expected: 'yes', source: 'hand-written' },
        B: { inputs: { word: 'brick' }, expected: 'no', source: 'hand-written' },
        E: { inputs: { word: '' }, expected: 'no', source: 'hand-written', note: 'empty' },
        X: { inputs: { word: 'throw' }, expected: 'yes', source: 'hand-written' },
    },
    parseOptions: (value) => {
        if (value === undefined) {
            return { shout: false }
        }
        return typeof value === 'object' && value !== null && typeof (value as { shout?: unknown }).shout === 'boolean'
            ? { shout: (value as { shout: boolean }).shout }
            : 'options must be { shout: boolean }'
    },
    render: async ({ inputs: { word } }, { shout }) => {
        if (word === 'throw') {
            throw new Error('no such word')
        }
        return `Word: ${shout ? word.toUpperCase() : word}`
    },
    byCode: ({ inputs: { word } }) => (word === '' ? 'no' : undefined),
})
/** A toy read piece: a reply passes when it ends in a fenced json block holding a non-empty string `line`. */
const TOY_READ = registerPiece<{ word: string }, undefined>({
    kind: 'read',
    name: 'toyRead',
    view: TEST_VIEW,
    cells: {
        A: { inputs: { word: 'apple' }, lookFor: 'mentions fruit', source: 'hand-written' },
        B: { inputs: { word: 'brick' }, lookFor: 'mentions building', source: 'hand-written' },
    },
    check: (reply, { inputs: { word } }) => {
        const match = reply.trim().match(/```json\n([\s\S]*)\n```$/)
        if (match === null) {
            return ['no json block']
        }
        try {
            const { line } = JSON.parse(match[1])
            return typeof line === 'string' && line.length > 0 ? [] : [`no line for ${word}`]
        } catch {
            return ['the json block does not parse']
        }
    },
    parseOptions: () => undefined,
    render: async ({ inputs: { word } }) => `Word: ${word}`,
})
/** A toy family: a first stage taking `{ loud?: boolean }`, and a second taking `{ from: 'a' | 'b' }`, with no default. */
const FIRST = registerPiece<{ word: string }, { loud: boolean }>({
    kind: 'read',
    name: 'toyFamily first',
    view: TEST_VIEW,
    cells: { A: { inputs: { word: 'apple' }, lookFor: 'the first stage', source: 'hand-written' } },
    check: (reply) => (reply.startsWith('first') ? [] : ['not the first stage\'s reply']),
    parseOptions: (value) => {
        const { loud = false, ...rest } = (value ?? {}) as Record<string, unknown>
        return Object.keys(rest).length === 0 && typeof loud === 'boolean' ? { loud } : 'options must be { loud?: boolean }'
    },
    render: async ({ inputs: { word } }, { loud }) => `First: ${loud ? word.toUpperCase() : word}`,
})
const SECOND = registerPiece<{ word: string }, { from: string }>({
    kind: 'read',
    name: 'toyFamily second',
    view: TEST_VIEW,
    cells: {
        A: { inputs: { word: 'apple' }, lookFor: 'the second stage', source: 'hand-written' },
        B: { inputs: { word: 'brick' }, lookFor: 'the second stage', source: 'hand-written' },
    },
    check: (reply, _cell, _rendered, { from }) => (reply.startsWith('second') ? (reply.endsWith(from) ? [] : [`not from ${from}`]) : ['not the second stage\'s reply']),
    parseOptions: (value) => {
        const { from, ...rest } = (value ?? {}) as Record<string, unknown>
        return Object.keys(rest).length === 0 && (from === 'a' || from === 'b') ? { from } : "options must be { from: 'a' | 'b' }"
    },
    render: async ({ inputs: { word } }, { from }) => `Second (${from}): ${word}`,
})
/** An answered third stage, graded by its own `grade`, which reads the rendered text and the payload's options: `{ word }`, the answer that counts as yes. */
const THIRD = registerPiece<{ word: string }, { word: string }>({
    name: 'toyFamily third',
    view: TEST_VIEW,
    answers: ['yes', 'no'],
    cells: {
        A: { inputs: { word: 'apple' }, expected: 'yes', source: 'hand-written' },
        B: { inputs: { word: 'brick' }, expected: 'no', source: 'hand-written' },
    },
    grade: (reply, { inputs }, rendered, { word }) => (reply.trim() === '' ? { malformed: 'empty' } : { answer: reply.includes(word) && inputs.word === 'apple' && rendered === 'Third: apple' ? 'yes' : 'no' }),
    parseOptions: (value) => {
        const { word, ...rest } = (value ?? {}) as Record<string, unknown>
        return Object.keys(rest).length === 0 && typeof word === 'string' ? { word } : 'options must be { word: string }'
    },
    render: async ({ inputs: { word } }) => `Third: ${word}`,
})
const pieces: Record<string, RegistryEntry> = { toy: TOY, toyRead: TOY_READ, toyFamily: registerFamily('toyFamily', { first: FIRST, second: SECOND, third: THIRD }) }
const INSTRUCTIONS = 'Is the word edible?\nAnswer: yes or Answer: no'

const invokeReplying = (reply: (prompt: string) => string) => jest.fn<ReturnType<ProbeInvoke>, Parameters<ProbeInvoke>>(async ({ messages }) => ({
    success: true as const, body: reply(messages[0].content?.[0]?.text ?? ''),
}))
const promptOf = (invoke: ReturnType<typeof invokeReplying>, call: number): string => invoke.mock.calls[call][0].messages[0].content?.[0]?.text ?? ''
const body = (response: { body: string }) => JSON.parse(response.body)

describe('handlePieceProbe', () => {
    it('grades an answer right against any of a cell\'s accepted answers, where it lists them', async () => {
        const listed = registerPiece<{ word: string }, undefined, readonly string[]>({
            name: 'listed',
            view: TEST_VIEW,
            answers: [],
            cells: { A: { inputs: { word: 'apple' }, expected: ['red', 'green'], source: 'hand-written' } },
            grade: (reply) => ({ answer: reply.trim() }),
            parseOptions: (value) => (value === undefined ? undefined : 'no options'),
            render: async ({ inputs: { word } }) => `Word: ${word}`,
        })
        const replies = ['red', 'green', 'blue']
        let next = 0
        const invoke = invokeReplying(() => replies[next++])
        const result = body(await handlePieceProbe({ type: 'PieceProbe', piece: 'listed', cells: ['A'], instructions: INSTRUCTIONS, repeats: 3 }, { invoke, pieces: { listed } }))
        expect(result.cells[0]).toMatchObject({ cell: 'A', expected: ['red', 'green'], right: 2, wrong: 1, answers: { red: 1, green: 1, blue: 1 } })
        expect(result.summary).toMatchObject({ calls: 3, right: 2, wrong: 1, ungraded: 0 })
    })

    it('renders each called cell after the instructions, and tallies right, wrong and malformed against its expected answer', async () => {
        const replies = ['Answer: yes', 'Answer: no', 'It is.']
        let next = 0
        const invoke = invokeReplying((prompt) => (prompt.endsWith('apple') ? replies[next++] : 'Answer: no'))
        const response = await handlePieceProbe({ type: 'PieceProbe', piece: 'toy', cells: ['A', 'B'], instructions: INSTRUCTIONS, repeats: 3 }, { invoke, pieces })
        expect(response.statusCode).toBe(200)
        expect(invoke).toHaveBeenCalledTimes(6)
        expect([0, 1, 2, 3, 4, 5].map((call) => promptOf(invoke, call)).sort()).toEqual([
            ...Array(3).fill(`${INSTRUCTIONS}\n\nWord: apple`), ...Array(3).fill(`${INSTRUCTIONS}\n\nWord: brick`),
        ])
        const result = body(response)
        expect(result.cells.map(({ inputs, ...tally }: { inputs: unknown }) => tally)).toEqual([
            { cell: 'A', expected: 'yes', n: 3, right: 1, wrong: 1, malformed: 1, errors: 0, answers: { yes: 1, no: 1 } },
            { cell: 'B', expected: 'no', n: 3, right: 3, wrong: 0, malformed: 0, errors: 0, answers: { no: 3 } },
        ])
        expect(result.summary).toEqual({ calls: 6, right: 4, wrong: 1, malformed: 1, errors: 0, byCode: 0, ungraded: 0 })
        expect(result.read.find(({ answer }: { answer: string }) => answer === 'It is.').grade).toEqual({ malformed: 'no Answer line' })
        expect(result.instructions).toEqual({ hash: expect.stringMatching(/^[0-9a-f]{8}$/), chars: INSTRUCTIONS.length })
    })

    it('makes no call for a cell code answers, and reports it as such', async () => {
        const invoke = invokeReplying(() => 'Answer: no')
        const result = body(await handlePieceProbe({ type: 'PieceProbe', piece: 'toy', cells: ['E'], instructions: INSTRUCTIONS, repeats: 3 }, { invoke, pieces }))
        expect(invoke).not.toHaveBeenCalled()
        expect(result.cells[0]).toMatchObject({ cell: 'E', n: 0, right: 0, byCode: { answer: 'no', right: true } })
        expect(result.summary).toEqual({ calls: 0, right: 0, wrong: 0, malformed: 0, errors: 0, byCode: 1, ungraded: 0 })
    })

    describe('a piece whose grade gives aspects', () => {
        /** A toy whose reply is `answer/size/colour`. Its size is graded where a cell accepts sizes, and its colour never is. */
        const ASPECTED = registerPiece<{ word: string }, undefined>({
            name: 'aspected',
            view: TEST_VIEW,
            answers: ['yes', 'no'],
            cells: {
                A: { inputs: { word: 'apple' }, expected: 'yes', expectedAspects: { size: ['small', 'middling'] }, source: 'hand-written' },
                O: { inputs: { word: 'open' }, source: 'hand-written' },
            },
            parseOptions: () => undefined,
            render: async ({ inputs: { word } }) => `Word: ${word}`,
            grade: async (reply) => {
                const [answer, size, colour] = (await Promise.resolve(reply)).split('/')
                return size === undefined ? { malformed: 'no size' } : { answer, aspects: { size, ...(colour === undefined ? {} : { colour }) } }
            },
        })
        const ask = async (replies: string[], cells = ['A']) => {
            let next = 0
            const invoke = invokeReplying(() => replies[next++])
            return body(await handlePieceProbe({ type: 'PieceProbe', piece: 'aspected', cells, instructions: INSTRUCTIONS, repeats: replies.length / cells.length }, { invoke, pieces: { aspected: ASPECTED } }))
        }

        it('tallies each apart from the answer: against any value the cell accepts, or ungraded where it accepts none', async () => {
            const result = await ask(['yes/small/red', 'no/middling/red', 'yes/large/green', 'nothing'])
            expect(result.cells[0]).toMatchObject({ n: 4, right: 2, wrong: 1, malformed: 1, answers: { yes: 2, no: 1 } })
            expect(result.cells[0].aspects).toEqual({
                size: { expected: ['small', 'middling'], right: 2, wrong: 1, given: { small: 1, middling: 1, large: 1 } },
                colour: { right: 0, wrong: 0, given: { red: 2, green: 1 } },
            })
            expect(result.summary).toMatchObject({ right: 2, wrong: 1, malformed: 1, ungraded: 0, aspects: { size: { right: 2, wrong: 1, ungraded: 0 }, colour: { right: 0, wrong: 0, ungraded: 3 } } })
            expect(result.read.map(({ grade }: { grade: unknown }) => grade)).toContainEqual({ answer: 'yes', aspects: { size: 'small', colour: 'red' } })
        })

        it('sums each over the cells, and lists one a cell accepts though no reply gave it', async () => {
            const both = await ask(['yes/small', 'yes/small'], ['A', 'O'])
            expect(both.summary.aspects).toEqual({ size: { right: 1, wrong: 0, ungraded: 1 } })
            expect(both.cells[1].aspects).toEqual({ size: { right: 0, wrong: 0, given: { small: 1 } } })
            expect((await ask(['nothing'])).cells[0].aspects).toEqual({ size: { expected: ['small', 'middling'], right: 0, wrong: 0, given: {} } })
        })

        it('gives no such key for a piece without any', async () => {
            const result = body(await handlePieceProbe({ type: 'PieceProbe', piece: 'toy', cells: ['A'], instructions: INSTRUCTIONS }, { invoke: invokeReplying(() => 'Answer: yes'), pieces }))
            expect('aspects' in result.cells[0] || 'aspects' in result.summary).toBe(false)
        })
    })

    describe('a piece with its own grade', () => {
        /** A toy whose grade gives the reply's word and its length, so an answer carries a parameter; a cell with no expected answer is open. */
        const GRADED = registerPiece<{ word: string }, undefined>({
            name: 'graded',
            view: TEST_VIEW,
            answers: ['say'],
            cells: {
                A: { inputs: { word: 'apple' }, expected: 'say 5', lookFor: 'a fruit', source: 'hand-written' },
                O: { inputs: { word: 'open' }, lookFor: 'anything', source: 'hand-written' },
            },
            parseOptions: () => undefined,
            render: async ({ inputs: { word } }) => `Word: ${word}`,
            grade: (reply) => (reply === '' ? { malformed: 'empty' } : { answer: `say ${reply.length}` }),
        })
        const ask = (event: Record<string, unknown>, invoke: ReturnType<typeof invokeReplying>) => (
            handlePieceProbe({ type: 'PieceProbe', piece: 'graded', instructions: INSTRUCTIONS, ...event }, { invoke, pieces: { graded: GRADED } })
        )

        it('grades by the piece\'s grade, not the answer set, and carries each cell\'s look-for into its tally', async () => {
            const replies = ['apple', 'pear', '']
            let next = 0
            const invoke = invokeReplying(() => replies[next++])
            const result = body(await ask({ cells: ['A'], repeats: 3 }, invoke))
            expect(result.cells.map(({ inputs, ...tally }: { inputs: unknown }) => tally)).toEqual([
                { cell: 'A', expected: 'say 5', lookFor: 'a fruit', n: 3, right: 1, wrong: 1, malformed: 1, errors: 0, answers: { 'say 5': 1, 'say 4': 1 } },
            ])
            expect(result.summary).toEqual({ calls: 3, right: 1, wrong: 1, malformed: 1, errors: 0, byCode: 0, ungraded: 0 })
        })

        it('tallies a cell with no expected answer without grading it', async () => {
            const result = body(await ask({ cells: ['O'], repeats: 2 }, invokeReplying(() => 'open')))
            expect(result.cells[0]).not.toHaveProperty('expected')
            expect(result.cells[0]).toMatchObject({ cell: 'O', lookFor: 'anything', n: 2, right: 0, wrong: 0, answers: { 'say 4': 2 } })
            expect(result.summary).toEqual({ calls: 2, right: 0, wrong: 0, malformed: 0, errors: 0, byCode: 0, ungraded: 2 })
        })
    })

    it('counts a failed call as an error, not malformed', async () => {
        const invoke = jest.fn<ReturnType<ProbeInvoke>, Parameters<ProbeInvoke>>(async () => ({ success: false as const, errorMessage: 'timeout' }))
        const result = body(await handlePieceProbe({ type: 'PieceProbe', piece: 'toy', cells: ['A'], instructions: INSTRUCTIONS }, { invoke, pieces }))
        expect(result.cells[0]).toMatchObject({ n: 1, errors: 1, malformed: 0 })
        expect(result.read).toEqual([{ cell: 'A', repeat: 1, error: 'timeout', cost: { ms: expect.any(Number) } }])
        expect(result.cost).toEqual({ ms: { n: 1, median: expect.any(Number), max: expect.any(Number) } })
    })

    it('reports what the batch cost: Bedrock\'s latency and the tokens, beside each call\'s own', async () => {
        const invoke = jest.fn<ReturnType<ProbeInvoke>, Parameters<ProbeInvoke>>(async () => ({ success: true as const, body: 'yes', latencyMs: 300, usage: { inputTokens: 900, outputTokens: 4, totalTokens: 904 } }))
        const result = body(await handlePieceProbe({ type: 'PieceProbe', piece: 'toy', cells: ['A'], repeats: 2, instructions: INSTRUCTIONS }, { invoke, pieces }))
        expect(result.read.map(({ cost }: { cost: unknown }) => cost)).toEqual([0, 1].map(() => ({ ms: expect.any(Number), latencyMs: 300, inputTokens: 900, outputTokens: 4 })))
        expect(result.cost).toMatchObject({ latencyMs: { n: 2, median: 300, max: 300 }, inputTokens: { n: 2, total: 1800 }, outputTokens: { n: 2, median: 4, max: 4, total: 8 } })
    })

    it('passes the parsed options to the render, and reports them', async () => {
        const invoke = invokeReplying(() => 'Answer: yes')
        const result = body(await handlePieceProbe({ type: 'PieceProbe', piece: 'toy', cells: ['A'], instructions: INSTRUCTIONS, options: { shout: true } }, { invoke, pieces }))
        expect(promptOf(invoke, 0)).toBe(`${INSTRUCTIONS}\n\nWord: APPLE`)
        expect(result.options).toEqual({ shout: true })
    })

    it('gives stable hashes of the instructions and each cell\'s rendered inputs', async () => {
        const run = async () => body(await handlePieceProbe({ type: 'PieceProbe', piece: 'toy', cells: ['A', 'B'], instructions: INSTRUCTIONS }, { invoke: invokeReplying(() => 'Answer: yes'), pieces }))
        const [first, second] = [await run(), await run()]
        expect(second.instructions.hash).toBe(first.instructions.hash)
        expect(second.cells.map(({ inputs }: { inputs: { hash: string } }) => inputs.hash)).toEqual(first.cells.map(({ inputs }: { inputs: { hash: string } }) => inputs.hash))
        expect(first.cells[0].inputs.hash).not.toBe(first.cells[1].inputs.hash)
    })

    it('asks all of the piece\'s cells when none are named', async () => {
        const invoke = invokeReplying(() => 'Answer: yes')
        const response = await handlePieceProbe({ type: 'PieceProbe', piece: 'toy', instructions: INSTRUCTIONS }, {
            invoke, pieces: { toy: { ...TOY, cells: { A: TOY.cells.A, B: TOY.cells.B, E: TOY.cells.E } } },
        })
        expect(body(response).cells.map(({ cell }: { cell: string }) => cell)).toEqual(['A', 'B', 'E'])
        expect(invoke).toHaveBeenCalledTimes(2)
    })

    it.each([
        [{ piece: 'ruleCel', instructions: INSTRUCTIONS }, /piece must be one of: toy/],
        [{ piece: 'toy', cells: ['Z'], instructions: INSTRUCTIONS }, /cells must be a non-empty list of toy's cell IDs: A, B, E, X/],
        [{ piece: 'toy', cells: [], instructions: INSTRUCTIONS }, /cells must be a non-empty list/],
        [{ piece: 'toy', cells: ['A'] }, /instructions must be a draft/],
        [{ piece: 'toy', cells: ['A'], instructions: INSTRUCTIONS, repeats: 0 }, /repeats must be an integer/],
        [{ piece: 'toy', cells: ['A'], instructions: INSTRUCTIONS, model: 'Claude' }, /model must be a NovaModel/],
        [{ piece: 'toy', cells: ['A'], instructions: INSTRUCTIONS, options: { shout: 'loud' } }, /options must be \{ shout: boolean \}/],
        [{ piece: 'toy', cells: ['A', 'B'], instructions: INSTRUCTIONS, repeats: 13 }, /2 called cells x 13 repeats = 26 calls, over the cap of 24/],
        [{ piece: 'toy', cells: ['A', 'X'], instructions: INSTRUCTIONS }, /cell X: the render failed \(no such word\)/],
    ])('refuses %j before any call', async (event, error) => {
        const invoke = invokeReplying(() => 'Answer: yes')
        const response = await handlePieceProbe({ type: 'PieceProbe', ...event }, { invoke, pieces })
        expect(response.statusCode).toBe(400)
        expect(body(response).error).toMatch(error)
        expect(invoke).not.toHaveBeenCalled()
    })

    it('leaves cells code answers out of the cap', async () => {
        const invoke = invokeReplying(() => 'Answer: yes')
        const response = await handlePieceProbe({ type: 'PieceProbe', piece: 'toy', cells: ['A', 'E'], instructions: INSTRUCTIONS, repeats: 24 }, { invoke, pieces })
        expect(response.statusCode).toBe(200)
        expect(invoke).toHaveBeenCalledTimes(24)
    })

    it('says when no piece is registered', async () => {
        const response = await handlePieceProbe({ type: 'PieceProbe', piece: 'toy', instructions: INSTRUCTIONS }, { pieces: {} })
        expect(body(response).error).toBe('piece must be one of: (none registered)')
    })

    describe('an answered piece that merges', () => {
        const MERGE: MergeOptions = { author: 'triage', adds: [], restates: true }
        /** An answered piece that merges: its reply is the step record with a verdict beside it, taken off before the record is merged. */
        const TOY_MERGES = registerPiece<{ word: string }, undefined>({
            name: 'toyMerges',
            view: TEST_VIEW,
            merges: MERGE,
            answers: ['yes', 'no'],
            cells: {
                A: { inputs: { word: 'apple' }, expected: 'yes', source: 'hand-written' },
                B: { inputs: { word: 'brick' }, source: 'hand-written' },
            },
            grade: (reply, { inputs: { word } }) => {
                const parsed = replyJsonObject(reply)
                if ('malformed' in parsed) {
                    return parsed
                }
                const { kind, ...record } = parsed.object
                const plan = planOf([{ step: { says: `eat ${word}`, suppliedBy: 'player' }, standing: 'unchecked', items: [] }])
                const merged = mergeStepRecord({ plan, target: planSteps(plan)[0].path, record, things: [word], rules: [] }, MERGE)
                return 'problems' in merged ? { malformed: merged.problems.join('; ') } : { answer: String(kind), plan: merged.plan }
            },
            parseOptions: () => undefined,
            render: async ({ inputs: { word } }) => `Word: ${word}`,
        })
        const fenced = (value: unknown): string => `\`\`\`json\n${JSON.stringify(value)}\n\`\`\``
        const ask = async (replies: string[]) => {
            let next = 0
            const invoke = invokeReplying(() => replies[next++])
            return body(await handlePieceProbe({ type: 'PieceProbe', piece: 'toyMerges', cells: ['A'], instructions: INSTRUCTIONS, repeats: replies.length }, { invoke, pieces: { toyMerges: TOY_MERGES } }))
        }

        it('is tallied on its answer, its merged plan carried to the read beside it', async () => {
            const result = await ask([fenced({ kind: 'yes', says: 'eat apple' })])
            expect(result.cells[0]).toMatchObject({ n: 1, right: 1, wrong: 0, malformed: 0, answers: { yes: 1 } })
            expect(result.read[0].grade).toMatchObject({ answer: 'yes', plan: { steps: [{ says: 'eat [apple]', standing: 'unchecked' }] } })
        })

        it('is malformed where its block doesn\'t merge, whatever it answered', async () => {
            const result = await ask([fenced({ kind: 'yes', says: 'eat apple', steps: [{ says: 'bite it' }, { says: 'chew it' }] })])
            expect(result.cells[0]).toMatchObject({ n: 1, right: 0, wrong: 0, malformed: 1, answers: {} })
            expect(Object.keys(result.read[0].grade)).toEqual(['malformed'])
        })
    })

    describe('a read piece', () => {
        const GOOD = 'Thinking.\n```json\n{ "line": "falls" }\n```'
        const ask = (event: Record<string, unknown>, invoke: ReturnType<typeof invokeReplying>) => (
            handlePieceProbe({ type: 'PieceProbe', piece: 'toyRead', instructions: INSTRUCTIONS, ...event }, { invoke, pieces })
        )

        it('checks each reply\'s form, tallies it per cell with its look-for, and groups the replies by cell', async () => {
            const replies = [GOOD, 'no block here', '```json\n{ "line": "" }\n```']
            let next = 0
            const invoke = invokeReplying((prompt) => (prompt.endsWith('apple') ? replies[next++] : GOOD))
            const response = await ask({ repeats: 3 }, invoke)
            expect(response.statusCode).toBe(200)
            const result = body(response)
            expect(invoke).toHaveBeenCalledTimes(6)
            expect(promptOf(invoke, 0)).toBe(`${INSTRUCTIONS}\n\nWord: apple`)
            expect(result.cells.map(({ inputs, ...tally }: { inputs: unknown }) => tally)).toEqual([
                { cell: 'A', lookFor: 'mentions fruit', n: 3, formPasses: 1, formFails: 2, failures: expect.any(Array), errors: 0 },
                { cell: 'B', lookFor: 'mentions building', n: 3, formPasses: 3, formFails: 0, failures: [], errors: 0 },
            ])
            expect(result.cells[0].failures.map(({ problems }: { problems: string[] }) => problems).sort()).toEqual([['no json block'], ['no line for apple']])
            expect(result.summary).toEqual({ calls: 6, formFails: 2, errors: 0 })
            expect(result.read.map(({ cell, lookFor, replies }: { cell: string; lookFor: string; replies: unknown[] }) => [cell, lookFor, replies.length])).toEqual([
                ['A', 'mentions fruit', 3], ['B', 'mentions building', 3],
            ])
            expect(result.read[0].replies.map(({ repeat }: { repeat: number }) => repeat)).toEqual([1, 2, 3])
            expect(result.read[0].replies.find(({ reply }: { reply: string }) => reply === 'no block here')).toEqual({ repeat: expect.any(Number), reply: 'no block here', problems: ['no json block'] })
            expect(result.read[1].replies[0]).toEqual({ repeat: 1, reply: GOOD, problems: [] })
        })

        it('hands the check each cell\'s rendered text and the options, so it can match quotes against what the prompt showed', async () => {
            const check = jest.spyOn(TOY_READ, 'check')
            await ask({ cells: ['B'] }, invokeReplying(() => GOOD))
            expect(check).toHaveBeenCalledWith(GOOD, TOY_READ.cells.B, 'Word: brick', undefined)
        })

        it('counts a failed call as an error, not a form fail', async () => {
            const invoke = jest.fn<ReturnType<ProbeInvoke>, Parameters<ProbeInvoke>>(async () => ({ success: false as const, errorMessage: 'timeout' }))
            const result = body(await ask({ cells: ['A'] }, invoke))
            expect(result.cells[0]).toMatchObject({ n: 1, formPasses: 0, formFails: 0, errors: 1 })
            expect(result.summary).toEqual({ calls: 1, formFails: 0, errors: 1 })
            expect(result.read).toEqual([{ cell: 'A', lookFor: 'mentions fruit', replies: [{ repeat: 1, error: 'timeout' }] }])
        })

        it('gives stable hashes of the instructions and each cell\'s rendered inputs', async () => {
            const run = async () => body(await ask({}, invokeReplying(() => GOOD)))
            const [first, second] = [await run(), await run()]
            expect(second.instructions).toEqual(first.instructions)
            expect(second.cells.map(({ inputs }: { inputs: { hash: string } }) => inputs.hash)).toEqual(first.cells.map(({ inputs }: { inputs: { hash: string } }) => inputs.hash))
            expect(first.cells[0].inputs.hash).not.toBe(first.cells[1].inputs.hash)
        })

        it('shares the refusals and the cap: every called cell counts', async () => {
            const invoke = invokeReplying(() => GOOD)
            const over = await ask({ repeats: 13 }, invoke)
            expect(over.statusCode).toBe(400)
            expect(body(over).error).toMatch(/2 called cells x 13 repeats = 26 calls, over the cap of 24/)
            const unknown = await ask({ cells: ['Z'] }, invoke)
            expect(body(unknown).error).toMatch(/cells must be a non-empty list of toyRead's cell IDs: A, B/)
            expect(invoke).not.toHaveBeenCalled()
        })
    })

    describe('a family', () => {
        const ask = (event: Record<string, unknown>, invoke: ReturnType<typeof invokeReplying>) => (
            handlePieceProbe({ type: 'PieceProbe', piece: 'toyFamily', instructions: INSTRUCTIONS, ...event }, { invoke, pieces })
        )

        it('runs the stage options.stage names, with its render, check and cells, and names the family and stage in the response', async () => {
            const invoke = invokeReplying(() => 'second, it says b')
            const response = await ask({ options: { stage: 'second', from: 'b' } }, invoke)
            expect(response.statusCode).toBe(200)
            const result = body(response)
            expect(invoke).toHaveBeenCalledTimes(2)
            expect(promptOf(invoke, 0)).toBe(`${INSTRUCTIONS}\n\nSecond (b): apple`)
            expect(result).toMatchObject({ piece: 'toyFamily', stage: 'second', options: { from: 'b' } })
            expect(result.summary).toEqual({ calls: 2, formFails: 0, errors: 0 })
        })

        it('hands the rest of the options to the stage, whose defaults and refusals are its own', async () => {
            const invoke = invokeReplying(() => 'first')
            const first = body(await ask({ options: { stage: 'first' } }, invoke))
            expect(first).toMatchObject({ stage: 'first', options: { loud: false } })
            expect(promptOf(invoke, 0)).toBe(`${INSTRUCTIONS}\n\nFirst: apple`)
            expect(body(await ask({ options: { stage: 'first', from: 'a' } }, invoke)).error).toBe('options must be { loud?: boolean }')
            expect(body(await ask({ options: { stage: 'second' } }, invoke)).error).toBe("options must be { from: 'a' | 'b' }")
            expect(invoke).toHaveBeenCalledTimes(1)
        })

        it.each([
            [undefined],
            [{}],
            [{ stage: 'fourth' }],
            [{ stage: 1 }],
            ['first'],
        ])('refuses a missing or unknown stage, naming the stages: %j', async (options) => {
            const invoke = invokeReplying(() => 'first')
            const response = await ask({ options }, invoke)
            expect(response.statusCode).toBe(400)
            expect(body(response).error).toBe('toyFamily is a family: options.stage must be one of: first, second, third')
            expect(invoke).not.toHaveBeenCalled()
        })

        it('hands the payload\'s options to a read stage\'s check', async () => {
            const invoke = invokeReplying(() => 'second, from a')
            const result = body(await ask({ options: { stage: 'second', from: 'b' } }, invoke))
            expect(result.summary).toEqual({ calls: 2, formFails: 2, errors: 0 })
            expect(result.cells[0].failures).toEqual([{ repeat: 1, problems: ['not from b'] }])
        })

        it('runs an answered stage, graded by its own grade with the rendered text and the payload\'s options, and tallied against each cell\'s expected answer', async () => {
            const invoke = invokeReplying(() => 'it says pear')
            const response = await ask({ options: { stage: 'third', word: 'pear' } }, invoke)
            expect(response.statusCode).toBe(200)
            const result = body(response)
            expect(promptOf(invoke, 0)).toMatch(/Third: (apple|brick)$/)
            expect(result).toMatchObject({ piece: 'toyFamily', stage: 'third', options: { word: 'pear' } })
            expect(result.summary).toMatchObject({ calls: 2, right: 2, wrong: 0, malformed: 0 })
            const elsewhere = body(await ask({ options: { stage: 'third', word: 'plum' } }, invokeReplying(() => 'it says pear')))
            expect(elsewhere.summary).toMatchObject({ right: 1, wrong: 1 })
        })

        it('shares the refusals and the cap, on the stage\'s cells', async () => {
            const invoke = invokeReplying(() => 'second')
            expect(body(await ask({ options: { stage: 'second', from: 'a' }, repeats: 13 }, invoke)).error).toMatch(/2 called cells x 13 repeats = 26 calls, over the cap of 24/)
            expect(body(await ask({ options: { stage: 'first' }, cells: ['B'] }, invoke)).error).toMatch(/cells must be a non-empty list of toyFamily first's cell IDs: A/)
            expect(invoke).not.toHaveBeenCalled()
        })
    })

    describe('delivery', () => {
        /** A toy whose render is built as two parts in code: the scene for the system part, the question for the user part. */
        const PARTS = ({ inputs: { word } }: { inputs: { word: string } }) => ({ system: `Scene: ${word}`, user: `Question: ${word}?` })
        const SPLIT = registerPiece<{ word: string }, undefined>({
            name: 'split',
            view: TEST_VIEW,
            answers: ['yes', 'no'],
            cells: {
                A: { inputs: { word: 'apple' }, expected: 'yes', source: 'hand-written' },
                B: { inputs: { word: 'brick' }, expected: 'no', source: 'hand-written' },
            },
            parseOptions: () => undefined,
            render: async (cell) => joinParts(PARTS(cell)),
            renderParts: async (cell) => PARTS(cell),
        })
        const SPLIT_READ = registerPiece<{ word: string }, undefined>({
            kind: 'read',
            name: 'splitRead',
            view: TEST_VIEW,
            cells: { A: { inputs: { word: 'apple' }, lookFor: 'mentions fruit', source: 'hand-written' } },
            check: () => [],
            parseOptions: () => undefined,
            render: async (cell) => joinParts(PARTS(cell)),
            renderParts: async (cell) => PARTS(cell),
        })
        const withSplit: Record<string, RegistryEntry> = { ...pieces, split: SPLIT, splitRead: SPLIT_READ }
        const paramsOf = (invoke: ReturnType<typeof invokeReplying>, call: number) => invoke.mock.calls[call][0]

        it('sends the instructions and the system part as system instructions, and the user part as the user message, under system delivery', async () => {
            const invoke = invokeReplying(() => 'Answer: yes')
            const result = body(await handlePieceProbe({ type: 'PieceProbe', piece: 'split', cells: ['A'], instructions: INSTRUCTIONS, delivery: 'system' }, { invoke, pieces: withSplit }))
            expect(paramsOf(invoke, 0).system).toBe(`${INSTRUCTIONS}\n\nScene: apple`)
            expect(promptOf(invoke, 0)).toBe('Question: apple?')
            expect(result.delivery).toBe('system')
            expect(result.summary).toMatchObject({ calls: 1, right: 1 })
        })

        it('sends one user message with no system instructions by default, the instructions then the parts joined', async () => {
            const invoke = invokeReplying(() => 'Answer: yes')
            const result = body(await handlePieceProbe({ type: 'PieceProbe', piece: 'split', cells: ['A'], instructions: INSTRUCTIONS }, { invoke, pieces: withSplit }))
            expect('system' in paramsOf(invoke, 0)).toBe(false)
            expect(promptOf(invoke, 0)).toBe(`${INSTRUCTIONS}\n\nScene: apple\n\nQuestion: apple?`)
            expect(result.delivery).toBe('user')
        })

        it('gives the same inputs hashes under both deliveries, since the text is the same', async () => {
            const run = async (delivery: string) => body(await handlePieceProbe(
                { type: 'PieceProbe', piece: 'split', cells: ['A', 'B'], instructions: INSTRUCTIONS, delivery }, { invoke: invokeReplying(() => 'Answer: yes'), pieces: withSplit },
            ))
            const hashes = (result: { cells: { inputs: { hash: string } }[] }) => result.cells.map(({ inputs }) => inputs.hash)
            expect(hashes(await run('system'))).toEqual(hashes(await run('user')))
        })

        it('delivers a read piece\'s parts the same way, and reports the delivery', async () => {
            const invoke = invokeReplying(() => 'fine')
            const result = body(await handlePieceProbe({ type: 'PieceProbe', piece: 'splitRead', instructions: INSTRUCTIONS, delivery: 'system' }, { invoke, pieces: withSplit }))
            expect(paramsOf(invoke, 0).system).toBe(`${INSTRUCTIONS}\n\nScene: apple`)
            expect(promptOf(invoke, 0)).toBe('Question: apple?')
            expect(result.delivery).toBe('system')
        })

        it.each([
            [{ piece: 'toy', cells: ['A'], delivery: 'system' }, /delivery system needs a piece that renders its two parts: toy has no renderParts/],
            [{ piece: 'toyRead', delivery: 'system' }, /toyRead has no renderParts/],
            [{ piece: 'toyFamily', options: { stage: 'first' }, delivery: 'system' }, /toyFamily's first stage has no renderParts/],
            [{ piece: 'split', delivery: 'assistant' }, /delivery must be user or system/],
        ])('refuses %j before any call', async (event, error) => {
            const invoke = invokeReplying(() => 'Answer: yes')
            const response = await handlePieceProbe({ type: 'PieceProbe', instructions: INSTRUCTIONS, ...event }, { invoke, pieces: withSplit })
            expect(response.statusCode).toBe(400)
            expect(body(response).error).toMatch(error)
            expect(invoke).not.toHaveBeenCalled()
        })
    })
})

/**
 * A toy fanned piece: a cell's word fans out to a call per letter (keyed from 1), each reply read as the letter upper-cased, and fanned
 * back in as the word; graded against the cell's expected word. A word of `refuse` is refused by the fan-out, and `throw` throws in it. The
 * options give a suffix per repeat, so the fan-out sees which repeat it plans.
 */
const TOY_FANNED = registerPiece<{ word: string }, { suffix: string[] }, { letter: string }, string, string>({
    kind: 'fanned',
    name: 'toyFanned',
    view: TEST_VIEW,
    cells: {
        A: { inputs: { word: 'ab' }, expected: 'AB', source: 'hand-written' },
        R: { inputs: { word: 'refuse' }, expected: 'REFUSE', source: 'hand-written' },
        T: { inputs: { word: 'throw' }, expected: 'THROW', source: 'hand-written' },
        L: { inputs: { word: 'abcdefghijklmnopqrstuvwxy' }, expected: 'ABCDEFGHIJKLMNOPQRSTUVWXY', source: 'hand-written' },
    },
    parseOptions: (value) => {
        const suffix = (value as { suffix?: unknown } | undefined)?.suffix
        return Array.isArray(suffix) && suffix.every((each) => typeof each === 'string') ? { suffix } : 'options must be { suffix: string[] }'
    },
    fanOut: (id, { inputs: { word } }, { suffix }, repeat) => {
        if (word === 'throw') {
            throw new Error(`no fan-out for ${id}`)
        }
        return word === 'refuse' ? { problems: ['upstream refused'] } : { calls: [...word].map((letter, index) => ({ key: String(index + 1), inputs: { letter: `${letter}${suffix[repeat - 1] ?? ''}` } })) }
    },
    render: async ({ letter }) => `Letter: ${letter}`,
    contract: { name: 'toyFanned', parse: (reply, { input: { letter } }) => (reply.trim() === letter[0].toUpperCase() ? { value: reply.trim() } : { problems: [`not ${letter[0].toUpperCase()}`] }) },
    fanIn: async (_, results) => ({ value: results.map(({ value }) => value).join('') }),
    grade: (word) => ({ answer: word, aspects: { letters: String(word.length) } }),
})

describe('handlePieceProbe, a fanned piece', () => {
    const fanned = { toyFanned: TOY_FANNED }
    const upper = (prompt: string) => (prompt.match(/Letter: (\w)/)?.[1] ?? '').toUpperCase()

    it('makes a call per key of each row, and grades the row on its fan-in', async () => {
        const invoke = invokeReplying(upper)
        const result = body(await handlePieceProbe({ type: 'PieceProbe', piece: 'toyFanned', cells: ['A'], instructions: INSTRUCTIONS, repeats: 2, options: { suffix: ['1', '2'] } }, { invoke, pieces: fanned }))
        expect(invoke).toHaveBeenCalledTimes(4)
        expect([0, 1, 2, 3].map((call) => promptOf(invoke, call)).sort()).toEqual([`${INSTRUCTIONS}\n\nLetter: a1`, `${INSTRUCTIONS}\n\nLetter: a2`, `${INSTRUCTIONS}\n\nLetter: b1`, `${INSTRUCTIONS}\n\nLetter: b2`])
        expect(result.cells[0]).toMatchObject({ cell: 'A', expected: 'AB', n: 2, right: 2, wrong: 0, aspects: { letters: { given: { 2: 2 } } } })
        expect(result.summary).toMatchObject({ calls: 2, right: 2, fannedCalls: 4 })
        const withoutCost = (rows: { calls: { cost?: unknown }[] }[]) => rows.map((row) => ({ ...row, calls: row.calls.map(({ cost: _, ...call }) => call) }))
        expect(result.read[0].calls[0].cost).toEqual({ ms: expect.any(Number) })
        expect(withoutCost(result.read)).toEqual([1, 2].map((repeat) => ({
            cell: 'A', repeat, grade: { answer: 'AB', aspects: { letters: '2' } },
            calls: [{ key: '1', answer: 'A', problems: [] }, { key: '2', answer: 'B', problems: [] }],
        })))
    })

    it('refuses a row whose call reads wrong, naming the call, and records each call\'s reading beside it', async () => {
        const invoke = invokeReplying((prompt) => (prompt.endsWith('b') ? 'X' : upper(prompt)))
        const result = body(await handlePieceProbe({ type: 'PieceProbe', piece: 'toyFanned', cells: ['A'], instructions: INSTRUCTIONS, options: { suffix: [''] } }, { invoke, pieces: fanned }))
        expect(result.read[0]).toMatchObject({ cell: 'A', repeat: 1, grade: { malformed: '2: not B' }, calls: [{ key: '1', answer: 'A', problems: [] }, { key: '2', answer: 'X', problems: ['not B'] }] })
        expect(result.cells[0]).toMatchObject({ malformed: 1, right: 0 })
    })

    it('makes no call for a row its fan-out refuses, and grades it malformed', async () => {
        const invoke = invokeReplying(upper)
        const result = body(await handlePieceProbe({ type: 'PieceProbe', piece: 'toyFanned', cells: ['R'], instructions: INSTRUCTIONS, options: { suffix: [''] } }, { invoke, pieces: fanned }))
        expect(invoke).not.toHaveBeenCalled()
        expect(result.read).toEqual([{ cell: 'R', repeat: 1, grade: { malformed: 'fan-out: upstream refused' }, calls: [] }])
    })

    it('refuses the payload, before any call, where a fan-out throws', async () => {
        const invoke = invokeReplying(upper)
        const response = await handlePieceProbe({ type: 'PieceProbe', piece: 'toyFanned', cells: ['A', 'T'], instructions: INSTRUCTIONS, options: { suffix: [''] } }, { invoke, pieces: fanned })
        expect(response.statusCode).toBe(400)
        expect(body(response).error).toBe('cell T, repeat 1: the fan-out or a render failed (no fan-out for T), a cell-data error')
        expect(invoke).not.toHaveBeenCalled()
    })

    it('counts the cap on calls, not rows', async () => {
        const invoke = invokeReplying(upper)
        const response = await handlePieceProbe({ type: 'PieceProbe', piece: 'toyFanned', cells: ['L'], instructions: INSTRUCTIONS, options: { suffix: [''] } }, { invoke, pieces: fanned })
        expect(response.statusCode).toBe(400)
        expect(body(response).error).toBe('25 calls (1 rows fanned out), over the cap of 24; trim cells or repeats')
        expect(invoke).not.toHaveBeenCalled()
    })

    it('refuses system delivery', async () => {
        const response = await handlePieceProbe({ type: 'PieceProbe', piece: 'toyFanned', cells: ['A'], instructions: INSTRUCTIONS, delivery: 'system', options: { suffix: [''] } }, { invoke: invokeReplying(upper), pieces: fanned })
        expect(response.statusCode).toBe(400)
        expect(body(response).error).toContain('delivery system isn\'t built for a fanned piece')
    })

    it('grades a saved row again from its replies alone, so a later fix to the fan-in reaches it', async () => {
        const replies = [{ key: '1', answer: 'A' }, { key: '2', answer: 'B' }]
        expect(await gradeFannedRow(TOY_FANNED as AnyFannedPiece, 'A', { suffix: [''] }, 1, replies)).toEqual({ answer: 'AB', aspects: { letters: '2' } })
        const fixed = { ...TOY_FANNED, fanIn: async (_: unknown, results: readonly { value: unknown }[]) => ({ value: results.map(({ value }) => value).reverse().join('') }) } as AnyFannedPiece
        expect(await gradeFannedRow(fixed, 'A', { suffix: [''] }, 1, replies)).toEqual({ answer: 'BA', aspects: { letters: '2' } })
        expect(await gradeFannedRow(TOY_FANNED as AnyFannedPiece, 'A', { suffix: [''] }, 1, replies.slice(0, 1))).toEqual({ malformed: '2: no reply saved for this call' })
    })
})
