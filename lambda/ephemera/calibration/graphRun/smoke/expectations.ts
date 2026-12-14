//
// The smoke study's expectations (calibration/graphHarness/AGENT.md, "The smoke study"): the reader should give the word in capitals. Its
// one readout, `readEcho` (`readouts.ts`, the graph harness plan's 8c4), so the harness has no path a study takes alone.
//
import type { Expectation } from '../../graphHarness/records'
import { expectationsFrom, readout, type Provides } from '../../graphHarness/readouts'
import { versionedExpectations } from '../../graphHarness/versions'
import type { smokeTemplate } from './template'

export const smokeReadouts = {
    readEcho: readout<string>()({ expect: (word: string) => [{ rubric: { name: 'oneOf', params: { values: [word] } } }] }),
}

/** The smoke template provides its readout. */
export const SMOKE_TEMPLATE_PROVIDES: Provides<typeof smokeTemplate, typeof smokeReadouts> = true

export const smokeExpectations: readonly Expectation[] = versionedExpectations(expectationsFrom(smokeReadouts, {
    'S-1': { expect: { readEcho: 'APPLE' } },
    'S-2': { expect: { readEcho: 'PEAR' } },
}))
