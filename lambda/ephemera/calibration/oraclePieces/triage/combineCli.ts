//
// Grades the split from saved batches (`combine.ts`): the branch-only arm's results, paired by cell and repeat with a grounding
// batch's: the grounding alone (`triageGrounding`), or a whole triage batch, read for its grounding. The grounding batches' piece is read from
// their results, and must be one for all. Among the grounding batches, and among reach's, a later batch's call of a cell and repeat
// supersedes an earlier one's, each named on stderr. Given reach's batches too (`--reach`, triageReach's results, on one set of options for all),
// each pair is joined into its route (`join.ts`), and the route's counts follow the bar's. Prints each pair, then the counts as JSON. From
// lambda/ephemera:
//
//   npm run combine-triage -- <triageBranch results.json>... --grounding <triageGrounding, triageGroundingOnParse, triageSuitability or triage results.json>... [--reach <triageReach results.json>...]
//
import { readFileSync } from 'fs'
import type { PieceCall } from '../../pieceProbe/runPieceProbe'
import { combinedSummary, combinedText, combineTriage, latestCalls, type GroundingCall, type GroundingPiece, type ReachBatch } from './combine'

const USAGE = 'usage: npm run combine-triage -- <triageBranch results.json>... --grounding <triageGrounding, triageGroundingOnParse, triageSuitability or triage results.json>... [--reach <triageReach results.json>...]\n(later batches supersede earlier ones\' calls of a cell and repeat)'

const args = process.argv.slice(2)
const groundingAt = args.indexOf('--grounding')
const reachAt = args.indexOf('--reach')
const branchPaths = groundingAt === -1 ? [] : args.slice(0, groundingAt)
const groundingPaths = groundingAt === -1 ? [] : args.slice(groundingAt + 1, reachAt === -1 ? undefined : reachAt)
const reachPaths = reachAt === -1 ? undefined : args.slice(reachAt + 1)
if (branchPaths.length === 0 || groundingPaths.length === 0 || (reachPaths !== undefined && (reachAt < groundingAt || reachPaths.length === 0))) {
    console.error(USAGE)
    process.exit(1)
}

/** A saved response's calls, its piece checked against those allowed. The body is a JSON string or an object, depending on how it was saved. */
const callsOf = (path: string, allowed: readonly string[]): { piece: string; options?: unknown; calls: PieceCall[] } => {
    const results = JSON.parse(readFileSync(path, 'utf8'))
    const body = typeof results.body === 'string' ? JSON.parse(results.body) : results.body ?? results
    if (!allowed.includes(body.piece)) {
        console.error(`${path}: piece ${JSON.stringify(body.piece)}, where ${allowed.join(' or ')} is expected`)
        process.exit(1)
    }
    if (!Array.isArray(body.read)) {
        console.error(`${path}: no "read"`)
        process.exit(1)
    }
    return { piece: body.piece, ...(body.options === undefined ? {} : { options: body.options }), calls: body.read }
}

const branchCalls = branchPaths.flatMap((path) => callsOf(path, ['triageBranch']).calls)
/**
 * A grounding batch's calls as the join reads them: a fanned batch's rows each carry the batch's options (the upstream replies they were
 * planned from) and, as their latency, their slowest call's, since a row's calls run in parallel.
 */
const groundingCallsOf = (path: string): { piece: string; calls: GroundingCall[] } => {
    const { piece, options, calls } = callsOf(path, ['triageGrounding', 'triage', 'triageGroundingOnParse', 'triageSuitability'])
    if (piece !== 'triageGroundingOnParse' && piece !== 'triageSuitability') {
        return { piece, calls }
    }
    return { piece, calls: (calls as unknown as GroundingCall[]).map((row) => {
        const latencies = (row.calls ?? []).flatMap(({ cost }) => (cost?.latencyMs === undefined ? [] : [cost.latencyMs]))
        return { ...row, options, ...(latencies.length === 0 ? {} : { cost: { ...row.cost, latencyMs: Math.max(...latencies) } as PieceCall['cost'] }) }
    }) }
}
const groundings = groundingPaths.map(groundingCallsOf)
const groundingPieces = [...new Set(groundings.map(({ piece }) => piece))]
if (groundingPieces.length !== 1) {
    console.error(`the grounding batches are from ${groundingPieces.join(' and ')}: give batches of one piece`)
    process.exit(1)
}
/** An arm's calls, a later batch's superseding an earlier one's, each superseded call named on stderr. */
const latestOf = (arm: string, batches: readonly { calls: PieceCall[] }[]): PieceCall[] => {
    const { calls, superseded } = latestCalls(batches.map(({ calls: batch }) => batch))
    superseded.forEach(({ cell, repeat }) => console.error(`${arm}: ${cell}, repeat ${repeat}, superseded by a later batch`))
    return calls
}

const groundingCalls = latestOf('grounding', groundings)
const reaches = reachPaths?.map((path) => callsOf(path, ['triageReach']))
const reachOptions = [...new Set(reaches?.map(({ options }) => JSON.stringify(options ?? {})))]
if (reachOptions.length > 1) {
    console.error(`the reach batches ran on options ${reachOptions.join(' and ')}: give batches of one`)
    process.exit(1)
}
const reach: ReachBatch | undefined = reaches === undefined
    ? undefined
    : { calls: latestOf('reach', reaches), options: JSON.parse(reachOptions[0]) as ReachBatch['options'] }
// Building a fixture's scene logs, so its console output is dropped and the pairs written straight to stdout.
console.log = () => {}
console.info = () => {}
combineTriage(branchCalls, groundingCalls, groundingPieces[0] as GroundingPiece, reach).then((pairs) => {
    process.stdout.write(`${combinedText(pairs)}\n\n${JSON.stringify(combinedSummary(pairs), null, 2)}\n`)
}).catch((error: unknown) => {
    console.error(error instanceof Error ? error.message : String(error))
    process.exit(1)
})
