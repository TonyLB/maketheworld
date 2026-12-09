import { registerPiece, type OraclePiece, type ReadPiece } from './oraclePiece'
import { textHash } from '../textHash'
import { readBatchMarkdown, replyMarkdown, verdictOf, type SavedBatch } from './readBatch'

const view = { plan: {}, scene: { knows: 'none' } } as unknown as OraclePiece['view']
const fenced = (object: unknown): string => `\`\`\`json\n${JSON.stringify(object)}\n\`\`\``

const answered = registerPiece<{ word: string }, { loud: boolean }>({
    name: 'echo',
    view,
    answers: ['Yes', 'No'],
    cells: { A: { inputs: { word: 'apple' }, source: 'hand-written', expected: 'Yes', lookFor: 'a fruit' }, B: { inputs: { word: 'brick' }, source: 'hand-written', expected: 'No' } },
    parseOptions: (value) => (value === undefined ? { loud: false } : 'retired' in (value as object) ? 'echo takes { loud }' : value as { loud: boolean }),
    render: async ({ inputs: { word } }, { loud }) => (loud ? word.toUpperCase() : word),
    reading: { title: (cell) => (cell === 'A' ? 'the apple' : undefined) },
})

const read = registerPiece<{ word: string }, undefined>({
    kind: 'read',
    name: 'free',
    view,
    cells: { A: { inputs: { word: 'apple' }, source: 'hand-written', lookFor: 'a fruit' } },
    check: () => [],
    parseOptions: () => undefined,
    render: async ({ inputs: { word } }) => word,
})

const pieces = { echo: answered, free: read }

const batch = (repeat: number, answers: Record<string, string>, options?: unknown): SavedBatch => ({
    piece: 'echo',
    options,
    instructions: { hash: 'abcd1234', chars: 10 },
    cells: [{ cell: 'A', expected: 'Yes', lookFor: 'a fruit', inputs: { hash: textHash('apple') } }, { cell: 'B', expected: 'No', inputs: { hash: textHash('brick') } }],
    read: Object.entries(answers).map(([cell, answer]) => ({ cell, repeat, answer: fenced({ answer }), grade: { answer } })),
})

describe('the batch reader', () => {
    it('says what code made of a reply, and whether that was right', () => {
        expect(verdictOf({ cell: 'A', repeat: 1, reply: 'x', grade: { answer: 'Yes' } }, 'Yes')).toEqual({ text: 'Yes', right: true })
        expect(verdictOf({ cell: 'A', repeat: 1, reply: 'x', grade: { answer: 'No' } }, ['Yes', 'Defer'])).toEqual({ text: 'No', right: false })
        expect(verdictOf({ cell: 'A', repeat: 1, reply: 'x', grade: { malformed: 'no JSON block' } }, 'Yes')).toEqual({ text: 'refused: no JSON block', right: false })
        expect(verdictOf({ cell: 'A', repeat: 1, error: 'throttled' }, 'Yes')).toEqual({ text: 'error: throttled', right: false })
        expect(verdictOf({ cell: 'A', repeat: 1, reply: 'x', grade: { answer: 'Yes' } }, undefined)).toEqual({ text: 'Yes (open)' })
        expect(verdictOf({ cell: 'A', repeat: 1, reply: 'x', problems: [] }, undefined)).toEqual({ text: 'form passes', right: true })
    })

    it('shows the prose before a block as a quote, then the block pretty-printed, or the piece\'s own reading of it', () => {
        expect(replyMarkdown(`I think so.\n\n${fenced({ answer: 'Yes' })}`, answered)).toEqual(['> I think so.', '', '```json', '{\n  "answer": "Yes"\n}', '```'])
        expect(replyMarkdown('no block here', answered)).toEqual(['```', 'no block here', '```'])
        const listed = { ...answered, reading: { reply: () => ['- yes'] } }
        expect(replyMarkdown(fenced({ answer: 'Yes' }), listed)).toEqual(['- yes'])
    })

    it('puts each cell\'s question once, under its title, with each batch\'s reply under it, and a summary table first', async () => {
        const page = await readBatchMarkdown([{ label: 'r1', bodies: [batch(1, { A: 'Yes' }), batch(1, { B: 'Yes' })] }, { label: 'r2', bodies: [batch(1, { A: 'No', B: 'No' })] }], pieces)
        expect(page).toContain('| [A](#A) | the apple | Yes | Yes ✓ | No ✗ |')
        expect(page).toContain('| [B](#B) |  | No | Yes ✗ | No ✓ |')
        expect(page).toContain('## A: the apple')
        expect(page).toContain('**Expected:** Yes · *Look for:* a fruit')
        expect(page.match(/<summary>The question<\/summary>/g)).toHaveLength(2)
        expect(page).toContain('**r1** → Yes ✓')
        expect(page).toContain('**r2** → No ✗')
        expect(page).not.toContain('may not be the question')
    })

    it('shows a question per render where the batches\' options differ, and says where a render no longer matches the batch\'s hash', async () => {
        const page = await readBatchMarkdown([{ label: 'quiet', bodies: [batch(1, { A: 'Yes' })] }, { label: 'loud', bodies: [batch(1, { A: 'Yes' }, { loud: true })] }], pieces)
        expect(page).toContain('<details><summary>The question, for quiet</summary>')
        expect(page).toContain(`<details><summary>The question, for loud (rendered now as \`${textHash('APPLE')}\`; the batch recorded \`${textHash('apple')}\`, so this may not be the question asked)</summary>`)
    })

    it('renders a batch run on an option since retired on the defaults, and says so', async () => {
        const page = await readBatchMarkdown([{ label: 'old', bodies: [batch(1, { A: 'Yes' }, { retired: true })] }], pieces)
        expect(page).toContain('- **old:** instructions `abcd1234` (10 characters), options `{"retired":true}` no longer taken (echo takes { loud }); rendered on the defaults')
        expect(page).not.toContain('may not be the question')
    })

    it('splits a batch\'s repeats into columns, and reads a read piece\'s grouped replies by their form', async () => {
        const twice: SavedBatch = { ...batch(1, { A: 'Yes' }), read: [...batch(1, { A: 'Yes' }).read, ...batch(2, { A: 'No' }).read] }
        expect(await readBatchMarkdown([{ label: 'r', bodies: [twice] }], pieces)).toContain('| [A](#A) | the apple | Yes | Yes ✓ | No ✗ |')
        const free: SavedBatch = { piece: 'free', read: [{ cell: 'A', lookFor: 'a fruit', replies: [{ repeat: 1, reply: 'An apple.', problems: [] }] }] }
        const page = await readBatchMarkdown([{ label: 'f', bodies: [free] }], pieces)
        expect(page).toContain('**f** → form passes ✓')
        expect(page).toContain('An apple.')
    })

    it('shows what the piece built from a reply under it, block or none, and nothing where it built nothing', async () => {
        const building = { ...answered, reading: { built: async (reply: string, cell: string) => (reply.includes('lines') ? `built for ${cell}` : undefined) } }
        const bare: SavedBatch = { ...batch(1, {}), read: [{ cell: 'A', repeat: 1, answer: 'the lines alone', grade: { answer: 'Yes' } }, { cell: 'B', repeat: 1, answer: fenced({ answer: 'No' }), grade: { answer: 'No' } }] }
        const page = await readBatchMarkdown([{ label: 'r', bodies: [bare] }], { echo: building })
        expect(page).toContain('the lines alone\n```\n\n**Built:** built for A\n')
        expect(page.match(/\*\*Built:\*\*/g)).toHaveLength(1)
    })

    it('refuses batches of more than one piece, or of a piece not registered', async () => {
        await expect(readBatchMarkdown([{ label: 'a', bodies: [batch(1, { A: 'Yes' })] }, { label: 'b', bodies: [{ piece: 'free', read: [] }] }], pieces)).rejects.toThrow('more than one piece: echo, free')
        await expect(readBatchMarkdown([{ label: 'a', bodies: [{ piece: 'gone', read: [] }] }], pieces)).rejects.toThrow('piece gone is not registered')
    })
})

