//
// The graph harness's three layers of record (calibration/graphHarness/AGENT.md; the model's "The three layers' records"): the corpus,
// the expectations (goldens, named inputs, and matcher-and-rubric expectations), and the results (entries in slots, and measurements).
// Local-side and harness-only: the graph library (llm/graph/) never imports this.
//
import type { ConsumedRef, NodeId, NodeResult, Over, Pin, Port, Role, RunRequest, ShapeRecord, SlotKey } from '../../llm/graph'
import type { CallCost } from '../callCost'

// --- The corpus (GH-11) ---

/**
 * A corpus element: a root input, of an open-ended kind (`scene`, `command`, …). The harness never looks inside its content. Its version is a
 * hash of its kind and content (`versions.ts`).
 */
export type CorpusElement = { id: string; kind: string; version: string; content: unknown }

/** A combination: the full set of root inputs for one case, each role naming an element. */
export type Combination = { id: string; roles: Readonly<Record<Role, string>> }

export type Corpus = { elements: Readonly<Record<string, CorpusElement>>; combinations: Readonly<Record<string, Combination>> }

// --- The expectations (GH-2, GH-3, GH-4, GH-5) ---

/**
 * A golden: what is right for a node's output in a combination, supplied as an input or graded against. One current per node and
 * combination; older versions are history. A code node's golden records its code version, the contract it was written under (GH-3); a
 * list's records the list it was written over (`over`, the pairing check).
 */
export type Golden = {
    node: NodeId
    combination: string
    version: number
    output: unknown
    contract?: { codeVersion: number }
    over?: Over
    /** The entry it was promoted from, where it was (GH-5). */
    from?: { slot: SlotKey; observedAt: string }
    note?: string
}

/** A named input: a supplied output kept on purpose with no claim that it is right (a known failure, say). Never graded against. */
export type NamedInput = {
    node: NodeId
    combination: string
    name: string
    output: unknown
    contract?: { codeVersion: number }
    over?: Over
    note?: string
}

/** Finds an expectation's element in a list node's output, by field values read from the element alone (`'of.part'`). */
export type Matcher = {
    where: Readonly<Record<string, unknown>>
    /** `one`: several matches is a fault in the expectation; `each`: the rubric applies to every match (finding 6). */
    cardinality: 'one' | 'each'
}

/** A named rubric in code, with its data: a new kind of rubric is new code, a new expectation of an existing kind is data. */
export type RubricRef = { name: string; params: unknown }

/**
 * An expectation: sparse, per node and combination; on a list node, found per element by a matcher. A `byHand` expectation with no node
 * is a note on the combination as a whole, read by a person (today's `lookFor`).
 */
export type Expectation = {
    id: string
    node?: NodeId
    combination: string
    /** A hash of what it says (`versions.ts`): changed by every edit that could change a verdict; verdicts record it (GH-2). */
    version: string
    matcher?: Matcher
    rubric: RubricRef
    note?: string
    /** Lineage: the case it came from. */
    from?: string
}

// --- The results (GH-4, GH-7, GH-10) ---

/** What an entry read, for the consumed-input check: the library's, since the run that produced it says (GH-6). */
export type { ConsumedRef }

/** The configuration an entry ran under: its variant, and a hash of the configuration (`configHash`). */
export type ConfigRef = { variant?: string; hash: string }

/**
 * A result entry: one per slot, written by the local side from what a run returns, kept in the arm's ignored `workingSet/`. Its output is
 * what the node gave: `{ value }` (a prompt node's `PromptOutput`, a list's `Listed` of its body's) or `{ problems }`, a refusal recorded
 * as an output.
 */
export type Entry = {
    /** The slot: node, variant, combination, and its shape's id. */
    key: SlotKey
    /**
     * The slot's shape one level deep, part of the key: each port's source, an upstream node's shape by id. The whole shape is read by
     * following those ids through the upstream entries (`shapeOf`); its hash is `key.shape`.
     */
    shapeRecord: ShapeRecord
    /** When the lambda produced it; with the key, the entry's id. */
    observedAt: string
    kind: 'prompt' | 'code'
    list: boolean
    output: NodeResult<unknown>
    consumed: Readonly<Record<Port, ConsumedRef>>
    /** The deployed build's stamp (GH-9's sensor for a missed version bump). */
    build: string
    /** Code nodes: compared for freshness. Prompt nodes: kept for reading; their render check covers configuration. */
    configuration: ConfigRef
    /** Code nodes only (GH-9). */
    codeVersion?: number
    /** Prompt nodes only. */
    cost?: CallCost
}

/** Why something is kept (GH-8): a high-water mark, data not yet understood (with its open question), or something to roll back or forward to. */
export type KeepKind = 'highWater' | 'openQuestion' | 'rollback'

