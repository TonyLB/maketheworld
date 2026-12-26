//
// Merge hooks: middleware the merge runs each time it rebuilds a step, so a field one pipeline keeps on a step (persist's `durability`) stays
// right through a merge by a piece that doesn't know it. A hook sees the step before and after the rebuild and returns the step to keep;
// the hooks run in the order given. A plan carries its hooks (`Plan.from(plan, hooks)`), and a plan made from it keeps them; a template
// states which hooks it attaches, at the node that takes its plan in, and may attach one it doesn't need, harmlessly.
// A hook may change only fields the core doesn't own: the merge's own (a step's path, words, standing, items, staleness and answers, its
// kind and who supplied it) are checked after every hook, and a hook that changed one throws.
//
import type { StepNode } from './actionPlan'

/** Middleware on the merge: given a step before and after the merge rebuilt it, the step to keep. */
export type StepRebuildHook = { name: string; rebuilt: (before: StepNode, after: StepNode) => StepNode }

/** The fields the merge owns, which no hook may change. */
const CORE_FIELDS = ['path', 'says', 'standing', 'items', 'stale', 'alreadyAnswers', 'kind', 'suppliedBy'] as const

/** A rebuilt step after every hook, in order; throws where a hook changed a field the core owns. */
export const runHooks = <Step extends StepNode>(hooks: readonly StepRebuildHook[], before: Step, after: Step): Step => hooks.reduce<Step>((step, { name, rebuilt }) => {
    const next = rebuilt(before, step) as Step
    const changed = CORE_FIELDS.filter((field) => (next as Record<string, unknown>)[field] !== (step as Record<string, unknown>)[field])
    if (changed.length > 0) {
        throw new Error(`merge hook ${name} changed ${changed.join(', ')} of step ${step.path}: a hook may change only fields the core doesn't own`)
    }
    return next
}, after)