describe('the batch reader, a fanned piece (calibration AGENT.md, "A fanned piece")', () => {
    /** A word fanned out to a call per letter, each reply read as its letter upper-cased, fanned back in as the word. */
    const fanned = registerPiece<{ word: string }, undefined, { letter: string }, string, string>({
        kind: 'fanned',
        name: 'spell',
        view,
        cells: { A: { inputs: { word: 'ab' }, source: 'hand-written', expected: 'AB' } },
        parseOptions: () => undefined,
        fanOut: (_, { inputs: { word } }) => ({ calls: [...word].map((letter, index) => ({ key: String(index + 1), inputs: { letter } })) }),
        render: async ({ letter }) => `Letter: ${letter}`,
        contract: { name: 'spell', parse: (reply, { input: { letter } }) => (reply === letter.toUpperCase() ? { value: reply } : { problems: [`not ${letter.toUpperCase()}`] }) },
        fanIn: async (_, results) => ({ value: results.map(({ value }) => value).join('') }),
        grade: (word) => ({ answer: word }),
        reading: { builtResult: (word) => `spelled ${String(word)}` },
    })
    const question = '--- call 1 ---\nLetter: a\n\n--- call 2 ---\nLetter: b'

    it('shows a row\'s question as each call\'s render under its key, each call\'s reply and reading, and what was built from the replies', async () => {
        const body: SavedBatch = {
            piece: 'spell', cells: [{ cell: 'A', expected: 'AB', inputs: { hash: textHash(question) } }],
            read: [{ cell: 'A', repeat: 1, grade: { answer: 'AB' }, calls: [{ key: '1', answer: 'A', problems: [] }, { key: '2', answer: 'B', problems: [] }] }],
        }
        const page = await readBatchMarkdown([{ label: 'run', bodies: [body] }], { spell: fanned })
        expect(page).toContain('| [A](#A) |  | AB | AB ✓ |')
        expect(page).toContain(`\`\`\`\n${question}\n\`\`\``)
        expect(page).not.toContain('may not be the question asked')
        expect(page).toContain('*Call 1* → read')
        expect(page).toContain('**Built:** spelled AB')
    })

    it('names a call its contract refused, and builds nothing for its row', async () => {
        const body: SavedBatch = {
            piece: 'spell', cells: [{ cell: 'A', expected: 'AB', inputs: { hash: textHash(question) } }],
            read: [{ cell: 'A', repeat: 1, grade: { malformed: '2: not B' }, calls: [{ key: '1', answer: 'A', problems: [] }, { key: '2', answer: 'b', problems: ['not B'] }] }],
        }
        const page = await readBatchMarkdown([{ label: 'run', bodies: [body] }], { spell: fanned })
        expect(page).toContain('**run** → refused: 2: not B ✗')
        expect(page).toContain('*Call 2* → refused: not B')
        expect(page).not.toContain('**Built:**')
    })
})
