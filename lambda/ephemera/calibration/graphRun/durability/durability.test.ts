import { mkdtempSync, readFileSync, writeFileSync } from 'fs'
import { tmpdir } from 'os'
import { join } from 'path'
import { persistPlanText } from '../../../dataSource/actions/tryToPersist/tryToPersistNode'
import { outcomeOf, renderPrompt, runTemplate, type Converse, type ConverseCall, type Listed, type RunResult } from '../../../llm/graph'
import { gradeSlots } from '../../graphHarness/grade'
import { readoutNameProblems } from '../../graphHarness/readouts'
import { studies } from '../../graphHarness/studies'
import { graphTemplates } from '../templates'
import { durabilityCases } from '../tryToPersist/durabilityCorpus'
import { durabilityCorpus } from './corpus'
import { durabilityExpectations, durabilitySummaries } from './expectations'
import { DURABILITY_DRAFTS, durabilityDraftConfig } from './graphDrafts'
import {
    durabilityFanOutTemplate, durabilityLeafNode, durabilitySweepNode, entriesOf, leavesOf,
    readDurabilityReply, readDurabilityWord, readSweepReply, type DurabilityConfig, type DurabilityReading, type Leaf,
} from './template'
import { DEFAULT_DURABILITY_WORDING, type DurabilityWording } from './wording'

// The durability study: the classifier's templates, readers, drafts and expectations.

const fill = durabilityCases['DU-10']
const fillPlan = fill.plan.toJSON()
const fillEntries: Listed<Leaf> = entriesOf(fill.plan).map((entry) => ({ of: { path: entry.path }, value: entry }))
/** The sweep's leaves: the steps alone, as it numbered them while it was in the study. */
const fillLeaves: Listed<Leaf> = fillEntries.filter((element) => !('absent' in element) && element.value.kind === 'step')
const config = durabilityLeafNode.config as DurabilityConfig
const ran = (result: RunResult) => {
    if ('refusals' in result) {
        throw new Error(result.refusals.join('; '))
    }
    return result
}

