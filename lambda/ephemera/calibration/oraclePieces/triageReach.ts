//
// Triage's reach alone (AGENT.triage.planning.md, step 5, the reach arm): the split's reach call, asked which things the act affects, the
// act supposed done as the player ordinarily means it. Whether it can be done is the branch's, so the reply's lines may say so, and code
// reads none of them: only the fenced block's `affects`, the handles of the things affected (the user, 2026-11-27, after R1 and R2's
// `follows`, which Micro read as "anything beyond the rules given", and answered "nothing else"). Whether an affected thing is beyond the
// step is code's: one the step's grounding doesn't name. Its inputs are triage's, and its scene is on the `consequencesCaused` wording, each securing as
// what moving its secured end drags along, and nothing it spares.
//
import { jsonObject, type StageContract } from '../../llm/stageContract'
import { effectsFamily } from '../../dataSource/actions/sceneProse/composition/constraintsAsEffects'
import { renderComposedScene } from '../../dataSource/actions/sceneProse/composition/sceneRenderer'
import { dragSentence } from '../../dataSource/actions/sceneProse/composition/securingWording'
import type { SceneHandle } from '../../dataSource/positions/ludicCache/sceneModel'
import { registerPiece, type OraclePiece, type PieceCell, type PieceView } from '../pieceProbe/oraclePiece'
import type { PieceGrade } from '../pieceProbe/pieceAnswer'
import type { SceneRenderer, SceneWording } from '../pieceProbe/sceneRenders'
import { commandOf, shownThings, TRIAGE_VIEW, triageCells, triageRenderOn, type TriageInputs } from './triage'
import { triageCorpus, type CorpusRow, type ReachKind } from './triageCorpus'

export const REACH_KINDS: readonly ReachKind[] = ['nothing', 'may']

/**
 * The reply's first fenced block: a reply can run on past its answer into commands it makes up, each with a block of its own, so the
 * answer is the first, and what follows it isn't read.
 */
const firstBlock = (reply: string): string | undefined => /```(?:json)?[ \t]*\n([\s\S]*?)```/.exec(reply)?.[1]

/**
 * The reply's one object: `affects`, a list of the scene's handles, each bracketed, or none. Any other key, or a handle the scene doesn't
 * have, refuses the reply: what happens to each thing is the lines before the block, which code doesn't read.
 */
export const triageReachContract: StageContract<TriageInputs, SceneHandle[]> = {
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
        if (!Array.isArray(affects)) {
            return { problems: [...extra, '"affects" is not a list']}
        }
        const things = shownThings(rendered)
        const read = affects.map((entry) => (typeof entry === 'string' ? /^\s*\[([^\]|]+)\]\s*$/.exec(entry)?.[1].trim() : undefined))
        const problems = [
            ...extra,
            ...affects.flatMap((entry, at) => (read[at] === undefined ? [`"affects" has ${JSON.stringify(entry)}, not one handle in brackets`] : [])),
            ...read.flatMap((handle) => (handle !== undefined && !things.includes(handle) ? [`[${handle}] is not in the scene`] : [])),
        ]
        return problems.length > 0 ? { problems } : { value: [...new Set(read as SceneHandle[])] }
    },
}

/** Every handle any of a row's accepted groundings names, a joined reference's each: what the step itself involves, read openly. */
export const groundedHandles = ({ grounded }: CorpusRow): SceneHandle[] => [...new Set(grounded.flatMap(({ says }) => (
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
 * The grade: "may" when the reply lists a thing the row's groundings don't name, which is code's reading of "beyond the step", and
 * otherwise "nothing", against the row's reach; with the things listed, and those unnamed, beside it as aspects; or the parse's problems.
 */
export const gradeTriageReach = (reply: string, { inputs }: PieceCell<TriageInputs>, rendered: string): PieceGrade => {
    const parsed = triageReachContract.parse(reply, { input: inputs, rendered })
    if ('problems' in parsed) {
        return { malformed: parsed.problems.join('; ') }
    }
    const named = groundedHandles(rowOf(inputs))
    const unnamed = parsed.value.filter((handle) => !named.includes(handle))
    return { answer: unnamed.length > 0 ? 'may' : 'nothing', aspects: { affects: listed(parsed.value), unnamed: listed(unnamed) } }
}

/**
 * Triage's cells, each expecting the row's reach, and no aspect. A row with none, an act that can't be done, is a cell with no expected
 * answer: it has no "if it works", so it is tallied, never graded, and a payload names it only when a draft looks for the branch's
 * judgments leaking into reach (the user, 2026-11-27).
 */
export const triageReachCells: Record<string, PieceCell<TriageInputs>> = Object.fromEntries(
    Object.entries(triageCells).map(([id, { expected: _, expectedAspects: __, ...cell }]) => {
        const { reach } = triageCorpus[id]
        return [id, reach === undefined ? cell : { ...cell, expected: reach }]
    }),
)

/** The cells a payload runs by default: those with a reach to grade. */
export const triageReachGradedCells = Object.keys(triageReachCells).filter((id) => triageReachCells[id].expected !== undefined)

/** Room for the lines, one for each thing affected, and the block. */
export const TRIAGE_REACH_MAX_TOKENS = 256

/**
 * Each securing as what moving its secured end drags along (`consequencesCaused`: the effects family with the drag sentence, a secured
 * child carried as a loose one): what a securing brings about is said, and what it spares isn't, so a secured child reads as loose, and
 * reach errs toward "maybe something else" there, on the safe side.
 */
export const consequencesCaused = effectsFamily({ effect: dragSentence, marksCarried: false })

export const consequencesCausedExplicitScene: SceneRenderer = (viewed) => renderComposedScene(consequencesCaused, viewed)

/** One arm, `consequencesCaused`. */
export const TRIAGE_REACH_WORDING = { default: 'consequencesCaused', arms: { consequencesCaused: consequencesCausedExplicitScene } } as const satisfies SceneWording<'consequencesCaused'>

/** Triage's view, its securing known, on the reach's wording. */
export const TRIAGE_REACH_VIEW: PieceView = { ...TRIAGE_VIEW, wording: TRIAGE_REACH_WORDING }

const renderViewedReach = triageRenderOn(TRIAGE_REACH_WORDING, TRIAGE_REACH_VIEW)

export const renderTriageReach = (cell: Pick<PieceCell<TriageInputs>, 'inputs'>): Promise<string> => renderViewedReach(cell, undefined)

/** It takes no options: the render is the view's, and which cells run is the payload's. */
const parseTriageReachOptions = (value: unknown): undefined | string => (value === undefined ? undefined : 'triageReach takes no options')

export const triageReach: OraclePiece<TriageInputs, undefined> = {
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
