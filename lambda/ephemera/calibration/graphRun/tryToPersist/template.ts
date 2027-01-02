//
// The try-to-persist template (dataSource/actions/tryToPersist/AGENT.md; the seed of oracleLoop's stage 3 suite): the try-to-persist node run as a graph on EphemeraCalibrationFunction. A code
// node folds the fixture's world into the scene and handles the node takes; the try-to-persist node carries out the case's plan with the
// command tools; its reader says what the command came to; `placed` says where that left things, the study's readout (oracleLoop stage 3). The
// trace rides on the slot's outcome in the response and is never recorded. The lasting split's template (2026-12-23)
// adds a `classify` node ahead of the loop, over its fifth role, `effects`, and grades `placed` on production's netting (`netPlaced`).
// The classifier's two (2026-12-30): `tryToPersistDurability`, the classifier alone over a plan (`leaves`,
// `judge`, `durability`, `durabilityNodes.ts`), its verdicts bound onto the plan (`bind`) and its route read (`route`); and
// `tryToPersistClassified`, the same chain ahead of the lasting split's loop, the loop run only where the route is `persist` (a plan
// with nothing durable is owed only its narration): the loop, its reader and its readout's input are lists over the one plan, the loop's skipped by its predicate, so a plan routed to
// narration only reaches no persist, and its `placed` is refused. `tryToPersistClassifiedMachine` (the promptMachine plan, Slice 2b): the
// same chain with the lasting split as a prompt machine in the loop's place (lastingSplitMachine.ts), each call a fresh conversation.
//
import type { ActionPlanData } from '../../../dataSource/actions/actionPlan/actionPlan'
import { type BinderIdentity, identityOf, memberNamed } from '../../../dataSource/actions/actionPlan/planBinder'
import { PersistPlan } from '../../../dataSource/actions/tryToPersist/persistPlan'
import { CLASSIFY_BINDER, CLASSIFY_BINDERS, type ClassifyVerdicts } from './classifyBinder'
import { dropDurabilityOnRevision } from '../../../dataSource/actions/tryToPersist/durabilityHook'
import { netMoves } from '../../../dataSource/actions/tryToPersist/persistLowering'
import { bareHandle, placeName } from '../../../dataSource/actions/tryToPersist/persistTools'
import {
    persistSceneOf, readPersistResult, type PersistReading, type PersistScene,
} from '../../../dataSource/actions/tryToPersist/tryToPersistNode'
import type { ProposedMove } from '../../../dataSource/positions/manipulation/proposedMoves'
import { sceneFixture } from '../../../dataSource/positions/ludicCache/sceneFixtures'
import { codeNode, defineTemplate, list, listed, type Listed, type OutputOf } from '../../../llm/graph'
import { durabilityFanIn, durabilityLeafNode, durabilityLeaves, type DurabilityReading } from './durabilityNodes'
import { DURABILITY_BINDER, routeOf } from './durabilityBinder'
import { persistCriteriaNode, readPersistCriteria, tryToPersistPrimedNode } from './persistCriteria'
import { tryToPersistLastingSplitNode } from './lastingSplit'
import { tryToPersistLastingSplitMachineNode } from './lastingSplitMachine'
import { tryToPersistPairedMovesNode } from './pairedMoves'
import { tryToPersistPlanChecklistNode } from './planChecklist'
import { readStudyPersist, tryToPersistStudyNode } from './studyNode'

export type TryToPersistRoles = { fixture: string; actorName: string; plan: ActionPlanData }

/** The lasting split's roles: the plan's hand classification beside it (`effects`, corpusPlans.ts), its steps' verdicts by path. */
export type TryToPersistLastingSplitRoles = TryToPersistRoles & { effects: ClassifyVerdicts }

/** The fixture's world, only the fields the tools read, folded into the scene and handles the try-to-persist node takes. */
const scene = codeNode({
    version: 1,
    run: async ({ fixture: name }: { fixture: string }) => {
        const { roomId, actorId, graphs, names, exits } = sceneFixture(name)
        return { value: await persistSceneOf({ roomId, actorId, graphs, names, ...(exits !== undefined ? { exits } : {}) }) }
    },
})

/**
 * Where a run left things, as the study grades it (`expectations.ts`): how it ended and, for an `act`, each moved thing's place after its
 * last move, named as the tools name places (`on table1`, `in cup1`, `you`, `the floor`). Every thing a move moved is listed, one moved
 * and put back too (PR-4, the user, 2026-12-18): a host moved out of the way and returned is a move the case didn't ask for, so it is
 * graded, not hidden. The handles are the scene's, so a case's expectations are written as the cases are.
 */