describe('the leaves', () => {
    it('lists a plan\'s leaves in order, each by its path, its consequences after it', async () => {
        const result = ran(await runTemplate(durabilityFanOutTemplate, { terminals: ['leaves'], combinations: ['C'] }, { combinations: { C: { plan: fillPlan } } }))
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

describe('the sweep\'s render', () => {
    it('numbers every leaf after the instruction, the reply form last', async () => {
        const rendered = await renderPrompt(durabilitySweepNode, { leaves: fillLeaves, plan: fillPlan }, durabilitySweepNode.config as DurabilityConfig)
        expect(rendered.segments).toBeUndefined()
        expect(rendered.prompt).toBe([
            DEFAULT_DURABILITY_WORDING.instruction,
            'The steps:\n1. pick up [jug1]\n2. tip [jug1] over [basin1]\n3. set [jug1] upright\n4. put [jug1] back on [shelf1]',
            DEFAULT_DURABILITY_WORDING.sweepReply,
        ].join('\n\n'))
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

    it('reads the sweep\'s lines onto the leaves by number, a missing or doubled line unread', () => {
        const read = readSweepReply('Here they are:\n1: durable\n2: Transient\n4: durable\n4: transient', fillLeaves)
        expect(read.map((element) => ('absent' in element ? undefined : [element.of, element.value]))).toEqual([
            [fillLeaves[0].of, { durability: 'durable' }],
            [fillLeaves[1].of, { durability: 'transient' }],
            [fillLeaves[2].of, { unread: 'no line 3' }],
            [fillLeaves[3].of, { unread: '2 lines 4' }],
        ])
    })
})

describe('the drafts', () => {
    /** Draft 1, the built-in wording until Slice 3c, read from its file. */
    const { instruction, leafReply, sweepReply } = JSON.parse(readFileSync(join(DURABILITY_DRAFTS, '1.durability.json'), 'utf8')) as DurabilityWording
    const DRAFT_1: DurabilityWording = { instruction, leafReply, sweepReply }

    it('reads drafts 1, 2 and 1p: draft 2 is the built-in wording, draft 1 a wording of its own, 1p draft 1 with the plan', () => {
        expect(durabilityDraftConfig('judge', '2', undefined)).toEqual({ config: durabilityLeafNode.config })
        expect(durabilityDraftConfig('judge', '1', undefined)).toEqual({ config: { ...durabilityLeafNode.config, wording: DRAFT_1 } })
        expect(DRAFT_1.instruction).toContain('Decide whether carrying out the step changes')
        expect(durabilityDraftConfig('judge', '1p', undefined)).toEqual({ config: { ...durabilityLeafNode.config, planContext: true, wording: DRAFT_1 } })
        expect(durabilityDraftConfig('judgeAll', '1p', undefined)).toEqual({ config: { ...durabilitySweepNode.config, planContext: true, wording: DRAFT_1 } })
        expect(durabilityDraftConfig('judge', '1pn', undefined)).toEqual({ config: { ...durabilityLeafNode.config, planContext: true, cachePoints: false, wording: DRAFT_1 } })
        expect(durabilityDraftConfig('judgeAll', '1pn', undefined)).toMatchObject({ problems: [expect.stringContaining('for judge only')] })
        expect(durabilityDraftConfig('judge', '1pr', undefined)).toEqual({ config: { ...durabilityLeafNode.config, planContext: true, model: 'NovaMicroInRegion', wording: DRAFT_1 } })
        expect(DURABILITY_DRAFTS).toMatch(/oracleLoopDrafts\/durability$/)
    })

    it('gives both nodes the same wording, and refuses a wording that isn\'t whole', () => {
        const dir = mkdtempSync(join(tmpdir(), 'durability-drafts-'))
        const wording = { ...DEFAULT_DURABILITY_WORDING, instruction: 'Other.' }
        writeFileSync(join(dir, '2.durability.json'), JSON.stringify(wording))
        writeFileSync(join(dir, 'short.durability.json'), JSON.stringify({ instruction: 'Other.', leafReply: 'x' }))
        writeFileSync(join(dir, 'extra.durability.json'), JSON.stringify({ ...wording, extra: 'x' }))
        writeFileSync(join(dir, 'context.durability.json'), JSON.stringify({ ...wording, planContext: false }))
        writeFileSync(join(dir, 'lite.durability.json'), JSON.stringify({ ...wording, model: 'Nova2Lite' }))
        expect(durabilityDraftConfig('judge', '2', undefined, dir)).toEqual({ config: { ...durabilityLeafNode.config, wording } })
        expect(durabilityDraftConfig('judgeAll', '2', undefined, dir)).toEqual({ config: { ...durabilitySweepNode.config, wording } })
        expect(durabilityDraftConfig('judge', 'short', undefined, dir)).toMatchObject({ problems: [expect.stringContaining('not a whole wording')] })
        expect(durabilityDraftConfig('judge', 'extra', undefined, dir)).toMatchObject({ problems: [expect.stringContaining('not a whole wording')] })
        expect(durabilityDraftConfig('judge', 'context', undefined, dir)).toMatchObject({ problems: [expect.stringContaining('planContext false')] })
        expect(durabilityDraftConfig('judge', 'lite', undefined, dir)).toMatchObject({ problems: [expect.stringContaining('NovaMicroInRegion')] })
        expect(durabilityDraftConfig('leaves', '2', undefined, dir)).toMatchObject({ problems: [expect.stringContaining('takes no draft')] })
    })
})

describe('the expectations', () => {
    it('makes one per leaf and per graded consequence, found by its path, 92 in all, its totals splitting steps from consequences', () => {
        expect(durabilityExpectations).toHaveLength(92)
        expect(durabilityExpectations.filter(({ combination }) => combination === 'DU-10').map(({ id, node, matcher, rubric }) => ({ id, node, matcher, rubric }))).toEqual(
            Object.entries(fill.verdicts).map(([path, verdict]) => ({
                id: `DU-10:durability:${path}`,
                node: 'durability',
                matcher: { where: { 'of.path': path }, cardinality: 'one' },
                rubric: { name: 'oneOf', params: { values: [verdict], at: 'durability' } },
            })),
        )
        const byId = new Map(durabilityExpectations.map((expectation) => [expectation.id, expectation]))
        const all = durabilityExpectations.map(({ id, combination }) => ({ combination, expectation: id, version: '', outcome: 'right' as const }))
        expect(durabilitySummaries.durable(all, byId).of).toBe(51)
        expect(durabilitySummaries.transient(all, byId).of).toBe(19)
        expect(durabilitySummaries.consequenceDurable(all, byId).of).toBe(12)
        expect(durabilitySummaries.consequenceTransient(all, byId).of).toBe(10)
    })

    it('has a combination and a plan element for every case', () => {
        expect(Object.keys(durabilityCorpus.combinations)).toEqual(Object.keys(durabilityCases))
        expect(durabilityCorpus.combinations['DU-10'].roles).toEqual({ plan: 'DU-10' })
        expect(durabilityCorpus.elements['DU-10']).toMatchObject({ kind: 'plan', content: fill.plan })
    })

    it('names only readouts every template of the study has', () => {
        const study = studies.durability
        const templates = Object.fromEntries(study.templates.map((name) => [name, graphTemplates[name]]))
        expect(readoutNameProblems(study.readouts ?? {}, study.expectations, templates)).toEqual([])
    })
})

describe('the templates, run on a script and graded', () => {
    /** A model that answers each leaf by a table, or the sweep's lines from the same table. */
    const scripted = (answers: Readonly<Record<string, string>>) => {
        const calls: ConverseCall[] = []
        const converse: Converse = async (call) => {
            calls.push(call)
            const leaf = /Step: (.*)\nAnswer:$/.exec(call.prompt)
            if (leaf !== null) {
                return { reply: answers[leaf[1]] }
            }
            const steps = [...call.prompt.matchAll(/^(\d+)\. (.*)$/gm)]
            return { reply: steps.map(([, number, says]) => `${number}: ${answers[says]}`).join('\n') }
        }
        return { calls, converse }
    }
    const right = {
        'pick up [jug1]': 'durable', 'tip [jug1] over [basin1]': 'durable', '[water1] is in [basin1]': 'durable', '[water1] splashes onto [floor1]': 'durable',
        'set [jug1] upright': 'durable', 'put [jug1] back on [shelf1]': 'durable',
    }

    const graded = async (template: typeof durabilityFanOutTemplate, answers: Readonly<Record<string, string>>) => {
        const { calls, converse } = scripted(answers)
        const result = ran(await runTemplate(template, { terminals: ['durability'], combinations: ['DU-10'] }, { combinations: { 'DU-10': { plan: fillPlan } }, converse }))
        const outcome = outcomeOf(result, 'DU-10', 'durability') as { output: Listed<DurabilityReading> }
        const { verdicts } = gradeSlots(
            studies.durability, [{ key: { node: 'durability', combination: 'DU-10', shape: 's' } }], ['DU-10'],
            () => ({ output: { value: outcome.output }, observedAt: 'now' }),
        )
        return { calls, outcomes: verdicts.map(({ outcome: graded }) => graded) }
    }

    it('grades every leaf and consequence right on right answers, and a wrong or unread one wrong', async () => {
        const allRight = await graded(durabilityFanOutTemplate, right)
        expect(allRight.calls).toHaveLength(6)
        expect(allRight.outcomes).toEqual(['right', 'right', 'right', 'right', 'right', 'right'])
        const someWrong = await graded(durabilityFanOutTemplate, { ...right, 'pick up [jug1]': 'transient', '[water1] splashes onto [floor1]': 'transient', 'set [jug1] upright': 'perhaps' })
        expect(someWrong.outcomes).toEqual(['wrong', 'right', 'right', 'wrong', 'wrong', 'right'])
    })
})
