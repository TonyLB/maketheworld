import type { StageParse, StageShown } from '../../../llm/stageContract'
import { type ActionPlan, type MergeOptions, Plan, renderPlanForGenerator, WHOLE_PLAN_VIEW } from './actionPlan'
import { AbstractReplyBinder, identityOf, memberNamed, type BinderInput, type BinderRead, type Nameable } from './planBinder'

type Read = BinderRead & { aside: string }

/** A binder whose answer is `{ aside, changes }` as JSON: it merges the changes, and hands on the plan with the aside. */
class FakeBinder extends AbstractReplyBinder<BinderInput, Read, { plan: ActionPlan; aside: string }> {
    override readonly name = 'fake'
    override readonly version = 3
    override readonly view = WHOLE_PLAN_VIEW
    override readonly merges: MergeOptions = { author: 'consequences' }
    calls: string[] = []

    constructor(private readonly after: string[] = [], private readonly labels?: string[]) {
        super()
    }


    protected override read(answer: string): StageParse<Read> {
        this.calls.push('read')
        const { aside, ...block } = JSON.parse(answer) as { aside?: unknown } & Record<string, unknown>
        return typeof aside === 'string' ? { value: { block, aside, ...(this.labels === undefined ? {} : { labels: this.labels }) } } : { problems: ['no aside'] }
    }

    protected override nameable(): Nameable {
        this.calls.push('nameable')
        return { bracketed: ['cup1'], handles: ['cup1'] }
    }

    protected override holdsAfter(): string[] {
        this.calls.push('holdsAfter')
        return this.after
    }

    protected override handOn(plan: ActionPlan, { aside }: Read): { plan: ActionPlan; aside: string } {
        this.calls.push('handOn')
        return { plan, aside }
    }
}

const plan = Plan.of([{ step: { says: 'pick up [cup1]', suppliedBy: 'player' }, items: [] }])
const target = plan.allSteps()[0].path
const shown: StageShown<BinderInput> = { input: { plan, target }, rendered: '' }
const rises = { add: 'consequence', says: 'cup1 rises' }

describe('a binder\'s write', () => {
    it('reads, merges at the target with its bare handles bracketed, checks, and hands on', () => {
        const binder = new FakeBinder()
        const written = binder.write(JSON.stringify({ aside: 'seen', changes: [rises] }), shown)
        expect(written).toEqual({ value: { ...plan.mergeAt(target, { changes: [{ ...rises, says: '[cup1] rises' }] }, ['cup1'], binder.merges), aside: 'seen' } })
        expect(binder.calls).toEqual(['read', 'nameable', 'holdsAfter', 'handOn'])
    })

    it('stops at a read problem, before the merge', () => {
        const binder = new FakeBinder()
        expect(binder.write(JSON.stringify({ changes: [rises] }), shown)).toEqual({ problems: ['no aside'] })
        expect(binder.calls).toEqual(['read'])
    })

    it('gives the merge\'s refusal, in the answer\'s labels where the read gave some', () => {
        const bad = JSON.stringify({ aside: 'seen', changes: [rises, { add: 'note', says: 'x' }] })
        expect(new FakeBinder().write(bad, shown)).toEqual({ problems: ['change 2: "add" must be one of consequence, concern, possibility'] })
        expect(new FakeBinder([], ['', 'the note: ']).write(bad, shown)).toEqual({ problems: ['the note: "add" must be one of consequence, concern, possibility'] })
    })

    it('refuses where something must hold after the merge and doesn\'t', () => {
        const binder = new FakeBinder(['the cup must be named'])
        expect(binder.write(JSON.stringify({ aside: 'seen', changes: [rises] }), shown)).toEqual({ problems: ['the cup must be named'] })
        expect(binder.calls).toEqual(['read', 'nameable', 'holdsAfter'])
    })

    it('adds the call\'s rules to the binder\'s options', () => {
        class RuleBinder extends FakeBinder {
            protected override nameable(): Nameable {
                return { bracketed: ['cup1'], handles: ['cup1'], rules: ['glue1'] }
            }
        }
        const glued = { ...rises, rules: [{ rule: 'glue1', stance: 'voids' }] }
        expect(new FakeBinder().write(JSON.stringify({ aside: 'seen', changes: [glued] }), shown)).toHaveProperty('problems')
        expect(new RuleBinder().write(JSON.stringify({ aside: 'seen', changes: [glued] }), shown)).toHaveProperty('value')
    })
})

describe('a binder\'s planText', () => {
    it('renders the plan in its view, with the render options its member gives', () => {
        class Bare extends FakeBinder {
            protected override get planRender() {
                return { restatedIntents: 'omitted' as const }
            }
        }
        const withIntent = Plan.of([{ step: { says: 'pick up [cup1]', suppliedBy: 'player' }, items: [{ kind: 'intent', says: 'pick up [cup1]' }] }])
        expect(new FakeBinder().planText(withIntent)).toBe(renderPlanForGenerator(withIntent.view(WHOLE_PLAN_VIEW)))
        expect(new Bare().planText(withIntent)).toBe(renderPlanForGenerator(withIntent.view(WHOLE_PLAN_VIEW), { restatedIntents: 'omitted' }))
    })
})

describe('a reply binder\'s contract', () => {
    it('is the binder\'s name, and its write as the parse', () => {
        const contract = new FakeBinder().contract
        expect(contract.name).toBe('fake')
        expect(contract.parse(JSON.stringify({ aside: 'seen', changes: [rises] }), shown)).toEqual(new FakeBinder().write(JSON.stringify({ aside: 'seen', changes: [rises] }), shown))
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
