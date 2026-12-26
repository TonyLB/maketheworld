import { Plan, type ActionPlan, type MergeOptions, WHOLE_PLAN_VIEW } from '../actionPlan/actionPlan'
import { ClassifiablePlan, type ClassifyingMergeOptions, isClassifiedPlan, unclassifiedProblems } from './classifiablePlan'
import { dropEffectOnRevision } from './effectHook'

const handles = ['table1', 'cup1']
const playByPlay: MergeOptions = { author: 'playByPlay', adds: ['steps', 'consequence'], restates: true }
const classifying: ClassifyingMergeOptions = { classifies: true }

/** Two unclassified steps, `pick-up-table1` (with an intent) and `tilt-cup1`. */
const twoSteps = (): Plan => Plan.of([
    { step: { says: 'pick up [table1]', suppliedBy: 'player' }, items: [{ kind: 'intent', says: 'the table is up' }] },
    { step: { says: 'tilt [cup1]', suppliedBy: 'player' }, items: [] },
])

const planOf = (result: { plan: ActionPlan } | { problems: string[] }): ActionPlan => {
    if ('problems' in result) {
        throw new Error(result.problems.join('; '))
    }
    return result.plan
}
const problemsOf = (result: { plan: ActionPlan } | { problems: string[] }): string[] => ('problems' in result ? result.problems : [])
const effects = (plan: ActionPlan): Record<string, string | undefined> => Object.fromEntries(plan.allSteps().map(({ path, effect }) => [path, effect]))

