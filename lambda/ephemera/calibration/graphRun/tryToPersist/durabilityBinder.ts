//
// The classifier's verdicts onto the plan (the lastingSplit plan, LS-7 and LS-10): a plan binder (dataSource/actions/actionPlan/planBinder.ts)
// that writes the fan-in's readings (`graphRun/durability/template.ts`, the `durability` node: a verdict per leaf and consequence, by path)
// onto persist's plan class (`PersistPlan`) as one `classify` block, as `ClassifyBinder` writes the hand verdicts. It writes only
// `durability`, through the persist plan's merge (`{ classifies: true }`). **A reply that couldn't be read is `durable`** (LS-7, the user,
// 2026-12-30): a line wrongly called durable is caught downstream, by persist answering it, where one wrongly called transient is silent.
// A path the plan lacks is the merge's refusal, and every leaf and consequence must have a verdict after (`unclassifiedProblems`).
//
// **The route** (LS-4's route (a), LS-7): a classified plan goes to persist where any leaf or consequence is durable, and to narration only
// where none is. Study code (LS-7: the classifier's code stays in calibration until the parent takes it to production).
//
import type { StageParse } from '../../../llm/stageContract'
import type { Listed } from '../../../llm/graph'
import { type ActionPlan, type ActionPlanData, isExpanded, Plan, type StepDurability, WHOLE_PLAN_VIEW } from '../../../dataSource/actions/actionPlan/actionPlan'
import { AbstractPlanBinder, type BinderRead, type Nameable } from '../../../dataSource/actions/actionPlan/planBinder'
import { classifyBlock, type ClassifyingMergeOptions, unclassifiedProblems } from '../../../dataSource/actions/tryToPersist/persistPlan'
import type { DurabilityReading } from '../durability/template'
import type { ClassifyInput } from './classifyBinder'

/** A reading's verdict: its durability, or `durable` for a reply that couldn't be read or an element that is absent. */
export const verdictOf = (element: Listed<DurabilityReading>[number]): StepDurability => (
    'absent' in element || 'unread' in element.value ? 'durable' : element.value.durability
)

/** The readings as verdicts by path, in the list's order. */
export const verdictsOf = (readings: Listed<DurabilityReading>): Record<string, StepDurability> =>
    Object.fromEntries(readings.map((element) => [String(element.of.path), verdictOf(element)]))

export class DurabilityBinder extends AbstractPlanBinder<ClassifyInput, Listed<DurabilityReading>, BinderRead, ActionPlan, ClassifyingMergeOptions> {
    override readonly name = 'durability'
    override readonly version = 1
    /** It is code over the fan-in's readings; nothing is rendered for it. */
    override readonly view = WHOLE_PLAN_VIEW
    override readonly merges: ClassifyingMergeOptions = { classifies: true }

    protected override read(readings: Listed<DurabilityReading>): StageParse<BinderRead> {
        return { value: { block: classifyBlock(verdictsOf(readings)) } }
    }

    protected override nameable(): Nameable {
        return { bracketed: [], handles: [] }
    }

    protected override holdsAfter(merged: ActionPlan): string[] {
        return unclassifiedProblems(merged)
    }

    protected override handOn(merged: ActionPlan): ActionPlan {
        return merged
    }
}

export const DURABILITY_BINDER = new DurabilityBinder()

/** Where a classified plan goes: `persist` where it leaves anything durable, else `narrationOnly` (LS-4's route (a)). */
export type PlanRoute = 'persist' | 'narrationOnly'

/** A classified plan's route: `persist` where any step without sub-steps, or any consequence, is durable. */
export const routeOf = (plan: ActionPlanData): PlanRoute => (
    Plan.from(plan).allSteps().some((step) => (!isExpanded(step) && step.durability === 'durable')
        || step.items.some((item) => item.kind === 'consequence' && item.durability === 'durable'))
        ? 'persist' : 'narrationOnly'
)
