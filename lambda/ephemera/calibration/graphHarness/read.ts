//
// The reading tools (calibration/graphHarness/AGENT.md, "Reading"): what the focused-grounding cycle rebuilt by hand for each draft, now
// over the harness's records. The ledger of an arm's measurements, which drafts' notes cite by id; the per-cell comparison of measurements;
// a node's outputs tallied across combinations; and the render a prompt slot would send now.
//
import { canonicalJson, slotId, type Listed, type PromptOutput, type RunRequest, type Template } from '../../llm/graph'
import { handleGraphRun } from '../graphRun/handleGraphRun'
import type { Corpus, Entry, Measurement } from './records'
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

/** The ledger: an arm's measurements, oldest first, as a markdown table drafts' notes cite by id. */
export const ledgerMarkdown = (measurements: readonly Measurement[]): string => {
    const sorted = [...measurements].sort((a, b) => a.takenAt.localeCompare(b.takenAt))
    return table(
        ['id', 'label', 'taken', 'kind', 'build', 'totals', 'keep'],
        sorted.map(({ id, label, takenAt, kind, samples, extent, build, totals, keep }) => [
            id,
            label ?? '',
            takenAt,
            kind === 'sample' ? `sample ×${samples ?? '?'} (${extent ?? '?'})` : kind,
            build,
            Object.entries(totals).map(([name, tally]) => `${name} ${tallyText(tally)}`).join('; '),
            keep?.reason ?? '',
        ]),
    ).join('\n')
}

type Row = { combination: string; expectation: string; element?: number }

const rowKey = ({ combination, expectation, element }: Row): string => `${combination}\u0000${expectation}\u0000${element ?? ''}`

/**
 * The per-cell comparison: for each combination, expectation and element, the outcome in each measurement (a sample's outcomes joined),
 * the rows that moved alone; then the totals side by side. A measurement graded under another version of an expectation than the first
 * measurement's is marked with that version.
 */
export const compareMarkdown = (measurements: readonly Measurement[]): string => {
    const rows = new Map<string, Row>()
    const cells = measurements.map((measurement) => {
        const byRow = new Map<string, { outcomes: string[]; version: number }>()
        measurement.verdicts.forEach(({ combination, expectation, element, outcome, version }) => {
            const row = { combination, expectation, ...(element === undefined ? {} : { element }) }
            rows.set(rowKey(row), row)
            const found = byRow.get(rowKey(row)) ?? { outcomes: [], version }
            byRow.set(rowKey(row), { outcomes: [...found.outcomes, outcome], version })
        })
        return byRow
    })
    const firstVersion = (key: string): number | undefined => cells.map((byRow) => byRow.get(key)?.version).find((version) => version !== undefined)
    const moved = [...rows.entries()].flatMap(([key, row]) => {
        const values = cells.map((byRow) => {
            const found = byRow.get(key)
            if (found === undefined) {
                return '—'
            }
            return `${found.outcomes.join(',')}${found.version === firstVersion(key) ? '' : ` (v${found.version})`}`
        })
        return new Set(values).size > 1 ? [[row.combination, `${row.expectation}${row.element === undefined ? '' : ` [${row.element}]`}`, ...values]] : []
    })
    const ids = measurements.map(({ id, label }) => label ?? id)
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
    /** The renders it would send now: a stale slot's, one per element for a list prompt's changed elements. */
    renders: { of?: unknown; render: string }[]
    /** The render its entry was sent, where it has an entry (one per element for a list). */
    recorded: { of?: unknown; render: string }[]
}

const recordedRenders = (entry: Entry | undefined): PreviewedSlot['recorded'] => {
    if (entry === undefined || !('value' in entry.output)) {
        return []
    }
    if (entry.list) {
        return (entry.output.value as Listed<PromptOutput<unknown>>).flatMap((element) => ('absent' in element ? [] : [{ of: element.of, render: element.value.render }]))
    }
    return [{ render: (entry.output.value as PromptOutput<unknown>).render }]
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
 * code, which `graph-coverage --dry-run` checks), with the arm's entries as candidates. A fresh slot shows its recorded render; a stale one
 * the new render beside the recorded one.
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
            const base = { combination: outcome.key.combination, readable, recorded: recordedRenders(entry) }
            if (outcome.status === 'stale') {
                return { ...base, status: 'stale', renders: outcome.renders.map(({ of, render }) => (of === undefined ? { render } : { of, render })) }
            }
            return { ...base, status: outcome.status === 'done' ? 'fresh' : outcome.status, renders: [] }
        })
    const problems = report.batches.flatMap(({ status, combinations, problems: found }) => (status === 'failed' ? [`${combinations.join(',')}: ${(found ?? []).join('; ')}`] : []))
    return { slots, problems }
}

/** A preview as markdown: each slot's standing, then the render it would send, or the recorded render where it is fresh. */
export const previewMarkdown = (slots: readonly PreviewedSlot[]): string => slots.flatMap(({ readable, status, renders, recorded }) => {
    const block = (title: string, items: PreviewedSlot['renders']) => items.flatMap(({ of, render }) => [
        `#### ${title}${of === undefined ? '' : ` ${canonicalJson(of)}`}`, '', '```', render, '```', '',
    ])
    return [
        `### ${readable}: ${status}`,
        '',
        ...(status === 'stale' ? [...block('Would send', renders), ...block('Recorded', recorded)] : block('Recorded', recorded)),
    ]
}).join('\n')
