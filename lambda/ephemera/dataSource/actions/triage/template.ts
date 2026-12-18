//
// Triage's template (steelThreadPipeline Slice 1): the branch, reach and the grounding, each read, and the join, over the nodes in nodes.ts.
// `triageNodesOn` wires them to wherever the scene comes from: a role in production's `triageTemplate`, a code node folding a fixture in the
// triage study's (calibration/oraclePieces/triage/graphTemplates.ts), so both run the same nodes on the same wiring.
//
import { defineTemplate, type Wire } from '../../../llm/graph'
import type { SceneModel } from '../../positions/ludicCache/sceneModel'
import { branchNode, buildGroundingNode, groundingNode, joinNode, reachNode, readBranchNode, readReachNode } from './nodes'

/** Production's roles: the scene, whole, and the player's command. */
export type TriageRoles = { scene: SceneModel; command: string }

/** Triage's nodes, the scene read from `scene` and the command from the `command` role. */
export const triageNodesOn = <Scene extends Wire>(scene: Scene) => {
    const command = { root: 'command' } as const
    return {
        branch: { node: branchNode, inputs: { scene, command } },
        readBranch: { node: readBranchNode, inputs: { payload: { node: 'branch' }, command } },
        grounding: { node: groundingNode, inputs: { scene, command } },
        buildGrounding: { node: buildGroundingNode, inputs: { payload: { node: 'grounding' }, scene, command } },
        reach: { node: reachNode, inputs: { scene, command } },
        readReach: { node: readReachNode, inputs: { payload: { node: 'reach' }, grounding: { node: 'buildGrounding' }, command } },
        join: { node: joinNode, inputs: { branch: { node: 'readBranch' }, grounding: { node: 'buildGrounding' }, reach: { node: 'readReach' }, scene } },
    } as const
}

export const triageTemplate = defineTemplate<TriageRoles>()(triageNodesOn({ root: 'scene' } as const))
