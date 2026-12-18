//
// The piece probe's registration (a Prototype of the oracle loop plan's Slice 4.5): a piece of the oracle that makes one
// judgment per call, plugged into the probe with its cells and how to render a cell after the draft's instructions. A piece is
// either answered (a closed answer set, tallied by code against each cell's expected answer) or read (no answer set: code checks
// each reply's form, and a reader reads the replies against each cell's `lookFor`).
//
import type { StageContract } from '../../llm/stageContract'
import type { MergeOptions, PlanView } from '../../dataSource/actions/actionPlan/actionPlan'
import type { PieceGrade } from './pieceAnswer'
import type { PiecePart } from './piecePart'
import type { SceneView, SceneWording } from '../../dataSource/actions/sceneProse/sceneView'

/**
 * A piece's view (calibration AGENT.md, "Piece views"): what of the shared state its inputs show. The plan side: the plan kinds
 * it reads, each at `all` or `authoritative`. The scene side: how much of the scene it may know, and whether its securing; and, for a
 * piece that shows a scene, its wording, the named renderers of the scene it may know.
 */
export type PieceView = { plan: PlanView; scene: SceneView; wording?: SceneWording }

/**
 * How a payload's prompt reaches the model (AGENT.trialQuestion.planning.md, step 0.5): `user`, the instructions and the render in one
 * user message; `system`, the instructions and the render's system part as system instructions, and its user part as the user message.
 */
export type Delivery = 'user' | 'system'

/** A render built in code as two strings: what goes in the system instructions, and what goes in the user message. */
export type RenderedParts = { system: string; user: string }

/** The one join of a render's parts: the system part, a blank line, then the user part. A piece's `render` is this join. */
export const joinParts = ({ system, user }: RenderedParts): string => `${system}\n\n${user}`

/**
 * One cell's prompt after the draft's instructions. Without parts (user delivery), the instructions, a blank line, then the render, in one
 * user message. With parts (system delivery), the instructions, a blank line, then the system part as system instructions, and the user
 * part as the user message: the same text in the same order, in two messages.
 */
export const promptFor = (instructions: string, { rendered, parts }: { rendered: string; parts?: RenderedParts }): { prompt: string; system?: string } => (
    parts === undefined
        ? { prompt: `${instructions}\n\n${rendered}` }
        : { system: `${instructions}\n\n${parts.system}`, prompt: parts.user }
)

/** The shared part of a cell: its inputs, where it was lifted from, and a note for the reader. */
type PieceCellBase<Inputs> = {
    inputs: Inputs
    /** The batch and reply the cell was lifted from, or `hand-written`. */
    source: string
    note?: string
}

/** What a cell may expect: one answer, or a list of those accepted (`acceptsAnswer`). A piece takes the list only by declaring it. */
export type CellExpected = string | readonly string[]

/** One case an answered piece is graded on: its inputs, and the answer it should give. */
export type PieceCell<Inputs = unknown, Expected extends CellExpected = string> = PieceCellBase<Inputs> & {
    /**
     * The answer as the piece's grade gives it: one of its `answers`, or its own canonical form where it has a `grade`; or a list of the
     * answers accepted, where more than one is right (a grounding with a part open), any of which grades right. Graded given the inputs,
     * even where the inputs are wrong about the case. Absent for a cell whose answer is open: its calls are tallied, not graded.
     */
    expected?: Expected
    /** The values accepted for each of the grade's `aspects`. One with none here is tallied, not graded. */
    expectedAspects?: Readonly<Record<string, readonly string[]>>
    /** What a reader looks for in the parts of a reply code doesn't grade, written before the batch. Code doesn't read it. */
    lookFor?: string
}

/** A cell of a read piece: in place of an expected answer, what a reader looks for in its replies, written before the batch. */
export type ReadPieceCell<Inputs = unknown> = PieceCellBase<Inputs> & { lookFor: string }

/** What a registration holds whichever kind of piece it is. */
type PieceBase = {
    name: string
    /** What of the shared state the piece's inputs show. */
    view: PieceView
    /** What its contract's merge takes, for a piece whose reply merges into the plan: read by the checks over the registry (the mirror, the merge's standing, the hidden-refusal invariant). */
    merges?: MergeOptions
    /** The output cap per call, where the piece's replies run longer than the judge probe's 512 tokens. */
    maxTokens?: number
    /** How the batch reader (`readBatch.ts`) shows the piece's cells and replies; absent, a cell by its id and a reply by its JSON block. */
    reading?: PieceReading
}

