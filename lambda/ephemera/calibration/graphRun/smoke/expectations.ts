//
// The smoke study's expectations (calibration/graphHarness/AGENT.md, "The smoke study"): the reader should give the word in capitals.
//
import type { Expectation } from '../../graphHarness/records'
import { versionedExpectations, type AuthoredExpectation } from '../../graphHarness/versions'

const said = (combination: string, word: string): AuthoredExpectation => ({
    id: `${combination}:readEcho`, node: 'readEcho', combination, rubric: { name: 'oneOf', params: { values: [word] } },
})

export const smokeExpectations: readonly Expectation[] = versionedExpectations([said('S-1', 'APPLE'), said('S-2', 'PEAR')])
