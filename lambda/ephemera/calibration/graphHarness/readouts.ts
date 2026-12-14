//
// A study's readouts (calibration/graphHarness/AGENT.md, "Readouts"; the graph harness plan's 8c4, the user's, 2026-12-14): the nodes a
// study judges a graph by, each with the output type its expectations read, and how a corpus row's value for it becomes expectations. The
// output side of the interface between a corpus and a graph, as the roles (`defineTemplate<Roles>`) are its input side: a template can
// be judged against the study's corpus where it has every required readout as a node of that name whose output is the declared type
// (`ReadoutProblems`, checked at compile time), and an optional readout it lacks is reported as not provided, never as unreached. No
// aliasing: a readout is the node of its name.
//
import type { NodeId, OutputOf, Template, TemplateEntry } from '../../llm/graph'
import type { Matcher, RubricRef } from './records'
import type { AuthoredExpectation } from './versions'

/**
 * One expectation a readout makes of a row's value: its rubric and matcher, a suffix where it makes several (`readSuits:target`), and a
 * note for reading (a `byHand` expectation's look-for, which its ungraded verdicts carry).
 */
export type ReadoutExpectation = { suffix?: string; rubric: RubricRef; matcher?: Matcher; note?: string }

/**
 * A readout: whether a template may lack it, how a row's value for it becomes expectations, and how its output is shown to a person
 * grading by hand (`present`; JSON where absent). `output` is never set: it carries the type.
 */
export type Readout<Output = unknown, Value = never> = {
    optional?: true
    expect: (value: Value) => readonly ReadoutExpectation[]
    present?: (output: Output) => string
    output?: Output
}

/** A study's readouts, by node. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type Readouts = Readonly<Record<NodeId, Readout<any, any>>>

/** A readout from the output type it reads: `readout<{ kind: BranchKind }>()({ expect: (kinds: readonly BranchKind[]) => … })`. */
export const readout = <Output>() => <Value, Optional extends true | undefined = undefined>(
    declared: { optional?: Optional; expect: (value: Value) => readonly ReadoutExpectation[]; present?: (output: Output) => string },
): Readout<Output, Value> & (Optional extends true ? { optional: true } : unknown) => declared as Readout<Output, Value> & (Optional extends true ? { optional: true } : unknown)

/** The value a row gives a readout. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type ValueOf<R> = R extends Readout<any, infer Value> ? Value : never

/** A row's expectations, by readout: each optional, since a row may leave a readout ungraded. */
export type ExpectOf<R extends Readouts> = { readonly [K in keyof R]?: ValueOf<R[K]> }

/** A corpus row as the readouts read it: its expectations by readout, its lineage, and what a reader looks for by hand. */
export type ReadoutRow<R extends Readouts> = { expect: ExpectOf<R>; from?: string; lookFor?: string }

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type DeclaredOutput<R> = R extends Readout<infer Output, any> ? Output : never

type ReadoutProblem<Nodes extends Record<string, TemplateEntry>, K extends string, R> = K extends keyof Nodes
    ? [OutputOf<Nodes[K]['node']>] extends [DeclaredOutput<R>] ? never : `readout ${K}: the node's output is not the declared type`
    : R extends { optional: true } ? never : `readout ${K}: the template has no node of that name`

/** Why a template can't be judged against these readouts, as string literals; `never` where it can. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type ReadoutProblems<T, R extends Readouts> = T extends Template<infer Nodes, any>
    ? { [K in keyof R & string]: ReadoutProblem<Nodes, K, R[K]> }[keyof R & string]
    : 'not a template'

/** `true` where the template provides the readouts, else its problems: `const checked: Provides<typeof template, R> = true`. */
export type Provides<T, R extends Readouts> = [ReadoutProblems<T, R>] extends [never] ? true : ReadoutProblems<T, R>

/**
 * A study's expectations from its rows, in the readouts' order: each readout a row gives a value runs its `expect`, ids `<row>:<node>`
 * (with `:<suffix>` where given, and its note where it makes one), and a row's `lookFor` is a `byHand` expectation, on no node, its note.
 */
export const expectationsFrom = <R extends Readouts>(readouts: R, rows: Readonly<Record<string, ReadoutRow<R>>>): AuthoredExpectation[] =>
    Object.entries(rows).flatMap(([combination, row]) => {
        const lineage = row.from === undefined ? {} : { from: row.from }
        const byReadout = Object.entries(readouts).flatMap(([node, { expect }]) => {
            const value = (row.expect as Readonly<Record<string, unknown>>)[node]
            return value === undefined ? [] : expect(value as never).map(({ suffix, rubric, matcher, note }): AuthoredExpectation => ({
                id: `${combination}:${node}${suffix === undefined ? '' : `:${suffix}`}`, node, combination, rubric, ...(matcher === undefined ? {} : { matcher }), ...lineage,
                ...(note === undefined ? {} : { note }),
            }))
        })
        const byHand: AuthoredExpectation[] = row.lookFor === undefined ? [] : [{ id: `${combination}:byHand`, combination, rubric: { name: 'byHand', params: {} }, ...lineage, note: row.lookFor }]
        return [...byReadout, ...byHand]
    })

/**
 * The runtime side of the check, by name, since the CLIs name templates: every node an expectation names is a readout, and every required
 * readout is a node of each of the study's templates.
 */
export const readoutNameProblems = (
    readouts: Readouts, expectations: readonly Pick<AuthoredExpectation, 'id' | 'node'>[], templates: Readonly<Record<string, Pick<Template, 'nodes'>>>,
): string[] => [
    ...expectations.flatMap(({ id, node }) => (node === undefined || node in readouts ? [] : [`${id}: ${node} is not a readout`])),
    ...Object.entries(templates).flatMap(([name, { nodes }]) => Object.entries(readouts).flatMap(([node, { optional }]) => (
        optional === true || node in nodes ? [] : [`template ${name} has no node ${node}, a required readout`]
    ))),
]

/** Whether an expectation's node is an optional readout the template lacks: reported as not provided, not as unreached. */
export const notProvidedBy = (readouts: Readouts | undefined, template: Pick<Template, 'nodes'> | undefined, node: NodeId): boolean =>
    readouts !== undefined && template !== undefined && readouts[node]?.optional === true && !(node in template.nodes)
