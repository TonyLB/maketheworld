//
// The reading tools (calibration/graphHarness/AGENT.md, "Reading"): what the focused-grounding cycle rebuilt by hand for each draft, now
// over the harness's records. The ledger of an arm's measurements, which drafts' notes cite by id; the per-cell comparison of measurements;
// a node's outputs tallied across combinations; the render a prompt slot would send now; and an entry's whole shape, read through the
// upstream entries' one-level records.
//
import {
    canonicalJson, readableShape, slotId,
    type Listed, type PromptRender, type RecordedPromptOutput, type RunRequest, type Shape, type SlotKey, type Source, type Template,
} from '../../llm/graph'
import { handleGraphRun } from '../graphRun/handleGraphRun'
import type { Corpus, Entry, Measurement, SampleCell, Tally } from './records'
import { runGraph } from './runGraph'
import { recordStore } from './store'

const cell = (text: string): string => text.replace(/\|/g, '\\|').replace(/\n/g, ' ')

const table = (header: readonly string[], rows: readonly (readonly string[])[]): string[] => [
    `| ${header.map(cell).join(' | ')} |`,
    `| ${header.map(() => '---').join(' | ')} |`,
    ...rows.map((row) => `| ${row.map(cell).join(' | ')} |`),
]

/** A tally as `right/of`, with refused and ungraded counts where there are any. */
const tallyText = ({ right, of, refused, ungraded }: Measurement['totals'][string]): string =>
    `${right}/${of}${refused === 0 ? '' : ` (${refused} refused)`}${ungraded === 0 ? '' : ` (${ungraded} ungraded)`}`

/** A total across a sample's samples, the spread: each sample's right count, then the `of` they share (`29, 31, 28 /42`), or each `right/of`. */
const spreadText = (name: string, perSample: readonly Readonly<Record<string, Tally>>[]): string => {
    const tallies = perSample.map((totals) => totals[name]).filter((tally): tally is Tally => tally !== undefined)
    const ofs = new Set(tallies.map(({ of }) => of))
    return ofs.size === 1 ? `${tallies.map(({ right }) => right).join(', ')} /${tallies[0].of}` : tallies.map(({ right, of }) => `${right}/${of}`).join(', ')
}

/** The ledger: an arm's measurements, oldest first, as a markdown table drafts' notes cite by id. A sample's totals show their spread. */
export const ledgerMarkdown = (measurements: readonly Measurement[]): string => {
    const sorted = [...measurements].sort((a, b) => a.takenAt.localeCompare(b.takenAt))
    return table(
        ['id', 'label', 'taken', 'kind', 'build', 'totals', 'keep'],
        sorted.map((measurement) => [
            measurement.id,
            measurement.label ?? '',
            measurement.takenAt,
            measurement.kind === 'sample' ? `sample ×${measurement.samples} (${measurement.extent})` : measurement.kind,
            measurement.build,
            Object.entries(measurement.totals).map(([name, tally]) => (measurement.kind === 'sample'
                ? `${name} ${tallyText(tally)} (${spreadText(name, measurement.perSample)})`
                : `${name} ${tallyText(tally)}`)).join('; '),
            measurement.keep?.reason ?? '',
        ]),
    ).join('\n')
}

type Row = { combination: string; expectation: string; element?: number }

const rowKey = ({ combination, expectation, element }: Row): string => `${combination}\u0000${expectation}\u0000${element ?? ''}`

/** A sample's cell for reading: the outcome alone where every sample gave it, as a run's reads; else the counts (`right 4, refused 2 /6`). */
export const sampleCellText = ({ outcomes, of }: Pick<SampleCell, 'outcomes' | 'of'>): string => {
    const counted = Object.entries(outcomes).filter(([, count]) => (count ?? 0) > 0).sort(([, a], [, b]) => (b ?? 0) - (a ?? 0))
    return counted.length === 1 && counted[0][1] === of ? counted[0][0] : `${counted.map(([outcome, count]) => `${outcome} ${count}`).join(', ')} /${of}`
}

