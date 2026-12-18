//
// Triage's reach (dataSource/actions/triage/AGENT.md): the split's reach call, asked which things the act affects, the act supposed done as
// the player ordinarily means it. Whether it can be done is the branch's, so the reply's lines may say so, and code reads none of them:
// only the fenced block's `affects`, the handles of the things affected (the user, 2026-11-27), or each with its class: inherent,
// additional or stable (the user, 2026-11-28, for draft R6). Whether an affected thing is beyond the step is code's. Its scene is on the
// `consequencesCaused` wording, each securing as what moving its secured end drags along, and nothing it spares, or on `withoutCarry`,
// the same with no carry sentence. Production code since 2026-12-18 (steelThreadPipeline Slice 1); its grade against the corpus, cells and
// piece registration stay in `calibration/oraclePieces/triage/reach.ts`.
//
import { jsonObject, type StageContract } from '../../../llm/stageContract'
import type { SceneHandle } from '../../positions/ludicCache/sceneModel'
import { planHandles } from '../actionPlan/references'
import { effectsFamily } from '../sceneProse/composition/constraintsAsEffects'
import { renderComposedScene } from '../sceneProse/composition/sceneRenderer'
import { dragSentence } from '../sceneProse/composition/securingWording'
import type { SceneRenderer, SceneWording } from '../sceneProse/sceneView'
import type { TriageGrounding } from './grounding'
import { shownThings, triageRenderOn, type TriageStep } from './triage'

/** Reach's readout, its own question's answer: "nothing" beyond the step follows, or something "may" follow. Unsure is "may". */
export const REACH_KINDS = ['nothing', 'may'] as const
export type ReachKind = typeof REACH_KINDS[number]

/**
 * The reply's first fenced block: a reply can run on past its answer into commands it makes up, each with a block of its own, so the
 * answer is the first, and what follows it isn't read.
 */
const firstBlock = (reply: string): string | undefined => /```(?:json)?[ \t]*\n([\s\S]*?)```/.exec(reply)?.[1]

/**
 * What happens to a thing listed, in the classed reply (the user's, 2026-11-28, from R3 to R5's lift rows): `inherent`, part of what the
 * act is; `additional`, brought about by the act beyond that; `stable`, staying where it is on what holds it, its form and state kept. The
 * last is an outlet, never the reply hoped for: a thing that only goes along is best not listed at all, and `stable` is the place for one
 * a reply would otherwise have to class as one of the other two.
 */
export const REACH_CLASSES = ['inherent', 'additional', 'stable'] as const
export type ReachClass = typeof REACH_CLASSES[number]

/** A thing the reply lists, with its class where the reply is classed; a list of handles, R1 to R5's reply, has none. */
export type ReachEntry = { handle: SceneHandle; class?: ReachClass }

const bracketed = (entry: unknown): SceneHandle | undefined => (typeof entry === 'string' ? /^\s*\[([^\]|]+)\]\s*$/.exec(entry)?.[1].trim() : undefined)

/**
 * The reply's one object: `affects`, either a list of the scene's handles, each bracketed, or an object from each bracketed handle to its
 * class. Any other key, a handle the scene doesn't have, or a class not one of the three, refuses the reply: what happens to each thing is
 * the lines before the block, which code doesn't read.
 */
export const triageReachContract: StageContract<TriageStep, ReachEntry[]> = {
    name: 'triageReach',
    parse: (reply, { rendered }) => {
        const text = firstBlock(reply)
        if (text === undefined) {
            return { problems: ['no JSON block'] }
        }
        const parsed = jsonObject(text)
        if ('malformed' in parsed) {
            return { problems: [parsed.malformed] }
        }
        const { affects, ...rest } = parsed.object
        const extra = Object.keys(rest).map((key) => `has "${key}", beside "affects"`)
        if (typeof affects !== 'object' || affects === null) {
            return { problems: [...extra, '"affects" is neither a list nor an object']}
        }
        const pairs: [unknown, unknown][] = Array.isArray(affects) ? affects.map((entry) => [entry, undefined]) : Object.entries(affects)
        const things = shownThings(rendered)
        const read = pairs.map(([entry]) => bracketed(entry))
        const problems = [
            ...extra,
            ...pairs.flatMap(([entry], at) => (read[at] === undefined ? [`"affects" has ${JSON.stringify(entry)}, not one handle in brackets`] : [])),
            ...read.flatMap((handle) => (handle !== undefined && !things.includes(handle) ? [`[${handle}] is not in the scene`] : [])),
            ...(Array.isArray(affects) ? [] : pairs.flatMap(([entry, kind]) => (
                REACH_CLASSES.includes(kind as ReachClass) ? [] : [`${entry} has ${JSON.stringify(kind)}, not "inherent", "additional" or "stable"`]
            ))),
        ]
        if (problems.length > 0) {
            return { problems }
        }
        const entries = pairs.map(([, kind], at): ReachEntry => (kind === undefined ? { handle: read[at] as SceneHandle } : { handle: read[at] as SceneHandle, class: kind as ReachClass }))
        return { value: entries.filter(({ handle }, at) => entries.findIndex((other) => other.handle === handle) === at) }
    },
}

