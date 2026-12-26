import { canonicalJson } from '../../llm/graph'
import { tryToPersistCorpus } from '../graphRun/tryToPersist/corpus'
import { tryToPersistEffects, tryToPersistPlans } from '../graphRun/tryToPersist/corpusPlans'
import { elementVersion } from '../graphHarness/versions'
import { Plan, type ActionPlanData } from '../../dataSource/actions/actionPlan/actionPlan'
import { ClassifiablePlan } from '../../dataSource/actions/tryToPersist/classifiablePlan'

/** A plan read back as a corpus root is: its JSON, parsed. */
const throughJson = (plan: unknown): ActionPlanData => JSON.parse(JSON.stringify(plan)) as ActionPlanData

describe('Plan', () => {
    const classified = ClassifiablePlan.classified(tryToPersistPlans['TP-19.pbp'], tryToPersistEffects['TP-19.pbp'])

    it('comes back from its JSON as a plan equal to it, every field kept, a pipeline\'s own (persist\'s effect) included', () => {
        const back = Plan.from(throughJson(classified))
        expect(back).toBeInstanceOf(Plan)
        expect(back).toEqual(classified)
        expect(back.steps.flatMap(({ items }) => items).some((item) => item.kind === 'step' && item.effect !== undefined)).toBe(true)
    })

    it('hashes as its plain form, and as that form read back', () => {
        expect(canonicalJson(classified)).toBe(canonicalJson(classified.toJSON()))
        expect(canonicalJson(classified)).toBe(canonicalJson(throughJson(classified)))
    })

    it('writes no improvised key where it holds none, and keeps the ones it holds', () => {
        const plain = Plan.fromActions(['Pick up the cup'])
        expect(Object.keys(plain.toJSON())).toEqual(['steps'])
        expect(JSON.stringify(plain)).not.toContain('improvised')
        const merged = plain.merge({ changes: [{ add: 'improvise', handle: 'pieces1', gloss: 'the pieces of the cup' }] }, [], { author: 'triage', adds: ['improvise'] })
        if ('problems' in merged) {
            throw new Error(merged.problems.join('; '))
        }
        expect(merged.plan).toBeInstanceOf(Plan)
        expect(Plan.from(throughJson(merged.plan)).improvised).toEqual(merged.plan.improvised)
    })

    it('leaves every corpus plan\'s element version where its plain form puts it', () => {
        const plans = Object.values(tryToPersistCorpus.elements).filter(({ kind }) => kind === 'plan')
        expect(plans.length).toBeGreaterThan(0)
        plans.forEach(({ id, kind, version, content }) => expect(version).toBe(elementVersion({ id, kind, content: throughJson(content) })))
    })
})
