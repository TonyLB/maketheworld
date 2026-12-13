//
// Triage's drafts as node configurations (calibration/graphHarness/AGENT.md, "Arms: drafts, merge and prune"). A draft is its files in the
// oracleLoop drafts folder: `<draft>.ask.txt`, the instructions, and for the per-brace and suitability calls `<draft>.texts.json`, the texts
// the piece teaches its tags with. The import (graphImport.ts) reads the same files and checks each against the hash its batch recorded; a
// new draft has no batch, so here they are read as they are, byte for byte.
//
import { existsSync, readFileSync } from 'fs'
import { resolve } from 'path'
import type { NodeId } from '../../../llm/graph'

/** The drafts folder, relative to lambda/ephemera, where the CLIs run. */
export const TRIAGE_DRAFTS = '../../taskPlanning/lambda/ephemera/dataSource/actions/oracleLoopDrafts/triage'

export const draftInstructions = (dir: string, draft: string): string => readFileSync(resolve(dir, `${draft}.ask.txt`), 'utf8')

export const draftTexts = <T>(dir: string, draft: string): T => JSON.parse(readFileSync(resolve(dir, `${draft}.texts.json`), 'utf8')) as T

/** The prompt nodes of triage's templates, and the field each one's draft texts go to, where it takes them. */
const PROMPT_NODES: Readonly<Record<NodeId, 'braceTexts' | 'texts' | undefined>> = {
    parse: undefined, branch: undefined, reach: undefined, grounding: undefined, match: 'braceTexts', groundingOnParse: 'braceTexts', suitability: 'texts',
}

/**
 * A node's configuration with a draft's files in it: the arm's current base for the node (model, temperature, its cap, and the node's own
 * options), with its instructions, and its texts where it takes them, replaced by the draft's; instructions that differ from the base's
 * only by trailing whitespace keep the base's. Refused for a node with no instructions (a code node), a node the arm has no base for yet
 * (import or write one first), or a draft whose files are missing.
 */
export const triageDraftConfig = (
    node: NodeId, draft: string, current: unknown, dir: string = TRIAGE_DRAFTS,
): { config: Record<string, unknown> } | { problems: string[] } => {
    if (!(node in PROMPT_NODES)) {
        return { problems: [`${node} takes no draft: triage's drafts are for ${Object.keys(PROMPT_NODES).join(', ')}`] }
    }
    if (typeof current !== 'object' || current === null) {
        return { problems: [`the arm has no base configuration for ${node} to start from: import the arm, or write its config first`] }
    }
    const textsField = PROMPT_NODES[node]
    const files = [`${draft}.ask.txt`, ...(textsField === undefined ? [] : [`${draft}.texts.json`])]
    const missing = files.filter((file) => !existsSync(resolve(dir, file)))
    if (missing.length > 0) {
        return { problems: missing.map((file) => `${file} is not in ${dir}`) }
    }
    // Some batches sent a draft without its final newline (B17d's, R6's), so the base the import wrote holds the trimmed text. A draft
    // that differs from the base only there keeps the base's bytes: a newline is not a new prompt, and would cost every slot a call.
    const text = draftInstructions(dir, draft)
    const was = (current as { instructions?: unknown }).instructions
    const instructions = typeof was === 'string' && was.trimEnd() === text.trimEnd() ? was : text
    return {
        config: {
            ...(current as Record<string, unknown>),
            instructions,
            ...(textsField === undefined ? {} : { [textsField]: draftTexts<unknown>(dir, draft) }),
        },
    }
}
