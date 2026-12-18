//
// The tool-loop smoke study's corpus (calibration/graphHarness/AGENT.md, "Studies"): the tool-loop probe's six cases on its fixture, one
// combination each, named as the probe names them. Its expectations are none: the probe grades a case on the calls the stub refused, which
// live in the trace alone, so a run is read against the probe's outcomes by hand.
//
import type { Corpus } from '../../graphHarness/records'
import { versionedCorpus, type AuthoredCorpus } from '../../graphHarness/versions'
import { TOOL_LOOP_FIXTURE, toolLoopCases } from '../../toolLoopProbe/toolLoopCases'

const cases = Object.entries(toolLoopCases)

export const toolLoopSmokeCorpus: Corpus = versionedCorpus({
    elements: {
        [TOOL_LOOP_FIXTURE]: { id: TOOL_LOOP_FIXTURE, kind: 'fixture', content: TOOL_LOOP_FIXTURE },
        ...Object.fromEntries(cases.map(([id, { command, refusals }]): [string, AuthoredCorpus['elements'][string]] => [id, { id, kind: 'case', content: { command, refusals } }])),
    },
    combinations: Object.fromEntries(cases.map(([id]) => [id, { id, roles: { fixture: TOOL_LOOP_FIXTURE, case: id } }])),
})
