//
// Triage's branch (dataSource/actions/triage/AGENT.md): the split's branch call, asked how the attempt could end, its kind read by code
// from the endings (B15 on; the triage plan's B series), with the reason on "No", under a small output cap, so the call is quick. It merges
// nothing, since its reply is no step record. The branch judges the act alone: what the scene lacks, which thing is meant, and what a
// securing forbids are the join's (`join.ts`), and what the act sets off beyond its aim is reach's (`reach.ts`; the user, 2026-11-26).
// Production code since 2026-12-18 (steelThreadPipeline Slice 1); its grade, cells and piece registration stay in
// `calibration/oraclePieces/triage/branch.ts`.
//
import { replyJsonObject, type StageContract } from '../../../llm/stageContract'
import { factsFamily } from '../sceneProse/composition/constraintsAsFacts'
import { effectsFamily } from '../sceneProse/composition/constraintsAsEffects'
import { renderComposedScene } from '../sceneProse/composition/sceneRenderer'
import { ACTS_ENABLED, takenSentence } from '../sceneProse/composition/securingWording'
import { taggedExplicitScene, type SceneRenderer, type SceneWording } from '../sceneProse/sceneView'
import { readVerdict, triageRenderOn, type TriageStep, type TriageVerdict } from './triage'

/**
 * The branch's readout, its own question's answer: is the step done (the user, 2026-11-30). It can't be ("No"), it is ("Yes"), or whether it
 * is rests on strength, skill or luck ("Defer"). The same words as the single call's kinds, but not its verdict: the join reads it beside the
 * other arms' into the aggregate (`TriageKind`).
 */
export const BRANCH_KINDS = ['No', 'Yes', 'Defer'] as const
export type BranchKind = typeof BRANCH_KINDS[number]

/**
 * The branch's outlets: a kind a draft may offer beside "No", "Yes" and "Defer", for a thought that would otherwise push another answer, and
 * the kind code reads it as (the user, 2026-11-29). "Consequences" is an act that works and sets off something beyond its aim: what follows is
 * reach's, so it is read as "Yes" (B7). "Capability" is an act that may or may not come off, by strength, skill or luck, read as "Defer"
 * (B8b), so a doubt about strength has a word of its own beside "No" and "Consequences". A label may also stand for a kind under a name
 * whose plain sense is its criterion (the user, 2026-11-29, B9b): "Simple" for "Yes", "Impossible" for "No" (so its reason is required, as
 * on "No"), "Attempt" for "Capability", read as "Defer". A draft that doesn't offer one is read as before.
 */
export const TRIAGE_BRANCH_OUTLETS = {
    Consequences: 'Yes', Capability: 'Defer', Simple: 'Yes', Impossible: 'No', Attempt: 'Defer',
} as const satisfies Record<string, BranchKind>
export type TriageBranchOutlet = keyof typeof TRIAGE_BRANCH_OUTLETS

/**
 * The kind as code reads it; the outlet the reply named, where it named one; and its `outcome`, where it wrote one: a description, before
 * the verdict, of how trying the act would go and what else it would set off (the user, 2026-11-29, B11), kept for reading and read by
 * nothing, since the verdict is the kind; or its `outcomes`, the ways the attempt could end, a list (the user, 2026-11-29, B12), kept the same
 * way.
 */
export type TriageBranchVerdict = TriageVerdict & { outlet?: TriageBranchOutlet; outcome?: string; outcomes?: string[]; endings?: TriageEnding[] }

/**
 * One way the attempt could end, as a reply that leaves the kind to code writes it (the user, 2026-11-30, B15): the ending, whether it is
 * the step done, and whether it is a real chance or a stretch.
 */
export type TriageEnding = { ending: string; done: boolean; chance: 'a real chance' | 'a stretch'; mark?: string }

/**
 * The words a draft may give the chance mark, each read as the side it stands for: B13b's and B15's own, and B16's, whose words fasten
 * the mark to the ending, not to success (the user, 2026-11-30): "a natural outcome" or "a contrived outcome" (the narrative arm), "could
 * well happen" or "far-fetched" (the likelihood arm). A leading "a" is optional. Any other word is no mark.
 */
const CHANCE_WORDS: Record<string, TriageEnding['chance']> = {
    'a real chance': 'a real chance', 'a stretch': 'a stretch',
    'natural outcome': 'a real chance', 'contrived outcome': 'a stretch',
    'could well happen': 'a real chance', 'far-fetched': 'a stretch',
}
const readChance = (value: unknown): Pick<TriageEnding, 'chance' | 'mark'> | undefined => {
    if (typeof value !== 'string') {
        return undefined
    }
    const mark = value.trim().toLowerCase().replace(/\s+/g, ' ')
    const chance = CHANCE_WORDS[mark] ?? CHANCE_WORDS[mark.replace(/^an? /, '')]
    return chance === undefined ? undefined : chance === mark ? { chance } : { chance, mark }
}
const STRING_MARKS = /^(.*?)\s*\(\s*(done|not done)\s*,\s*([^()]+?)\s*\)\s*\.?\s*$/i

