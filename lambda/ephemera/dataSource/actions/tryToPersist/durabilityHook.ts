//
// Persist's merge hook for its own field on the plan, a step's `durability` (durable or transient, actionPlan.ts): a merge by a piece that
// doesn't know the field keeps it right. A classification judges a step by its words, and only a step without sub-steps has one, so the
// hook drops it where a merge rewords the step or gives it sub-steps, and keeps it otherwise: where only the step's items change, a
// restatement leaves its words as they were, or its parent's revision marks it stale. A template that classifies its plan attaches it
// (`Plan.from(plan, hooks)`).
//
import { isExpanded, type StepNode } from '../actionPlan/actionPlan'
import type { StepRebuildHook } from '../actionPlan/mergeHooks'

const withoutDurability = <Step extends StepNode>({ durability: _durability, ...rest }: Step): Step => rest as Step

/** A step's `durability`, dropped where the merge reworded the step or gave it sub-steps. */
export const dropDurabilityOnRevision: StepRebuildHook = {
    name: 'dropDurabilityOnRevision',
    rebuilt: (before, after) => (after.durability !== undefined && (after.says.trim() !== before.says.trim() || isExpanded(after)) ? withoutDurability(after) : after),
}