/**
 * A piece's own reading of its batches, for a person (`npm run calibration -- read-batch`; the user, 2026-11-30): a cell's title, such as its command,
 * and a reply's JSON block as markdown lines, such as a list. Each gives `undefined` to fall back on the reader's own. `built` is what code
 * built from a reply, where it builds its answer itself (triage's grounding from its lines), shown under the reply, block or none; `undefined`
 * where it built nothing.
 */
export type PieceReading = {
    title?: (cell: string) => string | undefined
    reply?: (reply: string) => string[] | undefined
    built?: (reply: string, cell: string) => Promise<string | undefined>
    /** For a fanned piece: what code built for a row from its replies, its fan-in's result, in a few words. */
    builtResult?: (result: unknown) => string
}

/** An answered piece: a closed answer set, and an expected answer per cell. */
export type OraclePiece<Inputs = unknown, Options = unknown, Expected extends CellExpected = string> = PieceBase & {
    kind?: 'answered'
    /** The closed answer set a reply's `Answer:` line is read against. */
    answers: readonly string[]
    cells: Record<string, PieceCell<Inputs, Expected>>
    /** Checks the event's `options` (absent as `undefined`), giving the piece's options or a refusal. */
    parseOptions: (value: unknown) => Options | string
    /** The prompt text after the instructions. Async, so it can build a fixture's scene. */
    render: (cell: PieceCell<Inputs, Expected>, options: Options) => Promise<string>
    /** The render as its two parts, built in code, for `delivery: 'system'`. Where present, `render` is `joinParts` of these, byte for byte. */
    renderParts?: (cell: PieceCell<Inputs, Expected>, options: Options) => Promise<RenderedParts>
    /** An answer code gives without a call, such as for an empty window; `undefined` when the cell needs a call. */
    byCode?: (cell: PieceCell<Inputs, Expected>) => string | undefined
    /**
     * The piece's own grade of one reply, given its cell, the cell's rendered text and the payload's options (as a read piece's `check`
     * has them), in place of `pieceAnswer` against `answers`: for answers with parameters, a stage's contract parse, or a piece that merges,
     * whose grade gives the merged plan beside the answer. It may give aspects beside the answer too. Async where it needs the fixture's scene.
     */
    grade?: (reply: string, cell: PieceCell<Inputs, Expected>, rendered: string, options: Options) => PieceGrade | Promise<PieceGrade>
}

/**
 * A read piece: no answer set. `check` gives the form problems of one reply, given its cell, the cell's rendered text (for a check
 * that matches quotes against what the prompt showed) and the payload's options (for a stage resolving its upstream input), and none
 * when the reply passes.
 */
export type ReadPiece<Inputs = unknown, Options = unknown> = PieceBase & {
    kind: 'read'
    /** What it provides to be called by the composition probe's loop. A piece without one can't be. */
    part?: PiecePart<Inputs>
    cells: Record<string, ReadPieceCell<Inputs>>
    check: (reply: string, cell: ReadPieceCell<Inputs>, rendered: string, options: Options) => string[]
    parseOptions: (value: unknown) => Options | string
    render: (cell: ReadPieceCell<Inputs>, options: Options) => Promise<string>
    /** The render as its two parts, built in code, for `delivery: 'system'`. Where present, `render` is `joinParts` of these, byte for byte. */
    renderParts?: (cell: ReadPieceCell<Inputs>, options: Options) => Promise<RenderedParts>
}

/** One call a fanned piece's fan-out asks for: its key within its row (a cell and a repeat), and the prompt node's inputs for it. */
export type FannedCall<Sub> = { key: string; inputs: Sub }

/** One call of a row, after its reply was read: its key, its inputs, the text it was shown after the instructions, and its contract's value. */
export type FannedResult<Sub, SubResult> = { key: string; inputs: Sub; rendered: string; value: SubResult }

