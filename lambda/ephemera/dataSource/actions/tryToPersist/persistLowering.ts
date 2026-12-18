//
// Lowering: what the try-to-persist node's command came to, turned into what the shared stage takes. An act
// becomes a `CommandAttempt` of kind `persist`, one `transferMembership` per thing moved and one narration unit over them all, for
// `commitAttempt` to ground against live state, plan again, dry-run and commit. Nothing here makes kernel steps: those are made and
// committed only inside positions' commit, behind the attempt. What can't be committed is a line of information for the player, and a
// loop that never ended is not understood.
//
// The moves are already ids (the tools resolved the scene's handles at each call). The scene turns them back into the referents commit
// takes: a thing as an object span keyed by its handle and named by the scene, since commit reads live hosts only for the spans an attempt
// lists (`CommandAttempt.referents()`, `readLiveHosts`).
//
import { CommandAttempt } from '../commandAttempt'
import { mintActionId, PositionAttemptAction } from '../commandAttempt/action'
import type { NarrationUnit } from '../commandAttempt/narrationUnit'
import {
    actingCharacterRef,
    currentHostRef,
    type Referent,
    type TransferMembershipChange,
} from '../enrich/objectManipulation/plan/planStep'
import type { ProposedMove } from '../../positions/manipulation/proposedMoves'
import type { PersistReading, PersistScene } from './tryToPersistNode'

/** What a reading lowers to: an attempt to commit, a line for the player, or a command not understood (the next rung's, or Abstain). */
export type PersistLowering = { attempt: CommandAttempt } | { info: string } | { abstain: string }

/** The player's line for an act with nothing to move: nothing to commit and nothing to narrate. */
export const NO_ACTION_INFO = 'There is no action to take.'

/**
 * Each thing's one move, from where its first move took it from to where its last left it, with its last kind, in the order of each
 * thing's first move. Commit checks every move's `from` against live hosts read once, with no carry-forward between moves, so a thing moved
 * twice would refuse the whole attempt. A thing that ends where it began is dropped, a change of kind on one host included: commit refuses
 * a move to the host the thing is on.
 */
export const netMoves = (moves: readonly ProposedMove[]): ProposedMove[] => {
    const net = new Map<string, ProposedMove>()
    for (const move of moves) {
        const first = net.get(move.moved)
        const { hostingKind } = move
        net.set(move.moved, { moved: move.moved, from: first?.from ?? move.from, to: move.to, ...(hostingKind !== undefined ? { hostingKind } : {}) })
    }
    return [...net.values()].filter(({ from, to }) => from !== to)
}

/** A thing as commit takes it: an object span keyed by its scene handle, grounded, and named by the scene (its handle where it has no name). */
const thingRef = (scene: PersistScene, id: string): Referent => {
    const handle = scene.handles.find((entry) => entry.id === id)?.handle
    if (handle === undefined) {
        throw new Error(`lowerPersistReading: ${id} has no handle in the scene`)
    }
    const name = scene.scene.things[handle]?.name ?? handle
    return { referentType: 'objectSpan', span: name, stableRefKey: handle, groundedId: id as ProposedMove['to'], shortName: name }
}

/** A place: the actor, the room the actor is in, or a thing. One rule for `from` and `to`, so a thing's `from` is the dry run's host. */
const placeRef = (scene: PersistScene, id: string): Referent => (
    id === scene.world.actorId
        ? actingCharacterRef
        : id === scene.world.roomId
            ? currentHostRef(actingCharacterRef)
            : thingRef(scene, id)
)

/**
 * A reading lowered. `act` with moves: a `persist` attempt, its actions the net moves and its one narration unit the line, to everyone who
 * can see the actor or a moved thing before the moves. `act` with none (or none left once netted): no action to take. `cannotRecord`: its
 * reason, as the model wrote it. `unfinished`: not understood.
 */
export const lowerPersistReading = (scene: PersistScene, reading: PersistReading, words: string): PersistLowering => {
    if (reading.kind === 'unfinished') {
        return { abstain: `persist unfinished: ${reading.stop}` }
    }
    if (reading.kind === 'cannotRecord') {
        return { info: reading.reason }
    }
    const moves = netMoves(reading.moves)
    if (moves.length === 0) {
        return { info: NO_ACTION_INFO }
    }
    const actions = moves.map((move) => {
        const change: TransferMembershipChange = {
            kind: 'change',
            primitive: 'transferMembership',
            object: thingRef(scene, move.moved),
            from: placeRef(scene, move.from),
            to: placeRef(scene, move.to),
            ...(move.hostingKind === 'On' || move.hostingKind === 'In' ? { containment: move.hostingKind } : {}),
        }
        return new PositionAttemptAction(mintActionId(), [], change)
    })
    const movedKeys = moves.map(({ moved }) => scene.handles.find((entry) => entry.id === moved)!.handle)
    const narrationUnit: NarrationUnit = {
        covers: actions.map(({ id }) => id),
        variants: [{ audience: { refs: ['actor', ...movedKeys], phase: 'before' }, parts: [{ text: reading.narration }] }],
    }
    return { attempt: CommandAttempt.create('persist', words, actions, [narrationUnit]) }
}
