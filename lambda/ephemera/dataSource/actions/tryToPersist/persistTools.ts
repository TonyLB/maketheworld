//
// The persist tools (AGENT.md beside this file): the command language a tool-loop node uses to carry out a player's command. `move` tries a move in the command sandbox
// (`dryRunProposedMoves`) and answers with the whole scene after it; `finish` ends the command with one narration line; `cannotRecord` ends it
// with nothing changed. Each handler is a pure step over the state (`runToolLoop`, `llm/toolLoop.ts`), which is plain data: the world the
// scene is folded from, the starting handle table, the moves accepted so far, and how the command ended. No handler holds a graph between
// calls: each one dry-runs the accepted moves again, reading only the shards they reach.
//
// The moves are what the command produces. The dry run says what they are expected to do; applying them is the caller's, later, as a graph
// mutation. A `cannotRecord` drops whatever moves were accepted: an act is passed on whole or not at all.
//
import { isEphemeraObjectId } from '@tonylb/mtw-interfaces/ts/baseClasses'
import type { EphemeraHostingKind } from '@tonylb/mtw-interfaces/ts/ephemeraMeta'
import type { EphemeraMembershipHostId } from '@tonylb/mtw-interfaces/ts/ephemeraPositionAdjacency'

import { renamedTool, shownName, type LoopTool, type ToolSpec, type ToolStep } from '../../../llm/toolLoop'
import type { SceneHandleTable } from '../../positions/ludicCache/sceneModel'
import { parentHostsOf } from '../../positions/ludicGraph/presenceParent'
import type { ProposedMove } from '../../positions/manipulation/proposedMoves'
import { dryRunInWorld, graphInWorld, type PersistWorld } from './persistWorld'
import { DEFAULT_PERSIST_WORDING, type PersistWording } from './persistWording'
import { refusalText } from './refusalWording'
import { explicitSceneText, sceneAfter } from './sceneAfter'

/** How a command ended: with its one narration line, or with the reason it could not be recorded. */
export type PersistEnd = { narration: string } | { cannotRecord: string }

/** The tools' state. Plain data, so a render hash can cover it. */
export type PersistToolsState = {
    /** Where the scene and the dry run read from: a world carrying its graphs, or one read from storage (persistWorld.ts). */
    world: PersistWorld
    /** The starting scene's handles, which every scene after keeps. */
    handles: SceneHandleTable
    /** The moves accepted so far, in order. */
    moves: ProposedMove[]
    end?: PersistEnd
}

export const MOVE_TOOL = 'move'
export const FINISH_TOOL = 'finish'
export const CANNOT_RECORD_TOOL = 'cannotRecord'

/** The words `to` takes for the actor and the room, compared in lower case. */
export const ACTOR_WORDS = ['you']
export const FLOOR_WORDS = ['the floor', 'floor']

/** `move`'s spec under a wording. */
export const moveSpecOf = ({ move }: PersistWording): ToolSpec => ({
    name: MOVE_TOOL,
    description: move.description,
    inputSchema: {
        type: 'object',
        properties: {
            thing: { type: 'string', description: move.thing },
            to: { type: 'string', description: move.to },
            how: { type: 'string', enum: ['on', 'in'], description: move.how },
        },
        required: ['thing', 'to'],
    },
})

/** `finish`'s spec under a wording. */
export const finishSpecOf = ({ finish }: PersistWording): ToolSpec => ({
    name: FINISH_TOOL,
    description: finish.description,
    inputSchema: {
        type: 'object',
        properties: { narration: { type: 'string', description: finish.narration } },
        required: ['narration'],
    },
})

/** `cannotRecord`'s spec under a wording. */
export const cannotRecordSpecOf = ({ cannotRecord }: PersistWording): ToolSpec => ({
    name: CANNOT_RECORD_TOOL,
    description: cannotRecord.description,
    inputSchema: {
        type: 'object',
        properties: { reason: { type: 'string', description: cannotRecord.reason } },
        required: ['reason'],
    },
})

/** A handle as a call gives it, with or without its brackets, as the table holds it. */
export const bareHandle = (given: string): string => given.trim().replace(/^\[(.*)\]$/, '$1').trim()

const ENDED = 'The command has already ended; no more tools can be called.'

