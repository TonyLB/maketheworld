//
// The guard's conditions (AGENT.triage.planning.md): what code reads in a grounding, from the handles its step names and what its match
// found, that makes a "Defer". The join applies them (`join.ts`, calibration AGENT.md, "The join of the three"). They were the single call's
// guard, which applied them to its answer, until it was retired (2026-12-14): its `guarded` and the three rules that made the "Defer"
// went with it, and each rule's reason is on its condition here.
//
import { hostsOf, judgeRules } from '../../../dataSource/actions/sceneProse/sceneRules'
import type { SceneHandle, SceneModel } from '../../../dataSource/positions/ludicCache/sceneModel'
import { ambiguousReferences, namedHandles } from '../../imaginationPieces/imaginationScene'
import type { ActionPlan } from '../../../dataSource/actions/actionPlan/actionPlan'

/**
 * What a grounding says the act involves: its plan, and what its match found, each as a bracketed reference (`[cup1]`, `[cup1 | cup2]`),
 * beside the plan and never in it (the user, 2026-11-26); absent where it gave no match. Every condition below reads only these.
 */
export type Involves = { plan: ActionPlan; involved?: readonly string[] }

/**
 * The handles the plan's step names, as triage restated it, each once, in order: the things the act involves. What its intent, its sub-steps
 * and its consequences name doesn't count. It reads the plan's own step, with no target, since a reworded step's path is minted afresh.
 */
export const saysHandles = ({ steps }: ActionPlan): SceneHandle[] => [...new Set(steps.flatMap(({ says }) => namedHandles(says)))]

/**
 * The things the act involves, as a grounding claims them: the handles its step names, and then those its match found (`involved`),
 * each once. Every rule below reads them, so a step that keeps the player's words still shows the guard what its match found (the user, 2026-11-26).
 */
export const involvedHandles = ({ plan, involved = [] }: Involves): SceneHandle[] => [...new Set([...saysHandles(plan), ...involved.flatMap(namedHandles)])]

/**
 * Whether the step or match names an improvised thing (`involvedHandles`). A "Yes" that does is a "Defer": whether that thing is to be had is
 * a price, which triage doesn't set (the user, 2026-11-25).
 */
export const namesImprovised = (involves: Involves): boolean => {
    const named = involvedHandles(involves)
    return (involves.plan.improvised ?? []).some(({ handle }) => named.includes(handle))
}

/**
 * Whether the step or match makes an ambiguous reference, `[cup1 | cup2]`. A "Yes" that does is a "Defer": which thing the player means is the
 * judge's to settle. A "No" stands, since it can hold whichever thing is meant.
 */
export const namesAmbiguous = ({ plan, involved = [] }: Involves): boolean => (
    [...plan.steps.map(({ says }) => says), ...involved].some((text) => ambiguousReferences(text).length > 0)
)

/**
 * The things the scene's securings hold, each once, in order: the ends of each securing (those the prompt's rules are minted from), except a
 * host's end against its own direct child, since moving a host can't move its child relative to it. A securing to something the scene doesn't
 * name as a thing has one end, its subject: a container whose contents it is secured to isn't an end.
 */
export const securedEnds = (scene: SceneModel): SceneHandle[] => {
    const hosts = hostsOf(scene)
    const hosted = (child: SceneHandle, host: SceneHandle): boolean => hosts.get(child)?.has(host) ?? false
    return [...new Set(judgeRules(scene).flatMap(({ subject, target }) => (
        target.kind !== 'thing' ? [subject] : [
            ...(hosted(target.handle, subject) ? [] : [subject]),
            ...(hosted(subject, target.handle) ? [] : [target.handle]),
        ]
    )))]
}

/**
 * Whether the step or match names a thing a securing holds (`securedEnds`). A "Yes" or a "No" that does is a "Defer": whether the act keeps
 * the securing, breaks it or does away with it is the judge's. There is no walk from the handles, so a thing both leave out is missed, and so
 * is a securing on something carried along.
 */
export const namesSecured = (involves: Involves, scene: SceneModel): boolean => {
    const ends = securedEnds(scene)
    return involvedHandles(involves).some((handle) => ends.includes(handle))
}

