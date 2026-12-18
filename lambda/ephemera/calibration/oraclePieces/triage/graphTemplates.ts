//
// Triage's templates: production's nodes (dataSource/actions/triage/nodes.ts, steelThreadPipeline Slice 1), wired by production's
// `triageNodesOn`, with the scene read from `sceneModel`, a code node that builds the row's fixture into the scene model production takes,
// so the study measures what production runs. All three share production's branch, reach, their readers and the join; reach is read on each
// template's own grounding (STP-9). `triageGrounding` is production's graph whole (the G series: G41, G60). Fm3h and Gs3B put their own
// grounding in place of production's, on the calibration nodes in graphNodes.ts, which read the fixture role as the piece code does: parse
// and the braces, then Fm3h matches each brace, judges suitability for the things matched, and folds the two; Gs3B makes one call per brace
// for both. Different templates, so different arms (an arm is one template).
//
import { codeNode, defineTemplate } from '../../../llm/graph'
import { triageNodesOn } from '../../../dataSource/actions/triage/template'
import { fixtureScene } from '../../pieceProbe/viewedRender'
import {
    braces, buildGroundingFolded, buildGroundingOnMatch, fold, match, matched, parse, readMatch, readParse,
    readSuits, suitability, type TriageRoles, type TriageScene,
} from './graphNodes'

const roots = { scene: { root: 'scene' }, command: { root: 'command' } } as const

/** The row's fixture built through the production path into the scene model production's nodes take: the study's input, only. */
export const sceneModel = codeNode({
    version: 1,
    run: async ({ scene }: { scene: TriageScene }) => ({ value: await fixtureScene(scene.fixture) }),
})

/** Production's graph, its scene from `sceneModel`. */
const production = {
    sceneModel: { node: sceneModel, inputs: { scene: { root: 'scene' } } },
    ...triageNodesOn({ node: 'sceneModel' } as const),
} as const

/** Production's graph less its grounding, for a template that grounds the step its own way into `buildGrounding`. */
const { grounding: _grounding, buildGrounding: _buildGrounding, ...arms } = production

const shared = {
    parse: { node: parse, inputs: roots },
    readParse: { node: readParse, inputs: { payload: { node: 'parse' }, ...roots } },
    braces: { node: braces, inputs: { parse: { node: 'readParse' } } },
    ...arms,
} as const

export const triageFm3hTemplate = defineTemplate<TriageRoles>()({
    ...shared,
    match: { node: match, inputs: { brace: { node: 'braces' }, parse: { node: 'readParse' }, ...roots } },
    readMatch: { node: readMatch, inputs: { braces: { node: 'braces' }, payload: { node: 'match' }, parse: { node: 'readParse' }, ...roots } },
    matched: { node: matched, inputs: { braces: { node: 'braces' }, entries: { node: 'readMatch' } } },
    suitability: { node: suitability, inputs: { brace: { node: 'matched' }, parse: { node: 'readParse' }, entries: { node: 'readMatch' }, ...roots } },
    readSuits: { node: readSuits, inputs: { brace: { node: 'matched' }, payload: { node: 'suitability' }, parse: { node: 'readParse' }, entries: { node: 'readMatch' }, ...roots } },
    fold: { node: fold, inputs: { entries: { node: 'readMatch' }, verdicts: { node: 'readSuits' } } },
    buildGrounding: { node: buildGroundingFolded, inputs: { parse: { node: 'readParse' }, entries: { node: 'fold' }, shown: { node: 'suitability' }, ...roots } },
})

export const triageGs3BTemplate = defineTemplate<TriageRoles>()({
    ...shared,
    groundingOnParse: { node: match, inputs: { brace: { node: 'braces' }, parse: { node: 'readParse' }, ...roots } },
    readGrounding: { node: readMatch, inputs: { braces: { node: 'braces' }, payload: { node: 'groundingOnParse' }, parse: { node: 'readParse' }, ...roots } },
    buildGrounding: { node: buildGroundingOnMatch, inputs: { parse: { node: 'readParse' }, entries: { node: 'readGrounding' }, shown: { node: 'groundingOnParse' }, ...roots } },
})

export const triageGroundingTemplate = defineTemplate<TriageRoles>()(production)
