//
// The references a plan's text makes in brackets (`[cup1]`, `[cup1 | cup2]`), read off its steps and items: the handles it names, and the
// faults of an ambiguous reference. Production code since 2026-12-18 (steelThreadPipeline Slice 1), from the imagination's
// `imaginationScene.ts`, for triage's grounding and guard.
//
import type { SceneHandle } from '../../positions/ludicCache/sceneModel'
import { itemTexts, type ActionPlan } from './actionPlan'

/**
 * The references a text makes in brackets, in order, each as the handles it may be: one, or for an ambiguous reference, `[tea1 | tea2]`, each
 * thing the player's words fit equally well, trimmed, in the order written. A side left empty is kept, for `ambiguityProblems` to name.
 */
export const bracketedReferences = (text: string): SceneHandle[][] =>
    [...text.matchAll(/\[([^\]]+)\]/g)].map(([, inner]) => (inner.includes('|') ? inner.split('|').map((side) => side.trim()) : [inner]))

/** The ambiguous references a text makes, each as its sides. */
export const ambiguousReferences = (text: string): SceneHandle[][] => bracketedReferences(text).filter((sides) => sides.length > 1)

/** The handles a text names in brackets, in order: every side of an ambiguous reference, so every reader sees each candidate. */
export const namedHandles = (text: string): SceneHandle[] => bracketedReferences(text).flat().filter((handle) => handle !== '')

/**
 * What is wrong with a text's ambiguous references, each in the reply's terms: a side left empty, or one named twice. An improvised side is
 * allowed (the user, 2026-12-08, reopening E7's 2026-11-25 rule): a mixed reference, `[hammer1 | something-sharp1]`, is a thing the words
 * might mean or something improvised in its place. Whether its sides are in the scene or improvised is the caller's check.
 */
export const ambiguityProblems = (text: string): string[] => ambiguousReferences(text).flatMap((sides) => {
    const written = `[${sides.join(' | ')}]`
    return [
        ...(sides.includes('') ? [`${written} has an empty side`] : []),
        ...[...new Set(sides.filter((side, index) => side !== '' && sides.indexOf(side) !== index))].map((side) => `${written} names [${side}] twice`),
    ]
})

/** A plan's texts, its sub-steps' included, in order. */
export const planTexts = ({ steps }: ActionPlan): string[] => steps.flatMap(({ says, items }) => [says, ...items.flatMap(itemTexts)])

/** The handles a plan's text names, its sub-steps' included, each once, in order. */
export const planHandles = (plan: ActionPlan): SceneHandle[] => [...new Set(planTexts(plan).flatMap(namedHandles))]
