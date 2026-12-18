//
// Triage's branch alone in the piece probe (AGENT.triage.planning.md, step 5, the branch-only arm): its grade, cells, options, reading and
// registration. The call itself, its contract, wordings and render, is production code since 2026-12-18
// (`dataSource/actions/triage/branch.ts`, steelThreadPipeline Slice 1). Its inputs and view are triage's, and on its default wording so is
// its render, so their inputs hashes match.
//
import { replyJsonObject } from '../../../llm/stageContract'
import { isArmOf, sceneOptionShape } from '../../../dataSource/actions/sceneProse/sceneView'
import {
    BRANCH_KINDS, readEnding, TRIAGE_BRANCH_MAX_TOKENS, TRIAGE_BRANCH_WORDING, triageBranchContract,
    type TriageBranchOptions, type TriageBranchScene, type TriageEnding,
} from '../../../dataSource/actions/triage/branch'
import { registerPiece, type CellExpected, type OraclePiece, type PieceCell, type PieceReading, type PieceView } from '../../pieceProbe/oraclePiece'
import type { PieceGrade } from '../../pieceProbe/pieceAnswer'
import { TRIAGE_VIEW, triageCells, triageRenderOn, type TriageInputs } from './triage'
import { triageCorpus } from './corpus'

/**
 * The grade: the kind as code reads it, against the row's branch alone; and, as an aspect tallied and never graded, the kind as the reply
 * wrote it (`said`), so a batch shows which rows took an outlet. What the guard makes of it needs a grounding.
 */
export const gradeTriageBranch = (reply: string, { inputs }: PieceCell<TriageInputs, CellExpected>, rendered: string): PieceGrade => {
    const parsed = triageBranchContract.parse(reply, { input: inputs, rendered })
    return 'problems' in parsed ? { malformed: parsed.problems.join('; ') } : { answer: parsed.value.kind, aspects: { said: parsed.value.outlet ?? parsed.value.kind } }
}

/** Triage's cells, each expecting the row's branch alone (a list where either kind is right), and no aspect; an open row expects nothing. */
export const triageBranchCells: Record<string, PieceCell<TriageInputs, CellExpected>> = Object.fromEntries(
    Object.entries(triageCells).map(([id, cell]) => {
        const branch = triageCorpus[id]?.expect.readBranch
        return [id, branch === undefined ? cell : { ...cell, expected: branch }]
    }),
)

/** Triage's view, on the branch's own wording. */
export const TRIAGE_BRANCH_VIEW: PieceView = { ...TRIAGE_VIEW, wording: TRIAGE_BRANCH_WORDING }

const TRIAGE_BRANCH_OPTIONS: TriageBranchOptions = { scene: TRIAGE_BRANCH_WORDING.default }

/** No options, or `{ scene: 'conditions' | 'actsEnabled' | 'consequencesSuppressed' | 'plainCarry' | 'relationsOnly' }`. */
const parseTriageBranchOptions = (value: unknown): TriageBranchOptions | string => {
    if (value === undefined) {
        return TRIAGE_BRANCH_OPTIONS
    }
    const shape = `triageBranch's options must be { scene?: ${sceneOptionShape(TRIAGE_BRANCH_WORDING)} }`
    if (typeof value !== 'object' || value === null || Array.isArray(value)) {
        return shape
    }
    const { scene = TRIAGE_BRANCH_OPTIONS.scene, ...rest } = value as Record<string, unknown>
    return Object.keys(rest).length > 0 || !isArmOf(TRIAGE_BRANCH_WORDING, scene) ? shape : { scene }
}

export const renderTriageBranch = triageRenderOn<TriageBranchScene>(TRIAGE_BRANCH_WORDING)

/**
 * The branch's reading for a person (`npm run calibration -- read-batch`): a cell by its command, and a reply's block as a list: each ending with its
 * marks as written, or the kind and what the reply wrote beside it.
 */
export const triageBranchReading: PieceReading = {
    title: (cell) => triageCorpus[cell]?.command,
    reply: (reply) => {
        const parsed = replyJsonObject(reply)
        if ('malformed' in parsed) {
            return undefined
        }
        const { kind, reason, outcome, outcomes } = parsed.object
        const list = Array.isArray(outcomes) ? outcomes : []
        const endings = list.map(readEnding)
        if (kind === undefined && list.length > 0 && endings.every((ending) => ending !== undefined)) {
            return (endings as TriageEnding[]).map(({ ending, done, chance, mark }) => `- ${ending.replace(/\.$/, '')}: *${done ? 'done' : 'not done'}, ${mark ?? chance}*`)
        }
        return [
            ...(typeof outcome === 'string' ? [`- outcome: ${outcome}`] : []),
            ...list.map((each) => `- ${typeof each === 'string' ? each : JSON.stringify(each)}`),
            ...(kind === undefined ? [] : [`- **kind:** ${String(kind)}`]),
            ...(typeof reason === 'string' ? [`- reason: ${reason}`] : []),
        ]
    },
}

export const triageBranch: OraclePiece<TriageInputs, TriageBranchOptions, CellExpected> = {
    name: 'triageBranch',
    view: TRIAGE_BRANCH_VIEW,
    answers: BRANCH_KINDS,
    maxTokens: TRIAGE_BRANCH_MAX_TOKENS,
    cells: triageBranchCells,
    grade: gradeTriageBranch,
    parseOptions: parseTriageBranchOptions,
    render: renderTriageBranch,
    reading: triageBranchReading,
}

export const registeredTriageBranch = registerPiece(triageBranch)
