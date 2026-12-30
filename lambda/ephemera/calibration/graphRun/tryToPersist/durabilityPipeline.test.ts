import { PersistPlan } from '../../../dataSource/actions/tryToPersist/persistPlan'
import type { ActionPlan } from '../../../dataSource/actions/actionPlan/actionPlan'
import { outcomeOf, runTemplate, type Converse, type ConverseCall, type Listed, type RunResult } from '../../../llm/graph'
import { gradeSlots } from '../../graphHarness/grade'
import { readoutNameProblems } from '../../graphHarness/readouts'
import { studies } from '../../graphHarness/studies'
import type { DurabilityReading } from '../durability/template'
import { graphTemplates } from '../templates'
import { tryToPersistPlans } from './corpusPlans'
import { DURABILITY_BINDER, routeOf, verdictsOf } from './durabilityBinder'
import { durabilityCases } from './durabilityCorpus'
import { tryToPersistExpectations } from './expectations'
import { tryToPersistClassifiedTemplate, tryToPersistDurabilityTemplate } from './template'

// The classifier placed in the try-to-persist study (the lastingSplit plan, Slice 3c; LS-7): its binder, its route, and its two templates.

const jug = durabilityCases['DU-10']
const jugPlan = jug.plan.toJSON()
const ran = (result: RunResult) => {
    if ('refusals' in result) {
        throw new Error(result.refusals.join('; '))
    }
    return result
}
const readings = (verdicts: Readonly<Record<string, DurabilityReading>>): Listed<DurabilityReading> =>
    Object.entries(verdicts).map(([path, value]) => ({ of: { path }, value }))
const bound = (verdicts: Readonly<Record<string, DurabilityReading>>) =>
    DURABILITY_BINDER.write(readings(verdicts), { input: { plan: PersistPlan.from(jugPlan) }, rendered: '' })
const durabilityAt = (plan: ActionPlan): Record<string, string | undefined> => Object.fromEntries(plan.allSteps().flatMap((step) => [
    [step.path, step.durability] as const,
    ...step.items.flatMap((item) => (item.kind === 'consequence' ? [[item.path, item.durability] as const] : [])),
]))
const allOf = (durability: 'durable' | 'transient'): Record<string, DurabilityReading> => Object.fromEntries(Object.keys(jug.verdicts).map((path) => [path, { durability }]))

describe('the classifier\'s binder (LS-7)', () => {
    it('writes each leaf\'s and consequence\'s verdict onto the plan, by path', () => {
        const result = bound(Object.fromEntries(Object.entries(jug.verdicts).map(([path, durability]) => [path, { durability }])))
        if (!('value' in result)) {
            throw new Error(result.problems.join('; '))
        }
        expect(durabilityAt(result.value)).toMatchObject(jug.verdicts)
    })

    it('reads a reply it couldn\'t read, or an absent element, as durable', () => {
        expect(verdictsOf([{ of: { path: 'a' }, value: { unread: 'perhaps' } }, { of: { path: 'b' }, absent: true }, { of: { path: 'c' }, value: { durability: 'transient' } }]))
            .toEqual({ a: 'durable', b: 'durable', c: 'transient' })
        const result = bound({ ...allOf('transient'), 'pick-up-jug1': { unread: 'maybe' } })
        expect('value' in result && durabilityAt(result.value)['pick-up-jug1']).toBe('durable')
    })

    it('refuses a path the plan lacks, and a plan left with a line unclassified', () => {
        expect(bound({ ...allOf('durable'), 'no-such-step': { durability: 'durable' } })).toMatchObject({ problems: [expect.stringContaining('names no step or consequence')] })
        const { 'pick-up-jug1': _left, ...rest } = allOf('durable')
        expect(bound(rest)).toMatchObject({ problems: [expect.stringContaining('no verdict for pick-up-jug1')] })
    })
})

describe('the route (LS-4\'s route (a))', () => {
    const classified = (verdicts: Readonly<Record<string, 'durable' | 'transient'>>) => PersistPlan.classified(jugPlan, verdicts)
    const transientAll = Object.fromEntries(Object.keys(jug.verdicts).map((path) => [path, 'transient' as const]))

    it('goes to persist where anything is durable, and to narration only where nothing is', () => {
        expect(routeOf(classified(jug.verdicts))).toBe('persist')
        expect(routeOf(classified(transientAll))).toBe('narrationOnly')
    })

    it('goes to persist where the only durable line is a consequence under a transient step (DU-13\'s shape)', () => {
        expect(routeOf(classified({ ...transientAll, 'tip-jug1-over.water1-in-basin1': 'durable' }))).toBe('persist')
    })
})

