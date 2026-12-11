//
// Options for `triageSuitability` in tests: Gs3B's saved batches (`triage-Gs3B-1` to `-4`, every row once, the match on Pa7's parse
// replies) replayed in the keyed form, as `replay-upstream` writes them, with placeholder part texts. Gs3B's replies carry `Suits:` lines,
// which the match's contract reads and the suitability piece never shows. Read by the checks over the registry (its render pins and views)
// and the piece's tests. Never a payload.
//
import { readFileSync } from 'fs'
import { join } from 'path'
import { replayUpstream, type UpstreamBatch } from '../../pieceProbe/replayUpstream'
import { SAVED_BATCHES_DIR } from './savedBatches'
import type { SuitabilityOptions, SuitsTexts } from './suitability'

export const GS3B_BATCHES = ['triage-Gs3B-1-results.json', 'triage-Gs3B-2-results.json', 'triage-Gs3B-3-results.json', 'triage-Gs3B-4-results.json']

/** A saved batch's body, as `replay-upstream` reads it. */
export const savedBatchBody = (file: string): UpstreamBatch => {
    const results = JSON.parse(readFileSync(join(SAVED_BATCHES_DIR, file), 'utf8'))
    return typeof results.body === 'string' ? JSON.parse(results.body) : results.body
}

/** Placeholder part texts, each naming its part. */
export const PLACEHOLDER_SUITS_TEXTS: SuitsTexts = {
    parts: { target: 'The target text.', tool: 'The tool text.', vessel: 'The vessel text.', place: 'The place text.' },
}

/** Gs3B's match replies by key, with Pa7's parse replies they were planned from, and the placeholder texts. */
export const gs3bSuitabilityOptions = (): SuitabilityOptions => {
    const { options } = replayUpstream({}, GS3B_BATCHES.map(savedBatchBody)) as { options: Pick<SuitabilityOptions, 'upstream'> }
    return { upstream: options.upstream, texts: PLACEHOLDER_SUITS_TEXTS }
}