export type PersistPlacement = { kind: PersistReading['kind']; placed?: Record<string, string> }

export const placementOf = (persistScene: PersistScene, reading: PersistReading): PersistPlacement => {
    if (reading.kind !== 'act') {
        return { kind: reading.kind }
    }
    const named = (id: string) => bareHandle(placeName(persistScene, id))
    const last = new Map<string, ProposedMove>()
    reading.moves.forEach((move) => { last.set(move.moved, move) })
    const places = Object.fromEntries([...last.values()]
        .map(({ moved, to, hostingKind }): [string, string] => {
            const place = named(to)
            const bare = to === persistScene.world.actorId || to === persistScene.world.roomId || hostingKind === undefined
            return [named(moved), bare ? place : `${hostingKind.toLowerCase()} ${place}`]
        }))
    return { kind: 'act', placed: places }
}

/** The study's readout: the run's placement, from the scene's handles and the reading. */
const placed = codeNode({
    version: 2,
    run: ({ scene, read }: { scene: PersistScene; read: PersistReading }) => ({ value: placementOf(scene, read) }),
})

export const tryToPersistTemplate = defineTemplate<TryToPersistRoles>()({
    scene: { node: scene, inputs: { fixture: { root: 'fixture' } } },
    // The study version of the node (studyNode.ts): production's, unless a draft asks for study tools.
    attempt: { node: tryToPersistStudyNode, inputs: { scene: { node: 'scene' }, actorName: { root: 'actorName' }, plan: { root: 'plan' } } },
    // The study's reader: production's reading of the study node's output.
    read: { node: readStudyPersist, inputs: { attempt: { node: 'attempt' } } },
    placed: { node: placed, inputs: { scene: { node: 'scene' }, read: { node: 'read' } } },
})

/**
 * The loop primed with the criteria (TC-6): `persistCriteria` and its reader, then the study's loop ending with its tools, shown the claims;
 * the study's reader; the same readout and expectations as the template above.
 */
export const tryToPersistPrimedTemplate = defineTemplate<TryToPersistRoles>()({
    scene: { node: scene, inputs: { fixture: { root: 'fixture' } } },
    criteria: { node: persistCriteriaNode, inputs: { scene: { node: 'scene' }, actorName: { root: 'actorName' }, plan: { root: 'plan' } } },
    readCriteria: { node: readPersistCriteria, inputs: { criteria: { node: 'criteria' }, scene: { node: 'scene' }, actorName: { root: 'actorName' } } },
    attempt: {
        node: tryToPersistPrimedNode,
        inputs: { scene: { node: 'scene' }, actorName: { root: 'actorName' }, plan: { root: 'plan' }, criteria: { node: 'readCriteria' } },
    },
    read: { node: readStudyPersist, inputs: { attempt: { node: 'attempt' } } },
    placed: { node: placed, inputs: { scene: { node: 'scene' }, read: { node: 'read' } } },
})

/**
 * The loop over the plan as its checklist (the criteriaState plan, "Design: the plan as the checklist"): no criteria call; the loop's
 * checklist is built by code from the plan (planChecklist.ts); the study's reader; the same readout and expectations as the templates above.
 */
export const tryToPersistPlanChecklistTemplate = defineTemplate<TryToPersistRoles>()({
    scene: { node: scene, inputs: { fixture: { root: 'fixture' } } },
    attempt: { node: tryToPersistPlanChecklistNode, inputs: { scene: { node: 'scene' }, actorName: { root: 'actorName' }, plan: { root: 'plan' } } },
    read: { node: readStudyPersist, inputs: { attempt: { node: 'attempt' } } },
    placed: { node: placed, inputs: { scene: { node: 'scene' }, read: { node: 'read' } } },
})

/**
 * The loop of paired moves (the paired-moves proof of concept, drafts 34 to 37): the plan's checklist, each change naming the entries it carries out
 * (pairedMoves.ts); the study's reader; the same readout and expectations as the templates above.
 */
export const tryToPersistPairedMovesTemplate = defineTemplate<TryToPersistRoles>()({
    scene: { node: scene, inputs: { fixture: { root: 'fixture' } } },
    attempt: { node: tryToPersistPairedMovesNode, inputs: { scene: { node: 'scene' }, actorName: { root: 'actorName' }, plan: { root: 'plan' } } },
    read: { node: readStudyPersist, inputs: { attempt: { node: 'attempt' } } },
    placed: { node: placed, inputs: { scene: { node: 'scene' }, read: { node: 'read' } } },
})

