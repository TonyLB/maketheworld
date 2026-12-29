//
// Grading (calibration/graphHarness/AGENT.md, "Grading"): a study's expectations applied to what a run recorded, leaving a measurement.
// Verdicts are derived: a matcher finds an expectation's element in a list node's output, and a named rubric judges it;
// a hand rubric's are ungraded here. Totals are named summaries in code; each node's own tally sits beside them, never summed into the
// whole-system ones. Graders run here, locally, over returned results: production runs the same graph and never grades.
//
import {
    canonicalJson, shortHash, slotId, slotsFor,
    type Listed, type NodeResult, type PlannedSlot, type RunRequest, type SlotKey, type Template,
} from '../../llm/graph'
import { graphTemplates } from '../graphRun/templates'
import { slotsContext, type StudyRecords } from './context'
import { coverage } from './coverage'
import {
    recordedVerdict,
    type Corpus, type Entry, type Expectation, type RunMeasurement, type SampleCell, type SampleMeasurement, type SampleScratch, type ScratchOutput,
    type Tally, type Verdict,
} from './records'
import { notProvidedBy, type Readouts } from './readouts'
import { genericRubrics, readPath, type Rubric } from './rubrics'
import { runGraph, type GraphRunSend, type RunGraphReport } from './runGraph'
import { recordStore, type RecordStore } from './store'

/** A named total over a measurement's verdicts (`route`, `wrongYes`, …), given the expectations by id. */
export type Summary = (verdicts: readonly Verdict[], expectations: ReadonlyMap<string, Expectation>) => Tally

/** What a study grades with: its expectations (hand-written, in TypeScript), its own rubrics beside the generic ones, its named totals. */
export type StudyGrading = {
    expectations: readonly Expectation[]
    rubrics?: Readonly<Record<string, Rubric>>
    summaries?: Readonly<Record<string, Summary>>
    /** The nodes it judges a graph by (`readouts.ts`): an expectation on an optional one the template lacks is not provided, not unreached. */
    readouts?: Readouts
}

/** A study as grading reads it: where its records are, its corpus, and how it grades. */
export type GradedStudy = { root: string; corpus: Corpus } & StudyGrading

/** One slot's output to grade: an entry's, or a sample's; when it was observed and, for a prompt node, its render's hash. */
export type GradedOutput = { output: NodeResult<unknown>; observedAt: string; renderHash?: string }

/** Counts verdicts into a tally: `noMatch`, `severalMatches` and `noEntry` count only in `of`. */
export const tallyOf = (verdicts: readonly Verdict[]): Tally => ({
    right: verdicts.filter(({ outcome }) => outcome === 'right').length,
    wrong: verdicts.filter(({ outcome }) => outcome === 'wrong').length,
    ungraded: verdicts.filter(({ outcome }) => outcome === 'ungraded').length,
    refused: verdicts.filter(({ outcome }) => outcome === 'refused').length,
    of: verdicts.length,
})

/** A summary over the verdicts of the expectations a test picks: how a study writes `route` (the join's) or a node's own tally. */
export const summaryOver = (picks: (expectation: Expectation) => boolean): Summary => (verdicts, expectations) =>
    tallyOf(verdicts.filter(({ expectation }) => { const found = expectations.get(expectation); return found !== undefined && picks(found) }))


const renderHashOf = (output: NodeResult<unknown>): string | undefined => {
    if (!('value' in output) || typeof output.value !== 'object' || output.value === null || Array.isArray(output.value)) {
        return undefined
    }
    const { renderHash } = output.value as { renderHash?: unknown }
    return typeof renderHash === 'string' ? renderHash : undefined
}

/** An entry as grading reads it. */
export const gradedOutputOf = (entry: Entry): GradedOutput => {
    const renderHash = renderHashOf(entry.output)
    return { output: entry.output, observedAt: entry.observedAt, ...(renderHash === undefined ? {} : { renderHash }) }
}

