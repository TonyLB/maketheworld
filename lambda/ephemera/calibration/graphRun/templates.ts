//
// The graph templates a `GraphRun` may name (calibration AGENT.md, "Graph run"), by id. The lambda runs them and the local side walks them
// (`slotsFor`), so both read this one registry, and the walks cannot drift. Triage's templates join in the harness plan's step 7.
//
import type { Template } from '../../llm/graph'
import { smokeTemplate } from './smoke/template'

export const graphTemplates: Readonly<Record<string, Template>> = {
    smoke: smokeTemplate,
}
