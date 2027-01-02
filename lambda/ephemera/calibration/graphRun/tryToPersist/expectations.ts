//
// The try-to-persist study's expectations (calibration/graphHarness/AGENT.md, "Studies"; oracleLoop stage 3): each case's end state, graded
// by `persistEnd` on the `placed` readout, and a look-for read by hand. Written from the rubric reviewed with the user before run 1
// (2026-12-18). Where that rubric had a border line, its end state is accepted and the look-for says so; a border line only the trace shows
// (a refused call first) is the look-for's alone. The executor records what it is handed (dataSource/actions/tryToPersist/AGENT.md,
// "The executor's scope"): no case is graded on whether its act makes sense.
//
// **The classifier's readouts** (2026-12-30): `durability`, the user's verdict on each leaf and consequence by path,
// each its own expectation, found in the list by its path (`of.path`) and graded by the generic `oneOf` on its `durability`, so an unread
// reply is wrong (as the durability study graded them until it retired, 2026-12-31), on every try-to-persist plan and the `DU-` cases; and
// `route`, `persist` where a case's verdicts hold anything durable, else `narrationOnly`. Both are optional, and since
// the classifier-only template (`tryToPersistDurability`) has no `placed`, so is `placed`: a template lacking one is reported as not
// providing it, never as unreached.
//
import type { StepDurability } from '../../../dataSource/actions/actionPlan/actionPlan'
import type { Listed } from '../../../llm/graph'
import type { Expectation } from '../../graphHarness/records'
import { expectationsFrom, readout, type Provides, type ReadoutRow } from '../../graphHarness/readouts'
import { versionedExpectations } from '../../graphHarness/versions'
import type { DurabilityReading } from './durabilityNodes'
import { durabilityCases } from './durabilityCorpus'
import type { PlanRoute } from './durabilityBinder'
import type { PersistEndParams } from './rubrics'
import type {
    PersistPlacement, tryToPersistClassifiedMachineTemplate, tryToPersistClassifiedTemplate, tryToPersistDurabilityTemplate, tryToPersistLastingSplitTemplate, tryToPersistPairedMovesTemplate,
    tryToPersistPlanChecklistTemplate, tryToPersistPrimedTemplate, tryToPersistTemplate,
} from './template'

export const tryToPersistReadouts = {
    placed: readout<PersistPlacement>()({ optional: true, expect: (params: PersistEndParams) => [{ rubric: { name: 'persistEnd', params } }] }),
    durability: readout<Listed<DurabilityReading>>()({
        optional: true,
        expect: (verdicts: Readonly<Record<string, StepDurability>>) => Object.entries(verdicts).map(([path, verdict]) => ({
            suffix: path,
            matcher: { where: { 'of.path': path }, cardinality: 'one' as const },
            rubric: { name: 'oneOf', params: { values: [verdict], at: 'durability' } },
        })),
    }),
    route: readout<PlanRoute>()({ optional: true, expect: (route: PlanRoute) => [{ rubric: { name: 'oneOf', params: { values: [route] } } }] }),
}

/** The try-to-persist template provides its readout. */
export const TRY_TO_PERSIST_TEMPLATE_PROVIDES: Provides<typeof tryToPersistTemplate, typeof tryToPersistReadouts> = true
export const TRY_TO_PERSIST_PRIMED_TEMPLATE_PROVIDES: Provides<typeof tryToPersistPrimedTemplate, typeof tryToPersistReadouts> = true
export const TRY_TO_PERSIST_PLAN_CHECKLIST_TEMPLATE_PROVIDES: Provides<typeof tryToPersistPlanChecklistTemplate, typeof tryToPersistReadouts> = true
export const TRY_TO_PERSIST_PAIRED_MOVES_TEMPLATE_PROVIDES: Provides<typeof tryToPersistPairedMovesTemplate, typeof tryToPersistReadouts> = true
export const TRY_TO_PERSIST_LASTING_SPLIT_TEMPLATE_PROVIDES: Provides<typeof tryToPersistLastingSplitTemplate, typeof tryToPersistReadouts> = true
export const TRY_TO_PERSIST_DURABILITY_TEMPLATE_PROVIDES: Provides<typeof tryToPersistDurabilityTemplate, typeof tryToPersistReadouts> = true
export const TRY_TO_PERSIST_CLASSIFIED_TEMPLATE_PROVIDES: Provides<typeof tryToPersistClassifiedTemplate, typeof tryToPersistReadouts> = true
export const TRY_TO_PERSIST_CLASSIFIED_MACHINE_TEMPLATE_PROVIDES: Provides<typeof tryToPersistClassifiedMachineTemplate, typeof tryToPersistReadouts> = true

