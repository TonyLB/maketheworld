import { summarizeCost } from '../callCost'
import { calibrationJsonResponse } from '../calibrationResponse'
import { isNovaModel, type NovaModel } from '../../llm/novaModel'
import { MAX_DRAFT_CHARS, isDraftText } from '../sceneReasoning/handlers/runJudgeProbe'
import { textHash } from '../textHash'
import { PROBE_TEMPERATURE, type ProbeInvoke } from '../sceneReasoning/runSceneReasoningProbe'
import { runProbeCalls } from '../oracleLoop/runOracleProbe'
import { callProblems, fannedQuestion, gradeFannedRow, plannedRow, type AnyFannedPiece, type FannedCallRecord, type FannedRow, type PlannedRow } from './fannedPiece'
import { joinParts, promptFor, type Delivery, type RegisteredPiece, type RegistryEntry, type RenderedParts } from './oraclePiece'
import { pieceAnswer } from './pieceAnswer'
import { pieces as registeredPieces } from './pieces'
import { groupRead, runReadPiece, summarizeRead, tallyRead, type PreparedReadCell } from './readPiece'
import { runPieceProbe, summarizePiece, tallyPiece, type PreparedCell } from './runPieceProbe'

export type PieceProbeEvent = {
    type: 'PieceProbe'
    /** The registered piece's name, or a family's. */
    piece?: unknown
    /** Cell IDs of the piece; all of its cells by default. */
    cells?: unknown
    /** The draft's instructions, required: a piece has no built prompt. */
    instructions?: unknown
    repeats?: unknown
    model?: unknown
    /**
     * `user` (the default) or `system`: under `system`, the instructions and the render's system part go as system instructions and its
     * user part as the user message. Refused for a piece without `renderParts`.
     */
    delivery?: unknown
    /** Piece-specific, checked by the piece. A family's options name the stage in `stage`, and the rest are that stage's. */
    options?: unknown
}

export type PieceProbeDeps = { invoke?: ProbeInvoke; pieces?: Record<string, RegistryEntry> }

/**
 * The piece a payload runs: a plain piece as registered, or a family's stage named by `options.stage`, with the rest of the options for
 * that stage's `parseOptions`. A refusal when a family's stage is missing or isn't one of its stages.
 */
export const resolvePiece = (entry: RegistryEntry, options: unknown): { piece: RegisteredPiece; options: unknown; stage?: string } | string => {
    if (entry.kind !== 'family') {
        return { piece: entry, options }
    }
    const stages = Object.keys(entry.stages)
    const { stage, ...rest } = typeof options === 'object' && options !== null && !Array.isArray(options) ? options as Record<string, unknown> : {} as Record<string, unknown>
    if (typeof stage !== 'string' || !stages.includes(stage)) {
        return `${entry.name} is a family: options.stage must be one of: ${stages.join(', ')}`
    }
    return { piece: entry.stages[stage], options: rest, stage }
}

/** The piece probe's own cap (user): a piece's calls are short, and a sign of a piece too big is long calls, not a higher cap. */
export const PIECE_PROBE_CALL_CAP = 24

const refuse = (error: string) => calibrationJsonResponse(400, { error })

/** A call's id for `runProbeCalls`: its row and key, so no two calls of a payload share one. */
const fannedCallId = (cell: string, repeat: number, key: string): string => JSON.stringify([cell, repeat, key])

/**
 * A fanned piece's payload (calibration AGENT.md, "A fanned piece"): every row's calls planned and rendered before the first call (a
 * cell-data error refuses the payload; a row its fan-out refuses makes no call and is graded malformed), the cap counted on calls, then one
 * call per planned call, and each row graded on its replies (`gradeFannedRow`). Tallies and the summary are per row; `read` holds each row's
 * grade and its calls, never what was built from them. The render's system part isn't built for a fanned piece yet.
 */
