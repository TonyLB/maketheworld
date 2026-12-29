import { mkdtempSync, readdirSync, readFileSync, rmSync, statSync } from 'fs'
import { tmpdir } from 'os'
import { join } from 'path'
import { gzipSync } from 'zlib'
import type { Converse, PromptOutput } from '../../llm/graph'
import { handleGraphRun } from '../graphRun/handleGraphRun'
import { smokeCorpus } from '../graphRun/smoke/corpus'
import { smokeExpectations } from '../graphRun/smoke/expectations'
import { keep } from './archive'
import { grade, type GradedStudy } from './grade'
import type { Measurement } from './records'
import { runGraph, type GraphRunSend } from './runGraph'
import { graphTemplates } from '../graphRun/templates'
import { onlyArm, packedEstimate, parseSizeArgs, readableBytes, recordSizes, sizeLine, sizeMarkdown } from './size'
import { recordStore } from './store'
import { studies } from './studies'

const send: GraphRunSend = async (payload) => {
    const converse: Converse = async ({ prompt }) => ({ reply: ({ apple: 'APPLE', pear: 'PEARL' } as Record<string, string>)[/"(.*)"/.exec(prompt)?.[1] ?? ''] ?? '' })
    return handleGraphRun(JSON.parse(JSON.stringify(payload)) as Record<string, unknown>, { converse, build: 'b1' })
}

