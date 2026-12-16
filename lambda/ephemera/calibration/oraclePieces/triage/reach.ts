//
// Triage's reach alone (AGENT.triage.planning.md, step 5, the reach arm): the split's reach call, asked which things the act affects, the
// act supposed done as the player ordinarily means it. Whether it can be done is the branch's, so the reply's lines may say so, and code
// reads none of them: only the fenced block's `affects`, the handles of the things affected (the user, 2026-11-27, after R1 and R2's
// `follows`, which Micro read as "anything beyond the rules given", and answered "nothing else"), or each with its class: inherent,
// additional or stable (the user, 2026-11-28, for draft R6). Whether an affected thing is beyond the step is code's: one the step's
// grounding doesn't name, or, on a classed reply, an additional one. Its inputs are triage's, and its scene is on the `consequencesCaused` wording, each securing as
// what moving its secured end drags along, and nothing it spares, or on `withoutCarry`, the same with no carry sentence.
//
import { jsonObject, type StageContract } from '../../../llm/stageContract'
import { effectsFamily } from '../../../dataSource/actions/sceneProse/composition/constraintsAsEffects'
import { renderComposedScene } from '../../../dataSource/actions/sceneProse/composition/sceneRenderer'
import { dragSentence } from '../../../dataSource/actions/sceneProse/composition/securingWording'
import type { SceneHandle } from '../../../dataSource/positions/ludicCache/sceneModel'
import { registerPiece, type OraclePiece, type PieceCell, type PieceView } from '../../pieceProbe/oraclePiece'
import type { PieceGrade } from '../../pieceProbe/pieceAnswer'
import { isArmOf, sceneOptionShape, type SceneRenderer, type SceneWording } from '../../pieceProbe/sceneRenders'
import { commandOf, shownThings, TRIAGE_VIEW, triageCells, triageRenderOn, type TriageInputs } from './triage'
import { triageCorpus, type CorpusRow, type ReachKind } from './corpus'

export const REACH_KINDS: readonly ReachKind[] = ['nothing', 'may']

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
export const triageReachContract: StageContract<TriageInputs, ReachEntry[]> = {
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


/** Every handle any of a row's accepted groundings names, a joined reference's each: what the step itself involves, read openly. */
export const groundedHandles = ({ expect: { buildGrounding } }: CorpusRow): SceneHandle[] => [...new Set(buildGrounding.flatMap(({ says }) => (
    [...says.matchAll(/\[([^\]]+)\]/g)].flatMap(([, inner]) => inner.split('|').map((handle) => handle.trim()))
)))]

/** The corpus row a cell is, by its fixture and command, which are unique. */
const rowOf = ({ fixture, ...inputs }: TriageInputs): CorpusRow => {
    const command = commandOf({ fixture, ...inputs })
    const row = Object.values(triageCorpus).find((candidate) => candidate.fixture === fixture && candidate.command === command)
    if (row === undefined) {
        throw new Error(`No corpus row has "${command}" in ${fixture}`)
    }
    return row
}

const listed = (handles: readonly SceneHandle[]): string => (handles.length === 0 ? 'none' : [...handles].sort().join(', '))

/**
 * The grade, against the row's reach, or the parse's problems. A classed reply is "may" when a thing is `additional`, or `inherent` and
 * one the row's groundings don't name, `stable` read as nothing happening (the user, 2026-11-28); a list of handles is "may" when it lists
 * a thing the groundings don't name, code's reading of "beyond the step". Beside it as aspects: the things listed, less any `stable`, and
 * of those the unnamed, which is the list's reading of any reply, so a classed batch can be set beside R1 to R5's; and, on a classed reply,
 * the things in each class.
 */