describe('ClassifiablePlan (persist\'s own plan class)', () => {
    const plan = ClassifiablePlan.from(twoSteps())

    it('sets a leaf\'s effect from a classify entry, and leaves the rest as it was', () => {
        const classified = planOf(plan.merge({ changes: [{ classify: 'tilt-cup1', effect: 'passing' }] }, [], classifying))
        expect(effects(classified)).toEqual({ 'pick-up-table1': undefined, 'tilt-cup1': 'passing' })
        expect(unclassifiedProblems(classified)).toEqual(['no verdict for pick-up-table1'])
        expect(isClassifiedPlan(classified)).toBe(false)
    })

    it('merges a block without classify entries exactly as Plan\'s merge does, refusals included', () => {
        const blocks: unknown[] = [
            { changes: [{ restate: 'step', to: 'pick-up-table1', says: 'lift [table1]' }] },
            { changes: [{ add: 'steps', to: 'pick-up-table1', steps: [{ says: 'grip [table1]' }, { says: 'raise [table1]' }] }] },
            { changes: [{ add: 'consequence', to: 'tilt-cup1', says: '[cup1] tips' }] },
            { changes: [{ add: 'note', to: 'tilt-cup1', says: 'x' }] },
            { changes: 'none' },
            'not a block',
        ]
        blocks.forEach((block) => {
            expect(JSON.stringify(plan.merge(block, handles, playByPlay))).toBe(JSON.stringify(twoSteps().merge(block, handles, playByPlay)))
            expect(JSON.stringify(plan.mergeAt('pick-up-table1', block, handles, playByPlay))).toBe(JSON.stringify(twoSteps().mergeAt('pick-up-table1', block, handles, playByPlay)))
        })
    })

    it('applies the common entries first, then classifies the plan they made', () => {
        const block = { changes: [{ add: 'steps', to: 'pick-up-table1', steps: [{ says: 'grip [table1]' }, { says: 'raise [table1]' }] }, { classify: 'grip-table1', effect: 'passing' }] }
        expect(effects(planOf(plan.merge(block, handles, { ...playByPlay, classifies: true })))).toEqual({ 'pick-up-table1': undefined, 'grip-table1': 'passing', 'raise-table1': undefined, 'tilt-cup1': undefined })
    })

    it('refuses a classify entry from an author not allowed to classify', () => {
        expect(problemsOf(plan.merge({ changes: [{ classify: 'tilt-cup1', effect: 'passing' }] }, handles, playByPlay))).toEqual(['change 1: "classify" is not a change this merge\'s author may make'])
    })

    it('refuses a common entry under options that only classify', () => {
        expect(problemsOf(plan.merge({ changes: [{ add: 'consequence', to: 'tilt-cup1', says: '[cup1] tips' }, { classify: 'tilt-cup1', effect: 'passing' }] }, handles, classifying)))
            .toEqual(['change 1: a merge that only classifies takes only "classify" entries'])
        expect(problemsOf(plan.merge({ changes: [{ add: 'consequence', to: 'tilt-cup1', says: '[cup1] tips' }] }, handles, classifying)))
            .toEqual(['change 1: a merge that only classifies takes only "classify" entries'])
        expect(problemsOf(plan.merge({ changes: 'none' }, handles, classifying))).toEqual(['the JSON block has no "changes" array'])
    })

    it('refuses the block whole on a bad classify entry, each problem numbered as the block\'s', () => {
        const expanded = ClassifiablePlan.from(planOf(plan.merge({ changes: [{ add: 'steps', to: 'pick-up-table1', steps: [{ says: 'grip [table1]' }, { says: 'raise [table1]' }] }] }, handles, playByPlay)))
        const block = { changes: [
            { add: 'consequence', to: 'tilt-cup1', says: '[cup1] tips' },
            { classify: 'nowhere', effect: 'passing' },
            { classify: 'pick-up-table1', effect: 'lasting' },
            { classify: 'pick-up-table1.intent', effect: 'lasting' },
            { classify: 'tilt-cup1', effect: 'sometimes' },
            { classify: 'grip-table1', effect: 'passing', why: 'a grip' },
            { classify: 'raise-table1', effect: 'lasting' },
            { classify: 'raise-table1', effect: 'lasting' },
            { add: 'note', to: 'tilt-cup1', says: 'x' },
        ] }
        expect(problemsOf(expanded.merge(block, handles, { author: 'consequences', classifies: true }))).toEqual([
            'change 9: "add" must be one of consequence, concern, possibility',
            'change 2: classify "nowhere" names no step',
            'change 3: classify "pick-up-table1" names a step with sub-steps, whose effect is what they leave',
            'change 4: classify "pick-up-table1.intent" names a sub-item, not a step',
            'change 5: "effect" must be one of lasting, passing',
            'change 6: has "why", not one of classify, effect',
            'change 7: "raise-table1" is classified twice',
            'change 8: "raise-table1" is classified twice',
        ])
    })

    it('stays classifiable, its hooks kept, through from, merge, mergeAt and view, and writes its plain form', () => {
        const hooked = ClassifiablePlan.from(Plan.from(twoSteps(), [dropEffectOnRevision]))
        const merged = planOf(hooked.merge({ changes: [{ classify: 'tilt-cup1', effect: 'passing' }] }, [], classifying))
        const at = planOf(hooked.mergeAt('tilt-cup1', { changes: [{ add: 'consequence', says: '[cup1] tips' }] }, handles, playByPlay))
        const made = [hooked, merged, at, hooked.view(WHOLE_PLAN_VIEW), ClassifiablePlan.from(JSON.parse(JSON.stringify(merged)), [dropEffectOnRevision])]
        made.forEach((each) => {
            expect(each).toBeInstanceOf(ClassifiablePlan)
            expect((each as ClassifiablePlan).hooks).toEqual([dropEffectOnRevision])
        })
        expect(JSON.stringify(merged)).toBe(JSON.stringify({ steps: [twoSteps().steps[0], { ...twoSteps().steps[1], effect: 'passing' }] }))
        expect(ClassifiablePlan.from(twoSteps()).hooks).toEqual([])
    })

    it('runs the plan\'s hooks on each step it classifies, so a reword after still drops the effect', () => {
        const hooked = ClassifiablePlan.classified(Plan.from(twoSteps(), [dropEffectOnRevision]), { 'pick-up-table1': 'lasting', 'tilt-cup1': 'passing' })
        expect(effects(planOf(hooked.merge({ changes: [{ restate: 'step', to: 'pick-up-table1', says: 'lift [table1]' }] }, handles, playByPlay)))).toEqual({ 'lift-table1': undefined, 'tilt-cup1': 'passing' })
    })

    describe('classified, for a plan built by hand', () => {
        it('gives every leaf its verdict', () => {
            const classified = ClassifiablePlan.classified(twoSteps(), { 'pick-up-table1': 'lasting', 'tilt-cup1': 'passing' })
            expect(isClassifiedPlan(classified)).toBe(true)
            expect(effects(classified)).toEqual({ 'pick-up-table1': 'lasting', 'tilt-cup1': 'passing' })
        })

        it('throws on a leaf left without a verdict, and on a verdict for no leaf', () => {
            expect(() => ClassifiablePlan.classified(twoSteps(), { 'pick-up-table1': 'lasting' })).toThrow('ClassifiablePlan.classified: no verdict for tilt-cup1')
            expect(() => ClassifiablePlan.classified(twoSteps(), { 'pick-up-table1': 'lasting', 'tilt-cup1': 'passing', 'pick-up-table1.intent': 'passing' }))
                .toThrow('ClassifiablePlan.classified: change 3: classify "pick-up-table1.intent" names a sub-item, not a step')
        })
    })
})
