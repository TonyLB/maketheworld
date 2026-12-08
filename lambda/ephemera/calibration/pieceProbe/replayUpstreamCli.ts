//
// Writes a payload with an upstream piece's saved replies in its options (`replayUpstream.ts`), copied, never read. From lambda/ephemera:
//
//   npm run replay-upstream -- <payload.json> --from <results.json>... [--repeat N] --out <out.json>
//
// `--repeat N` holds the reply at repeat N fixed across every repeat of the payload; without it, repeat r takes the reply at r.
//
import { readFileSync, writeFileSync } from 'fs'
import { replayUpstream, type UpstreamBatch } from './replayUpstream'

const USAGE = 'usage: npm run replay-upstream -- <payload.json> --from <results.json>... [--repeat N] --out <out.json>'
const args = process.argv.slice(2)
const at = (flag: string) => args.indexOf(flag)
const [payloadPath] = args
const out = at('--out') === -1 ? undefined : args[at('--out') + 1]
const repeatText = at('--repeat') === -1 ? undefined : args[at('--repeat') + 1]
const from = at('--from') === -1 ? [] : args.slice(at('--from') + 1).filter((_, index, rest) => !rest.slice(0, index + 1).some((arg) => arg.startsWith('--')))
const fixed = repeatText === undefined ? undefined : Number(repeatText)
if (payloadPath === undefined || payloadPath.startsWith('--') || out === undefined || from.length === 0 || (fixed !== undefined && (!Number.isInteger(fixed) || fixed < 1))) {
    console.error(USAGE)
    process.exit(1)
}
// The saved response's body is a JSON string or an object, depending on how it was saved; a bare body is read as it is.
const bodyOf = (path: string): UpstreamBatch => {
    const results = JSON.parse(readFileSync(path, 'utf8'))
    return typeof results.body === 'string' ? JSON.parse(results.body) : results.body ?? results
}
try {
    const written = replayUpstream(JSON.parse(readFileSync(payloadPath, 'utf8')), from.map(bodyOf), fixed)
    writeFileSync(out, `${JSON.stringify(written, null, 2)}\n`)
    const upstream = (written.options as { upstream: Record<string, Record<string, string[]>> }).upstream
    Object.entries(upstream).forEach(([piece, cells]) => console.error(`${piece}: ${Object.keys(cells).length} cells, ${Object.values(cells)[0]?.length ?? 0} replies each`))
} catch (error) {
    console.error(error instanceof Error ? error.message : String(error))
    process.exit(1)
}
