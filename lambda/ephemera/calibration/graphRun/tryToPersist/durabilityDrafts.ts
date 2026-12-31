//
// The durability classifier's drafts as `judge`'s configuration (calibration/graphHarness/AGENT.md, "Arms: drafts, merge and prune"),
// read by the try-to-persist study's drafts reader for `judge` (`graphDrafts.ts`). A draft is one file in `oracleLoopDrafts/durability/`,
// `<draft>.durability.json`: a whole wording (`DurabilityWording`: the instruction and the per-entry reply form), `"planContext": true`
// where the plan's render is shown before the entry (draft `1p`), `"cachePoints": false` for the same text with no cache points (draft
// `1pn`, the no-cache baseline), and `"model": "NovaMicroInRegion"`, Micro by its plain id in the lambda's own region rather than through
// the US cross-region profile (draft `1pr`). A draft written while the sweep was the comparison point carries its reply form too,
// `sweepReply`; nothing reads it since the sweep retired (the lastingSplit plan, Slice 3c-iii), so it is dropped, and the file loads as it
// was written. A draft that is the built-in wording leaves `wording` out, so its configuration is the built-in one.
//
import { existsSync, readFileSync } from 'fs'
import { resolve } from 'path'
import { canonicalJson } from '../../../llm/graph'
import { durabilityLeafNode } from './durabilityNodes'
import { DEFAULT_DURABILITY_WORDING, isDurabilityWording } from './durabilityWording'

/** The drafts folder, relative to lambda/ephemera, where the CLIs run. */
export const DURABILITY_DRAFTS = '../../taskPlanning/lambda/ephemera/dataSource/actions/oracleLoopDrafts/durability'

/** The classifier's drafted node, in the try-to-persist study's templates. */
export const DURABILITY_DRAFTED_NODE = 'judge'

export const durabilityDraftConfig = (
    draft: string, current: unknown, dir: string = DURABILITY_DRAFTS,
): { config: Record<string, unknown> } | { problems: string[] } => {
    const file = `${draft}.durability.json`
    const path = resolve(dir, file)
    if (!existsSync(path)) {
        return { problems: [`${file} is not in ${dir}`] }
    }
    let parsed: unknown
    try {
        parsed = JSON.parse(readFileSync(path, 'utf8'))
    } catch (error) {
        return { problems: [`${file} is not JSON: ${error instanceof Error ? error.message : String(error)}`] }
    }
    const { planContext, cachePoints, model, sweepReply: _sweep, ...wording } = (typeof parsed === 'object' && parsed !== null && !Array.isArray(parsed) ? parsed : {}) as Record<string, unknown>
    if (planContext !== undefined && planContext !== true) {
        return { problems: [`${file} has planContext ${JSON.stringify(planContext)}: true, or left out`] }
    }
    if (cachePoints !== undefined && cachePoints !== false) {
        return { problems: [`${file} has cachePoints ${JSON.stringify(cachePoints)}: false, or left out`] }
    }
    if (model !== undefined && model !== 'NovaMicroInRegion') {
        return { problems: [`${file} has model ${JSON.stringify(model)}: "NovaMicroInRegion" (Micro in the lambda's own region), or left out`] }
    }
    if (!isDurabilityWording(wording)) {
        return { problems: [`${file} is not a whole wording: instruction and leafReply, each a string, and planContext, cachePoints and model, optional, and nothing else`] }
    }
    const base = (typeof current === 'object' && current !== null ? current : durabilityLeafNode.config) as Record<string, unknown>
    const { wording: _was, planContext: _wasContext, cachePoints: _wasPoints, ...settings } = base
    return {
        config: {
            ...settings,
            ...(canonicalJson(wording) === canonicalJson(DEFAULT_DURABILITY_WORDING) ? {} : { wording }),
            ...(planContext === true ? { planContext } : {}),
            ...(cachePoints === false ? { cachePoints } : {}),
            ...(model === undefined ? {} : { model }),
        },
    }
}