/** A measurement's cells for comparing, by row: a run's outcome, a sample's counts; each with the expectation's version graded. */
const cellsOf = (measurement: Measurement): { row: Row; text: string; version: string }[] => (measurement.kind === 'sample'
    ? measurement.cells.map(({ combination, expectation, element, version, outcomes, of }) => ({
        row: { combination, expectation, ...(element === undefined ? {} : { element }) }, text: sampleCellText({ outcomes, of }), version,
    }))
    : measurement.verdicts.map(({ combination, expectation, element, outcome, version }) => ({
        row: { combination, expectation, ...(element === undefined ? {} : { element }) }, text: outcome, version,
    })))

/**
 * The per-cell comparison: for each combination, expectation and element, the outcome in each measurement (a sample's counts, or its
 * outcome alone where every sample agreed), the rows that moved alone; then the totals side by side. A sample's column is headed with its
 * size. A measurement graded under another version of an expectation than the first measurement's is marked with that version.
 */
export const compareMarkdown = (measurements: readonly Measurement[]): string => {
    const rows = new Map<string, Row>()
    const cells = measurements.map((measurement) => new Map(cellsOf(measurement).map(({ row, text, version }) => {
        rows.set(rowKey(row), row)
        return [rowKey(row), { text, version }]
    })))
    const firstVersion = (key: string): string | undefined => cells.map((byRow) => byRow.get(key)?.version).find((version) => version !== undefined)
    const moved = [...rows.entries()].flatMap(([key, row]) => {
        const values = cells.map((byRow) => {
            const found = byRow.get(key)
            if (found === undefined) {
                return '—'
            }
            return `${found.text}${found.version === firstVersion(key) ? '' : ` (@${found.version})`}`
        })
        return new Set(values).size > 1 ? [[row.combination, `${row.expectation}${row.element === undefined ? '' : ` [${row.element}]`}`, ...values]] : []
    })
    const ids = measurements.map((measurement) => `${measurement.label ?? measurement.id}${measurement.kind === 'sample' ? ` (×${measurement.samples})` : ''}`)
    const names = [...new Set(measurements.flatMap(({ totals }) => Object.keys(totals)))]
    return [
        ...(moved.length === 0 ? ['No cell moved.'] : table(['combination', 'expectation', ...ids], moved)),
        '',
        ...table(['total', ...ids], names.map((name) => [name, ...measurements.map(({ totals }) => (totals[name] === undefined ? '—' : tallyText(totals[name])))])),
    ].join('\n')
}

/** A field read by a dotted path (`reply`, `of.part`); the whole value with no path. */
const readPath = (value: unknown, path: string | undefined): unknown => (path === undefined
    ? value
    : path.split('.').reduce<unknown>((at, field) => (typeof at === 'object' && at !== null ? (at as Record<string, unknown>)[field] : undefined), value))

export type TallyRow = { value: string; count: number; combinations: string[] }

/**
 * A node's outputs in a working set, tallied across combinations: each distinct value (at a path, where one is given; each element's, for
 * a list) with its count and where it came from, and each refusal by its problem. Most frequent first.
 */
export const tallyNode = (entries: Iterable<Entry>, node: string, path?: string): TallyRow[] => {
    const counted = new Map<string, TallyRow>()
    const add = (value: string, combination: string) => {
        const found = counted.get(value) ?? { value, count: 0, combinations: [] }
        counted.set(value, { value, count: found.count + 1, combinations: [...found.combinations, combination] })
    }
    ;[...entries].filter(({ key }) => key.node === node).forEach(({ key, output, list: isList }) => {
        if ('problems' in output) {
            output.problems.forEach((problem) => add(`refused: ${problem}`, key.combination))
            return
        }
        const values = isList
            ? (output.value as Listed<unknown>).flatMap((element) => ('absent' in element ? [] : [element.value]))
            : [output.value]
        values.forEach((value) => {
            const read = readPath(value, path)
            add(typeof read === 'string' ? read : canonicalJson(read ?? null), key.combination)
        })
    })
    return [...counted.values()].sort((a, b) => b.count - a.count || a.value.localeCompare(b.value))
}