/**
 * A fanned piece (AGENT.triageParseGrounding.planning.md, TP-9 and TP-10; the first step of the graph harness booked on the oracleLoop plan):
 * a prompt node with a code node on either side, each named as the graph names it. Per cell and repeat (a row), `fanOut` gives the prompt
 * node's inputs, one per call, each under a key; each call is rendered (`render`) and its reply read by the prompt node's `contract`; then
 * `fanIn` takes the calls' values back to one result, which `grade` grades as an answered piece's grade does. The probe knows sub-calls of a
 * row, never the piece's own terms. Only the replies are saved; everything after them reruns from them (`fannedPiece.ts`).
 */
export type FannedPiece<Inputs = unknown, Options = unknown, Sub = unknown, SubResult = unknown, Result = unknown, Expected extends CellExpected = string, Row = undefined> = PieceBase & {
    kind: 'fanned'
    cells: Record<string, PieceCell<Inputs, Expected>>
    parseOptions: (value: unknown) => Options | string
    /**
     * The code node before the prompt node: the row's calls, or the problems that refuse the row before any call (such as an upstream reply
     * its contract refused). It throws on inputs no redraft could fix (a missing upstream reply), which refuses the payload. With the calls it
     * may give its reading of the row (`row`: the upstream replies it read), handed to the fan-in, which may then fan in a row with no calls
     * (focusedGrounding Slice 2, 2026-12-09: a suitability row whose braces all matched nothing).
     */
    fanOut: (id: string, cell: PieceCell<Inputs, Expected>, options: Options, repeat: number) => { calls: FannedCall<Sub>[]; row?: Row } | { problems: string[] }
    /** One call's prompt text after the instructions. */
    render: (sub: Sub, options: Options) => Promise<string>
    /** The prompt node's output contract: one reply, read. */
    contract: StageContract<Sub, SubResult>
    /** The code node after the prompt node: the row's calls, each read, back to one result, or the problems that refuse it; with the fan-out's `row`, where it gave one. */
    fanIn: (cell: PieceCell<Inputs, Expected>, results: readonly FannedResult<Sub, SubResult>[], row?: Row) => Promise<{ value: Result } | { problems: string[] }>
    /** The row's grade, on the result of its fan-in. */
    grade: (result: Result, cell: PieceCell<Inputs, Expected>) => PieceGrade | Promise<PieceGrade>
}

/** A registered piece: answered, read or fanned. */
export type RegisteredPiece = OraclePiece<unknown, unknown, CellExpected> | ReadPiece | FannedPiece<unknown, unknown, unknown, unknown, unknown, CellExpected, unknown>

/**
 * A family of pieces under one name (the trial, AGENT.nonRuleCell.planning.md, Slice A; the user's idea, 2026-11-16): stages that share
 * their cells' inputs, each a piece of its own with its own render, check and cap. A payload names the stage in `options.stage`, and the
 * rest of its options are that stage's. Each payload runs exactly one stage: an earlier stage's part is a recorded value, never a live call.
 */
export type PieceFamily = { kind: 'family'; name: string; stages: Record<string, RegisteredPiece> }

/** What the probe registry holds: a piece, or a family of them. */
export type RegistryEntry = RegisteredPiece | PieceFamily

/** A family from its stages, each already registered, in their order. */
export const registerFamily = (name: string, stages: Record<string, RegisteredPiece>): PieceFamily => ({ kind: 'family', name, stages })

/** Erases a piece's own types for the registry, which only passes a piece's cells and options back to that same piece. */
export function registerPiece<Inputs, Options, Expected extends CellExpected = string>(piece: OraclePiece<Inputs, Options, Expected>): OraclePiece<unknown, unknown, CellExpected>
export function registerPiece<Inputs, Options>(piece: ReadPiece<Inputs, Options>): ReadPiece
export function registerPiece<Inputs, Options, Sub, SubResult, Result, Expected extends CellExpected = string, Row = undefined>(piece: FannedPiece<Inputs, Options, Sub, SubResult, Result, Expected, Row>): FannedPiece<unknown, unknown, unknown, unknown, unknown, CellExpected, unknown>
export function registerPiece(piece: OraclePiece<any, any, any> | ReadPiece<any, any> | FannedPiece<any, any, any, any, any, any, any>): RegisteredPiece {
    return piece as unknown as RegisteredPiece
}
