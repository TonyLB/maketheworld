//
// Triage's templates (the graph harness plan's steps 7 and 8c; the model's "Template Gs3B" and "Template Fm3h"), over the nodes in
// graphNodes.ts. All three share branch, reach and the join. Fm3h and Gs3B share parse and the braces too: Fm3h matches each brace, then
// judges suitability for the things matched, and folds the two; Gs3B makes one call per brace for both. `triageGrounding` grounds the
// whole step in one call, with no parse (the G series: G41, G60). Different templates, so different arms (GH-8's variants rule).
//
import { defineTemplate } from '../../../llm/graph'
import {
    branch, braces, buildGroundingAlone, buildGroundingFolded, buildGroundingOnMatch, fold, grounding, join, match, matched, parse, reach, readBranch, readMatch, readParse,
    readReach, readSuits, suitability, type TriageRoles,
} from './graphNodes'

const roots = { scene: { root: 'scene' }, command: { root: 'command' } } as const

const arms = {
    branch: { node: branch, inputs: roots },
    readBranch: { node: readBranch, inputs: { payload: { node: 'branch' }, ...roots } },
    reach: { node: reach, inputs: roots },
    readReach: { node: readReach, inputs: { payload: { node: 'reach' }, ...roots } },
    join: { node: join, inputs: { branch: { node: 'readBranch' }, grounding: { node: 'buildGrounding' }, reach: { node: 'readReach' }, scene: { root: 'scene' } } },
} as const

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

export const triageGroundingTemplate = defineTemplate<TriageRoles>()({
    ...arms,
    grounding: { node: grounding, inputs: roots },
    buildGrounding: { node: buildGroundingAlone, inputs: { payload: { node: 'grounding' }, ...roots } },
})
