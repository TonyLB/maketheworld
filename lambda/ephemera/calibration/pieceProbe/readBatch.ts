//
// The batch reader (the user, 2026-11-30): a piece's saved batches as one markdown page for a person, each cell's question once, as the
// model saw it after the instructions, and each batch's reply under it, so the reply reads against its ask. A summary table first, a
// column per batch and repeat. The question is the cell rendered again under the batch's options, checked against the inputs hash the
// batch recorded. Text the model wrote before its JSON block is shown as its own paragraph; the block is the piece's own reading of it
// (`PieceReading`), or the block pretty-printed; and under the reply, what code built from it, where the piece builds its answer itself.
// Read pieces and answered pieces alike.
//
import { splitMarkdownReasoningAndJson } from '../../llm/splitMarkdownReasoningAndJson'
import { textHash } from '../textHash'
import { fannedQuestion, fannedResult, plannedRow, type FannedCallRecord } from './fannedPiece'
import { resolvePiece } from './handlePieceProbe'
import type { CellExpected, RegisteredPiece, RegistryEntry } from './oraclePiece'
import type { PieceGrade } from './pieceAnswer'
import { pieces as registeredPieces } from './pieces'
import { acceptsAnswer } from './runPieceProbe'

/** A saved response's body, as much of it as the reader reads. */
export type SavedBatch = {
    piece: string
    stage?: string
    model?: string
    options?: unknown
    instructions?: { hash: string; chars: number }
    cells?: { cell: string; expected?: CellExpected; lookFor?: string; inputs?: { hash: string } }[]
    read: unknown[]
}

/** A batch to read under a label: one or more saved bodies of the same draft, such as a payload split by cells. */
export type LabelledBatch = { label: string; bodies: readonly SavedBatch[] }

/** One reply, whichever kind of piece gave it; for a fanned piece, one row, its calls each with its reply. */
type Reply = { cell: string; repeat: number; reply?: string; error?: string; grade?: PieceGrade; problems?: string[]; calls?: FannedCallRecord[] }

const repliesOf = (body: SavedBatch): Reply[] => body.read.flatMap((entry): Reply[] => {
    const record = entry as Record<string, unknown>
    if (Array.isArray(record.calls)) {
        const { cell, repeat, grade, calls } = record as { cell: string; repeat: number; grade?: PieceGrade; calls: FannedCallRecord[] }
        return [{ cell, repeat, ...(grade === undefined ? {} : { grade }), calls }]
    }
    if (Array.isArray(record.replies)) {
        return (record.replies as { repeat: number; reply?: string; error?: string; problems?: string[] }[]).map(({ repeat, reply, error, problems }) => ({
            cell: record.cell as string, repeat, ...(reply === undefined ? {} : { reply }), ...(error === undefined ? {} : { error }), ...(problems === undefined ? {} : { problems }),
        }))
    }
    const { cell, repeat, answer, error, grade } = record as { cell: string; repeat: number; answer?: string; error?: string; grade?: PieceGrade }
    return [{ cell, repeat, ...(answer === undefined ? {} : { reply: answer }), ...(error === undefined ? {} : { error }), ...(grade === undefined ? {} : { grade }) }]
})

/** What code made of a reply, in a few words, and whether that was right: for an answered piece its grade, for a read piece its form. */
export const verdictOf = ({ reply, error, grade, problems, calls }: Reply, expected: CellExpected | undefined): { text: string; right?: boolean } => {
    if (reply === undefined && calls === undefined) {
        return { text: `error: ${error ?? 'no reply'}`, right: false }
    }
    if (problems !== undefined) {
        return problems.length === 0 ? { text: 'form passes', right: true } : { text: `form fails: ${problems.join('; ')}`, right: false }
    }
    if (grade === undefined) {
        return { text: 'ungraded' }
    }
    if ('malformed' in grade) {
        return { text: `refused: ${grade.malformed}`, right: false }
    }
    return expected === undefined ? { text: `${grade.answer} (open)` } : { text: grade.answer, right: acceptsAnswer(expected, grade.answer) }
}

const mark = (right: boolean | undefined): string => (right === undefined ? '' : right ? ' ✓' : ' ✗')

