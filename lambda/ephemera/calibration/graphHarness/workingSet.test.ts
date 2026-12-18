import { mkdtempSync, rmSync } from 'fs'
import { tmpdir } from 'os'
import { join } from 'path'
import { canonicalJson, codeNode, configHash, defineTemplate, shortHash, slotId, type Converse, type RunRequest, type Template } from '../../llm/graph'
import { handleGraphRun } from '../graphRun/handleGraphRun'
import { smokeCorpus } from '../graphRun/smoke/corpus'
import { smokeTemplate } from '../graphRun/smoke/template'
import { coverage } from './coverage'
import type { Measurement } from './records'
import { runGraph, type GraphRunSend } from './runGraph'
import { recordStore } from './store'
import { draftIntoArm, merge, prune, setNodeConfiguration, type ArmStudy } from './workingSet'

// A chain of a prompt and two code nodes below it, so a variant of the prompt relabels two levels of entries.
const shout = codeNode({ version: 1, run: ({ said }: { said: string }) => ({ value: `${said}!` }) })
const chain = (readVersion = 1) => defineTemplate<{ word: string }>()({
    echo: smokeTemplate.nodes.echo,
    readEcho: { ...smokeTemplate.nodes.readEcho, node: { ...smokeTemplate.nodes.readEcho.node, version: readVersion } },
    shout: { node: shout, inputs: { said: { node: 'readEcho' } } },
})

const ECHO = { model: 'NovaMicro', temperature: 0.1, maxTokens: 16 }
const request = (variants?: Record<string, string>): RunRequest => ({ terminals: ['shout'], combinations: ['S-1', 'S-2'], ...(variants === undefined ? {} : { variants }) })

