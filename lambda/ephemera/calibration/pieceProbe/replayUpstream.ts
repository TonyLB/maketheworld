//
// Copies an upstream piece's replies out of its saved batches into a payload's options (AGENT.triageParseGrounding.planning.md, TP-2;
// calibration AGENT.md, "A fanned piece"): `options.upstream.<piece>.<cell>`, a reply per repeat of the payload (`upstream.ts`). The
// replies are copied as the model wrote them and never read here: the piece that takes them reads each with the upstream piece's
// contract, in the Lambda, so one reader serves the probe, the join and the batch reader. Pure; the CLI is `replayUpstreamCli.ts`.
//

/** A saved batch's body, as much of it as is copied from: its piece, and each call's cell, repeat and reply. */
export type UpstreamBatch = { piece: string; read: readonly { cell: string; repeat: number; answer?: string }[] }

/**
 * The payload with each of its cells given the upstream replies, a reply per repeat of the payload: the reply at the same repeat, or, given
 * `fixed`, the reply at that repeat for every repeat (one upstream reply held fixed while the piece repeats). A payload with no cells takes
 * every cell the batches hold. Every batch must be of one piece, and every cell and repeat asked must have a reply; a later batch's call of
 * a cell and repeat supersedes an earlier one's. Throws, naming what is missing.
 */
export const replayUpstream = (payload: Record<string, unknown>, batches: readonly UpstreamBatch[], fixed?: number): Record<string, unknown> => {
    const pieces = [...new Set(batches.map(({ piece }) => piece))]
    if (pieces.length !== 1) {
        throw new Error(`the batches must be of one piece; they are of ${pieces.length === 0 ? 'none' : pieces.join(' and ')}`)
    }
    const [piece] = pieces
    const replies = new Map(batches.flatMap(({ read }) => read).filter(({ answer }) => answer !== undefined).map(({ cell, repeat, answer }) => [`${cell} ${repeat}`, answer as string]))
    const cells = Array.isArray(payload.cells) ? payload.cells as string[] : [...new Set(batches.flatMap(({ read }) => read.map(({ cell }) => cell)))]
    const repeats = typeof payload.repeats === 'number' ? payload.repeats : 1
    const missing: string[] = []
    const upstream = Object.fromEntries(cells.map((cell) => [cell, Array.from({ length: repeats }, (_, index) => {
        const repeat = fixed ?? index + 1
        const reply = replies.get(`${cell} ${repeat}`)
        if (reply === undefined) {
            missing.push(`${cell} at repeat ${repeat}`)
        }
        return reply ?? ''
    })]))
    if (missing.length > 0) {
        throw new Error(`no ${piece} reply saved for ${missing.join(', ')}`)
    }
    const options = typeof payload.options === 'object' && payload.options !== null ? payload.options as Record<string, unknown> : {}
    const held = typeof options.upstream === 'object' && options.upstream !== null ? options.upstream as Record<string, unknown> : {}
    return { ...payload, options: { ...options, upstream: { ...held, [piece]: upstream } } }
}
