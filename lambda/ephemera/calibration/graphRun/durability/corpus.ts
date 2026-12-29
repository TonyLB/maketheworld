//
// The durability study's corpus (the durabilityFanOut plan, Slice 2): one plan element and one combination per case of
// `durabilityCorpus.ts` (the 16 new cases, the 16 try-to-persist plans the lasting split didn't classify, and its 7), each combination's
// one role its plan. No fixture: the question is judged by the kind of change, never against a scene (LS-5). The user's verdicts are
// the study's expectations (`expectations.ts`), not a role, since no node reads them: editing one changes an expectation, never an element.
//
import type { Corpus } from '../../graphHarness/records'
import { versionedCorpus } from '../../graphHarness/versions'
import { durabilityCases } from '../tryToPersist/durabilityCorpus'

export const durabilityCorpus: Corpus = versionedCorpus({
    elements: Object.fromEntries(Object.entries(durabilityCases).map(([id, { plan }]) => [id, { id, kind: 'plan', content: plan }])),
    combinations: Object.fromEntries(Object.keys(durabilityCases).map((id) => [id, { id, roles: { plan: id } }])),
})
