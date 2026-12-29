//
// The durability study's drafts as node configurations (calibration/graphHarness/AGENT.md, "Arms: drafts, merge and prune"). A draft is one
// file in `oracleLoopDrafts/durability/`, `<draft>.durability.json`: a whole wording (`DurabilityWording`: the instruction, the per-leaf
// reply form and the sweep's), `"planContext": true` where the plan's render is shown before the leaf (draft `1p`), and `"cachePoints": false`
// for `judge` alone, the same text with no cache points (draft `1pn`, the Slice 3 baseline); and `"model": "NovaMicroInRegion"`, Micro by
// its plain id in the lambda's own region rather than through the US cross-region profile (draft `1pr`, Slice 3's in-region condition). One draft configures
// both prompt nodes, the fan-out's `judge` and the sweep's `judgeAll`, so the two share the instruction word for word (DF-4). A draft that
// is the built-in wording leaves `wording` out, so its configuration is the built-in one.
//
import { existsSync, readFileSync } from 'fs'
import { resolve } from 'path'
import { canonicalJson, type NodeId } from '../../../llm/graph'
import { durabilityLeafNode, durabilitySweepNode } from './template'
import { DEFAULT_DURABILITY_WORDING, isDurabilityWording } from './wording'

/** The drafts folder, relative to lambda/ephemera, where the CLIs run. */
export const DURABILITY_DRAFTS = '../../taskPlanning/lambda/ephemera/dataSource/actions/oracleLoopDrafts/durability'

/** The study's prompt nodes, each with its built-in configuration. */
const DRAFTED: Readonly<Record<NodeId, Record<string, unknown>>> = { judge: durabilityLeafNode.config, judgeAll: durabilitySweepNode.config }

export const durabilityDraftConfig = (
    node: NodeId, draft: string, current: unknown, dir: string = DURABILITY_DRAFTS,
): { config: Record<string, unknown> } | { problems: string[] } => {
    const builtIn = DRAFTED[node]
    if (builtIn === undefined) {
        return { problems: [`${node} takes no draft: the study's drafts are for ${Object.keys(DRAFTED).join(' and ')}`] }
    }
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
    const { planContext, cachePoints, model, ...wording } = (typeof parsed === 'object' && parsed !== null && !Array.isArray(parsed) ? parsed : {}) as Record<string, unknown>
    if (planContext !== undefined && planContext !== true) {
        return { problems: [`${file} has planContext ${JSON.stringify(planContext)}: true, or left out`] }
    }
    if (cachePoints !== undefined && (cachePoints !== false || node !== 'judge')) {
        return { problems: [`${file} has cachePoints ${JSON.stringify(cachePoints)}: false, for judge only (the sweep has none), or left out`] }
    }
    if (model !== undefined && model !== 'NovaMicroInRegion') {
        return { problems: [`${file} has model ${JSON.stringify(model)}: "NovaMicroInRegion" (Micro in the lambda's own region), or left out`] }
    }
    if (!isDurabilityWording(wording)) {
        return { problems: [`${file} is not a whole wording: instruction, leafReply and sweepReply, each a string, and planContext, optional, and nothing else`] }
    }
    const base = (typeof current === 'object' && current !== null ? current : builtIn) as Record<string, unknown>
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
