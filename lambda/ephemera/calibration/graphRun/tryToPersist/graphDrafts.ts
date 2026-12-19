//
// The try-to-persist study's drafts as node configurations (calibration/graphHarness/AGENT.md, "Arms: drafts, merge and prune"). A draft is
// one file in the oracleLoop drafts folder, `<draft>.wording.json`: the executor's whole wording (`PersistWording`, its instruction and its
// tools' descriptions), which the node's configuration carries as `wording`.
//
import { existsSync, readFileSync } from 'fs'
import { resolve } from 'path'
import { DEFAULT_PERSIST_WORDING, isPersistWording } from '../../../dataSource/actions/tryToPersist/persistWording'
import { tryToPersistNode } from '../../../dataSource/actions/tryToPersist/tryToPersistNode'
import { canonicalJson, type NodeId } from '../../../llm/graph'

/** The drafts folder, relative to lambda/ephemera, where the CLIs run. */
export const TRY_TO_PERSIST_DRAFTS = '../../taskPlanning/lambda/ephemera/dataSource/actions/oracleLoopDrafts/tryToPersist'

/** The study's one prompt node. */
const DRAFTED_NODE = 'attempt'

/**
 * The node's configuration with a draft's wording in it: the arm's current base for the node, or the node's built-in configuration where
 * the arm has none (a draft's model settings are the node's until a base says otherwise), with `wording` replaced by the draft's. A draft
 * that is the built-in wording leaves `wording` out, so the configuration is the built-in one and its entries stay usable. Refused for any
 * other node, and for a draft file that is missing or isn't a whole wording.
 */
export const tryToPersistDraftConfig = (
    node: NodeId, draft: string, current: unknown, dir: string = TRY_TO_PERSIST_DRAFTS,
): { config: Record<string, unknown> } | { problems: string[] } => {
    if (node !== DRAFTED_NODE) {
        return { problems: [`${node} takes no draft: the study's drafts are for ${DRAFTED_NODE}`] }
    }
    const file = resolve(dir, `${draft}.wording.json`)
    if (!existsSync(file)) {
        return { problems: [`${draft}.wording.json is not in ${dir}`] }
    }
    let wording: unknown
    try {
        wording = JSON.parse(readFileSync(file, 'utf8'))
    } catch (error) {
        return { problems: [`${draft}.wording.json is not JSON: ${error instanceof Error ? error.message : String(error)}`] }
    }
    if (!isPersistWording(wording)) {
        return { problems: [`${draft}.wording.json is not a whole wording: instruction, and move's, finish's and cannotRecord's descriptions, each a string, and any names a map of the tool's inputs to strings`] }
    }
    const base = (typeof current === 'object' && current !== null ? current : tryToPersistNode.config) as Record<string, unknown>
    const { wording: _was, ...settings } = base
    return { config: canonicalJson(wording) === canonicalJson(DEFAULT_PERSIST_WORDING) ? settings : { ...settings, wording } }
}