/**
 * An ending in either form: a string ending with its marks, "The player swings across (done, a real chance).", or an object,
 * `{ "ending": "The player swings across.", "done": true, "chance": "a real chance" }`. Undefined for anything else.
 */
export const readEnding = (value: unknown): TriageEnding | undefined => {
    if (typeof value === 'string') {
        const marked = STRING_MARKS.exec(value.trim())
        const chance = readChance(marked?.[3])
        return marked === null || chance === undefined || marked[1].trim() === '' ? undefined : { ending: marked[1].trim(), done: marked[2].toLowerCase() === 'done', ...chance }
    }
    if (typeof value !== 'object' || value === null || Array.isArray(value)) {
        return undefined
    }
    const { ending, done, chance, ...rest } = value as Record<string, unknown>
    const read = readChance(chance)
    return Object.keys(rest).length > 0 || !nonEmpty(ending) || typeof done !== 'boolean' || read === undefined ? undefined : { ending: ending.trim(), done, ...read }
}

/**
 * The kind, read from the spread by code (the user, 2026-11-30): of the endings that are a real chance, every one the step done is "Yes"
 * (one that differs only by what follows included, since what follows is reach's); none the step done, or no real chance at all, "No";
 * some and not others, "Defer", the step's success in question.
 */
export const spreadKind = (endings: readonly TriageEnding[]): BranchKind => {
    const real = endings.filter(({ chance }) => chance === 'a real chance')
    return real.length > 0 && real.every(({ done }) => done) ? 'Yes' : real.some(({ done }) => done) ? 'Defer' : 'No'
}

const nonEmpty = (value: unknown): value is string => typeof value === 'string' && value.trim() !== ''

const BRANCH_WORDS: readonly string[] = [...BRANCH_KINDS, ...Object.keys(TRIAGE_BRANCH_OUTLETS)]

const outletOf = (kind: string): TriageBranchOutlet | undefined => (
    (Object.keys(TRIAGE_BRANCH_OUTLETS) as TriageBranchOutlet[]).find((outlet) => outlet.toLowerCase() === kind.trim().toLowerCase())
)

/**
 * The reply's one object: `kind`, and `reason`, read as triage reads its verdict (`readVerdict`): required on "No", where the player reads
 * it, and dropped on another kind, where a draft may ask for it as room to think before the verdict (B4). An outlet's kind is read as the
 * kind it stands for, and kept beside it. `outcome`, where a draft asks for one, is room to think under its own name, so the reason stays
 * the player's (B11): a non-empty string, kept beside the verdict, or else the reply is refused. `outcomes` is its spread (B12): a list
 * of non-empty strings, each trimmed, or else the reply is refused. A reply with no `kind` leaves it to code (B15): its `outcomes` are
 * endings (`readEnding`), each in either form, one form throughout, and the kind is read from them (`spreadKind`); a "No" so read carries the
 * real chances' endings as its reason, standing in for the player's sentence, which a follow-up call is to write (the user, 2026-11-30).
 * Any other key refuses the reply, since a branch call that writes more than its verdict has spent the time the split is for.
 */
export const triageBranchContract: StageContract<TriageStep, TriageBranchVerdict> = {
    name: 'triageBranch',
    parse: (reply) => {
        const parsed = replyJsonObject(reply)
        if ('malformed' in parsed) {
            return { problems: [parsed.malformed] }
        }
        const { kind, reason, outcome, outcomes, ...rest } = parsed.object
        if (kind === undefined && outcomes !== undefined) {
            return readSpread(outcomes, Object.keys(parsed.object).filter((key) => key !== 'outcomes'))
        }
        const extra = [
            ...Object.keys(rest).map((key) => `has "${key}", beside "kind", "reason", "outcome" and "outcomes"`),
            ...(outcome === undefined || nonEmpty(outcome) ? [] : ['"outcome" is not a non-empty string']),
            ...(outcomes === undefined || (Array.isArray(outcomes) && outcomes.length > 0 && outcomes.every(nonEmpty)) ? [] : ['"outcomes" is not a list of non-empty strings']),
        ]
        if (typeof kind === 'string' && !BRANCH_WORDS.some((word) => word.toLowerCase() === kind.trim().toLowerCase())) {
            return { problems: [...extra, `kind "${kind}" is not one of ${BRANCH_WORDS.join(', ')}`] }
        }
        const outlet = typeof kind === 'string' ? outletOf(kind) : undefined
        const verdict = readVerdict({ kind: outlet === undefined ? kind : TRIAGE_BRANCH_OUTLETS[outlet], reason })
        const problems = [...extra, ...('problems' in verdict ? verdict.problems : [])]
        if (problems.length > 0 || 'problems' in verdict) {
            return { problems }
        }
        return { value: { ...verdict, ...(outlet === undefined ? {} : { outlet }), ...(typeof outcome === 'string' ? { outcome: outcome.trim() } : {}), ...(Array.isArray(outcomes) ? { outcomes: (outcomes as string[]).map((each) => each.trim()) } : {}) } }
    },
}

