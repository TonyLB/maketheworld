import type { EphemeraObjectId } from '@tonylb/mtw-interfaces/ts/baseClasses'
import type { EphemeraHostingKind } from '@tonylb/mtw-interfaces/ts/ephemeraMeta'
import type { EphemeraMembershipHostId } from '@tonylb/mtw-interfaces/ts/ephemeraPositionAdjacency'

import type { EphemeraLudicNodeTerminal } from '@tonylb/mtw-interfaces/ts/ephemeraMeta'

import type { EphemeraLudicGraph } from '../ludicGraph'
import { bindingHasParentOn, parentHostsOf } from '../ludicGraph/presenceParent'
import { applyStepSequenceCore } from './kernel/applyStepSequenceCore'
import { computeStepSequenceFootprint, createdHostsOf } from './kernel/computeStepSequenceFootprint'
import { isKernelMutationStep, type MutationKernelStep } from './kernel/kernelStep'
import { planObjectMoveTransfer } from './membership/planObjectMoveTransfer'

/** One move of a proposal: what `planObjectMoveTransfer` takes, whoever supplies it (a fixture now; a template or a proposer later). */
export type ProposedMove = {
    moved: EphemeraObjectId
    from: EphemeraMembershipHostId
    to: EphemeraMembershipHostId
    hostingKind?: EphemeraHostingKind
}

export type ProposedMovesOutcome =
    | { verdict: 'legal'; moves: readonly ProposedMove[]; graphs: ReadonlyMap<EphemeraMembershipHostId, EphemeraLudicGraph> }
    | { verdict: 'refused'; move: ProposedMove; reason: string }

/**
 * A proposal's dry run: each move planned against the graphs as the moves before it left them, then applied by the kernel. Reads and
 * writes nothing but the map it is given. A refusal is the planner's error code or the kernel's reason code, for this literal move and
 * not the request behind it: a `securedToBlocksMove` says these moves are out, and a planner might still find others.
 *
 * The check that the mover is on `from` is the dry run's own, as it is the caller's for the planner in `commitAttempt`: to the planner, a
 * mover with no binding under `from` is a first placement, and it would come out in two places.
 *
 * It derives no boundary-edge dissolves, which are the command attempt's own facilitating actions (`planObjectMoveTransfer`), so a mover
 * with an ordinary boundary edge comes back refused, as `unresolvedDissolveEdge` or the like.
 *
 * **Reading on demand.** Without `readGraph`, every host the planner or the kernel reaches must be in `graphs`, and a missing one is an
 * error. With it, `graphs` is only what is already held (the dry run's overlay, often empty): a host the planner asks for is read through
 * `readGraph` and kept for the moves after, and before a move's steps are applied, the hosts of their footprint not yet held are read too
 * (`computeStepSequenceFootprint`, the set commit locks). So the dry run reads the shards a move can reach --- the mover, `from`, `to`,
 * `to`'s presence ancestors, the cascade below the mover --- and no others. A `legal` outcome's `graphs` holds every graph read or changed.
 */
/**
 * The current host of a node end in the held graphs, for the footprint of a relational step: a graph other than its own that holds it as a
 * node, else the parent of its own graph's bindings. Undefined where neither is held, which the footprint reports as an error.
 */
const heldCurrentHost = (graphs: ReadonlyMap<EphemeraMembershipHostId, EphemeraLudicGraph>) => (id: EphemeraLudicNodeTerminal): EphemeraMembershipHostId | undefined => {
    for (const [hostId, graph] of graphs) {
        if (hostId !== id && graph.nodeIds.has(id)) {
            return hostId
        }
    }
    const own = graphs.get(id as EphemeraMembershipHostId)
    return own?.presenceNodes.flatMap(parentHostsOf).find((host) => host !== id)
}

/** The footprint hosts of `steps` that `held` lacks and no step creates, read into `held`. */
const readFootprint = async (
    steps: readonly MutationKernelStep[],
    held: Map<EphemeraMembershipHostId, EphemeraLudicGraph>,
    readGraph: (hostId: EphemeraMembershipHostId) => Promise<EphemeraLudicGraph>
): Promise<void> => {
    const created = createdHostsOf(steps)
    const missing = [...computeStepSequenceFootprint(steps, heldCurrentHost(held))].filter((hostId) => !held.has(hostId) && !created.has(hostId))
    const read = await Promise.all(missing.map(async (hostId) => [hostId, await readGraph(hostId)] as const))
    read.forEach(([hostId, graph]) => held.set(hostId, graph))
}

export const dryRunProposedMoves = async (
    moves: readonly ProposedMove[],
    graphs: ReadonlyMap<EphemeraMembershipHostId, EphemeraLudicGraph>,
    readGraph?: (hostId: EphemeraMembershipHostId) => Promise<EphemeraLudicGraph>
): Promise<ProposedMovesOutcome> => moves.reduce<Promise<ProposedMovesOutcome>>(async (previous, move) => {
    const sofar = await previous
    if (sofar.verdict !== 'legal') {
        return sofar
    }
    const held = new Map(sofar.graphs)
    const graphOf = async (hostId: EphemeraMembershipHostId): Promise<EphemeraLudicGraph> => {
        const graph = held.get(hostId)
        if (graph !== undefined) {
            return graph
        }
        if (readGraph === undefined) {
            throw new Error(`dryRunProposedMoves: no graph for ${hostId}`)
        }
        const read = await readGraph(hostId)
        held.set(hostId, read)
        return read
    }
    const mover = readGraph !== undefined ? await graphOf(move.moved) : held.get(move.moved)
    if (!mover?.presenceNodes.some((node) => bindingHasParentOn(node, move.from))) {
        return { verdict: 'refused', move, reason: 'moverNotOnFromHost' }
    }
    const plan = await planObjectMoveTransfer({
        entityId: move.moved,
        fromHostId: move.from,
        toHostId: move.to,
        ...(move.hostingKind ? { hostingKind: move.hostingKind } : {}),
        getGraph: graphOf,
    })
    if (!plan.ok) {
        return { verdict: 'refused', move, reason: plan.errorCode }
    }
    const steps = plan.plan.steps.filter(isKernelMutationStep)
    if (readGraph !== undefined) {
        await readFootprint(steps, held, readGraph)
    }
    const applied = applyStepSequenceCore(steps, held)
    return applied.verdict === 'legal'
        ? { verdict: 'legal', moves, graphs: applied.graphs }
        : { verdict: 'refused', move, reason: applied.reasonCode }
}, Promise.resolve({ verdict: 'legal', moves, graphs }))
