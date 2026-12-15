//
// Saved probe batches kept as fixtures (`fixtures/`): each file a probe run's results, its `body` a JSON string (or object) whose `read`
// lists each call's cell, repeat and raw reply. Read by tests that check a reader against the replies Micro actually gave. The rest of the
// saved batches (`batches/`, AGENT.triageGroundingReader.planning.md) were deleted on 2026-12-15 (the graph harness plan's step 9), when the
// graph harness's archive held the marks; they are in git history at 3114d3477.
//
import { readFileSync } from 'fs'
import { join } from 'path'
import type { PieceGrade } from '../../pieceProbe/pieceAnswer'

/** One saved call: its cell, its repeat, the model's reply as written, and the grade the run gave it, where it saved one. */
export type SavedReply = { cell: string; repeat: number; answer: string; grade?: PieceGrade }

export const SAVED_BATCHES_DIR = join(__dirname, 'fixtures')

/** A saved batch's replies, by its file name in `fixtures/` (or a path), in the order the batch read them. */
export const savedReplies = (file: string): SavedReply[] => {
    const results = JSON.parse(readFileSync(file.includes('/') ? file : join(SAVED_BATCHES_DIR, file), 'utf8'))
    const body = typeof results.body === 'string' ? JSON.parse(results.body) : results.body ?? results
    return (body.read as SavedReply[]).map(({ cell, repeat, answer, grade }) => ({ cell, repeat, answer, ...(grade === undefined ? {} : { grade }) }))
}

/** One saved reply, by cell and repeat. */
export const savedReply = (file: string, cell: string, repeat = 1): string => {
    const found = savedReplies(file).find((reply) => reply.cell === cell && reply.repeat === repeat)
    if (found === undefined) {
        throw new Error(`${file} has no reply for ${cell} repeat ${repeat}`)
    }
    return found.answer
}