/**
 * One verdict on one expectation: derived by a rubric, or recorded by hand. This is grading's verdict, in memory: it carries what the node
 * gave, for reading a miss while grading. A measurement records `RecordedVerdict`, without it (GH-12: outputs live in the working set).
 */
export type Verdict = {
    combination: string
    expectation: string
    /** The expectation's version graded against. */
    version: string
    /** A list node's element, as matched. */
    element?: number
    /** Sampling only: which sample. */
    sample?: number
    /** `noEntry`: the slot had no entry to grade (counted in a tally's `of`, so a run that never got there can't flatter a total). */
    outcome: 'right' | 'wrong' | 'ungraded' | 'noMatch' | 'severalMatches' | 'refused' | 'noEntry'
    /** What the node gave, for reading a miss while grading: never recorded in a measurement. */
    given?: unknown
    /** The rubric's note (a `perHandle` miss, its tallied handles), or a `byHand` expectation's note, for reading. */
    note?: string
}

/** A verdict as a run's measurement records it: no output (what was given is read from the entry the measurement names). */
export type RecordedVerdict = Omit<Verdict, 'given' | 'sample'>

/** A verdict without what was given, for recording. */
export const recordedVerdict = ({ given: _given, sample: _sample, ...recorded }: Verdict): RecordedVerdict => recorded

/** A summary's counts; `noMatch`, `severalMatches` and `noEntry` count only in `of`. */
export type Tally = { right: number; wrong: number; ungraded: number; refused: number; of: number }

/** What every measurement says: which arm, when, the request, the build, the named totals, and a keep where there is one. */
type MeasurementBase = {
    id: string
    arm: string
    takenAt: string
    label?: string
    /** The template run, by its registered id. */
    template?: string
    request: Omit<RunRequest, 'combinations'>
    combinations: readonly string[]
    build: string
    /** By summary name: `grounding`, `route`, `wrongYes`, … A sample's are summed over its samples. */
    totals: Readonly<Record<string, Tally>>
    /** A deliberate keep (GH-8), runs only: its reason and kind; its lineage is copied to the study's `archive/<id>/`. */
    keep?: { reason: string; kind?: KeepKind }
}

/**
 * A graded run: grades and their provenance, by reference, not outputs (GH-8, GH-10, GH-12). Committed in the arm's `measurements/`; the
 * mark is a kept run.
 */
export type RunMeasurement = MeasurementBase & {
    kind: 'run'
    /** Combination -> slot id -> the entry graded. */
    graded: Readonly<Record<string, Readonly<Record<string, { observedAt: string; renderHash?: string }>>>>
    /**
     * Combination -> the slots an expectation was graded on that had no entry (its verdicts `noEntry`), so a regrade grades the same slots,
     * filled or not, and a run that never got there can't flatter its total (2026-12-14).
     */
    unfilled: Readonly<Record<string, readonly SlotKey[]>>
    verdicts: readonly RecordedVerdict[]
}

/** One cell of a sample: a combination, expectation and element, with how many samples gave each outcome ("right in 4 of 6"). */
export type SampleCell = {
    combination: string
    expectation: string
    element?: number
    /** The expectation's version graded against. */
    version: string
    outcomes: Readonly<Partial<Record<Verdict['outcome'], number>>>
    /** The verdicts counted: the samples, where every sample reached the cell. */
    of: number
}

/**
 * A sampling's summary (GH-10, GH-12): it confirms, it does not record. Per-sample totals, their sum, and each cell's counts; no
 * per-sample verdicts and no outputs (those go to the arm's ignored `sampleScratch/` with `--scratch`, read and deleted). Never kept.
 */
export type SampleMeasurement = MeasurementBase & {
    kind: 'sample'
    samples: number
    /** The node's own variance, or a chain's (GH-10). */
    extent: 'node' | 'chain'
    /** Each sample's totals, in sample order: the spread. */
    perSample: readonly Readonly<Record<string, Tally>>[]
    cells: readonly SampleCell[]
}

/** What a graded run or a sampling leaves, committed in the arm's `measurements/`. */
export type Measurement = RunMeasurement | SampleMeasurement

/** One slot's output in a sample, as the lambda returned it: a value, or a refusal's problems. Reused slots are the working set's entries. */
export type ScratchOutput = { slot: string; output: unknown } | { slot: string; problems: readonly string[] }

/**
 * A sampling's scratch (GH-12): the per-sample verdicts, with what was given, and every slot's output the samples produced, for reading by
 * hand. In the arm's ignored `sampleScratch/<measurement id>.json`; any not being worked with may be deleted (prune deletes them all).
 */
export type SampleScratch = {
    measurement: string
    arm: string
    takenAt: string
    samples: readonly { sample: number; verdicts: readonly Verdict[]; outputs: readonly ScratchOutput[] }[]
}

/** The pin a golden or named input answers. */
export const pinOf = (record: Golden | NamedInput): Pin =>
    ('name' in record ? { named: record.node, name: record.name } : { golden: record.node })
