//
// The oracle study (calibration/graphHarness/AGENT.md, "The oracle study"): the oracle's pieces as hops,
// over one corpus of states. A combination is a state and a request (`graphHop.ts`'s roles), so a hand-written plan is an input like any
// other, never a pin, and a case's variants are distinct states. Its first hop is `playByPlay`, its corpus the piece's eight cells, its
// readout the reader's merged plan, graded by hand against each cell's `lookFor`.
//
// A cell's id names its combination with `/` made `.` (`OC-20/proposed` is `OC-20.proposed`): the store files an entry under a folder
// named by its combination. The cell's own id stays as the row's lineage (`from`).
//
import { playByPlayClaims, type CellClaims } from './playByPlayClaims'
import { existsSync, readFileSync } from 'fs'
import { resolve } from 'path'
import type { NodeId } from '../../llm/graph'
import { expectationsFrom, readout, type Provides } from '../graphHarness/readouts'
import type { AuthoredCorpus, AuthoredElement, AuthoredExpectation } from '../graphHarness/versions'
import { playByPlayCells } from '../imaginationPieces/playByPlay'
import { assembleDraft } from '../pieceProbe/assembleDraft'
import type { PieceRequest, PieceState } from '../pieceProbe/piecePart'
import type { ActionPlan } from '../../dataSource/actions/actionPlan/actionPlan'
import { PLAY_BY_PLAY_CONFIG, type playByPlayTemplate } from './graphHop'

/** A cell's combination id: its own, with `/` made `.`. */
export const combinationOfCell = (cell: string): string => cell.replace(/\//g, '.')

/**
 * The cells a run asks: all but the two whose proposals the view hides (`OC-20/concession`, `OC-20/proposed`), which render as `OC-20`
 * does and so test the merge, not the prompt, as the piece probe's payloads left them out.
 */
export const PLAY_BY_PLAY_PROMPT_CELLS: readonly string[] = ['OC-1', 'OC-1b', 'OC-6', 'OC-6.command', 'OC-19', 'OC-20']

/**
 * The study's readouts: the reader's merged plan, graded by code on the cell's claims (`playByPlayClaims`, the oracle study's rubrics), and
 * the rest of its look-for read by hand (a `byHand` verdict, `ungraded`, the remainder its note).
 */
export const oracleReadouts = {
    readPlayByPlay: readout<ActionPlan>()({
        expect: ({ claims, byHand }: CellClaims) => [
            ...claims.map(({ suffix, rubric, note }) => ({ suffix, rubric, note })),
            { suffix: 'byHand', rubric: { name: 'byHand', params: {} }, note: byHand },
        ],
    }),
}

/** The play-by-play hop provides the study's readouts. */
export const PLAY_BY_PLAY_TEMPLATE_PROVIDES: Provides<typeof playByPlayTemplate, typeof oracleReadouts> = true

/** The study's corpus and expectations, unversioned: a state and a request per cell, and the cell's look-for on the reader. */
export const oracleRecords = (): { corpus: AuthoredCorpus; expectations: AuthoredExpectation[] } => {
    const cells = Object.entries(playByPlayCells).map(([cell, { inputs: { fixture, plan, target, missing, alsoShown }, source }]) => {
        const id = combinationOfCell(cell)
        const state: PieceState = { fixture, plan, things: [], alsoShown }
        const request: PieceRequest = { kind: 'action', target, missing }
        return {
            id,
            elements: [{ id: `${id}:state`, kind: 'state', content: state }, { id: `${id}:request`, kind: 'request', content: request }] as AuthoredElement[],
            row: { expect: { readPlayByPlay: playByPlayClaims[cell] }, from: `playByPlay cell ${cell} (${source})` },
        }
    })
    return {
        corpus: {
            elements: Object.fromEntries(cells.flatMap(({ elements }) => elements.map((element) => [element.id, element]))),
            combinations: Object.fromEntries(cells.map(({ id }) => [id, { id, roles: { state: `${id}:state`, request: `${id}:request` } }])),
        },
        expectations: expectationsFrom(oracleReadouts, Object.fromEntries(cells.map(({ id, row }) => [id, row]))),
    }
}

/** The play-by-play's drafts folder, relative to lambda/ephemera, where the CLIs run; its cores are in the sibling `imaginationCore/`. */
export const ORACLE_DRAFTS = '../../taskPlanning/lambda/ephemera/dataSource/actions/oracleLoopDrafts/playByPlay'

/**
 * A node's configuration with a draft in it (`graph-arm draft`): the draft is `<ask>` (its `<ask>.ask.txt` alone, an ask with no core
 * slot) or `<ask>+<core>` (the core `imaginationCore/<core>.txt` in the ask's slot), assembled as `assemble-draft` does. It starts from
 * the arm's current base for the node, or the built-in configuration where the arm has none, and replaces the instructions. Only the
 * play-by-play's prompt takes drafts.
 */
export const oracleDraftConfig = (
    node: NodeId, draft: string, current: unknown, dir: string = ORACLE_DRAFTS,
): { config: Record<string, unknown> } | { problems: string[] } => {
    if (node !== 'playByPlay') {
        return { problems: [`${node} takes no draft: the oracle study's drafts are for playByPlay`] }
    }
    const [ask, core, ...more] = draft.split('+')
    if (ask === '' || core === '' || more.length > 0) {
        return { problems: [`draft ${draft}: name it <ask> or <ask>+<core>`] }
    }
    const askPath = resolve(dir, `${ask}.ask.txt`)
    const corePath = core === undefined ? undefined : resolve(dir, '..', 'imaginationCore', `${core}.txt`)
    const missing = [askPath, ...(corePath === undefined ? [] : [corePath])].filter((path) => !existsSync(path))
    if (missing.length > 0) {
        return { problems: missing.map((path) => `${path} is not there`) }
    }
    const assembled = assembleDraft(readFileSync(askPath, 'utf8'), corePath === undefined ? undefined : readFileSync(corePath, 'utf8'))
    if (typeof assembled === 'string') {
        return { problems: [`draft ${draft}: ${assembled}`] }
    }
    const base = typeof current === 'object' && current !== null ? current as Record<string, unknown> : { ...PLAY_BY_PLAY_CONFIG }
    return { config: { ...base, instructions: assembled.instructions } }
}