export const gradeTriageReach = (reply: string, { inputs }: PieceCell<TriageInputs>, rendered: string): PieceGrade => {
    const parsed = triageReachContract.parse(reply, { input: inputs, rendered })
    if ('problems' in parsed) {
        return { malformed: parsed.problems.join('; ') }
    }
    const named = groundedHandles(rowOf(inputs))
    const moved = parsed.value.filter((entry) => entry.class !== 'stable').map(({ handle }) => handle)
    const unnamed = moved.filter((handle) => !named.includes(handle))
    const classed = parsed.value.some((entry) => entry.class !== undefined)
    const inClass = (kind: ReachClass): SceneHandle[] => parsed.value.filter((entry) => entry.class === kind).map(({ handle }) => handle)
    const beyond = classed
        ? inClass('additional').length > 0 || inClass('inherent').some((handle) => !named.includes(handle))
        : unnamed.length > 0
    const aspects = { affects: listed(moved), unnamed: listed(unnamed) }
    return {
        answer: beyond ? 'may' : 'nothing',
        aspects: classed ? { ...aspects, ...Object.fromEntries(REACH_CLASSES.map((kind) => [kind, listed(inClass(kind))])) } : aspects,
    }
}


/**
 * Triage's cells, each expecting the row's reach, and no aspect. A row with none, an act that can't be done, is a cell with no expected
 * answer: it has no "if it works", so it is tallied, never graded, and a payload names it only when a draft looks for the branch's
 * judgments leaking into reach (the user, 2026-11-27).
 */
export const triageReachCells: Record<string, PieceCell<TriageInputs>> = Object.fromEntries(
    Object.entries(triageCells).map(([id, { expected: _, expectedAspects: __, ...cell }]) => {
        const reach = triageCorpus[id].expect.readReach
        return [id, reach === undefined ? cell : { ...cell, expected: reach }]
    }),
)

/** The cells a payload runs by default: those with a reach to grade. */
export const triageReachGradedCells = Object.keys(triageReachCells).filter((id) => triageReachCells[id].expected !== undefined)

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
type TriageReachScene = keyof typeof TRIAGE_REACH_WORDING.arms

export type TriageReachOptions = { scene: TriageReachScene }

/** Triage's view, its securing known, on the reach's wording. */
export const TRIAGE_REACH_VIEW: PieceView = { ...TRIAGE_VIEW, wording: TRIAGE_REACH_WORDING }

const renderViewedReach = triageRenderOn<TriageReachScene>(TRIAGE_REACH_WORDING, TRIAGE_REACH_VIEW)

export const renderTriageReach = (cell: Pick<PieceCell<TriageInputs>, 'inputs'>, options?: TriageReachOptions): Promise<string> => renderViewedReach(cell, options)

const TRIAGE_REACH_OPTIONS: TriageReachOptions = { scene: TRIAGE_REACH_WORDING.default }

/** No options, or `{ scene: 'consequencesCaused' | 'withoutCarry' }`; which cells run is the payload's. */
const parseTriageReachOptions = (value: unknown): TriageReachOptions | string => {
    if (value === undefined) {
        return TRIAGE_REACH_OPTIONS
    }
    const shape = `triageReach's options must be { scene?: ${sceneOptionShape(TRIAGE_REACH_WORDING)} }`
    if (typeof value !== 'object' || value === null || Array.isArray(value)) {
        return shape
    }
    const { scene = TRIAGE_REACH_OPTIONS.scene, ...rest } = value as Record<string, unknown>
    return Object.keys(rest).length > 0 || !isArmOf(TRIAGE_REACH_WORDING, scene) ? shape : { scene }
}

export const triageReach: OraclePiece<TriageInputs, TriageReachOptions> = {
    name: 'triageReach',
    view: TRIAGE_REACH_VIEW,
    answers: REACH_KINDS,
    maxTokens: TRIAGE_REACH_MAX_TOKENS,
    cells: triageReachCells,
    grade: gradeTriageReach,
    parseOptions: parseTriageReachOptions,
    render: renderTriageReach,
}

export const registeredTriageReach = registerPiece(triageReach)
