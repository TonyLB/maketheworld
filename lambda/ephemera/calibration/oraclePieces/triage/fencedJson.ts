//
// A suitability reply given as free reasoning, then a fenced JSON object of verdicts (focusedGrounding Slice 4, arm C; the user,
// 2026-12-09: reasoning before the verdict, and the rule cell's describe-then-fenced-JSON, never tried over a list, worth trying). The
// object keyed by handle, each value the verdict, is mine: the least structure Micro has to get right. The reasoning before the fence is
// kept in the reply for reading by hand, never parsed.
//
// The house splitter (`splitMarkdownReasoningAndJson`) takes the last fenced block, for a model that drafts a block and writes the full one
// after it. Here the known run-on is a new `<example>` carrying its own fence, so the first fenced object is the reply's.
//
import type { SceneHandle } from '../../../dataSource/positions/ludicCache/sceneModel'
import { findAllFenceBlocks } from '../../../llm/markdownCodeFences'
import type { Verdict } from '../../../dataSource/actions/triage/groundingLines'

const VERDICT_VALUE = /^(yes|maybe|no)$/i

/**
 * A fenced reply's verdicts: the first fenced block, tagged `json` or untagged, holding an object, each key a handle (brackets or none),
 * each value yes, maybe or no. The reason is left empty: the reasoning is the text before the fence, not given per thing. Problems, each
 * named: no fenced object, one that doesn't parse or isn't an object, no thing in it, a verdict other than yes, maybe or no, and several
 * handles in one key.
 */
export const readFencedVerdicts = (reply: string): Verdict[] | { problems: string[] } => {
    const block = findAllFenceBlocks(reply).find(({ lang, interior }) => (lang === '' || lang.toLowerCase() === 'json') && interior.trim().startsWith('{'))
    if (block === undefined) {
        return { problems: ['no fenced JSON object'] }
    }
    let value: unknown
    try {
        value = JSON.parse(block.interior)
    }
    catch (error) {
        return { problems: [`the fenced JSON doesn't parse: ${error instanceof Error ? error.message : String(error)}`] }
    }
    if (typeof value !== 'object' || value === null || Array.isArray(value)) {
        return { problems: ['the fenced JSON is not an object of handles and verdicts'] }
    }
    const entries = Object.entries(value).map(([key, verdict]) => ({ handle: key.replace(/[[\]]/g, '').trim(), verdict }))
    const problems = [
        ...(entries.length === 0 ? ['no thing judged'] : []),
        ...entries.filter(({ verdict }) => typeof verdict !== 'string' || !VERDICT_VALUE.test(verdict.trim()))
            .map(({ handle, verdict }) => `[${handle}]'s verdict ${JSON.stringify(verdict)} is not yes, maybe or no`),
        ...entries.filter(({ handle }) => /[|,]/.test(handle)).map(({ handle }) => `[${handle}] gives several things one verdict; each thing takes its own`),
    ]
    if (problems.length > 0) {
        return { problems }
    }
    return entries.map(({ handle, verdict }) => ({ handle: handle as SceneHandle, verdict: (verdict as string).trim().toLowerCase() as Verdict['verdict'], reason: '' }))
}
