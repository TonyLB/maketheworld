//
// The durability classifier's cost report (the durabilityFanOut plan, Slice 3 (b)): a sample's scratch read into what the classification of
// one plan cost, per condition. A plan's classification is its `judge` slot (the fan-out's list, whose cost carries its own wall time and
// each call's record) or its `judgeAll` slot (the sweep's one call). Calls are classed by what Bedrock reported of the cache: a **read** (some
// cache read, none written), a **write** (some written), or **uncached** (neither). Every figure is read from the record; nothing is
// estimated. Prices are not applied here: they are read from AWS's published rates on the day, into the notes.
//
import type { ConverseCost, ListCall } from '../../../llm/graph'
import type { SampleScratch } from '../../graphHarness/records'

/** One plan's classification as the record gives it. */
export type PlanCost = {
    sample: number
    combination: string
    node: string
    /** A list's own wall time, or the one call's. */
    wallMs: number
    calls: readonly ListCall[]
    cost: ConverseCost
}

export type CallClass = 'read' | 'write' | 'uncached'

export const callClass = ({ cacheReadInputTokens = 0, cacheWriteInputTokens = 0 }: ConverseCost): CallClass => (
    cacheWriteInputTokens > 0 ? 'write' : cacheReadInputTokens > 0 ? 'read' : 'uncached'
)

const CLASSIFYING = new Set(['judge', 'judgeAll'])

/** The plans a scratch's samples classified, each with its cost; a slot with no cost (reused, or refused before a call) is left out. */
export const planCostsOf = (scratch: SampleScratch): PlanCost[] => scratch.samples.flatMap(({ sample, outputs }) => outputs.flatMap((output): PlanCost[] => {
    const [nodeAndVariant, combination] = output.slot.split('|')
    const node = nodeAndVariant.split('@')[0]
    if (!CLASSIFYING.has(node) || output.cost === undefined) {
        return []
    }
    const { cost } = output
    const calls: readonly ListCall[] = cost.calls ?? [{ of: {}, startMs: 0, endMs: cost.ms, cost }]
    return [{ sample, combination, node, wallMs: cost.wallMs ?? cost.ms, calls, cost }]
}))

/** The middle value, the mean of the two middle ones for an even count; undefined for none. */
export const median = (values: readonly number[]): number | undefined => {
    if (values.length === 0) {
        return undefined
    }
    const sorted = [...values].sort((a, b) => a - b)
    const middle = Math.floor(sorted.length / 2)
    return sorted.length % 2 === 1 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2
}

const mean = (values: readonly number[]): number | undefined => (values.length === 0 ? undefined : values.reduce((sum, value) => sum + value, 0) / values.length)

const sum = (values: readonly (number | undefined)[]): number => values.reduce<number>((total, value) => total + (value ?? 0), 0)

/** A spread of figures: how many, their median, mean, least and most. */
export type Spread = { n: number; median?: number; mean?: number; min?: number; max?: number }

export const spreadOf = (values: readonly number[]): Spread => ({
    n: values.length,
    ...(values.length === 0 ? {} : { median: median(values), mean: mean(values), min: Math.min(...values), max: Math.max(...values) }),
})

/** The report: per plan, its wall time and tokens; per call, by class, Bedrock's latency and the lambda's own time. */
export type CostReport = {
    plans: number
    leaves: Spread
    wallMs: Spread
    /** Tokens, summed over every plan, then per plan on average. */
    tokens: { input: number; cacheWrite: number; cacheRead: number; output: number }
    perPlan: { input?: number; cacheWrite?: number; cacheRead?: number; output?: number }
    /** Each class of call: how many, and Bedrock's latency and the lambda's time for them. */
    byClass: Readonly<Record<CallClass, { latencyMs: Spread; ms: Spread }>>
    /** A list's first call to start, against the others: under warm-first, the call that writes the cache, and the rest. */
    firstCall: { latencyMs: Spread; ms: Spread }
    laterCalls: { latencyMs: Spread; ms: Spread }
}

export const costReportOf = (plans: readonly PlanCost[]): CostReport => {
    const calls = plans.flatMap(({ calls: each }) => each)
    const timing = (chosen: readonly ListCall[]) => ({
        latencyMs: spreadOf(chosen.flatMap(({ cost }) => (cost.latencyMs === undefined ? [] : [cost.latencyMs]))),
        ms: spreadOf(chosen.map(({ cost }) => cost.ms)),
    })
    const ordered = plans.map(({ calls: each }) => [...each].sort((a, b) => a.startMs - b.startMs))
    const tokens = {
        input: sum(plans.map(({ cost }) => cost.inputTokens)),
        cacheWrite: sum(plans.map(({ cost }) => cost.cacheWriteInputTokens)),
        cacheRead: sum(plans.map(({ cost }) => cost.cacheReadInputTokens)),
        output: sum(plans.map(({ cost }) => cost.outputTokens)),
    }
    const per = (total: number) => (plans.length === 0 ? undefined : total / plans.length)
    return {
        plans: plans.length,
        leaves: spreadOf(plans.map(({ calls: each }) => each.length)),
        wallMs: spreadOf(plans.map(({ wallMs }) => wallMs)),
        tokens,
        perPlan: { input: per(tokens.input), cacheWrite: per(tokens.cacheWrite), cacheRead: per(tokens.cacheRead), output: per(tokens.output) },
        byClass: {
            read: timing(calls.filter(({ cost }) => callClass(cost) === 'read')),
            write: timing(calls.filter(({ cost }) => callClass(cost) === 'write')),
            uncached: timing(calls.filter(({ cost }) => callClass(cost) === 'uncached')),
        },
        firstCall: timing(ordered.flatMap((each) => each.slice(0, 1))),
        laterCalls: timing(ordered.flatMap((each) => each.slice(1))),
    }
}

const round = (value: number | undefined): string => (value === undefined ? '—' : String(Math.round(value)))
const spreadLine = ({ n, median: middle, mean: average, min, max }: Spread): string => (
    n === 0 ? 'none' : `n ${n}, median ${round(middle)}, mean ${round(average)}, ${round(min)} to ${round(max)}`
)

/** The report as lines, for reading by hand. */
export const costReportLines = (report: CostReport): string[] => [
    `plans: ${report.plans}; leaves a plan: ${spreadLine(report.leaves)}`,
    `wall ms a plan: ${spreadLine(report.wallMs)}`,
    `tokens in all: input ${report.tokens.input}, cache write ${report.tokens.cacheWrite}, cache read ${report.tokens.cacheRead}, output ${report.tokens.output}`,
    `tokens a plan: input ${round(report.perPlan.input)}, cache write ${round(report.perPlan.cacheWrite)}, cache read ${round(report.perPlan.cacheRead)}, output ${round(report.perPlan.output)}`,
    ...(['read', 'write', 'uncached'] as const).flatMap((name) => [
        `${name} calls, Bedrock latency ms: ${spreadLine(report.byClass[name].latencyMs)}`,
        `${name} calls, lambda ms: ${spreadLine(report.byClass[name].ms)}`,
    ]),
    `first call, Bedrock latency ms: ${spreadLine(report.firstCall.latencyMs)}`,
    `later calls, Bedrock latency ms: ${spreadLine(report.laterCalls.latencyMs)}`,
]