/** One expectation applied to one output: a verdict, or several where an `each` matcher matched several elements. */
const verdictsOn = (expectation: Expectation, rubric: Rubric | undefined, found: GradedOutput | undefined, sample: number | undefined): Verdict[] => {
    const base = { combination: expectation.combination, expectation: expectation.id, version: expectation.version, ...(sample === undefined ? {} : { sample }) }
    const noted = (note: string | undefined) => (note === undefined ? {} : { note })
    if (rubric === undefined) {
        return [{ ...base, outcome: 'ungraded', note: `no rubric named ${expectation.rubric.name}` }]
    }
    if (expectation.node === undefined) {
        return [{ ...base, ...rubric(expectation.rubric.params, undefined), ...noted(expectation.note) }]
    }
    if (found === undefined) {
        return [{ ...base, outcome: 'noEntry' }]
    }
    if ('problems' in found.output) {
        return [{ ...base, outcome: 'refused', given: found.output.problems }]
    }
    const { value } = found.output
    const judge = (given: unknown, element?: number): Verdict => {
        const { outcome, note } = rubric(expectation.rubric.params, given)
        return { ...base, ...(element === undefined ? {} : { element }), outcome, given, ...noted(note ?? (outcome === 'ungraded' ? expectation.note : undefined)) }
    }
    if (expectation.matcher === undefined) {
        return [judge(value)]
    }
    if (!Array.isArray(value)) {
        return [{ ...base, outcome: 'noMatch', given: value, note: 'the output is not a list' }]
    }
    const { where, cardinality } = expectation.matcher
    const matches = (value as Listed<unknown>).flatMap((element, index) => (
        !('absent' in element) && Object.entries(where).every(([path, wanted]) => canonicalJson(readPath(element, path)) === canonicalJson(wanted))
            ? [{ element, index }]
            : []
    ))
    if (matches.length === 0) {
        return [{ ...base, outcome: 'noMatch', given: (value as Listed<unknown>).map(({ of }) => of) }]
    }
    if (cardinality === 'one' && matches.length > 1) {
        return [{ ...base, outcome: 'severalMatches', given: matches.map(({ element }) => element.of) }]
    }
    return matches.map(({ element, index }) => judge((element as { value: unknown }).value, index))
}

export type Graded = {
    verdicts: Verdict[]
    /** Combination -> slot id -> the output graded. */
    graded: Record<string, Record<string, { observedAt: string; renderHash?: string }>>
    /** Combination -> the slots graded with no entry (`noEntry`). */
    unfilled: Record<string, SlotKey[]>
    /** Expectations on a node the request doesn't reach, or in a combination it doesn't name: reported, not graded. */
    unreached: string[]
    /** Expectations on an optional readout the template lacks (`readouts.ts`), by readout: the count, reported, not graded. */
    notProvided: Record<string, number>
}

/** The expectations of the request's combinations applied to the planned slots' outputs (`read`), one sample's or the recorded entries'. */
export const gradeSlots = (
    grading: StudyGrading, slots: readonly Pick<PlannedSlot, 'key'>[], combinations: readonly string[], read: (slot: Pick<PlannedSlot, 'key'>) => GradedOutput | undefined, sample?: number,
    template?: Pick<Template, 'nodes'>,
): Graded => {
    const rubrics = { ...genericRubrics, ...(grading.rubrics ?? {}) }
    const graded: Graded['graded'] = {}
    const unfilled: Graded['unfilled'] = {}
    const unreached: string[] = []
    const notProvided: Record<string, number> = {}
    const verdicts = grading.expectations.filter(({ combination }) => combinations.includes(combination)).flatMap((expectation) => {
        const rubric = rubrics[expectation.rubric.name]
        if (expectation.node === undefined) {
            return verdictsOn(expectation, rubric, undefined, sample)
        }
        const slot = slots.find(({ key }) => key.node === expectation.node && key.combination === expectation.combination)
        if (slot === undefined && notProvidedBy(grading.readouts, template, expectation.node)) {
            notProvided[expectation.node] = (notProvided[expectation.node] ?? 0) + 1
            return []
        }
        if (slot === undefined) {
            unreached.push(`${expectation.id}: ${expectation.node} is not reached by the request in ${expectation.combination}`)
            return []
        }
        const found = read(slot)
        if (found !== undefined) {
            graded[expectation.combination] = {
                ...(graded[expectation.combination] ?? {}),
                [slotId(slot.key)]: { observedAt: found.observedAt, ...(found.renderHash === undefined ? {} : { renderHash: found.renderHash }) },
            }
        } else if (!(unfilled[expectation.combination] ?? []).some((key) => slotId(key) === slotId(slot.key))) {
            unfilled[expectation.combination] = [...(unfilled[expectation.combination] ?? []), slot.key]
        }
        return verdictsOn(expectation, rubric, found, sample)
    })
    return { verdicts, graded, unfilled, unreached, notProvided }
}

