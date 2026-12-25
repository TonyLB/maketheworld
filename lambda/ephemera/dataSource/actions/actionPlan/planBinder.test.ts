import type { StageParse, StageShown } from '../../../llm/stageContract'
import { type ActionPlan, type MergeOptions, Plan, WHOLE_PLAN_VIEW } from './actionPlan'
import { contractOf, identityOf, memberNamed, type Nameable, type PlanBinder, writeOnto, type BinderInput, type BinderRead } from './planBinder'

type Read = BinderRead & { aside: string }

/** A binder whose answer is `{ aside, changes }` as JSON: it merges the changes, and hands on the plan with the aside. */
class FakeBinder implements PlanBinder<BinderInput, string, Read, { plan: ActionPlan; aside: string }> {
    readonly name = 'fake'
    readonly version = 3
    readonly view = WHOLE_PLAN_VIEW
    readonly merges: MergeOptions = { author: 'consequences' }
    calls: string[] = []

    constructor(private readonly after: string[] = [], private readonly labels?: string[]) {}

    planText(plan: ActionPlan): string {
        return plan.allSteps().map(({ says }) => says).join('\n')
    }

    read(answer: string): StageParse<Read> {
        this.calls.push('read')
        const { aside, ...block } = JSON.parse(answer) as { aside?: unknown } & Record<string, unknown>
        return typeof aside === 'string' ? { value: { block, aside, ...(this.labels === undefined ? {} : { labels: this.labels }) } } : { problems: ['no aside'] }
    }

    nameable(): Nameable {
        this.calls.push('nameable')
        return { bracketed: ['cup1'], handles: ['cup1'] }
    }

    holdsAfter(): string[] {
        this.calls.push('holdsAfter')
        return this.after
    }

    handOn(plan: ActionPlan, { aside }: Read): { plan: ActionPlan; aside: string } {
        this.calls.push('handOn')
        return { plan, aside }
    }
}

const plan = Plan.of([{ step: { says: 'pick up [cup1]', suppliedBy: 'player' }, items: [] }])
const target = plan.allSteps()[0].path
const shown: StageShown<BinderInput> = { input: { plan, target }, rendered: '' }
const rises = { add: 'consequence', says: 'cup1 rises' }

describe('writeOnto', () => {
    it('reads, merges at the target with its bare handles bracketed, checks, and hands on', () => {
        const binder = new FakeBinder()
        const written = writeOnto(binder, JSON.stringify({ aside: 'seen', changes: [rises] }), shown)
        expect(written).toEqual({ value: { ...plan.mergeAt(target, { changes: [{ ...rises, says: '[cup1] rises' }] }, ['cup1'], binder.merges), aside: 'seen' } })
        expect(binder.calls).toEqual(['read', 'nameable', 'holdsAfter', 'handOn'])
    })

    it('stops at a read problem, before the merge', () => {
        const binder = new FakeBinder()
        expect(writeOnto(binder, JSON.stringify({ changes: [rises] }), shown)).toEqual({ problems: ['no aside'] })
        expect(binder.calls).toEqual(['read'])
    })

    it('gives the merge\'s refusal, in the answer\'s labels where the read gave some', () => {
        const bad = JSON.stringify({ aside: 'seen', changes: [rises, { add: 'note', says: 'x' }] })
        expect(writeOnto(new FakeBinder(), bad, shown)).toEqual({ problems: ['change 2: "add" must be one of consequence, concern, possibility'] })
        expect(writeOnto(new FakeBinder([], ['', 'the note: ']), bad, shown)).toEqual({ problems: ['the note: "add" must be one of consequence, concern, possibility'] })
    })

    it('refuses where something must hold after the merge and doesn\'t', () => {
        const binder = new FakeBinder(['the cup must be named'])
        expect(writeOnto(binder, JSON.stringify({ aside: 'seen', changes: [rises] }), shown)).toEqual({ problems: ['the cup must be named'] })
        expect(binder.calls).toEqual(['read', 'nameable', 'holdsAfter'])
    })

    it('adds the call\'s rules to the binder\'s options', () => {
        class RuleBinder extends FakeBinder {
            override nameable(): Nameable {
                return { bracketed: ['cup1'], handles: ['cup1'], rules: ['glue1'] }
            }
        }
        const glued = { ...rises, rules: [{ rule: 'glue1', stance: 'voids' }] }
        expect(writeOnto(new FakeBinder(), JSON.stringify({ aside: 'seen', changes: [glued] }), shown)).toHaveProperty('problems')
        expect(writeOnto(new RuleBinder(), JSON.stringify({ aside: 'seen', changes: [glued] }), shown)).toHaveProperty('value')
    })
})

describe('contractOf', () => {
    it('is the binder\'s name, and its write as the parse', () => {
        const contract = contractOf(new FakeBinder())
        expect(contract.name).toBe('fake')
        expect(contract.parse(JSON.stringify({ aside: 'seen', changes: [rises] }), shown)).toEqual(writeOnto(new FakeBinder(), JSON.stringify({ aside: 'seen', changes: [rises] }), shown))
    })
})

describe('memberNamed', () => {
    it('finds the member a configuration names, and throws on a name none has', () => {
        const binder = new FakeBinder()
        expect(identityOf(binder)).toEqual({ name: 'fake', version: 3 })
        expect(memberNamed([binder], identityOf(binder))).toBe(binder)
        expect(() => memberNamed([binder], { name: 'other', version: 1 })).toThrow('No binder is named "other": the members are fake')
    })
})
