//
// An upstream piece's saved replies, carried in a payload's options (AGENT.triageParseGrounding.planning.md, TP-2): `{ upstream: { <piece>:
// { <cell>: [<reply at repeat 1>, <reply at repeat 2>, …] } } }`. The replies are what a model wrote, copied out of a saved batch and never
// read on the way (`replayUpstreamCli.ts`); the piece that takes them reads each with the upstream piece's own contract, in the Lambda, so
// the edge from it reruns on every call. Repeat r of a row takes the reply at r: a payload that holds one upstream reply fixed across
// repeats repeats it in the list, so which reply each call saw is in the payload itself.
//
// A fanned piece's replies are keyed (focusedGrounding Slice 2, 2026-12-09): `{ <piece>: { <cell>: [{ <key>: <reply>, … }, …] } }`, each
// repeat's entry a record of its calls' keys to their replies, a call with no reply left out. The piece that takes them names which of its
// upstream pieces are keyed.
//
// A trial stage's `upstream` (`stageInput.ts`) is another thing: a source name, `golden` or `lifted`, for inputs a cell carries.
//

/** One repeat's upstream reply: a piece's reply, or a fanned piece's replies by call key. */
export type UpstreamReply = string | Readonly<Record<string, string>>

/** The replies of upstream pieces, by piece name, then cell, each cell's in repeat order. */
export type UpstreamReplies = Record<string, Record<string, readonly UpstreamReply[]>>

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value)

const isKeyedReply = (value: unknown): value is Record<string, string> => isRecord(value) && Object.values(value).every((reply) => typeof reply === 'string')

/**
 * The `upstream` option read, holding the named pieces' replies: each a record of cells to non-empty lists of strings, or, for a piece
 * named in `keyed`, of records of keys to strings. The problem, where it isn't.
 */
export const readUpstreamReplies = (value: unknown, pieces: readonly string[], keyed: readonly string[] = []): UpstreamReplies | string => {
    const shape = `options.upstream must be { ${pieces.map((piece) => `${piece}: { <cell>: [${keyed.includes(piece) ? '{ <key>: <reply>, … }' : '<reply>'}, …] }`).join(', ')} }, a reply per repeat`
    if (!isRecord(value)) {
        return shape
    }
    const extra = Object.keys(value).filter((piece) => !pieces.includes(piece))
    const missing = pieces.filter((piece) => !(piece in value))
    if (extra.length > 0 || missing.length > 0) {
        return shape
    }
    const wellFormed = pieces.every((piece) => {
        const cells = value[piece]
        const isReply = keyed.includes(piece) ? isKeyedReply : (reply: unknown) => typeof reply === 'string'
        return isRecord(cells) && Object.values(cells).every((replies) => Array.isArray(replies) && replies.length > 0 && replies.every(isReply))
    })
    return wellFormed ? value as UpstreamReplies : shape
}

/**
 * The upstream piece's reply for a row: its cell's reply at the repeat. Throws where there is none, a payload error no redraft could fix, so
 * the probe refuses the payload before any call.
 */
export const upstreamReply = (upstream: UpstreamReplies, piece: string, cell: string, repeat: number): string => {
    const reply = upstream[piece]?.[cell]?.[repeat - 1]
    if (typeof reply !== 'string') {
        throw new Error(`no ${piece} reply for ${cell} at repeat ${repeat} in options.upstream`)
    }
    return reply
}

/** A fanned upstream piece's replies for a row, by call key: its cell's entry at the repeat. Throws where there is none, as `upstreamReply`. */
export const upstreamKeyedReplies = (upstream: UpstreamReplies, piece: string, cell: string, repeat: number): Readonly<Record<string, string>> => {
    const replies = upstream[piece]?.[cell]?.[repeat - 1]
    if (replies === undefined || typeof replies === 'string') {
        throw new Error(`no ${piece} replies by key for ${cell} at repeat ${repeat} in options.upstream`)
    }
    return replies
}