/** A place named for the model: a thing by its handle, the actor "you", the room "the floor". The study grades by it too. */
export const placeName = (state: Pick<PersistToolsState, 'world' | 'handles'>, id: string): string => {
    if (id === state.world.actorId) {
        return 'you'
    }
    if (id === state.world.roomId) {
        return 'the floor'
    }
    const entry = state.handles.find((candidate) => candidate.id === id)
    return entry === undefined ? id : `[${entry.handle}]`
}

/** The id a handle names, or the reason it names none. Exported for a study's tools to wrap (calibration's `studyNode.ts`). */
export const thingOf = (state: PersistToolsState, given: string): EphemeraMembershipHostId | { error: string } => {
    const handle = bareHandle(given)
    const entry = state.handles.find((candidate) => candidate.handle === handle)
    return entry === undefined ? { error: `There is no [${handle}] in the scene.` } : entry.id as EphemeraMembershipHostId
}

/** The place `to` names: you, the floor, or a thing's handle. Exported for a study's tools to wrap. */
export const destinationOf = (state: PersistToolsState, given: string): EphemeraMembershipHostId | { error: string } => {
    const word = given.trim().toLowerCase()
    if (ACTOR_WORDS.includes(word)) {
        return state.world.actorId
    }
    if (FLOOR_WORDS.includes(word)) {
        return state.world.roomId
    }
    return thingOf(state, given)
}

export const HOW: Record<string, EphemeraHostingKind> = { on: 'On', in: 'In' }

/** Where the thing is now, as the accepted moves left the graphs, and the kind it holds there; or the reason it can't be said. Exported for a study's tools to wrap. */
export const currentPlaceOf = async (
    state: PersistToolsState,
    moved: EphemeraMembershipHostId
): Promise<{ host: EphemeraMembershipHostId; kind?: EphemeraHostingKind } | { error: string }> => {
    const sofar = await dryRunInWorld(state.world, state.moves)
    if (sofar.verdict !== 'legal') {
        throw new Error(`persistTools: the accepted moves no longer dry-run (${sofar.reason})`)
    }
    const hosts = [...new Set((await graphInWorld(state.world, sofar.graphs, moved)).presenceNodes.flatMap(parentHostsOf))].filter((host) => host !== moved)
    if (hosts.length === 0) {
        return { error: `${placeName(state, moved)} is not on or in anything it can be moved from.` }
    }
    if (hosts.length > 1) {
        return { error: `${placeName(state, moved)} is in more than one place.` }
    }
    const kind = (await graphInWorld(state.world, sofar.graphs, hosts[0])).hostingKindOf(moved)
    return { host: hosts[0], ...(kind !== undefined ? { kind } : {}) }
}

export const isError = <T>(value: T | { error: string }): value is { error: string } => typeof value === 'object' && value !== null && 'error' in value

/** An argument's name as the model is shown it (`PersistWording`'s `names`), for the messages that name it. */
export type ArgumentName = (code: string) => string

/**
 * A `move` the world refused, as against one the call got wrong: the record's refusal (the dry run's reason), a thing that isn't a
 * movable thing, or one the record has in no single place. A study's tools read the tag (calibration's prompt machine, the promptMachine
 * plan's MA-1: only a refusal opens `cannotMeet`); `moveHandler` drops it, so the loop's answers are untouched.
 */
export type MoveRefusal = { error: string; refused: true }