const runFannedPiece = async ({ piece, ran, asked, instructions, repeats, model, delivery, options, invoke }: {
    piece: AnyFannedPiece
    ran: { piece: string; stage?: string }
    asked: readonly string[]
    instructions: string
    repeats: number
    model: NovaModel
    delivery: Delivery
    options: unknown
    invoke?: ProbeInvoke
}) => {
    if (delivery === 'system') {
        return refuse(`delivery system isn't built for a fanned piece: ${piece.name} renders its calls whole`)
    }
    const rows = asked.flatMap((cell) => Array.from({ length: repeats }, (_, index) => ({ cell, repeat: index + 1 })))
    const planned = await Promise.all(rows.map(async ({ cell, repeat }) => {
        try {
            return { cell, repeat, planned: await plannedRow(piece, cell, options, repeat) }
        } catch (error) {
            return { cell, repeat, error: error instanceof Error ? error.message : String(error) }
        }
    }))
    const failed = planned.find((row) => 'error' in row)
    if (failed !== undefined && 'error' in failed) {
        return refuse(`cell ${failed.cell}, repeat ${failed.repeat}: the fan-out or a render failed (${failed.error}), a cell-data error`)
    }
    const ready = planned as { cell: string; repeat: number; planned: PlannedRow }[]
    const prompts = ready.flatMap(({ cell, repeat, planned: row }) => ('problems' in row ? [] : row.calls.map(({ key, rendered }) => ({ id: fannedCallId(cell, repeat, key), ...promptFor(instructions, { rendered }) }))))
    if (prompts.length > PIECE_PROBE_CALL_CAP) {
        return refuse(`${prompts.length} calls (${ready.length} rows fanned out), over the cap of ${PIECE_PROBE_CALL_CAP}; trim cells or repeats`)
    }
    const calls = await runProbeCalls({ prompts, repeats: 1, model, ...(piece.maxTokens !== undefined ? { maxTokens: piece.maxTokens } : {}), ...(invoke !== undefined ? { invoke } : {}) })
    const fannedRows: FannedRow[] = await Promise.all(ready.map(async ({ cell, repeat, planned: row }): Promise<FannedRow> => {
        if ('problems' in row) {
            return { cell, repeat, grade: { malformed: row.problems.map((problem) => `fan-out: ${problem}`).join('; ') }, calls: [] }
        }
        const records = row.calls.map(({ key }): FannedCallRecord => {
            const call = calls.find(({ id }) => id === fannedCallId(cell, repeat, key))
            return { key, ...(call?.answer === undefined ? { error: call?.error ?? 'no call' } : { answer: call.answer }), ...(call?.cost === undefined ? {} : { cost: call.cost }) }
        })
        const read = callProblems(piece, row.calls, records)
        const withProblems = records.map((record) => ({ ...record, problems: read.find(({ key }) => key === record.key)?.problems ?? [] }))
        return { cell, repeat, grade: await gradeFannedRow(piece, cell, options, repeat, records), calls: withProblems }
    }))
    const prepared = asked.map((cell): PreparedCell => {
        const { expected, expectedAspects, lookFor } = piece.cells[cell]
        const first = ready.find((row) => row.cell === cell && row.repeat === 1)
        return {
            cell,
            ...(expected === undefined ? {} : { expected }),
            ...(expectedAspects === undefined ? {} : { expectedAspects }),
            ...(lookFor === undefined ? {} : { lookFor }),
            rendered: first === undefined ? '' : fannedQuestion(first.planned),
        }
    })
    const tallies = tallyPiece(prepared, fannedRows.map(({ cell, repeat, grade }) => ({ cell, repeat, grade })))
    return calibrationJsonResponse(200, {
        ...ran,
        model,
        temperature: PROBE_TEMPERATURE,
        repeats,
        delivery,
        options,
        instructions: { hash: textHash(instructions), chars: instructions.length },
        cells: tallies,
        summary: { ...summarizePiece(tallies), fannedCalls: calls.length },
        cost: summarizeCost(calls.map(({ cost }) => cost)),
        read: fannedRows,
    })
}

/**
 * A draft of one piece against its cells: each cell code doesn't answer is rendered after the instructions and called `repeats` times, and
 * each reply's `Answer:` is read against the piece's answer set and tallied against the cell's expected answer. Every refusal happens before
 * the first call. A piece with its own `grade` is graded by it in place of the `Answer:` read.
 */
