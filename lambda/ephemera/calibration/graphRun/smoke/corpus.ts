//
// The smoke study's corpus (calibration/graphHarness/AGENT.md, "The smoke study"): two words, one combination each.
//
import type { Corpus } from '../../graphHarness/records'
import { versionedCorpus } from '../../graphHarness/versions'

export const smokeCorpus: Corpus = versionedCorpus({
    elements: {
        apple: { id: 'apple', kind: 'word', content: 'apple' },
        pear: { id: 'pear', kind: 'word', content: 'pear' },
    },
    combinations: {
        'S-1': { id: 'S-1', roles: { word: 'apple' } },
        'S-2': { id: 'S-2', roles: { word: 'pear' } },
    },
})
