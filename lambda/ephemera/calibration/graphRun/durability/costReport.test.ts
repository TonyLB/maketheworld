import type { SampleScratch } from '../../graphHarness/records'
import { callClass, costReportOf, median, planCostsOf, spreadOf } from './costReport'

// The durabilityFanOut plan's Slice 3 (b): a sample's scratch read into each plan's classification cost.

const call = (key: string, startMs: number, endMs: number, cost: Record<string, number>) => ({ of: { path: key }, startMs, endMs, cost: { ms: endMs - startMs, ...cost } })

const scratch: SampleScratch = {
    measurement: 'm',
    arm: 'a',
    takenAt: 't',
    samples: [{
        sample: 0,
        verdicts: [],
        outputs: [
            { slot: 'leaves|DU-1|s', output: [] },
            {
                slot: 'judge@d1p|DU-1|s',
                output: [],
                cost: {
                    ms: 1500, latencyMs: 1000, inputTokens: 30, outputTokens: 6, cacheWriteInputTokens: 1500, cacheReadInputTokens: 3000, wallMs: 1100,
                    calls: [
                        call('a', 0, 600, { latencyMs: 400, inputTokens: 10, outputTokens: 2, cacheWriteInputTokens: 1500 }),
                        call('b', 600, 1050, { latencyMs: 300, inputTokens: 10, outputTokens: 2, cacheReadInputTokens: 1500 }),
                        call('c', 600, 1100, { latencyMs: 300, inputTokens: 10, outputTokens: 2, cacheReadInputTokens: 1500 }),
                    ],
                },
            },
            { slot: 'judgeAll|DU-2|s', output: {}, cost: { ms: 700, latencyMs: 650, inputTokens: 1600, outputTokens: 160 } },
            { slot: 'judge|DU-3|s', output: [] },
        ],
    }],
}

describe('the cost report', () => {
    it('takes each plan\'s classifying slot that made calls, a sweep as one call', () => {
        const plans = planCostsOf(scratch)
        expect(plans.map(({ combination, node, wallMs, calls }) => [combination, node, wallMs, calls.length])).toEqual([['DU-1', 'judge', 1100, 3], ['DU-2', 'judgeAll', 700, 1]])
    })

    it('classes calls by what the cache reported', () => {
        expect(callClass({ ms: 1, cacheWriteInputTokens: 5, cacheReadInputTokens: 5 })).toBe('write')
        expect(callClass({ ms: 1, cacheReadInputTokens: 5 })).toBe('read')
        expect(callClass({ ms: 1 })).toBe('uncached')
    })

    it('reports wall time, tokens, and each class\'s latency, the first call apart from the rest', () => {
        const report = costReportOf(planCostsOf(scratch))
        expect(report.plans).toBe(2)
        expect(report.wallMs).toMatchObject({ n: 2, median: 900, min: 700, max: 1100 })
        expect(report.tokens).toEqual({ input: 1630, cacheWrite: 1500, cacheRead: 3000, output: 166 })
        expect(report.byClass.read.latencyMs).toMatchObject({ n: 2, median: 300 })
        expect(report.byClass.write.latencyMs).toMatchObject({ n: 1, median: 400 })
        expect(report.byClass.uncached.latencyMs).toMatchObject({ n: 1, median: 650 })
        expect(report.firstCall.latencyMs).toMatchObject({ n: 2, median: 525 })
        expect(report.laterCalls.latencyMs).toMatchObject({ n: 2, median: 300 })
    })

    it('takes medians and spreads', () => {
        expect(median([3, 1, 2])).toBe(2)
        expect(median([4, 1, 2, 3])).toBe(2.5)
        expect(spreadOf([])).toEqual({ n: 0 })
    })
})
