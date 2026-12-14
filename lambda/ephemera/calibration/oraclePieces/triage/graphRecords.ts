//
// Triage's corpus as the graph harness's records (calibration/graphHarness/AGENT.md; the model's "The corpus, as elements and
// combinations"): each `CorpusRow` split into corpus elements (its scene and its command), a combination, and expectations on the nodes
// of triage's templates. Derived from `corpus.ts`, which stays the rows the user edits (the user, 2026-12-11; kept as the authoring form,
// 2026-12-13). Written without versions: the harness versions each element and expectation by a hash of what it says (graphHarness's
// `versions.ts`).
//
// The branch's, reach's and the join's expectations read one field of the node's value (`at`): the branch's verdict's `kind`, reach's
// reading's `answer`, the join's `kind` beside the rules that applied.
//
// The single call is retired (the user, 2026-12-13), so `branch.shown` and `branch.after` give no expectation of their own: `shown` stands
// in for the branch alone where a row names no `alone`. The rubrics named (`acceptedGrounding`, `oneOf`, `perHandle`, `byHand`) are code:
// the generic ones in graphHarness/rubrics.ts, `acceptedGrounding` in graphRubrics.ts.
//
import type { AuthoredCorpus, AuthoredElement, AuthoredExpectation } from '../../graphHarness/versions'
import { triageCorpus, type CorpusRow } from './corpus'

const asList = <T>(value: T | readonly T[]): readonly T[] => (Array.isArray(value) ? value : [value as T])

const expectationsOf = (id: string, row: CorpusRow): AuthoredExpectation[] => {
    const expectation = (suffix: string, node: string | undefined, rubric: AuthoredExpectation['rubric'], extra: Partial<AuthoredExpectation> = {}): AuthoredExpectation => ({
        id: `${id}:${suffix}`, ...(node === undefined ? {} : { node }), combination: id, rubric, from: row.from, ...extra,
    })
    const oneOf = (node: string, values: readonly unknown[], at?: string) => expectation(node, node, { name: 'oneOf', params: { values, ...(at === undefined ? {} : { at }) } })
    return [
        expectation('buildGrounding', 'buildGrounding', { name: 'acceptedGrounding', params: { accepted: row.grounded } }),
        ...(row.branch === undefined ? [] : [
            oneOf('readBranch', asList(row.branch.alone ?? row.branch.shown), 'kind'),
        ]),
        ...(row.reach === undefined ? [] : [oneOf('readReach', [row.reach], 'answer')]),
        ...(row.route === undefined ? [] : [oneOf('join', [row.route], 'kind')]),
        ...Object.entries(row.suits ?? {}).map(([part, verdicts]) => expectation(
            `readSuits:${part}`, 'readSuits', { name: 'perHandle', params: { verdicts } }, { matcher: { where: { 'of.part': part }, cardinality: 'each' } },
        )),
        expectation('byHand', undefined, { name: 'byHand', params: {} }, { note: row.lookFor }),
    ]
}

/** Triage's corpus (its scenes, its commands, one combination per row) and its expectations, unversioned. */
export const triageRecords = (rows: Readonly<Record<string, CorpusRow>> = triageCorpus): { corpus: AuthoredCorpus; expectations: AuthoredExpectation[] } => {
    const entries = Object.entries(rows)
    const scenes: AuthoredElement[] = [...new Set(entries.map(([, { fixture }]) => fixture))]
        .map((fixture) => ({ id: fixture, kind: 'scene', content: { fixture } }))
    const commands: AuthoredElement[] = entries.map(([id, { command }]) => ({ id, kind: 'command', content: command }))
    return {
        corpus: {
            elements: Object.fromEntries([...scenes, ...commands].map((element) => [element.id, element])),
            combinations: Object.fromEntries(entries.map(([id, { fixture }]) => [id, { id, roles: { scene: fixture, command: id } }])),
        },
        expectations: entries.flatMap(([id, row]) => expectationsOf(id, row)),
    }
}