export type PreviewedSlot = {
    combination: string
    readable: string
    status: 'fresh' | 'stale' | 'blocked' | 'refused'
    /**
     * The renders the slot gives now, with their hashes: a fresh slot's, the text its recorded reply was sent (the hashes match); a stale
     * slot's, what it would send, one per element for a list prompt's changed elements.
     */
    renders: { of?: unknown; render: string; renderHash: string }[]
    /** The render hashes its entry records (one per element for a list): no text is recorded, so a stale slot's old text is not shown. */
    recorded: { of?: unknown; renderHash: string }[]
}

const recordedHashes = (entry: Entry | undefined): PreviewedSlot['recorded'] => {
    if (entry === undefined || !('value' in entry.output)) {
        return []
    }
    if (entry.list) {
        return (entry.output.value as Listed<RecordedPromptOutput<unknown>>).flatMap((element) => ('absent' in element ? [] : [{ of: element.of, renderHash: element.value.renderHash }]))
    }
    return [{ renderHash: (entry.output.value as RecordedPromptOutput<unknown>).renderHash }]
}

export type PreviewArgs = {
    study: { root: string; corpus: Corpus }
    arm: string
    template: string
    /** Its terminals are the prompt nodes to preview. */
    request: RunRequest
    templates?: Readonly<Record<string, Template>>
}

/**
 * The renders the request's terminal prompt slots would send now: a dry run in process, on the working tree's code (not the deployed
 * code, which `graph-coverage --dry-run` checks), with the arm's entries as candidates. A fresh slot shows its render rebuilt, the text
 * its reply was sent; a stale one the render it would send, beside the hash its entry records.
 */
export const previewRenders = async (args: PreviewArgs): Promise<{ refusals: string[] } | { slots: PreviewedSlot[]; problems: string[] }> => {
    const report = await runGraph({
        ...args,
        dryRun: true,
        send: async (payload) => handleGraphRun(JSON.parse(JSON.stringify(payload)) as Record<string, unknown>, {
            build: 'local',
            ...(args.templates === undefined ? {} : { templates: args.templates }),
        }),
    })
    if ('refusals' in report) {
        return report
    }
    const workingSet = recordStore(args.study.root).workingSet(args.arm)
    const slots = report.responses.flatMap(({ outcomes: byCombination }) => Object.values(byCombination).flat())
        .filter(({ key }) => args.request.terminals.includes(key.node))
        .map((outcome): PreviewedSlot => {
            const entry = workingSet.get(slotId(outcome.key))
            const readable = `${outcome.key.node}${outcome.key.variant === undefined ? '' : `@${outcome.key.variant}`} in ${outcome.key.combination}`
            const base = { combination: outcome.key.combination, readable, recorded: recordedHashes(entry) }
            const renders = (found: readonly PromptRender[] | undefined) => (found ?? []).map(({ of, render, renderHash }) => (of === undefined ? { render, renderHash } : { of, render, renderHash }))
            if (outcome.status === 'stale') {
                return { ...base, status: 'stale', renders: renders(outcome.renders) }
            }
            if (outcome.status === 'done') {
                return { ...base, status: 'fresh', renders: renders(outcome.renders) }
            }
            return { ...base, status: outcome.status, renders: [] }
        })
    const problems = report.batches.flatMap(({ status, combinations, problems: found }) => (status === 'failed' ? [`${combinations.join(',')}: ${(found ?? []).join('; ')}`] : []))
    return { slots, problems }
}