/** The totals: the study's named summaries, and each node's own tally beside them (`node:<id>`). */
export const totalsOf = (grading: StudyGrading, verdicts: readonly Verdict[]): Record<string, Tally> => {
    const byId = new Map(grading.expectations.map((expectation) => [expectation.id, expectation]))
    const nodes = [...new Set(grading.expectations.flatMap(({ node }) => (node === undefined ? [] : [node])))]
    return {
        ...Object.fromEntries(Object.entries(grading.summaries ?? {}).map(([name, summary]) => [name, summary(verdicts, byId)])),
        ...Object.fromEntries(nodes.flatMap((node) => {
            const tally = summaryOver((expectation) => expectation.node === node)(verdicts, byId)
            return tally.of === 0 ? [] : [[`node:${node}`, tally]]
        })),
    }
}

/** A measurement's id: when it was taken, compact, and its label where it has one. */
export const measurementId = (takenAt: string, label?: string): string => {
    const stamp = takenAt.replace(/[-:]/g, '').replace(/\.\d+/, '')
    const slug = label === undefined ? '' : `-${label.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')}`
    return `${stamp}${slug}`
}

export type GradeArgs = {
    study: GradedStudy
    arm: string
    template: string
    request: RunRequest
    label?: string
    now?: () => string
    templates?: Readonly<Record<string, Template>>
}

/** A grading's report: the measurement to write, and the verdicts with what was given, for reading the misses now (`missLines`). */
export type GradeReport = { refusals: string[] } | { measurement: RunMeasurement; verdicts: Verdict[]; unreached: string[]; notProvided: Record<string, number>; warnings: string[] }

type Plan = { template: Template; store: RecordStore; records: StudyRecords; slots: PlannedSlot[] }

const planOf = (args: Pick<GradeArgs, 'study' | 'arm' | 'template' | 'request' | 'templates'>): Plan | { refusals: string[] } => {
    const templates = args.templates ?? graphTemplates
    const template = templates[args.template]
    if (template === undefined) {
        return { refusals: [`template ${args.template} is not registered; one of: ${Object.keys(templates).join(', ')}`] }
    }
    const store = recordStore(args.study.root)
    const records = { corpus: args.study.corpus, pins: store.pinIndex(), config: store.readArmConfig(args.arm) }
    const planned = slotsFor(template, args.request, slotsContext(records))
    return 'refusals' in planned ? planned : { template, store, records, slots: planned.slots }
}

/** A run's measurement: its verdicts recorded without what was given, its totals counted from them. */
export const measurementOf = (
    args: Pick<GradeArgs, 'study' | 'arm' | 'template' | 'request' | 'label'>, takenAt: string, build: string, graded: Graded,
): RunMeasurement => {
    const { combinations, ...request } = args.request
    return {
        id: measurementId(takenAt, args.label),
        arm: args.arm,
        takenAt,
        ...(args.label === undefined ? {} : { label: args.label }),
        kind: 'run',
        template: args.template,
        request,
        combinations,
        build,
        graded: graded.graded,
        unfilled: graded.unfilled,
        verdicts: graded.verdicts.map(recordedVerdict),
        totals: totalsOf(args.study, graded.verdicts),
    }
}

/** A sampling's cells: each combination, expectation and element, with how many samples gave each outcome, in the order first graded. */
export const sampleCellsOf = (verdicts: readonly Verdict[]): SampleCell[] => [...verdicts.reduce((cells, { combination, expectation, element, version, outcome }) => {
    const key = `${combination}\u0000${expectation}\u0000${element ?? ''}`
    const found = cells.get(key) ?? { combination, expectation, ...(element === undefined ? {} : { element }), version, outcomes: {}, of: 0 }
    return new Map(cells).set(key, { ...found, outcomes: { ...found.outcomes, [outcome]: (found.outcomes[outcome] ?? 0) + 1 }, of: found.of + 1 })
}, new Map<string, SampleCell>()).values()]

