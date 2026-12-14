//
// Triage's corpus as the graph harness's records (calibration/graphHarness/AGENT.md; the model's "The corpus, as elements and
// combinations"): each `CorpusRow` split into corpus elements (its scene and its command), a combination, and expectations on the nodes
// of triage's templates. Derived from `corpus.ts`, which stays the rows the user edits (the user, 2026-12-11; kept as the authoring form,
// 2026-12-13). Written without versions: the harness versions each element and expectation by a hash of what it says (graphHarness's
// `versions.ts`).
//
// A row's expectations are its `expect`, keyed by readout (`graphReadouts.ts`, the graph harness plan's 8c4, 2026-12-14), made into the
// harness's expectations by the generic `expectationsFrom`: until then this file held the table tying each of the row's fields to its
// node. The single call is retired (the user, 2026-12-13), and its verdicts are off the rows (2026-12-14). The rubrics named
// (`acceptedGrounding`, `oneOf`, `perHandle`, `byHand`) are code: the generic ones in graphHarness/rubrics.ts, `acceptedGrounding` in
// graphRubrics.ts.
//
import { expectationsFrom } from '../../graphHarness/readouts'
import type { AuthoredCorpus, AuthoredElement, AuthoredExpectation } from '../../graphHarness/versions'
import { triageCorpus, type CorpusRow } from './corpus'
import { triageReadouts } from './graphReadouts'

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
        expectations: expectationsFrom(triageReadouts, rows),
    }
}