/** A reply as markdown: what came before its JSON block, then the piece's reading of the block, or the block pretty-printed. */
export const replyMarkdown = (reply: string, piece: RegisteredPiece): string[] => {
    const split = splitMarkdownReasoningAndJson(reply)
    if (!split.ok) {
        return ['```', reply.trim(), '```']
    }
    const prose = split.reasoningMarkdown.trim()
    const read = piece.reading?.reply?.(reply)
    const block = read ?? ((): string[] => {
        try {
            return ['```json', JSON.stringify(JSON.parse(split.jsonText), null, 2), '```']
        } catch {
            return ['```', split.jsonText.trim(), '```']
        }
    })()
    return [...(prose === '' ? [] : [...prose.split('\n').map((line) => `> ${line}`), '']), ...block]
}

const tableCell = (text: string): string => text.replace(/\|/g, '\\|').replace(/\n/g, ' ')

/**
 * The page: a header naming each batch's draft, a summary table, then each cell's question and its replies. Every batch must be of one
 * piece. A cell whose render now differs from the batch's recorded hash says so, since the question shown is then not the one asked.
 */
export const readBatchMarkdown = async (batches: readonly LabelledBatch[], pieces: Record<string, RegistryEntry> = registeredPieces): Promise<string> => {
    const first = batches[0]?.bodies[0]
    if (first === undefined) {
        throw new Error('no batch to read')
    }
    const named = (body: SavedBatch) => (body.stage === undefined ? body.piece : `${body.piece}'s ${body.stage} stage`)
    const all = batches.flatMap(({ bodies }) => bodies)
    if (all.some((body) => named(body) !== named(first))) {
        throw new Error(`the batches are of more than one piece: ${[...new Set(all.map(named))].join(', ')}`)
    }
    const entry = pieces[first.piece]
    if (entry === undefined) {
        throw new Error(`piece ${first.piece} is not registered`)
    }
    const resolveFor = (body: SavedBatch) => {
        const resolved = resolvePiece(entry, body.stage === undefined ? body.options : { ...(body.options as object ?? {}), stage: body.stage })
        if (typeof resolved === 'string') {
            throw new Error(resolved)
        }
        const options = resolved.piece.parseOptions(resolved.options)
        if (typeof options !== 'string') {
            return { piece: resolved.piece, options }
        }
        // A batch run on an option since retired (G5's `block`): its cells are rendered on the defaults, and the header says so; the
        // inputs hash still flags a render that no longer matches.
        const defaults = resolved.piece.parseOptions(body.stage === undefined ? undefined : { stage: body.stage })
        if (typeof defaults === 'string') {
            throw new Error(options)
        }
        return { piece: resolved.piece, options: defaults, refused: options }
    }
    const { piece } = resolveFor(first)
    const render = async (body: SavedBatch, cell: string, repeat: number): Promise<string> => {
        const { piece: own, options } = resolveFor(body)
        if (own.kind === 'fanned') {
            return fannedQuestion(await plannedRow(own, cell, options, repeat))
        }
        return own.kind === 'read' ? own.render(own.cells[cell], options) : own.render(own.cells[cell], options)
    }

    const cellIds = Object.keys(piece.cells).filter((id) => all.some((body) => repliesOf(body).some(({ cell }) => cell === id)))
    const columns = batches.flatMap(({ label, bodies }) => {
        const repeats = [...new Set(bodies.flatMap((body) => repliesOf(body).map(({ repeat }) => repeat)))].sort((a, b) => a - b)
        return repeats.map((repeat) => ({ label: repeats.length > 1 ? `${label}, repeat ${repeat}` : label, bodies, repeat }))
    })
    const replyAt = (bodies: readonly SavedBatch[], cell: string, repeat: number) => {
        const body = bodies.find((each) => repliesOf(each).some((reply) => reply.cell === cell && reply.repeat === repeat))
        const reply = body === undefined ? undefined : repliesOf(body).find((each) => each.cell === cell && each.repeat === repeat)
        return body === undefined || reply === undefined ? undefined : { body, reply }
    }
    const recorded = (cell: string) => all.flatMap((body) => body.cells ?? []).find((each) => each.cell === cell)
    const titleOf = (cell: string) => piece.reading?.title?.(cell)

    const header = [
        `# ${named(first)}: ${batches.map(({ label }) => label).join(', ')}`,
        '',
        ...batches.map(({ label, bodies }) => {
            const { instructions, model, options } = bodies[0]
            const { refused } = resolveFor(bodies[0])
            const optionsText = options === undefined ? '' : `, options \`${JSON.stringify(options)}\`${refused === undefined ? '' : ` no longer taken (${refused}); rendered on the defaults`}`
            return `- **${label}:** instructions \`${instructions?.hash ?? '?'}\` (${instructions?.chars ?? '?'} characters)${model === undefined ? '' : `, ${model}`}${optionsText}`
        }),
        '',
    ]
    const summary = [
        `| Cell | | Expected | ${columns.map(({ label }) => tableCell(label)).join(' | ')} |`,
        `| --- | --- | --- | ${columns.map(() => '---').join(' | ')} |`,
        ...cellIds.map((cell) => {
            const expected = recorded(cell)?.expected
            return `| [${cell}](#${cell}) | ${tableCell(titleOf(cell) ?? '')} | ${expected === undefined ? 'open' : tableCell([expected].flat().join(' or '))} | ${columns.map(({ bodies, repeat }) => {
                const found = replyAt(bodies, cell, repeat)
                if (found === undefined) {
                    return '-'
                }
                const { text, right } = verdictOf(found.reply, expected)
                return tableCell(`${text.split(':')[0]}${mark(right)}`)
            }).join(' | ')} |`
        }),
        '',
    ]
    const sections = await Promise.all(cellIds.map(async (cell) => {
        const { expected, lookFor, inputs } = recorded(cell) ?? {}
        const asked = columns.filter(({ bodies, repeat }) => replyAt(bodies, cell, repeat) !== undefined)
        const renders = await Promise.all(asked.map(async ({ label, bodies, repeat }) => ({ label, repeat, text: await render(replyAt(bodies, cell, repeat)!.body, cell, repeat) })))
        const distinct = [...new Set(renders.map(({ text }) => text))]
        const question = distinct.flatMap((text) => {
            const of = renders.filter((each) => each.text === text).map(({ label }) => label)
            // A fanned cell's recorded hash is its first repeat's question: a later repeat may take another upstream reply.
            const checked = piece.kind !== 'fanned' || renders.some((each) => each.text === text && each.repeat === 1)
            const drift = checked && inputs !== undefined && textHash(text) !== inputs.hash ? ` (rendered now as \`${textHash(text)}\`; the batch recorded \`${inputs.hash}\`, so this may not be the question asked)` : ''
            return [
                `<details><summary>The question${distinct.length > 1 ? `, for ${of.join(', ')}` : ''}${drift}</summary>`, '', '```', text, '```', '', '</details>', '',
            ]
        })
        const replies = (await Promise.all(asked.map(async ({ label, bodies, repeat }) => {
            const { body, reply } = replyAt(bodies, cell, repeat)!
            const { text, right } = verdictOf(reply, expected)
            if (reply.calls !== undefined) {
                const { piece: own, options } = resolveFor(body)
                const result = own.kind === 'fanned' ? await fannedResult(own, cell, options, repeat, reply.calls) : undefined
                const built = result === undefined || 'problems' in result ? undefined : piece.reading?.builtResult?.(result.value)
                return [
                    `**${label}** → ${text}${mark(right)}`, '',
                    ...reply.calls.flatMap(({ key, answer, error, problems = [] }) => [
                        `*Call ${key}* → ${answer === undefined ? `error: ${error ?? 'no reply'}` : problems.length === 0 ? 'read' : `refused: ${problems.join('; ')}`}`, '',
                        ...(answer === undefined ? [] : replyMarkdown(answer, piece)), '',
                    ]),
                    ...(built === undefined ? [] : [`**Built:** ${built}`, '']),
                ]
            }
            const built = reply.reply === undefined ? undefined : await piece.reading?.built?.(reply.reply, cell)
            return [
                `**${label}** → ${text}${mark(right)}`, '', ...(reply.reply === undefined ? [] : replyMarkdown(reply.reply, piece)), '',
                ...(built === undefined ? [] : [`**Built:** ${built}`, '']),
            ]
        }))).flat()
        const title = titleOf(cell)
        return [
            `<a id="${cell}"></a>`,
            `## ${cell}${title === undefined ? '' : `: ${title}`}`,
            '',
            `**Expected:** ${expected === undefined ? 'open' : [expected].flat().join(' or ')}${lookFor === undefined ? '' : ` · *Look for:* ${lookFor}`}`,
            '',
            ...question,
            ...replies,
        ].join('\n')
    }))
    return [...header, ...summary, ...sections].join('\n')
}
