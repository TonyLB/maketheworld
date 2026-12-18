//
// Triage's drafts and the merge on real records (2026-12-12; on r2's keep since 2026-12-15): a draft written from the drafts folder is the
// configuration r2's keep holds; and a variant of the match node, run on an arm branched from that keep with no model call, merged into the
// base, leaves every code entry fresh and reproduces r2's marks with no rerun.
//
import { cpSync, mkdtempSync, readFileSync, rmSync } from 'fs'
import { tmpdir } from 'os'
import { join } from 'path'
import { canonicalJson, configHash, shortHash, type Converse, type NodeConfigurations } from '../../../llm/graph'
import { branch } from '../../graphHarness/archive'
import { coverage } from '../../graphHarness/coverage'
import { grade } from '../../graphHarness/grade'
import type { Entry } from '../../graphHarness/records'
import { runGraph } from '../../graphHarness/runGraph'
import { recordStore } from '../../graphHarness/store'
import { studies } from '../../graphHarness/studies'
import { draftIntoArm, merge, prune } from '../../graphHarness/workingSet'
import { handleGraphRun } from '../../graphRun/handleGraphRun'
import { graphTemplates } from '../../graphRun/templates'
import { triageDraftConfig } from './graphDrafts'

jest.setTimeout(120_000)

const triage = studies.triage
const request = { terminals: ['join'], combinations: Object.keys(triage.corpus.combinations) }
const R2 = '20261213T012214Z-fm3h-r2'
const keepDirectory = join(__dirname, 'records', 'archive', R2)
const template = 'triageFm3h'
const keptConfig = JSON.parse(readFileSync(join(keepDirectory, 'config.json'), 'utf8')) as Record<string, NodeConfigurations>
const keptEntries = JSON.parse(readFileSync(join(keepDirectory, 'entries.json'), 'utf8')) as Entry[]

describe('triage\'s drafts', () => {
    it('make the configurations r2\'s keep holds from the same files, node by node', () => {
        Object.entries({ parse: 'Pa7', branch: 'B17d', reach: 'R6', match: 'Fm3h', suitability: 'Fs2b2' }).forEach(([node, draft]) => {
            const made = triageDraftConfig(node, draft, keptConfig[node].base)
            expect('config' in made && configHash(made.config)).toBe(configHash(keptConfig[node].base))
        })
    })

    it('are refused for a code node, a node with no base yet, and a draft whose files are missing', () => {
        expect(triageDraftConfig('readMatch', 'Fm3h', {})).toEqual({ problems: [expect.stringContaining('readMatch takes no draft')] })
        expect(triageDraftConfig('match', 'Fm3h', undefined)).toEqual({ problems: [expect.stringContaining('no base configuration for match')] })
        expect(triageDraftConfig('match', 'NoSuchDraft', {})).toEqual({ problems: [expect.stringContaining('NoSuchDraft.ask.txt is not in'), expect.stringContaining('NoSuchDraft.texts.json is not in')] })
    })
})

/** Every reply a prompt entry recorded, with the hash of what was sent: a list entry's items each hold their own. */
const repliesIn = (value: unknown): Array<{ renderHash: string; reply: string }> => {
    if (Array.isArray(value)) {
        return value.flatMap(repliesIn)
    }
    if (typeof value !== 'object' || value === null) {
        return []
    }
    const { reply, renderHash } = value as { reply?: unknown; renderHash?: unknown }
    if (typeof reply === 'string' && typeof renderHash === 'string') {
        return [{ renderHash, reply }]
    }
    return Object.values(value).flatMap(repliesIn)
}

/**
 * A model call answered from the keep's entries for one combination: what was sent, hashed as a prompt node hashes it, to the reply recorded
 * under that hash. Rendered prompts aren't stored, but their hashes are, so a call whose text the keep answered gets that answer. A call it
 * holds no reply to is refused: r2 never made it (a call its batch left out, refused when it was imported), so r2 holds no entry for its slot.
 */
const NOT_IN_KEEP = 'not asked in r2'

const fromKeep = (combination: string): Converse => {
    const replies = new Map<string, string>()
    keptEntries.filter(({ kind, key }) => kind === 'prompt' && key.combination === combination)
        .flatMap(({ output }) => repliesIn(output))
        .forEach(({ renderHash, reply }) => {
            const found = replies.get(renderHash)
            if (found !== undefined && found !== reply) {
                throw new Error(`${combination}: two replies to one text (${renderHash})`)
            }
            replies.set(renderHash, reply)
        })
    return async ({ system, prompt }) => {
        const reply = replies.get(shortHash(canonicalJson({ system, prompt })))
        return reply === undefined ? { error: NOT_IN_KEEP } : { reply }
    }
}