describe('the records\' size', () => {
    let root: string
    beforeEach(() => { root = mkdtempSync(join(tmpdir(), 'graphSize-')) })
    afterEach(() => rmSync(root, { recursive: true, force: true }))

    const study = (): GradedStudy & { templates: readonly string[] } => ({ root, corpus: smokeCorpus, expectations: smokeExpectations, templates: ['smoke'] })
    let clock = 0
    const now = () => `2026-12-12T10:00:${String(clock++).padStart(2, '0')}.000Z`
    beforeEach(() => { clock = 0 })

    const run = async (arm = 'base') => {
        const report = await runGraph({ study: study(), arm, template: 'smoke', request: { terminals: ['readEcho'], combinations: ['S-1', 'S-2'] }, send })
        if ('refusals' in report) {
            throw new Error(report.refusals.join('; '))
        }
    }
    const measured = (label: string, arm = 'base'): Measurement => {
        const report = grade({ study: study(), arm, template: 'smoke', request: { terminals: ['readEcho'], combinations: ['S-1', 'S-2'] }, label, now })
        if ('refusals' in report) {
            throw new Error(report.refusals.join('; '))
        }
        recordStore(root).writeMeasurement(report.measurement)
        return report.measurement
    }
    const kept = (measurement: Measurement, kind: 'highWater' | 'openQuestion' | 'rollback', reason: string) => {
        const result = keep({ study: study(), arm: 'base', measurementId: measurement.id, reason, kind, now })
        if ('refusals' in result) {
            throw new Error(result.refusals.join('; '))
        }
    }
    const bytesOf = (...path: string[]) => statSync(join(root, ...path)).size

    it('sizes each arm\'s working set, by node, as ignored, with the build mark in the total', async () => {
        await run()
        const size = recordSizes('smoke', study())
        expect(size.arms.map(({ arm }) => arm)).toEqual(['base'])
        const { workingSet } = size.arms[0]
        expect(workingSet.files).toBe(5)
        expect(Object.keys(workingSet.byNode).sort()).toEqual(['echo', 'readEcho'])
        expect(workingSet.byNode.echo.files).toBe(2)
        expect(workingSet.bytes).toBe(workingSet.byNode.echo.bytes + workingSet.byNode.readEcho.bytes + bytesOf('arms', 'base', 'workingSet', '.build.json'))
        expect(size.ignored).toEqual({ files: 5, bytes: workingSet.bytes })
        expect(size.committed).toEqual({ files: 0, bytes: 0, estimate: 0 })
        expect(workingSet.unreachable).toEqual([])
        expect(workingSet.severalShapes).toEqual([])
    })

    it('names entries under a node no template has, or a variant the arm\'s config no longer has, as unreachable', async () => {
        const store = recordStore(root)
        await run()
        const entry = [...store.workingSet('base').values()].find(({ key }) => key.node === 'echo')!
        store.writeEntry('base', { ...entry, key: { ...entry.key, variant: 'gone' } })
        store.writeEntry('base', { ...entry, key: { ...entry.key, node: 'ghost' } })
        store.writeArmConfig('base', 'readEcho', { variants: { kept: {} } })
        store.writeEntry('base', { ...entry, key: { ...entry.key, node: 'readEcho', variant: 'kept' } })
        const { unreachable } = recordSizes('smoke', study()).arms[0].workingSet
        expect(unreachable.map(({ directory, reason, files }) => ({ directory, reason, files })).sort((a, b) => a.directory.localeCompare(b.directory))).toEqual([
            { directory: 'echo@gone', reason: 'variant gone is not in the arm\'s config for echo', files: 1 },
            { directory: 'ghost', reason: 'ghost is in none of the study\'s templates', files: 1 },
        ])
    })

    it('reports a slot directory holding several shapes', async () => {
        const store = recordStore(root)
        await run()
        const entry = [...store.workingSet('base').values()].find(({ key }) => key.node === 'echo' && key.combination === 'S-1')!
        store.writeEntry('base', { ...entry, key: { ...entry.key, shape: `${entry.key.shape} pinned` } })
        expect(recordSizes('smoke', study()).arms[0].workingSet.severalShapes).toEqual([{ directory: 'echo/S-1', files: 2 }])
    })

    describe('copies', () => {
        const long = (letter: string) => letter.repeat(80)
        /** The S-1 echo entry given `upstream` as its output, and its readEcho entry given `downstream`, reading it. */
        const wrote = async ({ upstream, downstream }: { upstream: unknown; downstream: unknown }) => {
            const store = recordStore(root)
            await run()
            const entries = [...store.workingSet('base').values()].filter(({ key }) => key.combination === 'S-1')
            const echo = entries.find(({ key }) => key.node === 'echo')!
            const readEcho = entries.find(({ key }) => key.node === 'readEcho')!
            store.writeEntry('base', { ...echo, output: { value: upstream } })
            store.writeEntry('base', { ...readEcho, output: { value: downstream }, consumed: { payload: { entry: echo.key, observedAt: echo.observedAt } } })
            return recordSizes('smoke', study())
        }

        it('names a part of an output equal to a part of an upstream output it read, by path and source, outermost first, largest first', async () => {
            const size = await wrote({
                upstream: { text: long('x'), small: 'ab', items: [{ a: long('y') }] },
                downstream: { kept: long('x'), small: 'ab', fresh: long('z'), list: [{ a: long('y') }, { b: long('w') }], whole: { text: long('x'), small: 'ab', items: [{ a: long('y') }] } },
            })
            const bytes = (value: unknown) => JSON.stringify(value).length
            expect(size.arms[0].workingSet.copies).toEqual([
                { node: 'readEcho', path: '.whole', from: 'echo', count: 1, bytes: bytes({ items: [{ a: long('y') }], small: 'ab', text: long('x') }) },
                { node: 'readEcho', path: '.list[]', from: 'echo', count: 1, bytes: bytes({ a: long('y') }) },
                { node: 'readEcho', path: '.kept', from: 'echo', count: 1, bytes: bytes(long('x')) },
            ])
            expect(sizeLine(size)).toContain(`, copies ${readableBytes(bytes({ items: [{ a: long('y') }], small: 'ab', text: long('x') }) + bytes(long('x')) + bytes({ a: long('y') }))};`)
            expect(sizeMarkdown([size])).toContain('- copy: base readEcho .kept, from echo: 1 part, ')
        })

        it('reports nothing for an output computed from its inputs, nor for a list\'s identities, whichever node gives the list', async () => {
            const of = { key: '1', words: long('v') }
            const size = await wrote({
                upstream: [{ of, value: { text: long('x') } }],
                downstream: [{ of, value: { length: 80, upper: long('X') } }],
            })
            expect(size.arms[0].workingSet.copies).toEqual([])
            expect(sizeLine(size)).not.toContain('copies')
        })
    })

    it('counts measurements kept and unkept, with the oldest unkept, as committed', async () => {
        await run()
        const first = measured('draft 1')
        const second = measured('draft 2')
        measured('draft 3')
        kept(first, 'highWater', 'the first')
        const { measurements } = recordSizes('smoke', study()).arms[0]
        expect(measurements).toMatchObject({ files: 3, kept: 1, unkept: 2 })
        expect(measurements.oldestUnkept).toEqual({ id: second.id, takenAt: second.takenAt })
    })

    it('tallies each arm\'s sample scratch as ignored, with its oldest, names it on the line, and leaves it out of the packed estimate', async () => {
        await run()
        measured('draft 1')
        const store = recordStore(root)
        const scratch = { measurement: '20261212T110000Z-s', arm: 'base', takenAt: '2026-12-12T11:00:00.000Z', samples: [{ sample: 0, verdicts: [{ combination: 'S-1', expectation: 'S-1:readEcho', version: 'v1', sample: 0, outcome: 'wrong' as const, given: 'PEARL' }], outputs: [{ slot: 'echo|S-1|x', output: { reply: 'PEARL' } }] }] }
        store.writeSampleScratch({ ...scratch, measurement: 'later', takenAt: '2026-12-12T12:00:00.000Z' })
        store.writeSampleScratch(scratch)
        const size = recordSizes('smoke', study())
        const { sampleScratch, workingSet } = size.arms[0]
        expect(sampleScratch).toMatchObject({ files: 2, oldest: { id: '20261212T110000Z-s', takenAt: '2026-12-12T11:00:00.000Z' } })
        expect(size.ignored.bytes).toBe(workingSet.bytes + sampleScratch.bytes)
        expect(size.committed.estimate).toBe(packedEstimate(join(root, 'arms', 'base', 'measurements')))
        expect(sizeLine(size)).toContain(`working sets ${readableBytes(workingSet.bytes)} in 1 arm; 1 measurement (1 unkept); sample scratch 2 files, ${readableBytes(sampleScratch.bytes)}: delete once read (prune); archive`)
        expect(sizeMarkdown([size])).toContain('- sample scratch: base/sampleScratch, 2 / ')
    })

    it('sizes each keep, orders open questions first and oldest first, and counts entries copied into several keeps', async () => {
        await run()
        const first = measured('draft 1')
        const second = measured('draft 2')
        const third = measured('draft 3')
        kept(first, 'highWater', 'the mark')
        kept(second, 'openQuestion', 'why PEARL?')
        kept(third, 'openQuestion', 'still PEARL?')
        const { archive } = recordSizes('smoke', study())
        expect(archive.keeps.map(({ reason }) => reason)).toEqual(['why PEARL?', 'still PEARL?', 'the mark'])
        expect(archive.keeps.every(({ entries }) => entries === 4)).toBe(true)
        expect(archive.keeps.reduce((sum, { bytes }) => sum + bytes, 0)).toBe(archive.bytes)
        expect(archive.duplicated.files).toBe(8)
        expect(archive.duplicated.bytes).toBeGreaterThan(0)
    })

    it('sizes goldens, their older versions apart, and lists named inputs', async () => {
        const store = recordStore(root)
        await run()
        const entry = [...store.workingSet('base').values()].find(({ key }) => key.node === 'echo' && key.combination === 'S-1')!
        const output = (entry.output as { value: PromptOutput }).value
        store.writeGolden({ node: 'echo', combination: 'S-1', output })
        store.writeGolden({ node: 'echo', combination: 'S-1', output })
        store.writeNamed({ node: 'echo', combination: 'S-2', name: 'loud', output })
        const { expectations, committed } = recordSizes('smoke', study())
        expect(expectations.goldens).toMatchObject({ files: 2, current: 1, history: { files: 1, bytes: bytesOf('expectations', 'goldens', 'echo', 'S-1', 'v1.json') } })
        expect(expectations.named).toMatchObject({ files: 1, names: ['echo S-2 loud'] })
        expect(committed.files).toBe(3)
    })

    it('prints one line, and a markdown report that names the unreachable and the keeps', async () => {
        const store = recordStore(root)
        await run()
        const entry = [...store.workingSet('base').values()].find(({ key }) => key.node === 'echo')!
        store.writeEntry('base', { ...entry, key: { ...entry.key, node: 'ghost' } })
        kept(measured('draft 1'), 'openQuestion', 'why PEARL?')
        measured('draft 2')
        const size = recordSizes('smoke', study())
        expect(sizeLine(size)).toBe(`records (smoke): working sets ${readableBytes(size.ignored.bytes)} in 1 arm, 1 unreachable entry; 2 measurements (1 unkept); archive ${readableBytes(size.archive.bytes)} in 1 keep (1 open); committed ${readableBytes(size.committed.bytes)} (≈${readableBytes(size.committed.estimate)} packed)`)
        const markdown = sizeMarkdown([size])
        expect(markdown).toContain('- unreachable: base/workingSet/ghost')
        expect(markdown).toContain('| openQuestion |')
        expect(markdown).not.toContain('## All studies')
        expect(sizeMarkdown([size, { ...size, study: 'other' }])).toContain('## All studies')
    })

    describe('the packed estimate and the setpoints', () => {
        const gzipped = (directory: string) => readdirSync(directory).reduce((sum, file) => sum + gzipSync(readFileSync(join(directory, file)), { level: 9 }).length, 0)

        it('estimates a keep, and the committed records, by their files\' gzip sizes, working sets left out', async () => {
            await run()
            kept(measured('draft 1'), 'highWater', 'the best')
            const size = recordSizes('smoke', study())
            const [{ id, estimate }] = size.archive.keeps
            expect(estimate).toBe(gzipped(join(root, 'archive', id)))
            expect(estimate).toBeLessThan(size.archive.keeps[0].bytes)
            expect(size.committed.estimate).toBe(packedEstimate(root))
            expect(size.committed.estimate).toBe(gzipped(join(root, 'archive', id)) + gzipped(join(root, 'arms', 'base', 'measurements')))
            expect(size.overSetpoint).toEqual([])
            expect(sizeLine(size)).not.toContain('over setpoint')
            expect(sizeMarkdown([size])).toContain(`| ${readableBytes(estimate)} | the best |`)
        })

        it('names each keep and study over its setpoint, with the act it calls for', async () => {
            await run()
            kept(measured('draft 1'), 'highWater', 'the best')
            const size = recordSizes('smoke', study(), graphTemplates, { keep: 10, study: 10 })
            const [{ id }] = size.archive.keeps
            expect(size.overSetpoint.map(({ what, setpoint }) => ({ what, setpoint }))).toEqual([{ what: `keep ${id}`, setpoint: 10 }, { what: 'study smoke', setpoint: 10 }])
            expect(size.overSetpoint[0].act).toMatch(/^before committing it/)
            expect(size.overSetpoint[1].act).toMatch(/^release keeps/)
            expect(sizeLine(size)).toMatch(new RegExp(`; over setpoint: keep ${id}, study smoke$`))
            const markdown = sizeMarkdown([size])
            expect(markdown).toContain('**Over setpoint:**')
            expect(markdown).toContain(`- keep ${id}: ≈`)
        })
    })

    it('narrows to one arm', async () => {
        await run('base')
        await run('b2')
        expect(onlyArm(recordSizes('smoke', study()), 'b2').arms.map(({ arm }) => arm)).toEqual(['b2'])
    })

    it('reads bytes for people', () => {
        expect([readableBytes(900), readableBytes(2048), readableBytes(3 * 1024 * 1024)]).toEqual(['900 B', '2.0 KB', '3.0 MB'])
    })
})

describe('graph-size\'s arguments', () => {
    it('take every study, one study, or one study\'s arm', () => {
        expect(parseSizeArgs([], studies)).toEqual({ studyIds: Object.keys(studies) })
        expect(parseSizeArgs(['smoke'], studies)).toEqual({ studyIds: ['smoke'] })
        expect(parseSizeArgs(['smoke', 'base'], studies)).toEqual({ studyIds: ['smoke'], arm: 'base' })
    })

    it('refuse an unknown study and extra words', () => {
        expect(parseSizeArgs(['nope'], studies)).toEqual({ problems: ['the study must be one of: smoke, triage, oracle, toolLoopSmoke, tryToPersist, durability'] })
        expect(parseSizeArgs(['smoke', 'base', 'more'], studies)).toEqual({ problems: ['unexpected arguments more'] })
    })
})
