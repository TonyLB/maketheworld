import { mkdtempSync, mkdirSync, readFileSync, writeFileSync } from 'fs'
import { tmpdir } from 'os'
import { join } from 'path'
import { persistPlanText } from '../../../dataSource/actions/tryToPersist/tryToPersistNode'
import { outcomeOf, renderPrompt, runTemplate, type Converse, type ConverseCall, type Listed, type RunResult } from '../../../llm/graph'
import { gradeSlots } from '../../graphHarness/grade'
import { studies } from '../../graphHarness/studies'
import { durabilityCases } from './durabilityCorpus'
import { DURABILITY_DRAFTS, durabilityDraftConfig } from './durabilityDrafts'
import {
    durabilityLeafNode, entriesOf, leavesOf, readDurabilityReply, readDurabilityWord, type DurabilityConfig, type DurabilityReading, type Leaf,
} from './durabilityNodes'
import { DEFAULT_DURABILITY_WORDING, type DurabilityWording } from './durabilityWording'
import { tryToPersistDraftConfig } from './graphDrafts'
import { tryToPersistDurabilityTemplate } from './template'

// The durability classifier's nodes, readers and drafts, in the try-to-persist study since the durability study retired (the lastingSplit
// plan, Slice 3c-iii).

const fill = durabilityCases['DU-10']
const fillPlan = fill.plan.toJSON()
const fillEntries: Listed<Leaf> = entriesOf(fill.plan).map((entry) => ({ of: { path: entry.path }, value: entry }))
const config = durabilityLeafNode.config as DurabilityConfig
const ran = (result: RunResult) => {
    if ('refusals' in result) {
        throw new Error(result.refusals.join('; '))
    }
    return result
}

describe('the leaves', () => {
    it('lists a plan\'s leaves in order, each by its path, its consequences after it', async () => {
        const result = ran(await runTemplate(tryToPersistDurabilityTemplate, { terminals: ['leaves'], combinations: ['C'] }, { combinations: { C: { plan: fillPlan } } }))
        expect(outcomeOf(result, 'C', 'leaves')).toMatchObject({ output: fillEntries })
        expect(fillEntries.map((element) => ('absent' in element ? undefined : [element.value.kind, element.value.path, element.value.says]))).toEqual([
            ['step', 'pick-up-jug1', 'pick up [jug1]'],
            ['step', 'tip-jug1-over', 'tip [jug1] over [basin1]'],
            ['consequence', 'tip-jug1-over.water1-in-basin1', '[water1] is in [basin1]'],
            ['consequence', 'tip-jug1-over.water1-splashes-floor1', '[water1] splashes onto [floor1]'],
            ['step', 'set-jug1-upright', 'set [jug1] upright'],
            ['step', 'put-jug1-back', 'put [jug1] back on [shelf1]'],
        ])
    })

    it('gives a one-step plan its step as its one leaf', () => {
        expect(leavesOf(durabilityCases['DU-4'].plan).map(({ says }) => says)).toEqual(['cut [rope1] with [knife1]'])
    })
})

