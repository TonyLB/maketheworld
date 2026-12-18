//
// The `persist1` replay: the moves the `tryToPersist` study's mark kept (TP-1, TP-6, TP-7, TP-10, TP-11) and TP-4's refused move (the glued
// teapot), as `move` calls in the scene's handles. Replayed through `moveTool` from a starting state, they give the tools' replies, which the
// characterization test pins on the fixture world and the stored-world test compares against.
//
// Beside them, the readings the mark recorded for its acts and two of its refusals (`entries.json` in
// `calibration/graphRun/tryToPersist/records/archive/20261218T160047Z-persist1/`), which the lowering tests lower.
//
import type { ToolStep } from '../../../llm/toolLoop'
import { moveTool, type PersistToolsState } from './persistTools'
import type { PersistReading } from './tryToPersistNode'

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

/** `persist1`'s recorded readings (`calibration/graphRun/tryToPersist/records/archive/20261218T160047Z-persist1/entries.json`). */
export const PERSIST1_ACTS: { id: string; fixture: string; reading: PersistReading & { kind: 'act' } }[] = [
    {
        id: 'TP-1',
        fixture: 'teaTable',
        reading: { kind: 'act', moves: [{ moved: 'OBJECT#Cup', from: 'OBJECT#Saucer', to: 'OBJECT#Table', hostingKind: 'On' }], narration: 'Robin moved the cup from the saucer to the table.' },
    },
    {
        id: 'TP-6',
        fixture: 'teaTable',
        reading: {
            kind: 'act',
            moves: [
                { moved: 'OBJECT#Saucer', from: 'OBJECT#Table', to: 'CHARACTER#Actor' },
                { moved: 'OBJECT#Cup', from: 'OBJECT#Saucer', to: 'CHARACTER#Actor' },
            ],
            narration: 'Robin picked up the cup.',
        },
    },
    {
        id: 'TP-7',
        fixture: 'teaTable',
        reading: { kind: 'act', moves: [{ moved: 'OBJECT#Cup', from: 'OBJECT#Saucer', to: 'ROOM#Parlour' }], narration: 'Robin put the cup on the floor.' },
    },
    {
        id: 'TP-10',
        fixture: 'teaTableHammerHeld',
        reading: { kind: 'act', moves: [{ moved: 'OBJECT#Hammer', from: 'CHARACTER#Actor', to: 'OBJECT#Table', hostingKind: 'On' }], narration: 'Robin places the hammer on the table.' },
    },
    {
        id: 'TP-11',
        fixture: 'teaTableHammerHeld',
        reading: { kind: 'act', moves: [{ moved: 'OBJECT#Hammer', from: 'CHARACTER#Actor', to: 'ROOM#Parlour' }], narration: 'Robin dropped the hammer on the floor.' },
    },
]

/** `persist1`'s two recorded `cannotRecord` readings the lowering tests read: "already so" (TP-3) and the glued teapot (TP-4). */
export const PERSIST1_CANNOT_RECORD: { id: string; reading: PersistReading & { kind: 'cannotRecord' } }[] = [
    { id: 'TP-3', reading: { kind: 'cannotRecord', reason: 'The cup is already on the saucer.' } },
    { id: 'TP-4', reading: { kind: 'cannotRecord', reason: 'The teapot is glued to the table and cannot be moved independently.' } },
]
