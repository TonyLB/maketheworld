//
// A suitability reply given as tagged items (focusedGrounding Slice 4, arm B). The fields are the user's (2026-12-09: `<item>`, then
// `<reasoning>`, then `<verdict>`, the reasoning before the verdict); the `<thing>` wrapper around each item's fields is mine, so a missed
// field can't shift the ones after it onto the next thing. The reply sits between `<reply>` and `</reply>`, as arm A's does, and is read
// from its start where it leaves out `<reply>`. The tags are the only delimiters read: the reasoning is kept whole, never parsed.
//
// The handle's tag is `<item>` (arm B) or `<candidate>` (arm B's candidate variant; the user, 2026-12-09: `<candidate>` and "candidate"
// language may do better than `<item>` and "thing", after arm B's place calls put the moved thing's word in `<item>`).
//
import type { SceneHandle } from '../../../dataSource/positions/ludicCache/sceneModel'
import type { Verdict } from '../../../dataSource/actions/triage/groundingLines'
import { replyText } from './reasonFirst'

/** A thing's opening tag, with or without attributes; its block ends at `</thing>`, or at the next `<thing>` or the end where none closes it. */
const THING = /<thing\b[^>]*>([\s\S]*?)(?:<\/thing>|(?=<thing\b)|$)/gi

/** The tag a thing's handle is given in. */
export type HandleTag = 'item' | 'candidate'

/** A field's text: from its tag to its closing tag, or to the next field's tag or the block's end where none closes it. */
const fieldOf = (block: string, name: string, handleTag: HandleTag): string | undefined => {
    const field = new RegExp(`<${name}>([\\s\\S]*?)(?=</${name}>|<(?:${handleTag}|reasoning|verdict)>|$)`, 'i').exec(block)
    return field === null ? undefined : field[1].replace(/\s+/g, ' ').trim()
}

const VERDICT_VALUE = /^(?:\*\*)?(yes|maybe|no)\b/i

type Block = { text: string; start: number; end: number }

/**
 * The `<thing>` blocks the reply's items are made of, in order: text before the first is read past, and the items end at the first text
 * between two blocks (a run-on, where no `</reply>` bounds the reply, adds nothing).
 */
const blocksOf = (text: string): Block[] => [...text.matchAll(THING)]
    .map((match): Block => ({ text: match[1], start: match.index ?? 0, end: (match.index ?? 0) + match[0].length }))
    .reduce<{ blocks: Block[]; done: boolean }>(({ blocks, done }, block) => {
        const last = blocks[blocks.length - 1]
        if (done || (last !== undefined && text.slice(last.end, block.start).trim() !== '')) {
            return { blocks, done: true }
        }
        return { blocks: [...blocks, block], done }
    }, { blocks: [], done: false }).blocks

type Item = { handle?: string; reasoning: string; verdict?: string; text: string }

/**
 * A tagged reply's verdicts: each `<thing>` between `<reply>` and `</reply>` (from the start with no `<reply>`, to the end with no
 * `</reply>`), its `<item>` (or `<candidate>`) the handle (brackets or none), its `<reasoning>` the reason, its `<verdict>` yes, maybe or no. Problems, each
 * named: no thing, a thing with no `<item>`, a thing with no `<verdict>` or with no yes, maybe or no in it, a thing judged twice, and several
 * handles in one item.
 */
export const readThingTags = (reply: string, handleTag: HandleTag = 'item'): Verdict[] | { problems: string[] } => {
    const items: Item[] = blocksOf(replyText(reply)).map(({ text }) => ({
        handle: fieldOf(text, handleTag, handleTag)?.replace(/[[\]"]/g, '').trim() || undefined,
        reasoning: fieldOf(text, 'reasoning', handleTag) ?? '',
        verdict: fieldOf(text, 'verdict', handleTag),
        text: text.replace(/\s+/g, ' ').trim(),
    }))
    const handles = items.flatMap(({ handle }) => (handle === undefined ? [] : [handle]))
    const problems = [
        ...(items.length === 0 ? ['no thing judged'] : []),
        ...items.flatMap(({ handle, verdict, text }) => [
            ...(handle === undefined ? [`a <thing> with no <${handleTag}>: ${text.slice(0, 80)}`] : []),
            ...(handle !== undefined && verdict === undefined ? [`[${handle}] has no <verdict>`] : []),
            ...(handle !== undefined && verdict !== undefined && !VERDICT_VALUE.test(verdict) ? [`[${handle}]'s <verdict> gives no yes, maybe or no`] : []),
        ]),
        ...[...new Set(handles.filter((handle, index) => handles.indexOf(handle) !== index))].map((handle) => `[${handle}] is judged twice`),
        ...handles.filter((handle) => /[|,]/.test(handle)).map((handle) => `[${handle}] gives several things one verdict; each thing takes its own`),
    ]
    if (problems.length > 0) {
        return { problems }
    }
    return items.map(({ handle, reasoning, verdict }) => ({
        handle: handle as SceneHandle,
        verdict: VERDICT_VALUE.exec(verdict!)![1].toLowerCase() as Verdict['verdict'],
        reason: reasoning,
    }))
}