describe('the per-leaf render', () => {
    const leaf: Leaf = { path: 'p', says: 'tip [jug1] over [basin1]', kind: 'step' }

    it('shows a consequence as a step under draft 1, its baseline', async () => {
        const rendered = await renderPrompt(durabilityLeafNode, { leaf: { path: 'p.c', says: '[water1] is in [basin1]', kind: 'consequence' }, plan: fillPlan }, config)
        expect(rendered.segments?.[1]).toBe('Step: [water1] is in [basin1]\nAnswer:')
    })

    it('gives the instruction and its reply form, then the leaf, a cache point between', async () => {
        const rendered = await renderPrompt(durabilityLeafNode, { leaf, plan: fillPlan }, config)
        expect(rendered.segments).toEqual([
            `${DEFAULT_DURABILITY_WORDING.instruction}\n\n${DEFAULT_DURABILITY_WORDING.leafReply}\n\n`,
            'Step: tip [jug1] over [basin1]\nAnswer:',
        ])
        expect(rendered.prompt).toBe(rendered.segments?.join(''))
    })

    it('shows the plan between them under planContext', async () => {
        const rendered = await renderPrompt(durabilityLeafNode, { leaf, plan: fillPlan }, { ...config, planContext: true })
        expect(rendered.segments).toHaveLength(3)
        expect(rendered.segments?.[1]).toBe(`The plan the step is part of:\n${persistPlanText(fillPlan)}\n\n`)
    })

    it('sends the same text as one block, with no cache points, under cachePoints false', async () => {
        const cached = await renderPrompt(durabilityLeafNode, { leaf, plan: fillPlan }, { ...config, planContext: true })
        const uncached = await renderPrompt(durabilityLeafNode, { leaf, plan: fillPlan }, { ...config, planContext: true, cachePoints: false })
        expect(uncached.segments).toBeUndefined()
        expect(uncached.prompt).toBe(cached.prompt)
        expect(uncached.renderHash).not.toBe(cached.renderHash)
    })

    it('takes no example from the corpus', () => {
        const examples = [...DEFAULT_DURABILITY_WORDING.instruction.matchAll(/^Step: (.*)$/gm)].map(([, says]) => says)
        expect(examples.length).toBeGreaterThan(50)
        const corpus = new Set(Object.values(durabilityCases).flatMap(({ plan }) => leavesOf(plan).map(({ says }) => says)))
        expect(examples.filter((says) => corpus.has(says))).toEqual([])
    })
})

describe('the readers', () => {
    it('reads one word of the pair, its case and punctuation aside', () => {
        expect(readDurabilityWord('durable')).toEqual({ durability: 'durable' })
        expect(readDurabilityWord(' Transient.')).toEqual({ durability: 'transient' })
        expect(readDurabilityWord('DURABLE')).toEqual({ durability: 'durable' })
    })

    it('reads a leaf\'s reply by its first line, the rest of it aside', () => {
        expect(readDurabilityReply('transient\n\nThe step "set [')).toEqual({ durability: 'transient' })
        expect(readDurabilityReply('\ndurable\n')).toEqual({ durability: 'durable' })
        expect(readDurabilityReply('The step is\ndurable')).toEqual({ unread: 'The step is\ndurable' })
    })

    it('leaves anything else unread', () => {
        expect(readDurabilityWord('maybe')).toEqual({ unread: 'maybe' })
        expect(readDurabilityWord('durable or transient')).toEqual({ unread: 'durable or transient' })
    })
})

