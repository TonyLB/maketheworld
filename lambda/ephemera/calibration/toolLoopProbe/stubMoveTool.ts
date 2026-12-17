//
// The tool-loop probe's stub `move` tool: it checks both handles against the scene's handle table, and answers with a fixed sentence. It
// moves nothing and renders nothing after, since the probe asks only whether Micro can use tools at all (the tool-loop plan's Slice 2).
// The real handler, the dry run with the scene after the moves, replaces it later without touching the loop. It has no state.
//
import type { LoopTool, ToolSpec } from '../../llm/toolLoop'

/** One move a case refuses, with the reason given back: `to` absent refuses every move of `thing`. Handles bare, without brackets. */
export type StubRefusal = { thing: string; to?: string; reason: string }

export const MOVE_TOOL_NAME = 'move'

export const moveToolSpec: ToolSpec = {
    name: MOVE_TOOL_NAME,
    description: 'Moves one thing in the scene onto or into another thing. What is on or in the moved thing goes with it. Returns a sentence saying the move was made, or an error saying why it was not.',
    inputSchema: {
        type: 'object',
        properties: {
            thing: { type: 'string', description: 'The handle of the thing to move, as the scene names it, such as [cup1].' },
            to: { type: 'string', description: 'The handle of the thing it goes onto or into.' },
        },
        required: ['thing', 'to'],
    },
}

/** A handle as a call gives it, with or without its brackets, as the table holds it. */
export const bareHandle = (given: string): string => given.trim().replace(/^\[(.*)\]$/, '$1').trim()

/** The stub tool over a scene's handles (bare), refusing the case's refusals. */
export const stubMoveTool = (handles: readonly string[], refusals: readonly StubRefusal[] = []): LoopTool => ({
    spec: moveToolSpec,
    handle: (_state, { thing, to }) => {
        if (typeof thing !== 'string' || typeof to !== 'string') {
            return { error: 'thing and to must each be a handle, given as a string.' }
        }
        const [movedHandle, toHandle] = [bareHandle(thing), bareHandle(to)]
        const absent = [movedHandle, toHandle].find((handle) => !handles.includes(handle))
        if (absent !== undefined) {
            return { error: `There is no [${absent}] in the scene.` }
        }
        if (movedHandle === toHandle) {
            return { error: `[${movedHandle}] cannot be moved onto or into itself.` }
        }
        const refusal = refusals.find((refused) => refused.thing === movedHandle && (refused.to === undefined || refused.to === toHandle))
        return refusal === undefined ? { text: `[${movedHandle}] is now on [${toHandle}].` } : { error: refusal.reason }
    },
})