/** The things a reply lists as affected, less any `stable`: what it says moves or changes. */
export const movedHandles = (entries: readonly ReachEntry[]): SceneHandle[] => entries.filter((entry) => entry.class !== 'stable').map(({ handle }) => handle)

/**
 * "Beyond the step", code's reading of a reply against the handles the step names. A classed reply is "may" when a thing is `additional`, or
 * `inherent` and one the step doesn't name, `stable` read as nothing happening (the user, 2026-11-28); a list of handles is "may" when it
 * lists a thing the step doesn't name. Which handles the step names is the caller's: the corpus row's accepted groundings in the study's
 * grade, the live grounding in production (`readReach`).
 */
export const reachKindOn = (entries: readonly ReachEntry[], named: readonly SceneHandle[]): ReachKind => {
    const classed = entries.some((entry) => entry.class !== undefined)
    const beyond = classed
        ? entries.some((entry) => entry.class === 'additional' || (entry.class === 'inherent' && !named.includes(entry.handle)))
        : movedHandles(entries).some((handle) => !named.includes(handle))
    return beyond ? 'may' : 'nothing'
}

/** Handles as a readout lists them: sorted, comma-separated, or `none`. */
export const listedHandles = (handles: readonly SceneHandle[]): string => (handles.length === 0 ? 'none' : [...handles].sort().join(', '))

/** Reach's reading: "may" or "nothing", and the things the reply lists as moving (`movedHandles`, listed). */
export type ReachRead = { answer: ReachKind; affects: string }

/**
 * Reach read on the live grounding (STP-9, the user, 2026-12-18): "beyond the step" against every handle the grounding's plan names, its
 * items' included, each side of an ambiguous reference. No grounding, refused or missing, is no answer: the join leaves reach's kind
 * undefined. Measured first by Slice 1's live run; before it, every reach batch was graded on the corpus row's groundings.
 */
export const readReach = (entries: readonly ReachEntry[], grounding: TriageGrounding | undefined): ReachRead | undefined => (
    grounding === undefined
        ? undefined
        : { answer: reachKindOn(entries, planHandles(grounding.plan)), affects: listedHandles(movedHandles(entries)) }
)

/** Room for the lines, one for each thing affected, and the block: R5's longest reply was 201 tokens, and a class on each line and in the block adds to it. */
export const TRIAGE_REACH_MAX_TOKENS = 320

/**
 * Each securing as what moving its secured end drags along (`consequencesCaused`: the effects family with the drag sentence, a secured
 * child carried as a loose one): what a securing brings about is said, and what it spares isn't, so a secured child reads as loose, and
 * reach errs toward "maybe something else" there, on the safe side.
 */
export const consequencesCaused = effectsFamily({ effect: dragSentence, marksCarried: false })

export const consequencesCausedExplicitScene: SceneRenderer = (viewed) => renderComposedScene(consequencesCaused, viewed)

/**
 * `consequencesCaused` with no carry sentence on any line (the item assembler's `hostingConsequences: 'omitted'`): what rests on or is in
 * a thing is still said, and that it goes along when the thing moves isn't: the next arm's render (the user, 2026-11-28), after R3 and R4's
 * lift rows listed everything going along with the table as affected.
 */
export const consequencesCausedWithoutCarry = effectsFamily({ effect: dragSentence, marksCarried: false }, { hostingConsequences: 'omitted', placement: 'stated' })

export const withoutCarryExplicitScene: SceneRenderer = (viewed) => renderComposedScene(consequencesCausedWithoutCarry, viewed)

/** `consequencesCaused` by default, or `withoutCarry`, the same with no carry sentence. */
export const TRIAGE_REACH_WORDING = { default: 'consequencesCaused', arms: { consequencesCaused: consequencesCausedExplicitScene, withoutCarry: withoutCarryExplicitScene } } as const satisfies SceneWording<'consequencesCaused' | 'withoutCarry'>
export type TriageReachScene = keyof typeof TRIAGE_REACH_WORDING.arms

export type TriageReachOptions = { scene: TriageReachScene }

/** Reach's render: triage's, its securing known, on reach's wording, the arm its options name. */
export const renderReach = triageRenderOn<TriageReachScene>(TRIAGE_REACH_WORDING)