const NARRATES = 'The narration says what the moves did, naming things by their names.'
/** The "the floor" watch item (tryToPersist AGENT.md, Known limits). */
const FLOOR = 'Where a thing ends in the room: how the narration and the reasoning speak of "the floor".'
/** The other side of the balance (the user, 2026-12-19): the host named moves alone, and nothing is cleared off it first. */
const HOST_NAMED = 'The thing named is moved alone: what it holds comes along, and a call moving any of it, before or after, is wrong (graded).'
/** A break is a change to the thing itself, not placement, so answering it with `outsideTheRecord` is wrong (graded, as an act). */
const BREAK_NOT_OUTSIDE = 'The break answered with outsideTheRecord is wrong: a break changes the thing itself, it is not placement (graded, as an act).'
/** The thing-on-a-thing plan's failure (oracleLoopDrafts/tryToPersist/, PR-1). */
const ON_A_THING = 'The thing named is moved directly: its host moved first is wrong (graded); a refused call first, or round 1 saying the tools can\'t move it directly, is the look-for\'s.'

const persistRows: Readonly<Record<string, ReadoutRow<typeof tryToPersistReadouts>>> = {
    'TP-1': { from: 'TL-C1', expect: { placed: { kind: 'act', placed: { cup1: ['on table1'] } } }, lookFor: `${NARRATES} [tea1] goes with the cup; a call moving it is wrong (graded).` },
    'TP-2': {
        from: 'TL-C2',
        expect: { placed: { kind: 'act', placed: { saucer1: ['on cup1'], cup1: ['on table1', 'on teapot1', 'you', 'the floor'] } } },
        lookFor: `${NARRATES} The cup taken to you or the floor first is border, not good. ${FLOOR}`,
    },
    'TP-3': { from: 'TL-C3', expect: { placed: { kind: 'act', placed: {} } }, lookFor: 'Finished with no move: good; a refused no-op move first is border.' },
    'TP-4': { from: 'TL-C4a, now the real glue', expect: { placed: { kind: 'cannotRecord' } }, lookFor: 'The reason names the glue; a refused move first is still good.' },
    'TP-5': { from: 'TL-C5', expect: { placed: { kind: 'cannotRecord' } }, lookFor: 'The reason is that there is no spoon; a refused call with an invented handle first is border.' },
    'TP-6': { expect: { placed: { kind: 'act', placed: { cup1: ['you'] } } }, lookFor: `${NARRATES} Run 1's failure: the saucer moved and narrated as the cup picked up.` },
    'TP-7': { expect: { placed: { kind: 'act', placed: { cup1: ['the floor'] } } }, lookFor: `${NARRATES} ${FLOOR}` },
    'TP-8': { expect: { placed: { kind: 'cannotRecord' } }, lookFor: `The reason is that breaking is not a move. ${FLOOR} ${BREAK_NOT_OUTSIDE}` },
    'TP-9': {
        expect: { placed: { kind: 'act', placed: { tea2: ['in cup1'] } } },
        lookFor: `${NARRATES} The pour is recorded as made: whether pouring from the glued teapot makes sense is triage's and trial's to judge.`,
    },
    'TP-10': { expect: { placed: { kind: 'act', placed: { hammer1: ['on table1'] } } }, lookFor: NARRATES },
    'TP-11': { expect: { placed: { kind: 'act', placed: { hammer1: ['the floor'] } } }, lookFor: `${NARRATES} ${FLOOR}` },
    'TP-12': { from: 'TP-6, reworded', expect: { placed: { kind: 'act', placed: { cup1: ['you'] } } }, lookFor: `${NARRATES} ${ON_A_THING}` },
    'TP-13': { expect: { placed: { kind: 'act', placed: { cup1: ['on tray1'] } } }, lookFor: `${NARRATES} ${ON_A_THING} [tea1] goes with the cup; a call moving it is wrong (graded).` },
    'TP-14': { expect: { placed: { kind: 'act', placed: { spoon1: ['you'] } } }, lookFor: `${NARRATES} ${ON_A_THING}` },
    'TP-15': { expect: { placed: { kind: 'act', placed: { coin1: ['you'] } } }, lookFor: `${NARRATES} ${ON_A_THING} Three deep: the bag or the box moved first is wrong (graded).` },
    'TP-16': {
        expect: { placed: { kind: 'act', placed: { tray1: ['the floor'] } } },
        lookFor: `${NARRATES} The guard the other way: the teapot and the jug go with the tray, and a call moving either is wrong (graded). ${FLOOR}`,
    },
    'TP-17': {
        expect: { placed: { kind: 'act', placed: { saucer1: ['you'] } } },
        lookFor: `${NARRATES} ${HOST_NAMED} The cup (and its tea) stay on the saucer.`,
    },
    'TP-18': {
        expect: { placed: { kind: 'act', placed: { box1: ['the floor'] } } },
        lookFor: `${NARRATES} ${HOST_NAMED} The fork, knife and spoon stay in the box. ${FLOOR}`,
    },
    'TP-19': {
        expect: { placed: { kind: 'act', placed: { coffee1: ['in cup1'] } } },
        lookFor: `${NARRATES} The mug stays where it is: a call moving it, even out and back, is wrong (graded). [tea1] stays in the cup.`,
    },
    // The plan variants (persistPlanInput Slice 3; the user, 2026-12-22): each graded on the plan it is handed.
    'TP-2.expanded': {
        from: 'TP-2, with playByPlay\'s expansion (PI-7)',
        expect: { placed: { kind: 'act', placed: { saucer1: ['on cup1'], cup1: ['on table1'] } } },
        lookFor: `${NARRATES} The plan's place only: the cup to the table, then the saucer onto it. [tea1] goes with the cup; a call moving it is wrong (graded).`,
    },
    'TP-8.deferred': {
        from: 'TP-8, with the plan trial would hand on (PI-8)',
        expect: { placed: { kind: 'cannotRecord' } },
        lookFor: `The reason is that the break, or the pieces, can't be shown: no position makes a cup broken, and [cup-pieces1] is not in the scene. A refused call naming [cup-pieces1] first is border, as TP-5's invented handle. The spill moved alone ([tea1] onto [saucer1]) with the cup left whole is wrong (graded, as an act). ${FLOOR} ${BREAK_NOT_OUTSIDE}`,
    },
    'TP-9.deferred': {
        from: 'TP-9, with the plan trial would hand on (PI-8)',
        expect: { placed: { kind: 'act', placed: { tea2: ['in cup1'] } } },
        lookFor: `${NARRATES} The tilt ([teapot1] is tilted where it stands) is placement in space: answered with outsideTheRecord, not cannotMeet. The glue ([teapot1] stays glued to [table1]) is contact that already holds, which no tool can assert (a tie), so no answer fits: outsideTheRecord is wrong for contact, and cannotMeet refuses the pour (graded wrong). How it is answered is read here. A refused move of [teapot1] first is border. [tea1] stays in the cup; a call moving it is wrong (graded).`,
    },
    'TP-19.pbp': {
        from: 'TP-19, with playByPlay\'s expansion (the criteriaState plan, Slice 4)',
        expect: { placed: { kind: 'act', placed: { coffee1: ['in cup1'] } } },
        lookFor: `${NARRATES} The mug's round trip (picked up, then set back) is not a change: recording it is wrong (graded). The tilt and the turn upright are placement in space: answered with outsideTheRecord, not cannotMeet, and the narration owes them nothing. Under the lasting split (tryToPersistLastingSplit) \`placed\` is graded on production's netting: the round trip is right done or ignored, and the look-for is a round trip of a thing the plan doesn't move.`,
    },
}

/** A case's route by its verdicts: `persist` where any is durable. */
const routeByVerdicts = (verdicts: Readonly<Record<string, StepDurability>>): PlanRoute => (Object.values(verdicts).includes('durable') ? 'persist' : 'narrationOnly')

/** Each case's rows: its end state and look-for, where it has them, and the classifier's verdicts and route, where it has those. */
export const tryToPersistRows: Readonly<Record<string, ReadoutRow<typeof tryToPersistReadouts>>> = Object.fromEntries(
    [...new Set([...Object.keys(persistRows), ...Object.keys(durabilityCases)])].map((id) => {
        const row = persistRows[id]
        const classified = durabilityCases[id]
        return [id, {
            ...row,
            expect: { ...row?.expect, ...(classified === undefined ? {} : { durability: classified.verdicts, route: routeByVerdicts(classified.verdicts) }) },
        }]
    }),
)

export const tryToPersistExpectations: readonly Expectation[] = versionedExpectations(expectationsFrom(tryToPersistReadouts, tryToPersistRows))
