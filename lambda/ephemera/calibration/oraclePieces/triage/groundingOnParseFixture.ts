//
// Options for `triageGroundingOnParse` in tests: G60's saved base replies (`triage-G60-1`, `-2`, every row once) as parse's, since parse's
// contract reads a reply's `Mentions:` and `In full:` and nothing after them. Read by the checks over the registry (its render pins and
// views) and the G60 cross-check. Never a payload: a payload's upstream is copied out of a batch by `replay-upstream`.
//
import type { GroundingOnParseOptions } from './groundingOnParse'
import { savedReplies } from './savedBatches'

export const G60_BASE_BATCHES = ['triage-G60-1-results.json', 'triage-G60-2-results.json']

/** G60's base replies, by cell, one reply each, as parse's upstream. */
export const g60Upstream = (): GroundingOnParseOptions => ({
    upstream: { triageParse: Object.fromEntries(G60_BASE_BATCHES.flatMap(savedReplies).map(({ cell, answer }) => [cell, [answer]])) },
})
