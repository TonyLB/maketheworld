//
// The `persist1` replay: the moves the `tryToPersist` study's mark kept (TP-1, TP-6, TP-7, TP-10, TP-11) and TP-4's refused move (the glued
// teapot), as `move` calls in the scene's handles. Replayed through `moveTool` from a starting state, they give the tools' replies, which the
// characterization test pins on the fixture world and the stored-world test compares against.
//
import type { ToolStep } from '../../../llm/toolLoop'
import { moveTool, type PersistToolsState } from './persistTools'

export type Persist1ReplayCase = { id: string; fixture: string; calls: Record<string, unknown>[] }

export const PERSIST1_REPLAY: Persist1ReplayCase[] = [
    { id: 'TP-1', fixture: 'teaTable', calls: [{ thing: 'cup1', to: 'table1', how: 'on' }] },
    { id: 'TP-4', fixture: 'teaTable', calls: [{ thing: 'teapot1', to: 'the floor' }] },
    { id: 'TP-6', fixture: 'teaTable', calls: [{ thing: 'saucer1', to: 'you' }, { thing: 'cup1', to: 'you' }] },
    { id: 'TP-7', fixture: 'teaTable', calls: [{ thing: 'cup1', to: 'the floor' }] },
    { id: 'TP-10', fixture: 'teaTableHammerHeld', calls: [{ thing: 'hammer1', to: 'table1', how: 'on' }] },
    { id: 'TP-11', fixture: 'teaTableHammerHeld', calls: [{ thing: 'hammer1', to: 'the floor' }] },
]

/** Each call's reply in order (its text, or its error), and the moves the case ends with. */
export const replayCase = async (start: PersistToolsState, { calls }: Persist1ReplayCase): Promise<{ replies: string[]; moves: PersistToolsState['moves'] }> => {
    let state = start
    const replies: string[] = []
    for (const call of calls) {
        const step: ToolStep<PersistToolsState> = await moveTool.handle(state, call)
        if ('error' in step) {
            replies.push(`error: ${step.error}`)
        } else {
            replies.push('text' in step ? step.text : JSON.stringify(step.json))
            state = step.state
        }
    }
    return { replies, moves: state.moves }
}
