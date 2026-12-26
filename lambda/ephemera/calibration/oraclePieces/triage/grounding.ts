//
// Triage's grounding alone in the piece probe (AGENT.triage.planning.md, step 5, the grounding arm): its grade, cells, options, reading
// and registration. Its answer is the grounding itself, graded on every row (the user, 2026-11-27: a grounding does its work whatever
// another arm makes of it). The call itself, its contract, wording and render, is production code since 2026-12-18
// (`dataSource/actions/triage/grounding.ts`).
//
import type { SceneHandle } from '../../../dataSource/positions/ludicCache/sceneModel'
import {
    sceneHandlesOf, TRIAGE_GROUNDING_SCENE_VIEW, TRIAGE_GROUNDING_WORDING, TRIAGE_GROUNDING_BINDER,
} from '../../../dataSource/actions/triage/grounding'
import { NO_IN_FULL, readGroundingLines } from '../../../dataSource/actions/triage/groundingLines'
import { TRIAGE_MAX_TOKENS } from '../../../dataSource/actions/triage/triage'
import { registerPiece, type OraclePiece, type PieceCell, type PieceView } from '../../pieceProbe/oraclePiece'
import type { PieceGrade } from '../../pieceProbe/pieceAnswer'
import { fixtureScene } from '../../pieceProbe/viewedRender'
import { acceptedGroundings, addedWords, commandOf, groundingOf, matchedOf, triageCells, triageRenderOn, type TriageInputs } from './triage'
import { triageCorpus } from './corpus'

/** The handles of a fixture's full scene, shown or not. */
export const fixtureHandles = async (fixture: string): Promise<SceneHandle[]> => sceneHandlesOf(await fixtureScene(fixture))

/**
 * The grade: the grounding, in the form the corpus's accepted groundings take (`groundingOf`); beside it, tallied, what the match found, the
 * words added, and what it assumes, joined, or `none` (G3, the minimal build: counted to see where the outlet is used; no row expects it);
 * the improvised things' glosses, joined, or `none` (tallied, for the gloss question); and, for a reply read by its lines, how many things its sentence held without a brace, and how many braces its `Implicit:` line held, where any were. Async, for the fixture's full scene.
 */
export const gradeTriageGrounding = async (reply: string, { inputs }: PieceCell<TriageInputs, GroundingsAccepted>, rendered: string): Promise<PieceGrade> => {
    const parsed = TRIAGE_GROUNDING_BINDER.contract.parse(reply, { input: { ...inputs, sceneHandles: await fixtureHandles(inputs.fixture) }, rendered })
    if ('problems' in parsed) {
        return { malformed: parsed.problems.join('; ') }
    }
    const { plan, unbraced, implicit } = parsed.value
    const assumes = parsed.value.assumes === undefined ? 'none' : parsed.value.assumes.join('; ')
    return {
        answer: groundingOf(plan),
        aspects: {
            matched: matchedOf(parsed.value),
            added: addedWords(plan, commandOf(inputs)),
            assumes,
            glosses: (plan.improvised ?? []).map(({ gloss }) => gloss).join('; ') || 'none',
            ...(unbraced === undefined ? {} : { unbraced: String(unbraced) }),
            ...(implicit === undefined || implicit === 0 ? {} : { implicit: String(implicit) }),
        },
        plan,
    }
}

/** A grounding cell's expected answer: the row's accepted groundings, any of which is right. */
type GroundingsAccepted = readonly string[]

/** Triage's cells, each expecting the row's accepted groundings, on every row: a "No" or an open branch is no reason to leave a grounding ungraded. */
export const triageGroundingCells: Record<string, PieceCell<TriageInputs, GroundingsAccepted>> = Object.fromEntries(
    Object.entries(triageCells).map(([id, { expected: _, expectedAspects: __, ...cell }]) => [id, { ...cell, expected: acceptedGroundings(triageCorpus[id].expect.buildGrounding) }]),
)

/** Triage's piece view, its scene without the securing, with the grounding's wording. */
export const TRIAGE_GROUNDING_VIEW: PieceView = { ...TRIAGE_GROUNDING_SCENE_VIEW, wording: TRIAGE_GROUNDING_WORDING }

/** The grounding's render for a cell: the production render (`renderGrounding`) on the cell's fixture. */
const renderViewedGrounding = triageRenderOn(TRIAGE_GROUNDING_WORDING, TRIAGE_GROUNDING_SCENE_VIEW, { restatedIntents: 'omitted' })

export const renderTriageGrounding = (cell: Pick<PieceCell<TriageInputs>, 'inputs'>): Promise<string> => renderViewedGrounding(cell, undefined)

/** It takes no options: the render and its settings are the view's, and the block has one shape. */
const parseTriageGroundingOptions = (value: unknown): undefined | string => (value === undefined ? undefined : 'triageGrounding takes no options')

/**
 * What code built from a reply's lines, for `read-batch` (GR-2's measure, beside the outlet's `says` in the block): the step, in backticks,
 * and each improvised thing with its gloss; or why the lines were refused. Nothing for a reply without an `In full:` line, read by its block.
 */
export const builtFromLines = async (reply: string, cell: string): Promise<string | undefined> => {
    const lines = readGroundingLines(reply)
    const known = triageGroundingCells[cell]
    if (known === undefined || ('problems' in lines && lines.problems.includes(NO_IN_FULL))) {
        return undefined
    }
    const parsed = TRIAGE_GROUNDING_BINDER.contract.parse(reply, { input: { ...known.inputs, sceneHandles: await fixtureHandles(known.inputs.fixture) }, rendered: await renderTriageGrounding(known) })
    if ('problems' in parsed) {
        return `refused: ${parsed.problems.join('; ')}`
    }
    const { plan } = parsed.value
    const improvised = (plan.improvised ?? []).map(({ handle, gloss }) => `[${handle}]: ${gloss}`)
    return [plan.steps.map(({ says }) => `\`${says}\``).join('; '), ...(improvised.length === 0 ? [] : [`improvised ${improvised.join('; ')}`])].join(', ')
}

export const triageGrounding: OraclePiece<TriageInputs, undefined, GroundingsAccepted> = {
    name: 'triageGrounding',
    view: TRIAGE_GROUNDING_VIEW,
    merges: TRIAGE_GROUNDING_BINDER.merges,
    // The answer is the grounding, whose set is open: the grade reads it, never `answers`.
    answers: [],
    maxTokens: TRIAGE_MAX_TOKENS,
    cells: triageGroundingCells,
    grade: gradeTriageGrounding,
    parseOptions: parseTriageGroundingOptions,
    render: renderTriageGrounding,
    reading: { built: builtFromLines },
}

export const registeredTriageGrounding = registerPiece(triageGrounding)
