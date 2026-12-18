//
// A refused move, worded for the model: the dry run gives a reason code (the planner's error code, the dry run's own check, or the kernel's
// reason code), and the model is told why in the scene's terms. Each sentence names the things by handle, the actor "you" and the room "the
// floor", as the `move` tool's own fields do. A code not in the table gets a plain sentence that names it.
//

/** The move as the model named it: what moved, where it was, and where it was to go. */
export type RefusedMoveNames = { thing: string; from: string; to: string }

/** Every code a move can meet: the planner's (`planObjectMoveTransfer`), the dry run's (`dryRunProposedMoves`), the kernel's departure (`applyDeparture`). */
export const REFUSAL_WORDING: Record<string, (names: RefusedMoveNames) => string> = {
    alreadyOnDestination: ({ thing, to }) => `${thing} is already directly on or in ${to}.`,
    containmentCycle: ({ thing, to }) => `${thing} cannot go onto or into ${to}, because ${to} is ${thing} itself or is on or in it.`,
    destinationBindingMissing: ({ to }) => `Nothing can be put on or in ${to}.`,
    moverBindingAmbiguous: ({ thing }) => `${thing} is in more than one place, so the move cannot tell which place to take it from.`,
    moverBindingMissing: ({ thing, from }) => `${thing} is not on or in ${from}, so it cannot be moved from there.`,
    moverNotOnFromHost: ({ thing, from }) => `${thing} is not on or in ${from}, so it cannot be moved from there.`,
    securedToBlocksMove: ({ thing }) => `${thing} cannot be moved: it, or something on or in it, is fastened to something that would stay behind.`,
    unresolvedDissolveEdge: ({ thing }) => `${thing} cannot be moved: it, or something on or in it, is connected to something that would stay behind, and these tools cannot undo that connection.`,
}

/** The refusal's sentence for the model. */
export const refusalText = (reason: string, names: RefusedMoveNames): string => (
    REFUSAL_WORDING[reason]?.(names) ?? `The move of ${names.thing} to ${names.to} was refused (${reason}).`
)