describe('the classifier\'s templates, run on a script', () => {
    /** A model that answers each line by a table, and records every call. */
    const scripted = (answers: Readonly<Record<string, string>>) => {
        const calls: ConverseCall[] = []
        const converse: Converse = async (call) => {
            calls.push(call)
            const line = /Step: (.*)\nAnswer:$/.exec(call.prompt)
            return { reply: line === null ? 'unexpected' : answers[line[1]] ?? 'durable' }
        }
        return { calls, converse }
    }
    const right = {
        'pick up [jug1]': 'durable', 'tip [jug1] over [basin1]': 'durable', '[water1] is in [basin1]': 'durable', '[water1] splashes onto [floor1]': 'durable',
        'set [jug1] upright': 'durable', 'put [jug1] back on [shelf1]': 'durable',
    }

    it('classifies DU-10 alone, binds its verdicts and routes it to persist, graded right on the study\'s readouts', async () => {
        const { calls, converse } = scripted(right)
        const result = ran(await runTemplate(tryToPersistDurabilityTemplate, { terminals: ['route', 'durability'], combinations: ['DU-10'] }, { combinations: { 'DU-10': { plan: jugPlan } }, converse }))
        expect(calls).toHaveLength(6)
        expect(outcomeOf(result, 'DU-10', 'route')).toMatchObject({ output: 'persist' })
        const outputs: Record<string, unknown> = { durability: (outcomeOf(result, 'DU-10', 'durability') as { output: unknown }).output, route: 'persist' }
        const { verdicts } = gradeSlots(
            studies.tryToPersist, ['durability', 'route'].map((node) => ({ key: { node, combination: 'DU-10', shape: 's' } })), ['DU-10'],
            ({ key }) => ({ output: { value: outputs[key.node] }, observedAt: 'now' }),
        )
        expect(verdicts.map(({ outcome }) => outcome)).toEqual(['right', 'right', 'right', 'right', 'right', 'right', 'right'])
    })

    it('routes a plan with nothing durable to narration only: no persist runs, and `placed` is refused', async () => {
        const { calls, converse } = scripted({ 'put [cup1] on [table1]': 'transient' })
        const plan = tryToPersistPlans['TP-1']
        const result = ran(await runTemplate(tryToPersistClassifiedTemplate, { terminals: ['placed', 'route', 'attempt'], combinations: ['TP-1'] }, {
            combinations: { 'TP-1': { fixture: 'teaTable', actorName: 'Robin', plan: plan.toJSON() } }, converse,
        }))
        expect(outcomeOf(result, 'TP-1', 'route')).toMatchObject({ output: 'narrationOnly' })
        expect(outcomeOf(result, 'TP-1', 'attempt')).toMatchObject({ output: [{ absent: true }] })
        expect(outcomeOf(result, 'TP-1', 'placed')).toMatchObject({ problems: ['routed to narration only: no persist ran'] })
        expect(calls.every(({ prompt }) => prompt.endsWith('Answer:'))).toBe(true)
    })
})

describe('the try-to-persist study, with the classifier', () => {
    it('grades every case\'s verdicts and its route, the DU- cases and every try-to-persist plan', () => {
        const byNode = (node: string) => tryToPersistExpectations.filter((expectation) => expectation.node === node)
        expect(byNode('durability')).toHaveLength(92)
        expect(byNode('route')).toHaveLength(Object.keys(durabilityCases).length)
        expect(byNode('route').filter(({ rubric }) => (rubric.params as { values: string[] }).values[0] === 'narrationOnly').map(({ combination }) => combination).sort())
            .toEqual(Object.entries(durabilityCases).filter(([, { verdicts }]) => !Object.values(verdicts).includes('durable')).map(([id]) => id).sort())
    })

    it('runs the DU- cases on a plan alone, and has every required readout in each of its templates', () => {
        expect(studies.tryToPersist.corpus.combinations['DU-10'].roles).toEqual({ plan: 'DU-10' })
        const study = studies.tryToPersist
        const templates = Object.fromEntries(study.templates.map((name) => [name, graphTemplates[name]]))
        expect(readoutNameProblems(study.readouts ?? {}, study.expectations, templates)).toEqual([])
    })
})