/**
 * The lasting split's merge hooks (actionPlan/mergeHooks.ts): its plan carries persist's `durability`, so a merge keeps it right. None follows
 * `classify` in this template, so the hook never fires here; it is attached where the classified plan is made, for whatever merges it next.
 */
const LASTING_SPLIT_PLAN_HOOKS = [dropDurabilityOnRevision]

/** The classification's configuration: which of its binders reads the verdicts (calibration AGENT.md, "Plan binders, one family"). */
type ClassifyConfig = { binder: BinderIdentity }

/**
 * The plan classified (2026-12-23): the plan taken in as persist's own
 * class (`PersistPlan.from`) with the template's hooks, where the template takes its plan in, and the case's hand verdicts written
 * onto it by the binder the configuration names (`ClassifyBinder`). A verdict for no step without sub-steps, or a leaf left without one,
 * refuses the node (v2; v1 threw). v3 (2026-12-26): the field it writes is `durability`, once `effect`. v4 (2026-12-28): its values are `durable` and `transient`, once `lasting` and `passing`. The
 * lasting split's Slice 3 puts its classifier here, as another binder.
 */
const classify = codeNode({
    version: 4,
    config: { binder: identityOf(CLASSIFY_BINDER) } as ClassifyConfig,
    run: ({ plan, effects }: { plan: ActionPlanData; effects: ClassifyVerdicts }, { binder }: ClassifyConfig) =>
        memberNamed(CLASSIFY_BINDERS, binder).write(effects, { input: { plan: PersistPlan.from(plan, LASTING_SPLIT_PLAN_HOOKS) }, rendered: '' }),
})

/**
 * Where a run left things on production's netting (the user, 2026-12-23): `placementOf` over `netMoves`, so a thing is listed only
 * where its net place differs from where it began, and a round trip the plan asks for grades the same done or ignored, as commit would
 * take it. The lasting split's only: PR-4's `placed` stays for the other templates.
 */
export const netPlacementOf = (persistScene: PersistScene, reading: PersistReading): PersistPlacement => (
    reading.kind === 'act' ? placementOf(persistScene, { ...reading, moves: netMoves(reading.moves) }) : placementOf(persistScene, reading)
)

const netPlaced = codeNode({
    version: 1,
    run: ({ scene, read }: { scene: PersistScene; read: PersistReading }) => ({ value: netPlacementOf(scene, read) }),
})

/**
 * The lasting split (2026-12-23): the plan classified by hand (`classify`), the loop on its lasting entries
 * (lastingSplit.ts), the study's reader, and `placed` on production's netting (`netPlaced`), read by the same expectations.
 */
export const tryToPersistLastingSplitTemplate = defineTemplate<TryToPersistLastingSplitRoles>()({
    scene: { node: scene, inputs: { fixture: { root: 'fixture' } } },
    classify: { node: classify, inputs: { plan: { root: 'plan' }, effects: { root: 'effects' } } },
    attempt: { node: tryToPersistLastingSplitNode, inputs: { scene: { node: 'scene' }, actorName: { root: 'actorName' }, plan: { node: 'classify' } } },
    read: { node: readStudyPersist, inputs: { attempt: { node: 'attempt' } } },
    placed: { node: netPlaced, inputs: { scene: { node: 'scene' }, read: { node: 'read' } } },
})

/** The plan classified by the classifier: the fan-in's readings bound onto the plan, taken in as persist's class with the template's hooks. */
const bind = codeNode({
    version: 1,
    run: ({ plan, durability }: { plan: ActionPlanData; durability: Listed<DurabilityReading> }) =>
        DURABILITY_BINDER.write(durability, { input: { plan: PersistPlan.from(plan, LASTING_SPLIT_PLAN_HOOKS) }, rendered: '' }),
})

/** Where the classified plan goes: `persist`, or `narrationOnly`, the readout the route is graded by. */
const route = codeNode({
    version: 1,
    run: ({ bind: plan }: { bind: ActionPlanData }) => ({ value: routeOf(plan) }),
})

/** The classified plan as a list of one, so the loop can be skipped by its predicate (the graph's one way to skip a node). */
const gate = codeNode({
    version: 1,
    run: ({ bind: plan }: { bind: ActionPlanData }) => ({ value: listed([plan], () => ({ plan: 'classified' })) }),
})