export async function handlePieceProbe(event: PieceProbeEvent, deps: PieceProbeDeps = {}) {
    const pieces = deps.pieces ?? registeredPieces
    const names = Object.keys(pieces)
    const entry = typeof event.piece === 'string' ? pieces[event.piece] : undefined
    if (entry === undefined) {
        return refuse(`piece must be one of: ${names.length > 0 ? names.join(', ') : '(none registered)'}`)
    }
    const resolved = resolvePiece(entry, event.options)
    if (typeof resolved === 'string') {
        return refuse(resolved)
    }
    const { piece, stage } = resolved
    /** How the response names what ran: a family's name with its stage, or the piece's name. */
    const ran = stage === undefined ? { piece: piece.name } : { piece: entry.name, stage }
    const cellIds = Object.keys(piece.cells)
    const { cells = cellIds } = event
    if (!Array.isArray(cells) || cells.length === 0 || !cells.every((id) => typeof id === 'string' && cellIds.includes(id))) {
        return refuse(`cells must be a non-empty list of ${piece.name}'s cell IDs: ${cellIds.join(', ')}`)
    }
    const asked = [...new Set<string>(cells)]
    if (!isDraftText(event.instructions)) {
        return refuse(`instructions must be a draft: a non-empty string of at most ${MAX_DRAFT_CHARS} characters`)
    }
    const { instructions } = event
    const repeats = event.repeats === undefined ? 1 : event.repeats
    if (typeof repeats !== 'number' || !Number.isInteger(repeats) || repeats < 1) {
        return refuse('repeats must be an integer of at least 1')
    }
    const model: NovaModel = event.model === undefined ? 'NovaMicro' : event.model as NovaModel
    if (!isNovaModel(model)) {
        return refuse('model must be a NovaModel (NovaMicro or Nova2Lite)')
    }
    const deliveryValue = event.delivery === undefined ? 'user' : event.delivery
    if (deliveryValue !== 'user' && deliveryValue !== 'system') {
        return refuse('delivery must be user or system')
    }
    const delivery: Delivery = deliveryValue
    if (delivery === 'system' && piece.kind !== 'fanned' && piece.renderParts === undefined) {
        return refuse(`delivery system needs a piece that renders its two parts: ${stage === undefined ? piece.name : `${entry.name}'s ${stage} stage`} has no renderParts`)
    }
    const options = piece.parseOptions(resolved.options)
    if (typeof options === 'string') {
        return refuse(options)
    }
    if (piece.kind === 'fanned') {
        return runFannedPiece({ piece, ran, asked, instructions, repeats, model, delivery, options, invoke: deps.invoke })
    }
    const byCode = new Map(asked.map((id) => [id, piece.kind === 'read' ? undefined : piece.byCode?.(piece.cells[id])]))
    const called = asked.filter((id) => byCode.get(id) === undefined).length
    if (called * repeats > PIECE_PROBE_CALL_CAP) {
        return refuse(`${called} called cells x ${repeats} repeats = ${called * repeats} calls, over the cap of ${PIECE_PROBE_CALL_CAP}; trim cells or repeats`)
    }
    /**
     * One cell's render: under system delivery, its two parts, built once, and their join as its text; otherwise its render. A piece
     * without `renderParts` was refused system delivery above.
     */
    const renderCell = async (id: string): Promise<{ text: string; parts?: RenderedParts }> => {
        if (delivery === 'system') {
            const parts = await (piece.kind === 'read' ? piece.renderParts!(piece.cells[id], options) : piece.renderParts!(piece.cells[id], options))
            return { text: joinParts(parts), parts }
        }
        return { text: await (piece.kind === 'read' ? piece.render(piece.cells[id], options) : piece.render(piece.cells[id], options)) }
    }
    const rendered = await Promise.all(asked.map(async (id): Promise<{ id: string; text?: string; parts?: RenderedParts; error?: string }> => {
        try {
            return { id, ...await renderCell(id) }
        } catch (error) {
            return { id, error: error instanceof Error ? error.message : String(error) }
        }
    }))
    const failed = rendered.find(({ error }) => error !== undefined)
    if (failed !== undefined) {
        return refuse(`cell ${failed.id}: the render failed (${failed.error}), a cell-data error`)
    }
    if (piece.kind === 'read') {
        const readCells = rendered.map(({ id, text = '', parts }): PreparedReadCell => ({ cell: id, lookFor: piece.cells[id].lookFor, rendered: text, ...(parts === undefined ? {} : { parts }) }))
        const readCalls = await runReadPiece({
            cells: readCells, instructions, repeats, model, check: (reply, id) => piece.check(reply, piece.cells[id], readCells.find(({ cell }) => cell === id)?.rendered ?? '', options),
            ...(piece.maxTokens !== undefined ? { maxTokens: piece.maxTokens } : {}),
            ...(deps.invoke !== undefined ? { invoke: deps.invoke } : {}),
        })
        const readTallies = tallyRead(readCells, readCalls)
        return calibrationJsonResponse(200, {
            ...ran,
            model,
            temperature: PROBE_TEMPERATURE,
            repeats,
            delivery,
            options,
            instructions: { hash: textHash(instructions), chars: instructions.length },
            cells: readTallies,
            summary: summarizeRead(readTallies),
            cost: summarizeCost(readCalls.map(({ cost }) => cost)),
            read: groupRead(readCells, readCalls),
        })
    }
    const prepared = rendered.map(({ id, text = '', parts }): PreparedCell => {
        const answer = byCode.get(id)
        const { expected, expectedAspects, lookFor } = piece.cells[id]
        return {
            cell: id,
            ...(expected === undefined ? {} : { expected }),
            ...(expectedAspects === undefined ? {} : { expectedAspects }),
            ...(lookFor === undefined ? {} : { lookFor }),
            rendered: text,
            ...(parts === undefined ? {} : { parts }),
            ...(answer === undefined ? {} : { byCode: answer }),
        }
    })
    const grade = (reply: string, id: string) => (piece.grade !== undefined ? piece.grade(reply, piece.cells[id], prepared.find(({ cell }) => cell === id)?.rendered ?? '', options) : pieceAnswer(reply, piece.answers))

    const calls = await runPieceProbe({
        cells: prepared, instructions, grade, repeats, model,
        ...(piece.maxTokens !== undefined ? { maxTokens: piece.maxTokens } : {}),
        ...(deps.invoke !== undefined ? { invoke: deps.invoke } : {}),
    })
    const tallies = tallyPiece(prepared, calls)
    return calibrationJsonResponse(200, {
        ...ran,
        model,
        temperature: PROBE_TEMPERATURE,
        repeats,
        delivery,
        options,
        instructions: { hash: textHash(instructions), chars: instructions.length },
        cells: tallies,
        summary: summarizePiece(tallies),
        cost: summarizeCost(calls.map(({ cost }) => cost)),
        read: calls,
    })
}