/** `move`'s step with its refusals tagged (`MoveRefusal`); every other error is the call's. Exported for a study's tools. */
export const moveAttempt = (arg: ArgumentName) => async (state: PersistToolsState, { thing, to, how }: Record<string, unknown>): Promise<ToolStep<PersistToolsState> | MoveRefusal> => {
    if (state.end !== undefined) {
        return { error: ENDED }
    }
    if (typeof thing !== 'string' || typeof to !== 'string') {
        return { error: `${arg('thing')} and ${arg('to')} must each be given as a string.` }
    }
    if (how !== undefined && (typeof how !== 'string' || !(how.trim().toLowerCase() in HOW))) {
        return { error: `${arg('how')} must be on or in, or left out.` }
    }
    const moved = thingOf(state, thing)
    if (isError(moved)) {
        return moved
    }
    if (!isEphemeraObjectId(moved)) {
        return { error: `${placeName(state, moved)} is not a thing that can be moved.`, refused: true }
    }
    const destination = destinationOf(state, to)
    if (isError(destination)) {
        return destination
    }
    const place = await currentPlaceOf(state, moved)
    if (isError(place)) {
        return { error: place.error, refused: true }
    }
    const from = place.host
    const hostingKind = typeof how === 'string' ? HOW[how.trim().toLowerCase()] : undefined
    const names = { thing: placeName(state, moved), from: placeName(state, from), to: placeName(state, destination) }
    // A thing moved to another thing with no kind would arrive in it (the planner's default), so the model always says which.
    if (hostingKind === undefined && destination !== state.world.actorId && destination !== state.world.roomId) {
        return { error: `Say whether ${names.thing} goes on or in ${names.to}, with ${arg('how')}.` }
    }
    // The planner refuses a move to where the mover already is only for a view, so a whole thing's is refused here: the same host,
    // and no other kind asked for.
    if (from === destination && (hostingKind === undefined || hostingKind === place.kind)) {
        return { error: refusalText('alreadyOnDestination', names) }
    }
    const move: ProposedMove = { moved, from, to: destination, ...(hostingKind !== undefined ? { hostingKind } : {}) }
    const after = await sceneAfter(state.world, [...state.moves, move], state.handles)
    if (after.verdict === 'refused') {
        return { error: refusalText(after.reason, names), refused: true }
    }
    const preposition = hostingKind === 'In' ? 'into' : hostingKind === 'On' ? 'onto' : 'to'
    return {
        text: [`Moved: ${names.thing} from ${names.from} ${preposition} ${names.to}.`, 'The scene now:', explicitSceneText(after.scene)].join('\n\n'),
        state: { ...state, moves: [...state.moves, move] },
    }
}

/** `move`'s handler, its messages naming arguments as shown. Exported for a study's tools to wrap (calibration's `studyNode.ts`), not to fork. */
export const moveHandler = (arg: ArgumentName): LoopTool<PersistToolsState>['handle'] => async (state, input): Promise<ToolStep<PersistToolsState>> => {
    const step = await moveAttempt(arg)(state, input)
    return 'refused' in step ? { error: step.error } : step
}

/** A bracketed handle in a narration line, such as `[cup1]`. */
const HANDLE_IN_TEXT = /\[[^\]\s]+\]/

const finishHandler = (arg: ArgumentName): LoopTool<PersistToolsState>['handle'] => (state, { narration }) => {
    if (state.end !== undefined) {
        return { error: ENDED }
    }
    if (typeof narration !== 'string' || narration.trim().length === 0) {
        return { error: `${arg('narration')} must be one sentence, given as a string.` }
    }
    const handle = HANDLE_IN_TEXT.exec(narration)
    if (handle !== null) {
        return { error: `The narration names ${handle[0]} by its handle. Name people and things by their names, not their handles.` }
    }
    return { text: 'Recorded.', state: { ...state, end: { narration: narration.trim() } } }
}

const cannotRecordHandler = (arg: ArgumentName): LoopTool<PersistToolsState>['handle'] => (state, { reason }) => {
    if (state.end !== undefined) {
        return { error: ENDED }
    }
    if (typeof reason !== 'string' || reason.trim().length === 0) {
        return { error: `${arg('reason')} must be given as a string.` }
    }
    return { text: 'Recorded: nothing will change.', state: { ...state, end: { cannotRecord: reason.trim() } } }
}

/**
 * The tools under a wording, in the order the model is told of them. Only their words differ by wording: the descriptions, the names the
 * model sees for the arguments (`renamedTool`), and the messages that name them. The handlers' work is the same.
 */
export const persistToolsFor = (wording: PersistWording): LoopTool<PersistToolsState>[] => {
    const tool = (spec: ToolSpec, handler: (arg: ArgumentName) => LoopTool<PersistToolsState>['handle'], names: Record<string, string> = {}) =>
        renamedTool({ spec, handle: handler(shownName(names)) }, names)
    return [
        tool(moveSpecOf(wording), moveHandler, wording.move.names),
        tool(finishSpecOf(wording), finishHandler, wording.finish.names),
        tool(cannotRecordSpecOf(wording), cannotRecordHandler, wording.cannotRecord.names),
    ]
}

/** The tools under the built-in wording, which production runs. */
export const persistTools: LoopTool<PersistToolsState>[] = persistToolsFor(DEFAULT_PERSIST_WORDING)
export const [moveTool, finishTool, cannotRecordTool] = persistTools
