//
// Triage's reach alone in the piece probe (AGENT.triage.planning.md, step 5, the reach arm): its grade against the corpus row, cells,
// options and registration. The call itself, its contract, wordings and render, is production code since 2026-12-18
// (`dataSource/actions/triage/reach.ts`, steelThreadPipeline Slice 1), whose reader judges "beyond the step" on the live grounding
// (STP-9); the grade here judges it on the row's accepted groundings, as every reach batch was graded.
//
import type { SceneHandle } from '../../../dataSource/positions/ludicCache/sceneModel'
import { isArmOf, sceneOptionShape } from '../../../dataSource/actions/sceneProse/sceneView'
import {
    REACH_CLASSES, REACH_KINDS, TRIAGE_REACH_MAX_TOKENS, TRIAGE_REACH_WORDING, triageReachContract,
    type ReachClass, type TriageReachOptions, type TriageReachScene,
} from '../../../dataSource/actions/triage/reach'
import { registerPiece, type OraclePiece, type PieceCell, type PieceView } from '../../pieceProbe/oraclePiece'
import type { PieceGrade } from '../../pieceProbe/pieceAnswer'
import { commandOf, TRIAGE_VIEW, triageCells, triageRenderOn, type TriageInputs } from './triage'
import { triageCorpus, type CorpusRow } from './corpus'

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