describe('the drafts', () => {
    /** Draft 1, the built-in wording until Slice 3c, read from its file: its sweep's reply form dropped, as the reader drops it. */
    const { instruction, leafReply } = JSON.parse(readFileSync(join(DURABILITY_DRAFTS, '1.durability.json'), 'utf8')) as DurabilityWording
    const DRAFT_1: DurabilityWording = { instruction, leafReply }

    it('reads drafts 1, 2, 1p, 1pn and 1pr as written: draft 2 is the built-in wording, draft 1 a wording of its own', () => {
        expect(durabilityDraftConfig('2', undefined)).toEqual({ config: durabilityLeafNode.config })
        expect(durabilityDraftConfig('1', undefined)).toEqual({ config: { ...durabilityLeafNode.config, wording: DRAFT_1 } })
        expect(DRAFT_1.instruction).toContain('Decide whether carrying out the step changes')
        expect(durabilityDraftConfig('1p', undefined)).toEqual({ config: { ...durabilityLeafNode.config, planContext: true, wording: DRAFT_1 } })
        expect(durabilityDraftConfig('1pn', undefined)).toEqual({ config: { ...durabilityLeafNode.config, planContext: true, cachePoints: false, wording: DRAFT_1 } })
        expect(durabilityDraftConfig('1pr', undefined)).toEqual({ config: { ...durabilityLeafNode.config, planContext: true, model: 'NovaMicroInRegion', wording: DRAFT_1 } })
        expect(DURABILITY_DRAFTS).toMatch(/oracleLoopDrafts\/durability$/)
    })

    it('is the try-to-persist study\'s reader for judge, from the drafts folder\'s sibling', () => {
        expect(tryToPersistDraftConfig('judge', '1p', undefined)).toEqual(durabilityDraftConfig('1p', undefined))
        expect(tryToPersistDraftConfig('leaves', '2', undefined)).toMatchObject({ problems: [expect.stringContaining('takes no draft')] })
    })

    it('drops a sweep\'s reply form, and refuses a wording that isn\'t whole', () => {
        const root = mkdtempSync(join(tmpdir(), 'durability-drafts-'))
        const dir = join(root, 'durability')
        mkdirSync(dir)
        mkdirSync(join(root, 'tryToPersist'))
        const wording = { ...DEFAULT_DURABILITY_WORDING, instruction: 'Other.' }
        writeFileSync(join(dir, 'other.durability.json'), JSON.stringify({ ...wording, sweepReply: 'Lines.' }))
        writeFileSync(join(dir, 'short.durability.json'), JSON.stringify({ instruction: 'Other.' }))
        writeFileSync(join(dir, 'extra.durability.json'), JSON.stringify({ ...wording, extra: 'x' }))
        writeFileSync(join(dir, 'context.durability.json'), JSON.stringify({ ...wording, planContext: false }))
        writeFileSync(join(dir, 'lite.durability.json'), JSON.stringify({ ...wording, model: 'Nova2Lite' }))
        expect(durabilityDraftConfig('other', undefined, dir)).toEqual({ config: { ...durabilityLeafNode.config, wording } })
        expect(tryToPersistDraftConfig('judge', 'other', undefined, join(root, 'tryToPersist'))).toEqual({ config: { ...durabilityLeafNode.config, wording } })
        expect(durabilityDraftConfig('short', undefined, dir)).toMatchObject({ problems: [expect.stringContaining('not a whole wording')] })
        expect(durabilityDraftConfig('extra', undefined, dir)).toMatchObject({ problems: [expect.stringContaining('not a whole wording')] })
        expect(durabilityDraftConfig('context', undefined, dir)).toMatchObject({ problems: [expect.stringContaining('planContext false')] })
        expect(durabilityDraftConfig('lite', undefined, dir)).toMatchObject({ problems: [expect.stringContaining('NovaMicroInRegion')] })
    })
})

describe('the fan-out, run on a script and graded', () => {
    /** A model that answers each leaf by a table. */
    const scripted = (answers: Readonly<Record<string, string>>) => {
        const calls: ConverseCall[] = []
        const converse: Converse = async (call) => {
            calls.push(call)
            const leaf = /Step: (.*)\nAnswer:$/.exec(call.prompt)
            return { reply: leaf === null ? '' : answers[leaf[1]] }
        }
        return { calls, converse }
    }
    const right = {
        'pick up [jug1]': 'durable', 'tip [jug1] over [basin1]': 'durable', '[water1] is in [basin1]': 'durable', '[water1] splashes onto [floor1]': 'durable',
        'set [jug1] upright': 'durable', 'put [jug1] back on [shelf1]': 'durable',
    }

    const graded = async (answers: Readonly<Record<string, string>>) => {
        const { calls, converse } = scripted(answers)
        const result = ran(await runTemplate(tryToPersistDurabilityTemplate, { terminals: ['durability'], combinations: ['DU-10'] }, { combinations: { 'DU-10': { plan: fillPlan } }, converse }))
        const outcome = outcomeOf(result, 'DU-10', 'durability') as { output: Listed<DurabilityReading> }
        const { verdicts } = gradeSlots(
            studies.tryToPersist, [{ key: { node: 'durability', combination: 'DU-10', shape: 's' } }], ['DU-10'],
            () => ({ output: { value: outcome.output }, observedAt: 'now' }),
        )
        return { calls, outcomes: verdicts.map(({ outcome: graded }) => graded) }
    }

    it('grades every leaf and consequence right on right answers, and a wrong or unread one wrong', async () => {
        const allRight = await graded(right)
        expect(allRight.calls).toHaveLength(6)
        expect(allRight.outcomes).toEqual(['right', 'right', 'right', 'right', 'right', 'right'])
        const someWrong = await graded({ ...right, 'pick up [jug1]': 'transient', '[water1] splashes onto [floor1]': 'transient', 'set [jug1] upright': 'perhaps' })
        expect(someWrong.outcomes).toEqual(['wrong', 'right', 'right', 'wrong', 'wrong', 'right'])
    })
})