/** A sampling's measurement: its summary: the summed totals, each sample's, and each cell's counts; no verdicts, no outputs. */
export const sampleSummaryOf = (
    args: Pick<GradeArgs, 'study' | 'arm' | 'template' | 'request' | 'label'>, takenAt: string, build: string,
    sampled: readonly (readonly Verdict[])[], extent: 'node' | 'chain',
): SampleMeasurement => {
    const { combinations, ...request } = args.request
    const verdicts = sampled.flat()
    return {
        id: measurementId(takenAt, args.label),
        arm: args.arm,
        takenAt,
        ...(args.label === undefined ? {} : { label: args.label }),
        kind: 'sample',
        samples: sampled.length,
        extent,
        template: args.template,
        request,
        combinations,
        build,
        totals: totalsOf(args.study, verdicts),
        perSample: sampled.map((one) => totalsOf(args.study, one)),
        cells: sampleCellsOf(verdicts),
    }
}

/**
 * The arm's recorded entries for the request graded against the study's expectations: a measurement, which the caller writes. Entries a
 * lookup finds stale (a code node's, by contract or shape) are graded as recorded and named in the warnings; a run refreshes them.
 */
export const grade = (args: GradeArgs): GradeReport => {
    const plan = planOf(args)
    if ('refusals' in plan) {
        return plan
    }
    const workingSet = plan.store.workingSet(args.arm)
    const graded = gradeSlots(args.study, plan.slots, args.request.combinations, (slot) => {
        const entry = workingSet.get(slotId(slot.key))
        return entry === undefined ? undefined : gradedOutputOf(entry)
    }, undefined, plan.template)
    const report = coverage(plan.template, args.request, plan.records, workingSet)
    const warnings = 'refusals' in report ? [] : report.slots
        .filter(({ status }) => status === 'staleByContract' || status === 'staleByShape')
        .map(({ readable, status, reasons }) => `${readable} is ${status} (${reasons.join('; ')}): graded as recorded; a run refreshes it`)
    const takenAt = (args.now ?? (() => new Date().toISOString()))()
    const build = plan.store.readBuildMark(args.arm)?.build ?? 'unknown'
    return { measurement: measurementOf(args, takenAt, build, graded), verdicts: graded.verdicts, unreached: graded.unreached, notProvided: graded.notProvided, warnings }
}

export type SampleArgs = GradeArgs & {
    send: GraphRunSend
    times: number
    /** `node`: every input held at its entry, so only the terminals vary; `chain`: the whole chain runs live. */
    extent: 'node' | 'chain'
    perCall?: number
    /**
     * A cold sample (the durabilityFanOut plan's DF-3): this trial id, with each sample's index, is the run's cache marker, so every
     * sample and combination writes its prompt cache afresh (`RunOptions.cacheMarker`).
     */
    cold?: string
}

export type SampleReport = { refusals: string[] } | {
    measurement: SampleMeasurement
    /** Every sample's verdicts, with what was given and the sample's index, for reading the misses now. */
    verdicts: Verdict[]
    /** What `--scratch` writes: the verdicts and the outputs, per sample; the caller writes it or lets it go. */
    scratch: SampleScratch
    unreached: string[]
    notProvided: Record<string, number>
    failures: string[]
}

/**
 * Sampling: the request run `times` more, recording nothing, each sample graded, and the grades summarized into one measurement.
 * A slot a sample reused (an input held at its entry) is graded on that entry. The per-sample verdicts and the outputs are
 * returned as scratch, for the caller to write where it is asked to.
 */