describe('a variant merged on triage\'s records', () => {
    let root: string
    beforeAll(() => {
        root = mkdtempSync(join(tmpdir(), 'triageArm-'))
        cpSync(keepDirectory, join(root, 'archive', R2), { recursive: true })
    })
    afterAll(() => rmSync(root, { recursive: true, force: true }))

    it('runs from the keep, merges into the base with every code entry fresh, and grades as r2 did', async () => {
        const study = { ...triage, root }
        const arm = 'r2'
        expect(branch({ root, keepId: R2, arm })).toMatchObject({ branched: { arm, from: R2 } })

        // A variant from the same draft: the same text, so the keep answers every call r2 made, and refuses the rest as r2's import did.
        expect(draftIntoArm({ study, arm, node: 'match', draft: 'Fm3h', variant: 'same' })).toMatchObject({ target: { variant: 'same' } })
        let answered = 0
        const ran = await runGraph({
            study, arm, template, request: { ...request, variants: { match: 'same' } }, perCall: 1,
            send: async (payload) => {
                const converse = fromKeep(payload.request.combinations[0])
                return handleGraphRun(JSON.parse(JSON.stringify(payload)) as Record<string, unknown>, {
                    converse: async (call) => {
                        const answer = await converse(call)
                        answered += 'reply' in answer ? 1 : 0
                        return answer
                    },
                    build: 'import',
                })
            },
        })
        if ('refusals' in ran) {
            throw new Error(ran.refusals.join('; '))
        }
        expect(ran.batches.every(({ status }) => status === 'ok')).toBe(true)
        expect(answered).toBeGreaterThan(0)
        // Every call the keep couldn't answer is one r2 never made: a slot it holds no entry for.
        const keptSlots = new Set(keptEntries.filter(({ kind }) => kind === 'prompt').map(({ key }) => `${key.combination}|${key.node}`))
        const unanswered = ran.responses.flatMap((response) => Object.values(response.outcomes).flat())
            .flatMap((outcome) => (outcome.status === 'refused' && outcome.problems.some((problem) => problem.includes(NOT_IN_KEEP)) ? [`${outcome.key.combination}|${outcome.key.node}`] : []))
        expect(unanswered.filter((slot) => keptSlots.has(slot))).toEqual([])
        const store = recordStore(root)
        const variantSlots = [...store.workingSet(arm).values()].filter(({ key }) => key.variant === 'same')
        expect(variantSlots.length).toBeGreaterThan(0)

        const before = new Set(store.workingSet(arm).keys())
        const merged = merge({ study, arm, template, node: 'match', variant: 'same', write: true })
        if ('refusals' in merged) {
            throw new Error(merged.refusals.join('; '))
        }
        expect(merged).toMatchObject({ dropped: [], naming: [], written: true })
        expect(merged.moved).toBeGreaterThan(variantSlots.length)
        // Each moved entry replaced the base's in its slot, but for those whose slot the keep has no entry in: every join and every
        // `readReach`. Since triage moved to production (2026-12-18) the template runs production's nodes, so the join reads its scene from `sceneModel`
        // and reach is read on the grounding, below the match: both are slots of shapes r2's keep never recorded. (Before it, only
        // the two joins no verdict reads, T-15's and T-21's, were added.)
        const added = [...store.workingSet(arm).entries()].filter(([id]) => !before.has(id)).map(([, { key }]) => `${key.combination}|${key.node}`)
        expect([...new Set(added.map((slot) => slot.split('|')[1]))].sort()).toEqual(['join', 'readReach'])
        expect(added).toEqual(expect.arrayContaining(['T-15|join', 'T-21|join']))
        expect(keptEntries.filter(({ key }) => key.node === 'join' && (key.combination === 'T-15' || key.combination === 'T-21'))).toEqual([])
        expect(merged.overwritten).toBe(merged.moved - added.length)
        // The sweep removes the keep's joins, in their old shape: each read a grounding the merge replaced.
        expect(new Set(merged.removed.map(({ key, reason }) => `${key.node} ${reason.split(':')[0]}`))).toEqual(new Set(['join staleByShape']))
        expect(store.readArmConfig(arm).match).toEqual({ base: keptConfig.match.base })

        const working = store.workingSet(arm)
        expect([...working.values()].filter(({ key }) => key.variant !== undefined)).toEqual([])
        const report = coverage(graphTemplates[template], request, { corpus: triage.corpus, pins: store.pinIndex(), config: store.readArmConfig(arm) }, working)
        if ('refusals' in report) {
            throw new Error(report.refusals.join('; '))
        }
        expect(report.slots.filter(({ status }) => status === 'staleByShape' || status === 'staleByContract')).toEqual([])
        expect(prune({ study, arm, template })).toMatchObject({ removed: [] })

        const graded = grade({ study, arm, template, request })
        if ('refusals' in graded) {
            throw new Error(graded.refusals.join('; '))
        }
        expect(graded.measurement.totals.grounding).toMatchObject({ right: 32, of: 42 })
        expect(graded.measurement.totals.route).toMatchObject({ right: 34, of: 40 })
        expect(graded.measurement.totals.wrongYes.wrong).toBe(0)
    })
})
