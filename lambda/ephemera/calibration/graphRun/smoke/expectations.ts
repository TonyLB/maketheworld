//
// The smoke study's expectations (calibration/graphHarness/AGENT.md, "The smoke study"): the reader should give the word in capitals.
//
import type { Expectation } from '../../graphHarness/records'

const said = (combination: string, word: string): Expectation => ({
    id: `${combination}:readEcho`, node: 'readEcho', combination, version: 1, rubric: { name: 'oneOf', params: { values: [word] } },
})

export const smokeExpectations: readonly Expectation[] = [said('S-1', 'APPLE'), said('S-2', 'PEAR')]
