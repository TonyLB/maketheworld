import { mkdtempSync, rmSync } from 'fs'
import { tmpdir } from 'os'
import { join } from 'path'
import { codeNode, defineTemplate, slotId, type Converse, type PromptOutput } from '../../llm/graph'
import { handleGraphRun, type GraphRunPayload } from '../graphRun/handleGraphRun'
import { smokeCorpus } from '../graphRun/smoke/corpus'
import { smokeTemplate } from '../graphRun/smoke/template'
import { coverage } from './coverage'
import { runGraph, type GraphRunSend, type RunGraphArgs, type RunGraphReport } from './runGraph'
import { recordStore } from './store'

/** The lambda, in process: `handleGraphRun` with a fake model call that counts its calls. */
const lambda = (build = 'b1', fail?: (payload: GraphRunPayload) => boolean) => {
    const prompts: string[] = []
    const converse: Converse = async ({ prompt }) => {
        prompts.push(prompt)
        return { reply: (/"(.*)"/.exec(prompt)?.[1] ?? '').toUpperCase() }
    }
    const send: GraphRunSend = async (payload) => {
        if (fail?.(payload)) {
            throw new Error('Task timed out after 120.00 seconds')
        }
        return handleGraphRun(JSON.parse(JSON.stringify(payload)) as Record<string, unknown>, { converse, build })
    }
    return { prompts, send }
}

const ok = (report: RunGraphReport) => {
    if ('refusals' in report) {
        throw new Error(report.refusals.join('; '))
    }
    return report
}

