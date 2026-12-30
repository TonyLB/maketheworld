import { Plan, type ActionPlan, type MergeOptions, WHOLE_PLAN_VIEW } from '../actionPlan/actionPlan'
import { classifyBlock, PersistPlan, type ClassifyingMergeOptions, isClassifiedPlan, unclassifiedProblems } from './persistPlan'
import { dropDurabilityOnRevision } from './durabilityHook'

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
const durabilities = (plan: ActionPlan): Record<string, string | undefined> => Object.fromEntries(plan.allSteps().map(({ path, durability }) => [path, durability]))

describe('PersistPlan (persist\'s own plan class)', () => {
    const plan = PersistPlan.from(twoSteps())

    it('sets a leaf\'s durability from a classify entry, and leaves the rest as it was', () => {
        const classified = planOf(plan.merge({ changes: [{ classify: 'tilt-cup1', durability: 'transient' }] }, [], classifying))
        expect(durabilities(classified)).toEqual({ 'pick-up-table1': undefined, 'tilt-cup1': 'transient' })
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
        const block = { changes: [{ add: 'steps', to: 'pick-up-table1', steps: [{ says: 'grip [table1]' }, { says: 'raise [table1]' }] }, { classify: 'grip-table1', durability: 'transient' }] }
        expect(durabilities(planOf(plan.merge(block, handles, { ...playByPlay, classifies: true })))).toEqual({ 'pick-up-table1': undefined, 'grip-table1': 'transient', 'raise-table1': undefined, 'tilt-cup1': undefined })
    })

    it('refuses a classify entry from an author not allowed to classify', () => {
        expect(problemsOf(plan.merge({ changes: [{ classify: 'tilt-cup1', durability: 'transient' }] }, handles, playByPlay))).toEqual(['change 1: "classify" is not a change this merge\'s author may make'])
    })

    it('refuses a common entry under options that only classify', () => {
        expect(problemsOf(plan.merge({ changes: [{ add: 'consequence', to: 'tilt-cup1', says: '[cup1] tips' }, { classify: 'tilt-cup1', durability: 'transient' }] }, handles, classifying)))
            .toEqual(['change 1: a merge that only classifies takes only "classify" entries'])
        expect(problemsOf(plan.merge({ changes: [{ add: 'consequence', to: 'tilt-cup1', says: '[cup1] tips' }] }, handles, classifying)))
            .toEqual(['change 1: a merge that only classifies takes only "classify" entries'])
        expect(problemsOf(plan.merge({ changes: 'none' }, handles, classifying))).toEqual(['the JSON block has no "changes" array'])
    })

    it('refuses the block whole on a bad classify entry, each problem numbered as the block\'s', () => {
        const expanded = PersistPlan.from(planOf(plan.merge({ changes: [{ add: 'steps', to: 'pick-up-table1', steps: [{ says: 'grip [table1]' }, { says: 'raise [table1]' }] }] }, handles, playByPlay)))
        const block = { changes: [
            { add: 'consequence', to: 'tilt-cup1', says: '[cup1] tips' },
            { classify: 'nowhere', durability: 'transient' },
            { classify: 'pick-up-table1', durability: 'durable' },
            { classify: 'pick-up-table1.intent', durability: 'durable' },
            { classify: 'tilt-cup1', durability: 'sometimes' },
            { classify: 'grip-table1', durability: 'transient', why: 'a grip' },
            { classify: 'raise-table1', durability: 'durable' },
            { classify: 'raise-table1', durability: 'durable' },
            { add: 'note', to: 'tilt-cup1', says: 'x' },
        ] }
        expect(problemsOf(expanded.merge(block, handles, { author: 'consequences', classifies: true }))).toEqual([
            'change 9: "add" must be one of consequence, concern, possibility',
            'change 2: classify "nowhere" names no step or consequence',
            'change 3: classify "pick-up-table1" names a step with sub-steps, whose durability is what they leave',
            'change 4: classify "pick-up-table1.intent" names a sub-item, not a step or a consequence',
            'change 5: "durability" must be one of durable, transient',
            'change 6: has "why", not one of classify, durability',
            'change 7: "raise-table1" is classified twice',
            'change 8: "raise-table1" is classified twice',
        ])
    })

    it('stays classifiable, its hooks kept, through from, merge, mergeAt and view, and writes its plain form', () => {
        const hooked = PersistPlan.from(Plan.from(twoSteps(), [dropDurabilityOnRevision]))
        const merged = planOf(hooked.merge({ changes: [{ classify: 'tilt-cup1', durability: 'transient' }] }, [], classifying))
        const at = planOf(hooked.mergeAt('tilt-cup1', { changes: [{ add: 'consequence', says: '[cup1] tips' }] }, handles, playByPlay))
        const made = [hooked, merged, at, hooked.view(WHOLE_PLAN_VIEW), PersistPlan.from(JSON.parse(JSON.stringify(merged)), [dropDurabilityOnRevision])]
        made.forEach((each) => {
            expect(each).toBeInstanceOf(PersistPlan)
            expect((each as PersistPlan).hooks).toEqual([dropDurabilityOnRevision])
        })
        expect(JSON.stringify(merged)).toBe(JSON.stringify({ steps: [twoSteps().steps[0], { ...twoSteps().steps[1], durability: 'transient' }] }))
        expect(PersistPlan.from(twoSteps()).hooks).toEqual([])
    })

    it('runs the plan\'s hooks on each step it classifies, so a reword after still drops the durability', () => {
        const hooked = PersistPlan.classified(Plan.from(twoSteps(), [dropDurabilityOnRevision]), { 'pick-up-table1': 'durable', 'tilt-cup1': 'transient' })
        expect(durabilities(planOf(hooked.merge({ changes: [{ restate: 'step', to: 'pick-up-table1', says: 'lift [table1]' }] }, handles, playByPlay)))).toEqual({ 'lift-table1': undefined, 'tilt-cup1': 'transient' })
    })

    describe('a consequence\'s durability (the lastingSplit plan, Slice 3c)', () => {
        /** The two steps, the second given a consequence by the play-by-play, so unchecked. */
        const withConsequence = (): PersistPlan => PersistPlan.from(planOf(PersistPlan.from(twoSteps(), [dropDurabilityOnRevision])
            .merge({ changes: [{ add: 'consequence', to: 'tilt-cup1', says: '[cup1] tips' }] }, handles, playByPlay)), [dropDurabilityOnRevision])
        const consequenceDurabilities = (one: ActionPlan): Record<string, string | undefined> => Object.fromEntries(one.allSteps()
            .flatMap(({ items }) => items).flatMap((item) => (item.kind === 'consequence' ? [[item.path, item.durability] as const] : [])))
        const all = { 'pick-up-table1': 'durable', 'tilt-cup1': 'transient', 'tilt-cup1.cup1-tips': 'durable' } as const

        it('sets a consequence\'s durability from a classify entry, its step\'s as it was', () => {
            const classified = planOf(withConsequence().merge({ changes: [{ classify: 'tilt-cup1.cup1-tips', durability: 'durable' }] }, [], classifying))
            expect(consequenceDurabilities(classified)).toEqual({ 'tilt-cup1.cup1-tips': 'durable' })
            expect(durabilities(classified)).toEqual({ 'pick-up-table1': undefined, 'tilt-cup1': undefined })
        })

        it('refuses a consequence\'s classify entry from an author not allowed to classify', () => {
            expect(problemsOf(withConsequence().merge({ changes: [{ classify: 'tilt-cup1.cup1-tips', durability: 'durable' }] }, handles, playByPlay)))
                .toEqual(['change 1: "classify" is not a change this merge\'s author may make'])
        })

        it('asks a verdict of every consequence for the plan to be classified', () => {
            const leavesOnly = planOf(withConsequence().merge(classifyBlock({ 'pick-up-table1': 'durable', 'tilt-cup1': 'transient' }), [], classifying))
            expect(isClassifiedPlan(leavesOnly)).toBe(false)
            expect(unclassifiedProblems(leavesOnly)).toEqual(['no verdict for tilt-cup1.cup1-tips'])
            expect(() => PersistPlan.classified(withConsequence(), { 'pick-up-table1': 'durable', 'tilt-cup1': 'transient' })).toThrow('PersistPlan.classified: no verdict for tilt-cup1.cup1-tips')
            expect(isClassifiedPlan(PersistPlan.classified(withConsequence(), all))).toBe(true)
        })

        it('drops a replaced consequence\'s durability, its entry rebuilt, and keeps it on one a revision only marks stale', () => {
            const classified = PersistPlan.classified(withConsequence(), all) as unknown as PersistPlan
            const replaced = planOf(classified.merge({ changes: [{ replace: 'tilt-cup1.cup1-tips', with: { says: '[cup1] wobbles' } }] }, handles, { author: 'consequences', replaces: true }))
            expect(Object.values(consequenceDurabilities(replaced))).toEqual([undefined])
            const restated = planOf(classified.merge({ changes: [{ restate: 'step', to: 'tilt-cup1', says: 'tip [cup1]' }] }, handles, playByPlay))
            expect(Object.values(consequenceDurabilities(restated))).toEqual(['durable'])
            expect(durabilities(restated)).toEqual({ 'pick-up-table1': 'durable', 'tip-cup1': undefined })
        })
    })

    describe('classified, for a plan built by hand', () => {
        it('gives every leaf its verdict', () => {
            const classified = PersistPlan.classified(twoSteps(), { 'pick-up-table1': 'durable', 'tilt-cup1': 'transient' })
            expect(isClassifiedPlan(classified)).toBe(true)
            expect(durabilities(classified)).toEqual({ 'pick-up-table1': 'durable', 'tilt-cup1': 'transient' })
        })

        it('throws on a leaf left without a verdict, and on a verdict for no leaf', () => {
            expect(() => PersistPlan.classified(twoSteps(), { 'pick-up-table1': 'durable' })).toThrow('PersistPlan.classified: no verdict for tilt-cup1')
            expect(() => PersistPlan.classified(twoSteps(), { 'pick-up-table1': 'durable', 'tilt-cup1': 'transient', 'pick-up-table1.intent': 'transient' }))
                .toThrow('PersistPlan.classified: change 3: classify "pick-up-table1.intent" names a sub-item, not a step or a consequence')
        })
    })

    describe('the attempt\'s marks (persisted, local to the attempt)', () => {
        /** The two steps with two sub-steps under the first and a consequence on the second, classified. */
        const marked = (): PersistPlan => {
            const expanded = planOf(PersistPlan.from(twoSteps(), [dropDurabilityOnRevision]).merge({ changes: [
                { add: 'steps', to: 'pick-up-table1', steps: [{ says: 'grip [table1]' }, { says: 'raise [table1]' }] },
                { add: 'consequence', to: 'tilt-cup1', says: '[cup1] tips' },
            ] }, handles, playByPlay))
            return PersistPlan.classified(expanded, { 'grip-table1': 'durable', 'raise-table1': 'durable', 'tilt-cup1': 'transient', 'tilt-cup1.cup1-tips': 'durable' }) as unknown as PersistPlan
        }
        const consequencePath = (plan: ActionPlan): string => (plan.allSteps().flatMap(({ items }) => items).find(({ kind }) => kind === 'consequence') as { path: string }).path

        it('marks a step, a sub-step and a consequence by path, and reads each back; an unmarked one has none', () => {
            const plan = marked()
            const consequence = consequencePath(plan)
            const after = plan
                .withPersisted('grip-table1', { status: 'met', dependsUpon: ['change 1'] })
                .withPersisted(consequence, { status: 'open', claim: 'the record refused it.' })
                .withPersisted('pick-up-table1', { status: 'method', why: 'No place of its own.' })
            expect(after).toBeInstanceOf(PersistPlan)
            expect(after.persistedAt('grip-table1')).toEqual({ status: 'met', dependsUpon: ['change 1'] })
            expect(after.persistedAt(consequence)).toEqual({ status: 'open', claim: 'the record refused it.' })
            expect(after.persistedAt('pick-up-table1')).toEqual({ status: 'method', why: 'No place of its own.' })
            expect(after.persistedAt('tilt-cup1')).toBeUndefined()
            expect(plan.persistedAt('grip-table1')).toBeUndefined()
            // Reopened: the mark replaced whole.
            expect(after.withPersisted('grip-table1', { status: 'open' }).persistedAt('grip-table1')).toEqual({ status: 'open' })
        })

        it('refuses a path that names no step or consequence, an intent\'s included', () => {
            expect(() => marked().withPersisted('no-such-step', { status: 'met' })).toThrow('PersistPlan.withPersisted: no step or consequence has the path no-such-step')
            expect(() => marked().withPersisted('pick-up-table1.intent', { status: 'met' })).toThrow(/no step or consequence has the path pick-up-table1.intent/)
        })

        it('keeps the marks in toJSON and through from, and leaves the durabilities and hooks as they were', () => {
            const after = marked().withPersisted('grip-table1', { status: 'met', dependsUpon: [] })
            const json = JSON.parse(JSON.stringify(after))
            expect(json.steps[0].items.find(({ kind }: { kind: string }) => kind === 'step')).toMatchObject({ path: 'grip-table1', durability: 'durable', persisted: { status: 'met', dependsUpon: [] } })
            expect(PersistPlan.from(json).persistedAt('grip-table1')).toEqual({ status: 'met', dependsUpon: [] })
            expect(PersistPlan.from(after).persistedAt('grip-table1')).toEqual({ status: 'met', dependsUpon: [] })
            expect(after.hooks).toEqual([dropDurabilityOnRevision])
            expect(durabilities(after)).toEqual(durabilities(marked()))
        })

        it('drops every mark in withoutLocal, keeping the durabilities and the hooks, and gives exactly the unmarked plan\'s JSON', () => {
            const plan = marked()
            const after = plan.withPersisted('grip-table1', { status: 'met', dependsUpon: ['change 1'] }).withPersisted(consequencePath(plan), { status: 'cannotMeet' })
            const local = after.withoutLocal()
            expect(local).toBeInstanceOf(PersistPlan)
            expect(JSON.stringify(local)).toBe(JSON.stringify(plan))
            expect(local.hooks).toEqual([dropDurabilityOnRevision])
            expect(PersistPlan.localFields).toEqual(['persisted'])
            expect(PersistPlan.crossingFields).toEqual(['durability'])
        })

        it('leaves a plan with no marks exactly as its plain JSON, so the classify node\'s output is unchanged', () => {
            const plain = twoSteps()
            expect(JSON.stringify(PersistPlan.from(plain))).toBe(JSON.stringify(plain))
            expect(JSON.stringify(PersistPlan.from(plain).withoutLocal())).toBe(JSON.stringify(plain))
        })

        it('gives the entries of an id scheme, by path', () => {
            expect(marked().entries('leaves').map(({ name, path }) => [name, path])).toEqual([['s1', 'grip-table1'], ['s2', 'raise-table1'], ['c1', consequencePath(marked())]])
        })
    })
})
