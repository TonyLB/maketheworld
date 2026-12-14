//
// Copies an upstream piece's replies out of its saved batches into a payload's options (AGENT.triageParseGrounding.planning.md, TP-2;
// calibration AGENT.md, "A fanned piece"): `options.upstream.<piece>.<cell>`, a reply per repeat of the payload (`upstream.ts`). The
// replies are copied as the model wrote them and never read here: the piece that takes them reads each with the upstream piece's
// contract, in the Lambda, so one reader serves the probe, the join and the batch reader. Pure; its CLI was retired on 2026-12-14 (the graph harness plan, 8c3).
//

/**
 * A saved batch's body, as much of it as is copied from: its piece, each row's cell, repeat and reply, or, for a fanned piece, each row's
 * calls by key; and, for a fanned piece, the options it ran on, whose own `upstream` travels with its replies.
 */
export type UpstreamBatch = {
    piece: string
    options?: { upstream?: Record<string, Record<string, readonly unknown[]>> }
    read: readonly { cell: string; repeat: number; answer?: string; calls?: readonly { key: string; answer?: string }[] }[]
}

/** One row's replies as copied: a reply, or a fanned row's by key; and, for a fanned row, its batch's upstream replies at its cell and repeat. */
type CopiedRow = { reply: unknown; carried: Record<string, unknown> }

/** A fanned batch's row, its calls' replies by key (an errored call left out), with what its batch's own upstream gave it. Throws where that is missing. */
const fannedRow = (piece: string, batch: UpstreamBatch, cell: string, repeat: number, calls: readonly { key: string; answer?: string }[]): CopiedRow => ({
    reply: Object.fromEntries(calls.flatMap(({ key, answer }) => (answer === undefined ? [] : [[key, answer]]))),
    carried: Object.fromEntries(Object.entries(batch.options?.upstream ?? {}).map(([name, cells]) => {
        const carried = cells[cell]?.[repeat - 1]
        if (carried === undefined) {
            throw new Error(`the ${piece} batch's own upstream has no ${name} reply for ${cell} at repeat ${repeat}`)
        }
        return [name, carried]
    })),
})

/**
 * The payload with each of its cells given the upstream replies, a reply per repeat of the payload: the reply at the same repeat, or, given
 * `fixed`, the reply at that repeat for every repeat (one upstream reply held fixed while the piece repeats). A payload with no cells takes
 * every cell the batches hold. Every batch must be of one piece, and every cell and repeat asked must have a reply; a later batch's call of
 * a cell and repeat supersedes an earlier one's. Throws, naming what is missing.
 *
 * A fanned piece's batch (rows with `calls`, focusedGrounding Slice 2) gives the keyed form: each repeat a record of its calls' keys to
 * their replies, a call that errored left out, and a row refused before any call an empty record. Its row's own upstream replies, at the
 * same cell and repeat and from the same batch, are copied beside it, so a fanned piece's replies always travel with the replies they were
 * planned from.
 */
export const replayUpstream = (payload: Record<string, unknown>, batches: readonly UpstreamBatch[], fixed?: number): Record<string, unknown> => {
    const pieces = [...new Set(batches.map(({ piece }) => piece))]
    if (pieces.length !== 1) {
        throw new Error(`the batches must be of one piece; they are of ${pieces.length === 0 ? 'none' : pieces.join(' and ')}`)
    }
    const [piece] = pieces
    const rows = new Map(batches.flatMap((batch) => batch.read.flatMap(({ cell, repeat, answer, calls }): [string, CopiedRow][] => {
        if (calls !== undefined) {
            return [[`${cell} ${repeat}`, fannedRow(piece, batch, cell, repeat, calls)]]
        }
        return answer === undefined ? [] : [[`${cell} ${repeat}`, { reply: answer, carried: {} }]]
    })))
    const cells = Array.isArray(payload.cells) ? payload.cells as string[] : [...new Set(batches.flatMap(({ read }) => read.map(({ cell }) => cell)))]
    const repeats = typeof payload.repeats === 'number' ? payload.repeats : 1
    const missing: string[] = []
    const copied = Object.fromEntries(cells.map((cell) => [cell, Array.from({ length: repeats }, (_, index) => {
        const repeat = fixed ?? index + 1
        const row = rows.get(`${cell} ${repeat}`)
        if (row === undefined) {
            missing.push(`${cell} at repeat ${repeat}`)
        }
        return row ?? { reply: '', carried: {} }
    })]))
    if (missing.length > 0) {
        throw new Error(`no ${piece} reply saved for ${missing.join(', ')}`)
    }
    const carriedPieces = [...new Set(Object.values(copied).flatMap((each) => each.flatMap(({ carried }) => Object.keys(carried))))]
    const carried = Object.fromEntries(carriedPieces.map((name) => [name, Object.fromEntries(Object.entries(copied).map(([cell, each]) => [cell, each.map((row) => row.carried[name])]))]))
    const upstream = Object.fromEntries(Object.entries(copied).map(([cell, each]) => [cell, each.map(({ reply }) => reply)]))
    const options = typeof payload.options === 'object' && payload.options !== null ? payload.options as Record<string, unknown> : {}
    const held = typeof options.upstream === 'object' && options.upstream !== null ? options.upstream as Record<string, unknown> : {}
    return { ...payload, options: { ...options, upstream: { ...held, ...carried, [piece]: upstream } } }
}