export const sample = async (args: SampleArgs): Promise<SampleReport> => {
    const plan = planOf(args)
    if ('refusals' in plan) {
        return plan
    }
    if (args.extent === 'node' && !plan.slots.some(({ kind, key }) => kind === 'prompt' && args.request.terminals.includes(key.node))) {
        return { refusals: ['a node sample varies only the prompt nodes among its terminals, and there are none: name the prompt node to sample in the terminals'] }
    }
    const workingSet = plan.store.workingSet(args.arm)
    const runs: { report: RunGraphReport; index: number }[] = []
    for (let index = 0; index < args.times; index += 1) {
        runs.push({
            index,
            report: await runGraph({
                study: args.study, arm: args.arm, template: args.template, request: args.request, send: args.send, sample: args.extent,
                ...(args.cold === undefined ? {} : { cacheMarker: `${args.cold}.${index}` }),
                ...(args.perCall === undefined ? {} : { perCall: args.perCall }),
                ...(args.templates === undefined ? {} : { templates: args.templates }),
            }),
        })
    }
    const failures = runs.flatMap(({ report, index }) => ('refusals' in report
        ? report.refusals.map((problem) => `sample ${index}: ${problem}`)
        : report.batches.filter(({ status }) => status === 'failed').map(({ combinations, problems }) => `sample ${index}: ${combinations.join(',')} failed: ${(problems ?? []).join('; ')}`)))
    const sampled = runs.map(({ report, index }) => {
        const outcomes = 'refusals' in report ? [] : report.responses.flatMap(({ outcomes: byCombination }) => Object.values(byCombination).flat())
        const byId = new Map(outcomes.map((outcome) => [slotId(outcome.key), outcome]))
        return gradeSlots(args.study, plan.slots, args.request.combinations, (slot) => {
            const outcome = byId.get(slotId(slot.key))
            if (outcome === undefined || (outcome.status !== 'done' && outcome.status !== 'refused')) {
                return undefined
            }
            if (outcome.status === 'refused') {
                return { output: { problems: outcome.problems }, observedAt: outcome.observedAt }
            }
            if (outcome.origin === 'reused' || !('output' in outcome)) {
                const entry = workingSet.get(slotId(slot.key))
                return entry === undefined ? undefined : gradedOutputOf(entry)
            }
            const output = { value: outcome.output }
            const renderHash = renderHashOf(output)
            return { output, observedAt: outcome.observedAt, ...(renderHash === undefined ? {} : { renderHash }) }
        }, index, plan.template)
    })
    const takenAt = (args.now ?? (() => new Date().toISOString()))()
    const builds = runs.flatMap(({ report }) => ('refusals' in report ? [] : report.responses.map(({ build }) => build)))
    const measurement = sampleSummaryOf(args, takenAt, [...new Set(builds)].join(',') || 'unknown', sampled.map(({ verdicts }) => verdicts), args.extent)
    const scratch: SampleScratch = {
        measurement: measurement.id,
        arm: args.arm,
        takenAt,
        samples: runs.map(({ report, index }) => ({
            sample: index,
            verdicts: sampled[index].verdicts,
            outputs: 'refusals' in report ? [] : report.responses.flatMap(({ outcomes: byCombination }) => Object.values(byCombination).flat())
                .flatMap((outcome): ScratchOutput[] => {
                    if ((outcome.status !== 'done' && outcome.status !== 'refused') || outcome.origin === 'reused') {
                        return []
                    }
                    const slot = slotId(outcome.key)
                    const cost = outcome.cost === undefined ? {} : { cost: outcome.cost }
                    return [outcome.status === 'refused' ? { slot, problems: outcome.problems, ...cost } : { slot, output: outcome.output, ...cost }]
                }),
        })),
    }
    return {
        measurement,
        verdicts: sampled.flatMap(({ verdicts }) => verdicts),
        scratch,
        unreached: sampled[0]?.unreached ?? [],
        notProvided: sampled[0]?.notProvided ?? {},
        failures,
    }
}

/** The expectations not provided, a line per readout: an optional readout the template lacks, so nothing is wrong. */
export const notProvidedLines = (notProvided: Readonly<Record<string, number>>, template: string): string[] => Object.entries(notProvided)
    .map(([node, count]) => `not provided by ${template}: ${node} (${count} expectation${count === 1 ? '' : 's'}, an optional readout)`)

/** Verdicts that aren't right, as lines for reading: grading's, with what was given. */
export const missLines = (verdicts: readonly Verdict[]): string[] => verdicts
    .filter(({ outcome }) => outcome !== 'right')
    .map(({ combination, expectation, element, sample: index, outcome, given, note }) => [
        `${combination} ${expectation}${element === undefined ? '' : ` [${element}]`}${index === undefined ? '' : ` (sample ${index})`}: ${outcome}`,
        ...(given === undefined ? [] : [`given ${shortJson(given)}`]),
        ...(note === undefined ? [] : [note]),
    ].join('; '))

/** A value as one line, cut short where it is long. */
export const shortJson = (value: unknown, limit = 160): string => {
    const text = JSON.stringify(value) ?? 'undefined'
    return text.length <= limit ? text : `${text.slice(0, limit)}… (${shortHash(text)})`
}