const readSpread = (outcomes: unknown, others: readonly string[]): { value: TriageBranchVerdict } | { problems: string[] } => {
    const list = Array.isArray(outcomes) ? outcomes : []
    const endings = list.map(readEnding)
    const oneForm = list.every((each) => typeof each === 'string') || list.every((each) => typeof each === 'object')
    const problems = [
        ...others.map((key) => `has "${key}", beside "outcomes", with the kind left to code`),
        ...(list.length === 0 ? ['"outcomes" is not a non-empty list'] : []),
        ...endings.flatMap((ending, index) => (ending === undefined ? [`ending ${index + 1} is not a marked string or an { ending, done, chance } object`] : [])),
        ...(oneForm ? [] : ['"outcomes" mixes strings and objects']),
    ]
    if (problems.length > 0) {
        return { problems }
    }
    const read = endings as TriageEnding[]
    const kind = spreadKind(read)
    const verdict: TriageVerdict = kind === 'No'
        ? { kind, reason: (read.filter(({ chance }) => chance === 'a real chance').length > 0 ? read.filter(({ chance }) => chance === 'a real chance') : read).map(({ ending }) => ending).join(' ') }
        : { kind }
    return { value: { ...verdict, endings: read } }
}

/**
 * Room for a short spread in its fenced block, and little else: a reply that writes more is cut off, and shows as malformed. 128 until
 * B15, whose object form writes three keys an ending (2026-11-30).
 */
export const TRIAGE_BRANCH_MAX_TOKENS = 192

/**
 * Each securing as what it lets things do, and nothing it forbids (`actsEnabled`: the facts family untagged, in the `ACTS_ENABLED`
 * wording): its fact and its carry line, with no rule handle and no condition, since what a securing forbids is the guard's (the user,
 * 2026-11-26).
 */
export const actsEnabled = factsFamily({ tagged: false, wording: ACTS_ENABLED })

export const actsEnabledExplicitScene: SceneRenderer = (viewed) => renderComposedScene(actsEnabled, viewed)

/**
 * Each securing on the line of the thing that takes the other along, as what moving that thing does, with no fact word anywhere
 * (`consequencesSuppressed`: the effects family with the take sentence, a secured child left out of its host's carry sentence): the
 * branch reads a securing only for what it lets acts on the taker do (the user, 2026-11-26).
 */
export const consequencesSuppressed = effectsFamily({ effect: (subject, shape) => takenSentence(subject, shape), marksCarried: true })

export const consequencesSuppressedExplicitScene: SceneRenderer = (viewed) => renderComposedScene(consequencesSuppressed, viewed)

/**
 * `consequencesSuppressed` with each carry sentence the fact alone, "When [saucer1] moves, what is on it moves with it.", without "unless
 * the motion slides or tips it off" (`plainCarry`; the user, 2026-11-30, B18): the exception named our fixtures' own mishaps, and T-3's
 * reply quoted it back ("slides too far and tips off the table"). Whether a motion parts them is the endings' to say.
 */
export const plainCarry = effectsFamily({ effect: (subject, shape) => takenSentence(subject, shape), marksCarried: true }, { hostingConsequences: 'plain', placement: 'stated' })

export const plainCarryExplicitScene: SceneRenderer = (viewed) => renderComposedScene(plainCarry, viewed)

/**
 * `consequencesSuppressed` with no carry sentence (`relationsOnly`; the user, 2026-11-30, B19): the scene states relations, what is on or in a
 * thing, and a securing's take, and nothing of what moving a host does to what rests on it. A carry stated as fact contradicts T-35's trick,
 * and stated truly it needs a hedge ("Y, unless not-Y", the user); the bias that resting things go along is the draft's lesson to state.
 */
export const relationsOnly = effectsFamily({ effect: (subject, shape) => takenSentence(subject, shape), marksCarried: true }, { hostingConsequences: 'omitted', placement: 'stated' })

export const relationsOnlyExplicitScene: SceneRenderer = (viewed) => renderComposedScene(relationsOnly, viewed)

/**
 * The branch's wording: triage's, each securing tagged and stated as its condition and carry (`conditions`, B1's and B2's), by default; or
 * `actsEnabled`, each securing as what it lets things do alone; or `consequencesSuppressed`, each securing as what moving its taker does; or
 * `plainCarry`, `consequencesSuppressed` with each carry sentence the fact alone; or `relationsOnly`, with none.
 */
export const TRIAGE_BRANCH_WORDING = { default: 'conditions', arms: { conditions: taggedExplicitScene, actsEnabled: actsEnabledExplicitScene, consequencesSuppressed: consequencesSuppressedExplicitScene, plainCarry: plainCarryExplicitScene, relationsOnly: relationsOnlyExplicitScene } } as const satisfies SceneWording<'conditions' | 'actsEnabled' | 'consequencesSuppressed' | 'plainCarry' | 'relationsOnly'>
export type TriageBranchScene = keyof typeof TRIAGE_BRANCH_WORDING.arms

export type TriageBranchOptions = { scene: TriageBranchScene }

/** The branch's render: triage's, on the branch's wording, the arm its options name. */
export const renderBranch = triageRenderOn<TriageBranchScene>(TRIAGE_BRANCH_WORDING)