describe('running a graph from the local side', () => {
    let root: string
    beforeEach(() => { root = mkdtempSync(join(tmpdir(), 'graphHarness-')) })
    afterEach(() => rmSync(root, { recursive: true, force: true }))

    const sleeps: number[] = []
    const args = (send: GraphRunSend, overrides: Partial<RunGraphArgs> = {}): RunGraphArgs => ({
        study: { root, corpus: smokeCorpus },
        arm: 'base',
        template: 'smoke',
        request: { terminals: ['readEcho'], combinations: ['S-1', 'S-2'] },
        send,
        perCall: 1,
        sleep: async (ms) => { sleeps.push(ms) },
        ...overrides,
    })
    beforeEach(() => { sleeps.length = 0 })

    it('splits the run by combination, records every slot it ran, and a second run reuses the prompt entries with no call', async () => {
        const first = lambda()
        const report = ok(await runGraph(args(first.send)))
        expect(report.batches.map(({ combinations, status, calls }) => `${combinations.join(',')} ${status} ${calls}`)).toEqual(['S-1 ok 1', 'S-2 ok 1'])
        expect(sleeps).toEqual([])
        const store = recordStore(root)
        const recorded = store.workingSet('base')
        expect(recorded.size).toBe(4)
        const echo = [...recorded.values()].find(({ key }) => key.node === 'echo' && key.combination === 'S-1')
        expect(echo).toMatchObject({ kind: 'prompt', list: false, output: { value: { reply: 'APPLE' } }, build: 'b1', consumed: { word: { root: 'word', element: 'apple', version: smokeCorpus.elements.apple.version } } })

        const second = lambda()
        const again = ok(await runGraph(args(second.send)))
        expect(second.prompts).toEqual([])
        expect(again.batches.map(({ counts }) => counts)).toEqual([{ 'done reused': 1, 'done code unchanged': 1 }, { 'done reused': 1, 'done code unchanged': 1 }])
        expect(store.readEntry('base', echo!.key)?.observedAt).toBe(echo!.observedAt)
        expect(again.warnings).toEqual([])
    })

    describe('a code entry recomputed unchanged', () => {
        // A chain of two code nodes below the prompt, so a kept entry's downstream must name the kept time, not the run's.
        const shout = codeNode({ version: 1, run: ({ said }: { said: string }) => ({ value: `${said}!` }) })
        const chain = (readVersion = 1) => defineTemplate<{ word: string }>()({
            echo: smokeTemplate.nodes.echo,
            readEcho: { ...smokeTemplate.nodes.readEcho, node: { ...smokeTemplate.nodes.readEcho.node, version: readVersion } },
            shout: { node: shout, inputs: { said: { node: 'readEcho' } } },
        })
        const chainSend = (templates: Record<string, ReturnType<typeof chain>>): GraphRunSend => {
            const converse: Converse = async ({ prompt }) => ({ reply: (/"(.*)"/.exec(prompt)?.[1] ?? '').toUpperCase() })
            return async (payload) => handleGraphRun(JSON.parse(JSON.stringify(payload)) as Record<string, unknown>, { converse, build: 'b1', templates })
        }
        const runChain = async (readVersion = 1) => {
            const templates = { chain: chain(readVersion) }
            return ok(await runGraph(args(chainSend(templates), { template: 'chain', templates, request: { terminals: ['shout'], combinations: ['S-1'] } })))
        }
        const snapshot = () => [...recordStore(root).workingSet('base').values()].map(({ key, observedAt, consumed }) => ({ node: key.node, observedAt, consumed }))

        it('leaves the working set as it was: every entry, its observation time, and what its downstream names as consumed', async () => {
            await runChain()
            const before = snapshot()
            const again = await runChain()
            expect(again.batches[0].counts).toEqual({ 'done reused': 1, 'done code unchanged': 2 })
            expect(snapshot()).toEqual(before)
            const store = recordStore(root)
            const report = coverage(chain(), { terminals: ['shout'], combinations: ['S-1'] }, { corpus: smokeCorpus, pins: store.pinIndex(), config: {} }, store.workingSet('base'))
            expect('refusals' in report ? report.refusals : report.counts.slots).toMatchObject({ staleByShape: 0, staleByContract: 0 })
        })

        it('is written again where its contract changed, and so is everything below it, naming the new time', async () => {
            await runChain()
            const before = new Map(snapshot().map((entry) => [entry.node, entry]))
            const again = await runChain(2)
            expect(again.batches[0].counts).toEqual({ 'done reused': 1, 'done code': 2 })
            const after = new Map(snapshot().map((entry) => [entry.node, entry]))
            expect(after.get('echo')?.observedAt).toBe(before.get('echo')?.observedAt)
            expect(after.get('readEcho')?.observedAt).not.toBe(before.get('readEcho')?.observedAt)
            expect(after.get('shout')?.observedAt).not.toBe(before.get('shout')?.observedAt)
            expect(after.get('shout')?.consumed).toMatchObject({ said: { observedAt: after.get('readEcho')?.observedAt } })
        })
    })

    it('waits between invocations only where a gap is asked for', async () => {
        ok(await runGraph(args(lambda().send, { gapMs: 5000 })))
        expect(sleeps).toEqual([5000])
    })

    it('keeps what earlier batches recorded when a later one fails, and a rerun resumes from it', async () => {
        const failing = lambda('b1', (payload) => payload.request.combinations.includes('S-2'))
        const report = ok(await runGraph(args(failing.send)))
        expect(report.batches.map(({ status, problems }) => `${status}${problems === undefined ? '' : ` ${problems[0]}`}`)).toEqual(['ok', 'failed Task timed out after 120.00 seconds'])
        expect(recordStore(root).workingSet('base').size).toBe(2)
        const resumed = lambda()
        ok(await runGraph(args(resumed.send)))
        expect(resumed.prompts).toEqual(['Reply with the word "pear" in capital letters, and nothing else.'])
        expect(recordStore(root).workingSet('base').size).toBe(4)
    })

    it('warns where the deployed code versions differ from the working tree\'s, and where the build changed but no code version did', async () => {
        const bumped = defineTemplate<{ word: string }>()({
            echo: smokeTemplate.nodes.echo,
            readEcho: { node: codeNode({ version: 2, run: ({ payload }: { payload: PromptOutput }) => ({ value: payload.reply }) }), inputs: { payload: { node: 'echo' } } },
        })
        const behind = ok(await runGraph(args(lambda().send, { templates: { smoke: bumped } })))
        expect(behind.warnings).toEqual(['the deployed code versions differ from the working tree\'s (readEcho v1 deployed, v2 here): deploy before trusting freshness'])
        const rebuilt = ok(await runGraph(args(lambda('b2').send)))
        expect(rebuilt.warnings).toEqual(['the deployed build changed (b1 to b2) and no code version did: if a code node\'s output could differ, bump its version'])
    })

    it('calls every prompt slot afresh in a refresh, sending no candidates, and replaces its entry', async () => {
        ok(await runGraph(args(lambda().send)))
        const store = recordStore(root)
        const before = [...store.workingSet('base').values()].find(({ key }) => key.node === 'echo' && key.combination === 'S-1')!
        const later = lambda()
        const report = ok(await runGraph(args(later.send, { refresh: true, request: { terminals: ['readEcho'], combinations: ['S-1'] } })))
        expect(later.prompts).toHaveLength(1)
        expect(report.batches[0].counts).toEqual({ 'done new': 1, 'done code': 1 })
        expect(store.readEntry('base', before.key)?.observedAt).not.toBe(before.observedAt)
    })

    it('records nothing for a probe run, which runs under its own configurations', async () => {
        const { prompts, send } = lambda()
        const probe = { echo: { base: { model: 'NovaMicro', temperature: 0.5, maxTokens: 16 } } }
        const report = ok(await runGraph(args(send, { probe })))
        expect(prompts).toHaveLength(2)
        expect(report.responses[0].outcomes['S-1'][0]).toMatchObject({ output: { temperature: 0.5 } })
        expect(recordStore(root).workingSet('base').size).toBe(0)
    })

    it('calls every prompt slot afresh in a fresh probe, recording nothing and leaving the recorded entries as they were', async () => {
        ok(await runGraph(args(lambda().send, { request: { terminals: ['readEcho'], combinations: ['S-1'] } })))
        const store = recordStore(root)
        const before = [...store.workingSet('base').values()].map(({ key, observedAt }) => [slotId(key), observedAt])
        const fresh = lambda()
        const report = ok(await runGraph(args(fresh.send, { probe: {}, refresh: true, request: { terminals: ['readEcho'], combinations: ['S-1'] } })))
        expect(fresh.prompts).toHaveLength(1)
        expect(report.responses[0].outcomes['S-1'].find(({ key }) => key.node === 'echo')).toMatchObject({ origin: 'new' })
        expect([...store.workingSet('base').values()].map(({ key, observedAt }) => [slotId(key), observedAt])).toEqual(before)
    })

    it('gives the coverage report its prompt standings from a dry run, which makes no call and records nothing', async () => {
        ok(await runGraph(args(lambda().send, { request: { terminals: ['readEcho'], combinations: ['S-1'] } })))
        const dry = lambda()
        const report = ok(await runGraph(args(dry.send, { dryRun: true })))
        expect(dry.prompts).toEqual([])
        const store = recordStore(root)
        expect(store.workingSet('base').size).toBe(2)
        const covered = coverage(
            smokeTemplate, { terminals: ['readEcho'], combinations: ['S-1', 'S-2'] },
            { corpus: smokeCorpus, pins: store.pinIndex(), config: store.readArmConfig('base') }, store.workingSet('base'), report.promptStanding,
        )
        if ('refusals' in covered) {
            throw new Error(covered.refusals.join('; '))
        }
        expect(covered.slots.map(({ key, status }) => `${key.node} ${key.combination} ${status}`)).toEqual([
            'echo S-1 fresh', 'readEcho S-1 fresh', 'echo S-2 noEntry', 'readEcho S-2 noEntry',
        ])
    })

    it('refuses before invoking anything where the walk is refused', async () => {
        const { prompts, send } = lambda()
        expect(await runGraph(args(send, { request: { terminals: ['readEcho'], combinations: ['S-9'] } }))).toEqual({ refusals: ['combination S-9 does not exist'] })
        expect(await runGraph(args(send, { cacheMarker: 't.0' }))).toEqual({ refusals: [expect.stringContaining('a cache marker is sent only with a sample')] })
        expect(await runGraph(args(send, { template: 'nope' }))).toEqual({ refusals: ['template nope is not registered; one of: smoke, triageFm3h, triageGs3B, triageGrounding, playByPlay, toolLoopSmoke, tryToPersist, tryToPersistPrimed, tryToPersistPlanChecklist, tryToPersistPairedMoves, tryToPersistLastingSplit, tryToPersistDurability, tryToPersistClassified, durabilityFanOut, durabilitySweep'] })
        expect(prompts).toEqual([])
    })
})
