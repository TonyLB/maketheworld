//
// A fanned piece's rows (calibration AGENT.md, "A fanned piece"; AGENT.triageParseGrounding.planning.md, TP-10): the code that turns a row's
// saved replies into its result, shared by the probe that made the calls, the batch reader and any join that reads the batch later. It is the
// first step of the graph harness booked on the oracleLoop plan: a prompt node with a code node on either side.
//
// Only what a model wrote is saved and read back. A row's calls are planned again from the cell and the options (`fanOut`), each reply read
// again by the prompt node's contract, and the result built again (`fanIn`) every time, so a later fix to any of them reaches an old batch
// (the rule of the parse and grounding plan's TP-2: save and replay a node's output, and always rerun the edges).
//
import type { CallCost } from '../callCost'
import type { CellExpected, FannedPiece, FannedResult, RegisteredPiece } from './oraclePiece'
import type { PieceGrade } from './pieceAnswer'

/** A fanned piece with its own types erased, as the registry holds it. */
export type AnyFannedPiece = FannedPiece<unknown, unknown, unknown, unknown, unknown, CellExpected, unknown>

/** One call of a row, planned and rendered. */
export type PlannedCall = { key: string; inputs: unknown; rendered: string }

/** A row's calls, planned and rendered, with the fan-out's reading of the row where it gave one; or the problems that refuse the row before any call. */
export type PlannedRow = { calls: PlannedCall[]; row?: unknown } | { problems: string[] }

/** One call as a batch records it: its key, the model's reply or the error, its contract's problems (none when it read), and its cost. */
export type FannedCallRecord = { key: string; answer?: string; error?: string; problems?: string[]; cost?: CallCost }

/** One row as a batch records it: its cell and repeat, its grade, and its calls. Nothing built from the replies is kept. */
export type FannedRow = { cell: string; repeat: number; grade: PieceGrade; calls: FannedCallRecord[] }

/** A row's calls, planned by the piece's `fanOut` and each rendered. Throws where `fanOut` or a render does: a cell-data error. */
export const plannedRow = async (piece: AnyFannedPiece, id: string, options: unknown, repeat: number): Promise<PlannedRow> => {
    const planned = piece.fanOut(id, piece.cells[id], options, repeat)
    if ('problems' in planned) {
        return planned
    }
    const calls = await Promise.all(planned.calls.map(async ({ key, inputs }) => ({ key, inputs, rendered: await piece.render(inputs, options) })))
    return planned.row === undefined ? { calls } : { calls, row: planned.row }
}

/**
 * A row's question as one text, for a person and for the inputs hash a batch records: each call's render under its key. A cell's recorded
 * hash is its first repeat's, since a later repeat may take another upstream reply.
 */
export const fannedQuestion = (planned: PlannedRow): string =>
    ('problems' in planned
        ? `(no calls: ${planned.problems.join('; ')})`
        : planned.calls.length === 0 ? '(no calls)' : planned.calls.map(({ key, rendered }) => `--- call ${key} ---\n${rendered}`).join('\n\n'))

/** The texts a cell's calls are shown at its first repeat, in order: what a fanned cell renders as, for the checks over the registry. */
export const fannedRenders = async (piece: AnyFannedPiece, id: string, options: unknown): Promise<{ key: string; rendered: string }[]> => {
    const planned = await plannedRow(piece, id, options, 1)
    return 'problems' in planned ? [] : planned.calls.map(({ key, rendered }) => ({ key, rendered }))
}

/**
 * The texts a registered piece shows for a cell under its options: an answered or read piece's one render, or a fanned piece's call renders
 * at the first repeat, each under its key.
 */
export const cellRenders = async (piece: RegisteredPiece, id: string, options: unknown): Promise<{ key?: string; rendered: string }[]> => {
    if (piece.kind === 'fanned') {
        return fannedRenders(piece, id, options)
    }
    return [{ rendered: await (piece.kind === 'read' ? piece.render(piece.cells[id], options) : piece.render(piece.cells[id], options)) }]
}

/**
 * Each call's contract problems, by key: none where its reply read. A call with no reply has the error as its problem, and one the batch
 * holds no reply for says so.
 */
export const callProblems = (piece: AnyFannedPiece, planned: readonly PlannedCall[], replies: readonly Pick<FannedCallRecord, 'key' | 'answer' | 'error'>[]): { key: string; problems: string[]; value?: unknown }[] =>
    planned.map(({ key, inputs, rendered }) => {
        const reply = replies.find((each) => each.key === key)
        if (reply === undefined) {
            return { key, problems: ['no reply saved for this call'] }
        }
        if (reply.answer === undefined) {
            return { key, problems: [`error: ${reply.error ?? 'no reply'}`] }
        }
        const parsed = piece.contract.parse(reply.answer, { input: inputs, rendered })
        return 'problems' in parsed ? { key, problems: parsed.problems } : { key, problems: [], value: parsed.value }
    })

/**
 * A row's result from its saved replies: its calls planned again, each reply read by the contract, and the fan-in run on them. Problems,
 * each named by its call's key: the fan-out's, a call's, or the fan-in's.
 */
export const fannedResult = async (
    piece: AnyFannedPiece, id: string, options: unknown, repeat: number, replies: readonly Pick<FannedCallRecord, 'key' | 'answer' | 'error'>[],
): Promise<{ value: unknown } | { problems: string[] }> => {
    const planned = await plannedRow(piece, id, options, repeat)
    if ('problems' in planned) {
        return { problems: planned.problems.map((problem) => `fan-out: ${problem}`) }
    }
    const read = callProblems(piece, planned.calls, replies)
    const problems = read.flatMap(({ key, problems: each }) => each.map((problem) => `${key}: ${problem}`))
    if (problems.length > 0) {
        return { problems }
    }
    const results: FannedResult<unknown, unknown>[] = planned.calls.map(({ key, inputs, rendered }) => ({ key, inputs, rendered, value: read.find((each) => each.key === key)?.value }))
    const fannedIn = await piece.fanIn(piece.cells[id], results, planned.row)
    return 'problems' in fannedIn ? { problems: fannedIn.problems.map((problem) => `fan-in: ${problem}`) } : fannedIn
}

/** A row's grade from its saved replies: its result graded, or malformed with the problems that refused it. */
export const gradeFannedRow = async (
    piece: AnyFannedPiece, id: string, options: unknown, repeat: number, replies: readonly Pick<FannedCallRecord, 'key' | 'answer' | 'error'>[],
): Promise<PieceGrade> => {
    const result = await fannedResult(piece, id, options, repeat, replies)
    return 'problems' in result ? { malformed: result.problems.join('; ') } : piece.grade(result.value, piece.cells[id])
}