/** A preview as markdown: each slot's standing, then the render it would send, or for a fresh slot the render its reply was sent. */
export const previewMarkdown = (slots: readonly PreviewedSlot[]): string => slots.flatMap(({ readable, status, renders, recorded }) => {
    const block = (title: string, items: PreviewedSlot['renders']) => items.flatMap(({ of, render, renderHash }) => [
        `#### ${title}${of === undefined ? '' : ` ${canonicalJson(of)}`} (${renderHash})`, '', '```', render, '```', '',
    ])
    const hashes = recorded.map(({ of, renderHash }) => `${of === undefined ? '' : `${canonicalJson(of)} `}${renderHash}`).join(', ')
    return [
        `### ${readable}: ${status}`,
        '',
        ...(status === 'stale'
            ? [...block('Would send', renders), `Recorded: ${hashes === '' ? 'no entry' : hashes} (its text is not recorded)`, '']
            : block('Sent', renders)),
    ]
}).join('\n')

/**
 * An entry's whole shape, read by following its one-level record's ids through the upstream entries, each of which holds its own record
 * (an overwrite never changes a slot's shape, so whatever entry is in the slot now has the record referenced). An upstream slot with no
 * entry to look in (stranded by a template edit, or swept) is named in `unresolved`, its shape left empty.
 */
export const shapeOf = (entry: Pick<Entry, 'key' | 'shapeRecord'>, lookup: (id: string) => Entry | undefined): { shape: Shape; unresolved: string[] } => {
    const unresolved: string[] = []
    const walk = (of: Pick<Entry, 'key' | 'shapeRecord'>): Shape => Object.fromEntries(Object.entries(of.shapeRecord).map(([port, source]): [string, Source] => {
        if (!('node' in source)) {
            return [port, source]
        }
        const key: SlotKey = { node: source.node, ...(source.variant === undefined ? {} : { variant: source.variant }), combination: of.key.combination, shape: source.shape }
        const upstream = lookup(slotId(key))
        if (upstream === undefined) {
            unresolved.push(slotId(key))
        }
        return [port, { node: source.node, ...(source.variant === undefined ? {} : { variant: source.variant }), shape: upstream === undefined ? {} : walk(upstream) }]
    }))
    return { shape: walk(entry), unresolved }
}

export type NodeShape = { variant?: string; shape: string; readable: string; combinations: string[]; unresolved: string[] }

/**
 * A node's entries grouped by shape: each distinct shape once, readable (from an entry whose upstream could all be followed, where one
 * could), with the combinations recorded under it and every upstream slot that could not be followed.
 */
export const shapesOfNode = (entries: ReadonlyMap<string, Entry>, node: string): NodeShape[] => {
    const groups = new Map<string, { first: Entry; walked: { entry: Entry; shape: Shape; unresolved: string[] }[] }>()
    ;[...entries.values()].filter(({ key }) => key.node === node).forEach((entry) => {
        const id = `${entry.key.variant ?? ''}|${entry.key.shape}`
        const group = groups.get(id) ?? { first: entry, walked: [] }
        group.walked.push({ entry, ...shapeOf(entry, (slot) => entries.get(slot)) })
        groups.set(id, group)
    })
    return [...groups.values()].map(({ first, walked }): NodeShape => ({
        ...(first.key.variant === undefined ? {} : { variant: first.key.variant }),
        shape: first.key.shape,
        readable: readableShape((walked.find(({ unresolved }) => unresolved.length === 0) ?? walked[0]).shape),
        combinations: walked.map(({ entry }) => entry.key.combination),
        unresolved: walked.flatMap(({ unresolved }) => unresolved),
    })).sort((a, b) => b.combinations.length - a.combinations.length)
}

/** A node's shapes as markdown: each with its id, the combinations under it, its readable form, and what could not be followed. */
export const shapesMarkdown = (node: string, shapes: readonly NodeShape[]): string => shapes.flatMap(({ variant, shape, readable, combinations, unresolved }) => [
    `### ${node}${variant === undefined ? '' : `@${variant}`} ${shape} (${combinations.length}: ${combinations.join(', ')})`,
    '',
    readable,
    ...(unresolved.length === 0 ? [] : ['', `Not followed, no entry: ${unresolved.join(', ')}`]),
    '',
]).join('\n')