/** `placed` on production's netting, from the one reading; refused where the route skipped the loop. */
const gatedPlaced = codeNode({
    version: 1,
    run: ({ scene, read }: { scene: PersistScene; read: Listed<PersistReading> }) => {
        const [only] = read
        return only === undefined || 'absent' in only
            ? { problems: ['routed to narration only: no persist ran'] }
            : { value: netPlacementOf(scene, only.value) }
    },
})

/** The classifier alone over a plan (2026-12-30): its verdicts, bound onto the plan, and its route. */
export const tryToPersistDurabilityTemplate = defineTemplate<{ plan: ActionPlanData }>()({
    leaves: { node: durabilityLeaves, inputs: { plan: { root: 'plan' } } },
    judge: { node: list(durabilityLeafNode, 'leaf'), inputs: { leaf: { node: 'leaves' }, plan: { root: 'plan' } } },
    durability: { node: durabilityFanIn, inputs: { judge: { node: 'judge' } } },
    bind: { node: bind, inputs: { plan: { root: 'plan' }, durability: { node: 'durability' } } },
    route: { node: route, inputs: { bind: { node: 'bind' } } },
})

/**
 * The classifier ahead of the lasting split's loop: the plan classified by the classifier where `tryToPersistLastingSplit` has the
 * hand verdicts (its control), the loop run only where the route is `persist`, and `placed` on production's netting.
 */
export const tryToPersistClassifiedTemplate = defineTemplate<TryToPersistRoles>()({
    scene: { node: scene, inputs: { fixture: { root: 'fixture' } } },
    leaves: { node: durabilityLeaves, inputs: { plan: { root: 'plan' } } },
    judge: { node: list(durabilityLeafNode, 'leaf'), inputs: { leaf: { node: 'leaves' }, plan: { root: 'plan' } } },
    durability: { node: durabilityFanIn, inputs: { judge: { node: 'judge' } } },
    bind: { node: bind, inputs: { plan: { root: 'plan' }, durability: { node: 'durability' } } },
    route: { node: route, inputs: { bind: { node: 'bind' } } },
    gate: { node: gate, inputs: { bind: { node: 'bind' } } },
    attempt: {
        node: list(tryToPersistLastingSplitNode, 'plan', (plan) => routeOf(plan) === 'persist'),
        inputs: { scene: { node: 'scene' }, actorName: { root: 'actorName' }, plan: { node: 'gate' } },
    },
    read: { node: list(readStudyPersist, 'attempt'), inputs: { attempt: { node: 'attempt' } } },
    placed: { node: gatedPlaced, inputs: { scene: { node: 'scene' }, read: { node: 'read' } } },
})

/** The machine's reader: production's reading of its output; an `unfinished` ending reads as `unfinished`, its stop `ended`. */
export const readMachinePersist = codeNode({
    version: 1,
    run: ({ attempt }: { attempt: OutputOf<typeof tryToPersistLastingSplitMachineNode> }) => ({ value: readPersistResult(attempt.result, attempt.stop) }),
})

/**
 * The classifier ahead of the lasting split as a prompt machine (the promptMachine plan, Slice 2b): `tryToPersistClassified` with the
 * machine in the loop's place and its reader, so the two differ only in the loop.
 */
export const tryToPersistClassifiedMachineTemplate = defineTemplate<TryToPersistRoles>()({
    scene: { node: scene, inputs: { fixture: { root: 'fixture' } } },
    leaves: { node: durabilityLeaves, inputs: { plan: { root: 'plan' } } },
    judge: { node: list(durabilityLeafNode, 'leaf'), inputs: { leaf: { node: 'leaves' }, plan: { root: 'plan' } } },
    durability: { node: durabilityFanIn, inputs: { judge: { node: 'judge' } } },
    bind: { node: bind, inputs: { plan: { root: 'plan' }, durability: { node: 'durability' } } },
    route: { node: route, inputs: { bind: { node: 'bind' } } },
    gate: { node: gate, inputs: { bind: { node: 'bind' } } },
    attempt: {
        node: list(tryToPersistLastingSplitMachineNode, 'plan', (plan) => routeOf(plan) === 'persist'),
        inputs: { scene: { node: 'scene' }, actorName: { root: 'actorName' }, plan: { node: 'gate' } },
    },
    read: { node: list(readMachinePersist, 'attempt'), inputs: { attempt: { node: 'attempt' } } },
    placed: { node: gatedPlaced, inputs: { scene: { node: 'scene' }, read: { node: 'read' } } },
})
