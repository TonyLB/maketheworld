//
// The lasting split's classification as a plan binder (dataSource/actions/actionPlan/planBinder.ts; the lastingSplit plan, LS-9, and the
// actionPlanClasses plan's Slice 3b): it binds the `classify` node to persist's plan class (`ClassifiablePlan`). Its answer is the case's
// hand verdicts, a path's `effect` each (the `effects` role), not a model's reply, so it gives no stage contract: the lasting split's
// Slice 3 puts a classifier that reads a reply in its place, as another member. It names nothing, and writes only `effect`, through the
// classifiable plan's merge (`{ classifies: true }`, no author for the common language). A verdict for no step, or for a step with
// sub-steps, is the merge's refusal; every step without sub-steps must have a verdict after (`unclassifiedProblems`), its own rule, since
// a classifier reading a reply may leave some for later.
//
import type { StageParse } from '../../../llm/stageContract'
import { type ActionPlan, type StepEffect, WHOLE_PLAN_VIEW } from '../../../dataSource/actions/actionPlan/actionPlan'
import { type BinderRead, type Nameable, type PlanBinder, viewedPlanText } from '../../../dataSource/actions/actionPlan/planBinder'
import {
    type ClassifiableActionPlan, classifyBlock, type ClassifyingMergeOptions, unclassifiedProblems,
} from '../../../dataSource/actions/tryToPersist/classifiablePlan'

/** What the classification is handed: the plan, as persist's class, and no target, since its entries are the whole plan's. */
export type ClassifyInput = { plan: ClassifiableActionPlan }

/** A path's verdict each, as the `effects` role holds them. */
export type ClassifyVerdicts = Readonly<Record<string, StepEffect>>

export class ClassifyBinder implements PlanBinder<ClassifyInput, ClassifyVerdicts, BinderRead, ActionPlan, ClassifyingMergeOptions> {
    readonly name = 'classify'
    readonly version = 1
    /** It is code, and reads the whole plan; nothing is rendered for it. */
    readonly view = WHOLE_PLAN_VIEW
    readonly merges: ClassifyingMergeOptions = { classifies: true }

    planText(plan: ActionPlan): string {
        return viewedPlanText(plan, this.view)
    }

    read(verdicts: ClassifyVerdicts): StageParse<BinderRead> {
        return { value: { block: classifyBlock(verdicts) } }
    }

    nameable(): Nameable {
        return { bracketed: [], handles: [] }
    }

    holdsAfter(merged: ActionPlan): string[] {
        return unclassifiedProblems(merged)
    }

    handOn(merged: ActionPlan): ActionPlan {
        return merged
    }
}

/** The classification's one member: the hand verdicts. */
export const CLASSIFY_BINDER = new ClassifyBinder()

/** The members a configuration may name for the `classify` node. */
export const CLASSIFY_BINDERS: readonly ClassifyBinder[] = [CLASSIFY_BINDER]