describe('edits to an arm', () => {
    let root: string
    let calls: string[]
    beforeEach(() => {
        root = mkdtempSync(join(tmpdir(), 'graphArm-'))
        calls = []
    })
    afterEach(() => rmSync(root, { recursive: true, force: true }))

    const study = (templates: readonly string[] = ['chain']): ArmStudy => ({ root, corpus: smokeCorpus, templates })
    const send = (templates: Record<string, Template>): GraphRunSend => {
        const converse: Converse = async ({ prompt }) => {
            calls.push(prompt)
            return { reply: (/"(.*)"/.exec(prompt)?.[1] ?? '').toUpperCase() }
        }
        return async (payload) => handleGraphRun(JSON.parse(JSON.stringify(payload)) as Record<string, unknown>, { converse, build: 'b1', templates })
    }
    const run = async (variants?: Record<string, string>, templates: Record<string, Template> = { chain: chain() }) => {
        const report = await runGraph({ study: study(), arm: 'base', template: 'chain', templates, request: request(variants), send: send(templates), perCall: 2 })
        if ('refusals' in report) {
            throw new Error(report.refusals.join('; '))
        }
        return report
    }
    const slots = () => [...recordStore(root).workingSet('base').values()].map(({ key }) => `${key.node}${key.variant === undefined ? '' : `@${key.variant}`} ${key.combination}`).sort()
    const withVariants = (variants: Record<string, unknown>) => recordStore(root).writeArmConfig('base', 'echo', { base: ECHO, variants })

    describe('a draft', () => {
        it('sets the base or a variant, keeping the node\'s other configurations, and gives the hashes before and after', () => {
            const store = recordStore(root)
            withVariants({ soft: { ...ECHO, maxTokens: 8 } })
            const loud = { ...ECHO, maxTokens: 32 }
            expect(setNodeConfiguration(store, 'base', 'echo', loud, 'loud')).toEqual({ node: 'echo', target: { variant: 'loud' }, after: configHash(loud) })
            expect(setNodeConfiguration(store, 'base', 'echo', loud)).toEqual({ node: 'echo', target: 'base', before: configHash(ECHO), after: configHash(loud) })
            expect(store.readArmConfig('base').echo).toEqual({ base: loud, variants: { soft: { ...ECHO, maxTokens: 8 }, loud } })
        })

        it('is the study\'s draft made from the node\'s current base, and refused without drafts or for a node in no template', () => {
            withVariants({})
            const drafts = { dir: '/drafts', configFor: (node: string, draft: string, current: unknown, dir: string) => ({ config: { ...(current as object), note: `${node} ${draft} ${dir}` } }) }
            const templates = { chain: chain() }
            expect(draftIntoArm({ study: { ...study(), drafts }, arm: 'base', node: 'echo', draft: 'D2', variant: 'd2', templates })).toMatchObject({ target: { variant: 'd2' } })
            expect(recordStore(root).readArmConfig('base').echo.variants).toEqual({ d2: { ...ECHO, note: 'echo D2 /drafts' } })
            expect(draftIntoArm({ study: study(), arm: 'base', node: 'echo', draft: 'D2', templates })).toEqual({ refusals: ['the study has no drafts'] })
            expect(draftIntoArm({ study: { ...study(), drafts }, arm: 'base', node: 'nope', draft: 'D2', templates })).toEqual({ refusals: ['nope is in none of the study\'s templates (chain)'] })
            const refusing = { dir: '/drafts', configFor: () => ({ problems: ['D3.ask.txt is not in /drafts'] }) }
            expect(draftIntoArm({ study: { ...study(), drafts: refusing }, arm: 'base', node: 'echo', draft: 'D3', templates })).toEqual({ refusals: ['D3.ask.txt is not in /drafts'] })
        })
    })

    describe('the merge', () => {
        const templates = { chain: chain() }

        it('moves the variant\'s entries into the base\'s slots, relabelled two levels down, sweeps the dropped sibling, and nothing reruns', async () => {
            withVariants({ loud: { ...ECHO, maxTokens: 32 }, soft: { ...ECHO, maxTokens: 8 } })
            await run()
            await run({ echo: 'loud' })
            await run({ echo: 'soft' })
            expect(slots()).toHaveLength(18)

            const report = merge({ study: study(), arm: 'base', template: 'chain', node: 'echo', variant: 'loud', write: true, templates })
            expect(report).toMatchObject({ dropped: ['soft'], moved: 6, overwritten: 6, naming: [], written: true })
            expect('removed' in report && report.removed.map(({ key, reason }) => `${key.node}${key.variant === undefined ? '' : `@${key.variant}`} ${reason.split(':')[0]}`).sort()).toEqual([
                'echo@soft unreachable', 'echo@soft unreachable', 'readEcho unreachable', 'readEcho unreachable', 'shout stranded', 'shout stranded',
            ])
            expect(slots()).toEqual(['echo S-1', 'echo S-2', 'readEcho S-1', 'readEcho S-2', 'shout S-1', 'shout S-2'])
            expect(recordStore(root).readArmConfig('base').echo).toEqual({ base: { ...ECHO, maxTokens: 32 } })

            // Every moved entry's id is its record's hash, and what it consumed is still there.
            const store = recordStore(root)
            const entries = store.workingSet('base')
            entries.forEach((entry) => {
                expect(entry.key.shape).toBe(shortHash(canonicalJson(entry.shapeRecord)))
                expect(canonicalJson(entry)).not.toContain('loud')
            })
            const report2 = coverage(chain(), request(), { corpus: smokeCorpus, pins: store.pinIndex(), config: store.readArmConfig('base') }, entries)
            expect('refusals' in report2 ? report2.refusals : report2.counts.slots).toMatchObject({ noEntry: 0, staleByShape: 0, staleByContract: 0 })

            calls = []
            const again = await run()
            expect(calls).toEqual([])
            expect(again.batches[0].counts).toEqual({ 'done reused': 2, 'done code unchanged': 4 })
        })

        it('relabels an entry that reads two moved entries, whichever is found first', async () => {
            // `both` reads the prompt and its reader, so it is right only once both are renamed.
            const both = codeNode({ version: 1, run: ({ said, payload }: { said: string; payload: { reply: string } }) => ({ value: `${said}/${payload.reply}` }) })
            const diamond = { chain: defineTemplate<{ word: string }>()({
                both: { node: both, inputs: { said: { node: 'readEcho' }, payload: { node: 'echo' } } },
                readEcho: smokeTemplate.nodes.readEcho,
                echo: smokeTemplate.nodes.echo,
            }) }
            withVariants({ loud: { ...ECHO, maxTokens: 32 } })
            const runDiamond = (variants?: Record<string, string>) => runGraph({
                study: study(), arm: 'base', template: 'chain', templates: diamond, request: { terminals: ['both'], combinations: ['S-1'], ...(variants === undefined ? {} : { variants }) }, send: send(diamond),
            })
            await runDiamond()
            await runDiamond({ echo: 'loud' })
            const report = merge({ study: study(), arm: 'base', template: 'chain', node: 'echo', variant: 'loud', write: true, templates: diamond })
            expect(report).toMatchObject({ moved: 3, overwritten: 3, removed: [] })
            expect(slots()).toEqual(['both S-1', 'echo S-1', 'readEcho S-1'])
        })

        it('relabels an entry whose optional input has no entry in its combination, by that slot\'s rename in another', async () => {
            // `picky` refuses pear, so in S-2 `pass` is blocked, with no entry, and `either` reads nothing on its optional port: its record
            // still names pass's variant slot, which only S-1's pass entry renames (steelThreadPipeline Slice 1: triage's join below a
            // `readReach` blocked by a refused reach).
            const picky = codeNode({ version: 1, run: ({ said }: { said: string }) => (said === 'PEAR' ? { problems: ['no pears'] } : { value: said }) })
            const pass = codeNode({ version: 1, run: ({ said }: { said: string }) => ({ value: said }) })
            const either = codeNode({ version: 1, optional: ['said'], run: ({ said }: { said?: string }) => ({ value: said ?? 'nothing' }) })
            const optional = { chain: defineTemplate<{ word: string }>()({
                echo: smokeTemplate.nodes.echo,
                readEcho: smokeTemplate.nodes.readEcho,
                picky: { node: picky, inputs: { said: { node: 'readEcho' } } },
                pass: { node: pass, inputs: { said: { node: 'picky' } } },
                either: { node: either, inputs: { said: { node: 'pass' } } },
            }) }
            withVariants({ loud: { ...ECHO, maxTokens: 32 } })
            const runOptional = async (variants?: Record<string, string>) => runGraph({
                study: study(), arm: 'base', template: 'chain', templates: optional, request: { terminals: ['either'], combinations: ['S-1', 'S-2'], ...(variants === undefined ? {} : { variants }) }, send: send(optional), perCall: 2,
            })
            await runOptional()
            await runOptional({ echo: 'loud' })
            const report = merge({ study: study(), arm: 'base', template: 'chain', node: 'echo', variant: 'loud', write: true, templates: optional })
            expect(report).toMatchObject({ removed: [] })
            const store = recordStore(root)
            const covered = coverage(optional.chain, { terminals: ['either'], combinations: ['S-1', 'S-2'] }, { corpus: smokeCorpus, pins: store.pinIndex(), config: store.readArmConfig('base') }, store.workingSet('base'))
            expect('refusals' in covered ? covered.refusals : covered.counts.slots).toMatchObject({ noEntry: 1, staleByShape: 0, staleByContract: 0 })
            expect(slots()).toEqual(['echo S-1', 'echo S-2', 'either S-1', 'either S-2', 'pass S-1', 'picky S-1', 'picky S-2', 'readEcho S-1', 'readEcho S-2'])
        })

        it('keeps a sibling named to keep, and its entries', async () => {
            withVariants({ loud: { ...ECHO, maxTokens: 32 }, soft: { ...ECHO, maxTokens: 8 } })
            await run({ echo: 'loud' })
            await run({ echo: 'soft' })
            const report = merge({ study: study(), arm: 'base', template: 'chain', node: 'echo', variant: 'loud', keep: ['soft'], write: true, templates })
            expect(report).toMatchObject({ dropped: [], moved: 6, overwritten: 0, removed: [] })
            expect(slots()).toEqual(['echo S-1', 'echo S-2', 'echo@soft S-1', 'echo@soft S-2', 'readEcho S-1', 'readEcho S-1', 'readEcho S-2', 'readEcho S-2', 'shout S-1', 'shout S-1', 'shout S-2', 'shout S-2'])
            expect(recordStore(root).readArmConfig('base').echo).toEqual({ base: { ...ECHO, maxTokens: 32 }, variants: { soft: { ...ECHO, maxTokens: 8 } } })
        })

        it('refuses while an unkept measurement names an entry it replaces, unless forced, and refuses a variant the arm lacks', async () => {
            withVariants({ loud: { ...ECHO, maxTokens: 32 } })
            await run()
            await run({ echo: 'loud' })
            const store = recordStore(root)
            const readEcho = [...store.workingSet('base').values()].find(({ key }) => key.node === 'readEcho' && key.variant === undefined && !canonicalJson(key).includes('loud'))!
            const measurement: Measurement = {
                id: 'm1', arm: 'base', takenAt: '2026-12-12T00:00:00Z', kind: 'run', request: { terminals: ['shout'] }, combinations: ['S-1'], build: 'b1',
                graded: { [readEcho.key.combination]: { [slotId(readEcho.key)]: { observedAt: readEcho.observedAt } } }, unfilled: {}, verdicts: [], totals: {},
            }
            store.writeMeasurement(measurement)
            const before = slots()
            expect(merge({ study: study(), arm: 'base', template: 'chain', node: 'echo', variant: 'loud', write: true, templates })).toMatchObject({ naming: ['m1'], written: false })
            expect(slots()).toEqual(before)
            store.writeMeasurement({ ...measurement, keep: { reason: 'kept', kind: 'rollback' } })
            expect(merge({ study: study(), arm: 'base', template: 'chain', node: 'echo', variant: 'loud', write: false, templates })).toMatchObject({ naming: [], written: false })
            store.writeMeasurement(measurement)
            expect(merge({ study: study(), arm: 'base', template: 'chain', node: 'echo', variant: 'loud', write: true, force: true, templates })).toMatchObject({ naming: ['m1'], written: true })
            expect(merge({ study: study(), arm: 'base', template: 'chain', node: 'echo', variant: 'loud', templates })).toEqual({ refusals: ['the arm\'s config for echo has no variant loud'] })
        })
    })

    describe('prune', () => {
        it('removes the entries under a variant gone from the config, and those that read them', async () => {
            withVariants({ loud: { ...ECHO, maxTokens: 32 } })
            await run()
            await run({ echo: 'loud' })
            withVariants({})
            const listed = prune({ study: study(), arm: 'base', template: 'chain', templates: { chain: chain() } })
            expect(listed).toMatchObject({ written: false, uncheckedPrompts: 2 })
            expect(slots()).toHaveLength(12)
            const report = prune({ study: study(), arm: 'base', template: 'chain', write: true, templates: { chain: chain() } })
            expect('removed' in report && report.removed.map(({ key, reason }) => `${key.node} ${reason.split(':')[0]}`).sort()).toEqual([
                'echo unreachable', 'echo unreachable', 'readEcho unreachable', 'readEcho unreachable', 'shout stranded', 'shout stranded',
            ])
            expect(slots()).toEqual(['echo S-1', 'echo S-2', 'readEcho S-1', 'readEcho S-2', 'shout S-1', 'shout S-2'])
        })

        it('removes stale code entries, and a dry run\'s stale prompt entries with what read them', async () => {
            await run()
            const bumped = { chain: chain(2) }
            const report = prune({ study: study(), arm: 'base', template: 'chain', write: true, templates: bumped })
            expect('removed' in report && report.removed.map(({ key, reason }) => `${key.node} ${key.combination} ${reason.split(':')[0]}`).sort()).toEqual([
                'readEcho S-1 staleByContract', 'readEcho S-2 staleByContract', 'shout S-1 stranded', 'shout S-2 stranded',
            ])
            await run()
            const echo = [...recordStore(root).workingSet('base').values()].find(({ key }) => key.node === 'echo' && key.combination === 'S-1')!
            const stale = prune({ study: study(), arm: 'base', template: 'chain', write: true, promptStanding: new Map([[slotId(echo.key), 'stale' as const]]), templates: { chain: chain() } })
            expect('removed' in stale && stale.removed.map(({ key, reason }) => `${key.node} ${key.combination} ${reason.split(':')[0]}`)).toEqual([
                'echo S-1 staleByRender', 'readEcho S-1 stranded', 'shout S-1 stranded',
            ])
            expect(stale).toMatchObject({ uncheckedPrompts: 0 })
            expect(slots()).toEqual(['echo S-2', 'readEcho S-2', 'shout S-2'])
        })

        it('deletes every sample scratch file when it writes, and lists them when it does not: always eligible', async () => {
            await run()
            const store = recordStore(root)
            store.writeSampleScratch({ measurement: '20261212T110000Z-s', arm: 'base', takenAt: '2026-12-12T11:00:00.000Z', samples: [{ sample: 0, verdicts: [{ combination: 'S-1', expectation: 'S-1:readEcho', version: 'v1', sample: 0, outcome: 'wrong' as const, given: 'PEARL' }], outputs: [{ slot: 'echo|S-1|x', output: { reply: 'PEARL' } }] }] })
            expect(prune({ study: study(), arm: 'base', template: 'chain', templates: { chain: chain() } })).toMatchObject({ scratch: ['20261212T110000Z-s'], written: false })
            expect(store.listSampleScratch('base')).toEqual(['20261212T110000Z-s'])
            expect(prune({ study: study(), arm: 'base', template: 'chain', write: true, templates: { chain: chain() } })).toMatchObject({ scratch: ['20261212T110000Z-s'], removed: [] })
            expect(store.listSampleScratch('base')).toEqual([])
            expect(slots()).toHaveLength(6)
        })
    })
})
