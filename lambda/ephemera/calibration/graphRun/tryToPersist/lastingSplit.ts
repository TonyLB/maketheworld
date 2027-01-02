//
// The lasting split (2026-12-23; its rules in tryToPersist/AGENT.md, "The lasting split"): paired moves (pairedMoves.ts) on a plan whose steps are already
// classified `lasting` or `passing` (tryToPersist/persistPlan.ts, `ClassifiedPlan`), so persist sees only the entries that leave something lasting, and
// every answer it gives but `cannotMeet` is tested by the dry run. Persist's view under `leaves` (tryToPersist/persistPlanView.ts) makes a
// passing step no entry: its line stays, as `- in passing, <says>`, for context.
//
// **The tools:**
// - `changePositions` with `marksMet`, as paired moves have it: edge (a) (every change names an entry) and rule 3 (a refused change's
//   claim) kept. **No supersession** (the user): an entry is an event, done when the change carrying it out was recorded, so a later
//   change moving the same thing (the mug set back) reopens nothing. No per-change keys, no `dependsUpon`.
// - `assertPositions` (the user; the name mine): "[X] is `on` [Y]", carrying out the entries it names, as a change does, but a claim
//   rather than a write. Code checks it at its place in the loop's dry run, against the record as the changes recorded before it leave it
//   (`positionHolds`, the already-so change's own test), so it ranks with `changePositions`, in call order. One that holds carries out its
//   entries; one that doesn't leaves them open with where the thing is. An entry a refused change claimed can't be answered by it (rule
//   3). It writes no move: the first **loop-only** kind (tryToPersist/AGENT.md, "The loop's language and commit's").
// - `outsideTheRecord` (the user, 2026-12-30): answers entries the record doesn't keep, of one of two kinds
//   (`OUTSIDE_THE_RECORD_KINDS`): how a thing is placed in space, and how it is placed relative to another it doesn't touch. The record
//   keeps contact (on, in), so placement without contact is outside it and a durable step of that kind is answered, not refused; contact
//   the record can't write (against, glued to) is `cannotMeet`, as is a change to the thing itself (the user, 2026-12-30). Code checks
//   that the entries exist and are open, that none was claimed by a refused change (rule 3, as an assertion), and that the kind is one of
//   the two; that an entry is of that kind rests on the model's word. The whole call
//   is refused on any fault. It writes nothing and lowers to nothing: the second loop-only kind.
// - `cannotMeet` and `narrate`, the checklist platform's. No `markMethod` (it left persist: a step that leaves nothing lasting is the
//   classification's) and no `alreadyHolds` (on the model's word).
//
// **The stubs and the gate** (the criteriaState plan's Slice 4g, CS-13 to CS-15, 2026-12-31), on a draft whose `cannotMeet` takes ids
// alone (`CannotMeetIdsWording`); a draft with `cannotMeet`'s entry and reason (38 to 42) runs the tools above as they were.
// - **Four stubs**, one per kind of fact the record has and persist can't write yet: `changeThing` (what a thing is), `setState` (how it
//   is), `relate` (a relation made, its label as the record would keep it) and `unrelate` (a relation the record shows, ended; no words:
//   code finds it). Loop-only kinds: each writes nothing and lowers to nothing, and a real writer replaces its handler. An accepted stub
//   ends the command as `cannotRecord` with a reason code writes, the entries it names marked `cannotMeet` (CS-14 (b): no return to the
//   model after a terminal call). A shape fault (a field missing, `marksMet` naming no open entry) refuses it with no claim; a handle the
//   scene lacks, or for `unrelate` no relation between the two, refuses it for the scene, claiming the open entries it named.
// - **`cannotMeet` gated on an attempt** (CS-15): ids only, accepted only on entries the record has refused, those with a claim (a change
//   refused, rule 3; a call refused whole for the scene, `checkedChanges`' `sceneAt`; a stub refused for the scene). Its reason is the
//   claims'. Any entry named without a claim refuses the whole call. No escape valve: a loop that can't pass ends at the round cap.
//
// `"studyTools": "lastingSplit"` on its own node and template (`tryToPersistLastingSplit`, template.ts). Study code.
//
import { isClassifiedPlan } from '../../../dataSource/actions/tryToPersist/persistPlan'
import { bareHandle, currentPlaceOf, destinationOf, isError, persistToolsFor, thingOf, type ArgumentName, type PersistToolsState } from '../../../dataSource/actions/tryToPersist/persistTools'
import { sceneAfter } from '../../../dataSource/actions/tryToPersist/sceneAfter'
import type { SceneRelation } from '../../../dataSource/positions/ludicCache/sceneModel'
import { DEFAULT_PERSIST_WORDING } from '../../../dataSource/actions/tryToPersist/persistWording'
import type { TryToPersistInputs } from '../../../dataSource/actions/tryToPersist/tryToPersistNode'
import { toolLoopNode } from '../../../llm/graph'
import { renamedTool, shownName, type ArgumentNames, type LoopTool, type ToolCall, type ToolSpec, type ToolStep } from '../../../llm/toolLoop'
import type { Persisted } from '../../../dataSource/actions/actionPlan/actionPlan'
import {
    CANNOT_MEET_TOOL, cannotMeetHandlerOf, checklistRankOf, checklistReminderOf, criteriaStateDone, inParentheses, isOpen, narrateToolOf,
    planChecklistStart, planEntriesOf, unclaimed, withPhaseLineOf, type ChecklistWords, type PlanChecklistState, type PlanEntryChecklist,
} from './criteriaStateTools'
import { marksOf, PAIRED_WORDS } from './pairedMoves'
import { cannotMeetEntriesSpecOf } from './planChecklist'
import {
    applyChanges, CHANGE_POSITIONS_TOOL, changePositionsSpecOf, checkedChanges, checklistRender, ENDED, isCannotMeetEntriesWording, isCannotMeetIdsWording, onlyStudyTools, positionHolds,
    REQUIRED_HOW_VALUES, SCENE_NOW, studyPlaceName, studySceneAnswers, tryToPersistStudyNode, type AssertPositionsWording, type CannotMeetIdsWording, type ChangeThingWording,
    type MoveInput, type OutsideTheRecordWording, type RelateWording, type SetStateWording, type StudyWording, type TryToPersistStudyConfig, type UnrelateWording,
} from './studyNode'

export const ASSERT_POSITIONS_TOOL = 'assertPositions'
export const OUTSIDE_THE_RECORD_TOOL = 'outsideTheRecord'
export const CHANGE_THING_TOOL = 'changeThing'
export const SET_STATE_TOOL = 'setState'
export const RELATE_TOOL = 'relate'
export const UNRELATE_TOOL = 'unrelate'

/** The stubs (Slice 4g), in the order the tools are given. */
export const STUB_TOOLS = [CHANGE_THING_TOOL, SET_STATE_TOOL, RELATE_TOOL, UNRELATE_TOOL] as const
export type StubTool = typeof STUB_TOOLS[number]

/**
 * The kinds of fact the record doesn't keep (the user, 2026-12-30, revised to the line at contact the same day), each with how its answer line names it. The record keeps
 * contact, so the kinds are placement without it: in space (which way up a thing is, which way it faces) and relative to another it
 * doesn't touch (over, under, near, facing it). Categories, not examples, so the line stays one rule; contact the record can't write is
 * `cannotMeet`'s.
 */
export const OUTSIDE_THE_RECORD_KINDS = {
    'in space': 'how a thing is placed in space',
    'relative to another': 'how a thing is placed relative to another it doesn\'t touch',
} as const

export type OutsideTheRecordKind = keyof typeof OUTSIDE_THE_RECORD_KINDS

export const KIND_NAMES = Object.keys(OUTSIDE_THE_RECORD_KINDS) as OutsideTheRecordKind[]
export const isKind = (value: unknown): value is OutsideTheRecordKind => typeof value === 'string' && (KIND_NAMES as string[]).includes(value)

/**
 * The state under the lasting split: the plan's checklist, each entry's mark inline on the plan, a refused change's claim among them (rule
 * 3); and `stubbed` where the draft has the stubs and the gate, so the reminder names them.
 */
export type LastingSplitState = PlanChecklistState & { stubbed?: true }

/** The ways to answer an entry, in the reminder, a refused `narrate` and the refusals. */
const ANSWER_TOOLS = `${CHANGE_POSITIONS_TOOL}, ${ASSERT_POSITIONS_TOOL}, ${OUTSIDE_THE_RECORD_TOOL} or ${CANNOT_MEET_TOOL}`

/**
 * The lasting split's words on the checklist platform: paired moves' "answered" (draft 37), with its own answer tools. No tool marks an
 * entry on the model's word, so none ranks after the scene's calls: `assertPositions` runs in call order with `changePositions`.
 */
export const LASTING_WORDS: ChecklistWords = {
    ...PAIRED_WORDS,
    markTools: [],
    askToMark: `Answer each with ${ANSWER_TOOLS}`,
}

/** The ways to answer an entry with the stubs: the scene's calls, the stubs, then `cannotMeet`. */
const STUBBED_ANSWER_TOOLS = `${CHANGE_POSITIONS_TOOL}, ${ASSERT_POSITIONS_TOOL}, ${OUTSIDE_THE_RECORD_TOOL}, ${STUB_TOOLS.join(', ')} or ${CANNOT_MEET_TOOL}`

/** The lasting split's words with the stubs and the gate (Slice 4g). */
export const STUBBED_WORDS: ChecklistWords = { ...LASTING_WORDS, askToMark: `Answer each with ${STUBBED_ANSWER_TOOLS}` }

/** The reminder: with the stubs named where the draft has them. */
export const lastingSplitReminder = (state: PersistToolsState): string | undefined => (
    checklistReminderOf((state as LastingSplitState).stubbed === true ? STUBBED_WORDS : LASTING_WORDS)(state)
)

/** The round's order: the scene's calls and assertions, then the ends; a stub ends the command, so it ranks with `cannotMeet`. */
export const lastingSplitRank = (call: ToolCall): number => (
    (STUB_TOOLS as readonly string[]).includes(call.name) ? checklistRankOf(LASTING_WORDS)({ ...call, name: CANNOT_MEET_TOOL }) : checklistRankOf(LASTING_WORDS)(call)
)

/** The entries an answer carries out: each open one met, its claim cleared, and the line saying which (no `dependsUpon`: an entry is an event). */
export const carriedOut = (checklist: PlanEntryChecklist, ids: string[]): { checklist: PlanEntryChecklist; line: string } => {
    const open = ids.filter((id) => isOpen(checklist, id))
    const settled = ids.filter((id) => !open.includes(id))
    const marked = open.reduce((sofar, id) => sofar.withMark(id, { ...unclaimed(sofar.markOf(id) as Persisted), status: 'met' }), checklist)
    const line = [
        ...(open.length === 0 ? [] : [`Carries out: ${open.join(', ')}.`]),
        ...settled.map(LASTING_WORDS.alreadySettled),
    ].join(' ')
    return { checklist: marked, line }
}

/**
 * `changePositions` with `marksMet` and no supersession: the study's checks and passes (`checkedChanges`, `applyChanges`), each change's
 * `marksMet` checked first (edge (a)). Each change recorded carries out the open entries it names; a change refused leaves them open,
 * claimed with its reason. Answers each change's line with what it carried out, and the scene after.
 */
export const lastingChangePositionsHandler = (arg: ArgumentName): LoopTool<PersistToolsState>['handle'] => async (given, { changes }): Promise<ToolStep<PersistToolsState>> => {
    if (given.end !== undefined) {
        return { error: ENDED }
    }
    const { state: start, ...entries } = planEntriesOf(given)
    const checked = checkedChanges(arg, start, changes)
    if ('error' in checked && checked.sceneAt !== undefined && (start as LastingSplitState).stubbed === true) {
        return sceneRefusedWhole(arg, entries, start, checked.error, (changes as unknown[])[checked.sceneAt])
    }
    const marks = 'error' in checked ? checked : marksOf(arg, entries, changes as unknown[])
    if ('error' in checked || 'error' in marks) {
        return { text: `Not recorded: ${'error' in checked ? checked.error : (marks as { error: string }).error}\nNothing was changed.`, state: start }
    }
    const { current, outcomes, sceneText } = await applyChanges(arg, start, checked.inputs.map((input, index) => ({ index, input })))
    const state = { ...start, ...current } as LastingSplitState
    let checklist: PlanEntryChecklist = entries
    const changeLines: string[] = []
    const notRecorded: { index: number; line: string }[] = []
    outcomes.forEach((outcome) => {
        const ids = (marks as string[][])[outcome.index]
        if (outcome.kind === 'refused') {
            const open = ids.filter((id) => isOpen(checklist, id))
            checklist = open.reduce((sofar, id) => sofar.withMark(id, { ...(sofar.markOf(id) as Persisted), claim: outcome.error }), checklist)
            notRecorded.push({ index: outcome.index, line: `Not recorded: ${outcome.error}${open.length === 0 ? '' : ` ${LASTING_WORDS.openEntries}: ${open.join(', ')}.`}` })
            return
        }
        const step = carriedOut(checklist, ids)
        checklist = step.checklist
        changeLines.push(step.line === '' ? outcome.line : `${outcome.line} ${step.line}`)
    })
    const lines = [...changeLines, ...notRecorded.sort((a, b) => a.index - b.index).map(({ line }) => line)]
    return { text: (lines.length === 0 ? ['No changes.'] : lines).join('\n') + `${SCENE_NOW}${sceneText}`, state: checklist.into(state) }
}

/** The open entries among `ids` claimed with `reason` (rule 3): what a refusal for the scene leaves, as a refused change does. */
const claimed = (checklist: PlanEntryChecklist, ids: readonly string[], reason: string): { checklist: PlanEntryChecklist; open: string[] } => {
    const open = ids.filter((id) => isOpen(checklist, id))
    return { checklist: open.reduce((sofar, id) => sofar.withMark(id, { ...(sofar.markOf(id) as Persisted), claim: reason }), checklist), open }
}

/**
 * A `changePositions` call refused whole for the scene (a place it doesn't have; CS-15 (1)): nothing changed, and the open entries the
 * change refused names claimed with the reason, so `cannotMeet` may answer them. Only that change's entries: the call's others were not
 * tried. Where its `marksMet` doesn't parse, no claim.
 */
const sceneRefusedWhole = (arg: ArgumentName, entries: PlanEntryChecklist, start: LastingSplitState, error: string, change: unknown): ToolStep<PersistToolsState> => {
    const marks = marksOf(arg, entries, [change])
    if ('error' in marks) {
        return { text: `Not recorded: ${error}\nNothing was changed.`, state: start }
    }
    const { checklist, open } = claimed(entries, marks[0], error)
    return { text: `Not recorded: ${error}${open.length === 0 ? '' : ` ${LASTING_WORDS.openEntries}: ${open.join(', ')}.`}\nNothing was changed.`, state: checklist.into(start) }
}

/** The argument paths of `assertPositions`, as `checkedChanges` and `marksOf` name a change's. */
export const ASSERTION_PATHS: Readonly<Record<string, string>> = {
    changes: 'assertions', 'changes.thing': 'thing', 'changes.newPlace': 'place', 'changes.placement': 'placement', 'changes.marksMet': 'marksMet',
}

/** Each assertion as a change, its `place` as `newPlace`, so it is checked as a change is. */
export const asChanges = (assertions: unknown): unknown => (Array.isArray(assertions)
    ? assertions.map((assertion) => {
        if (typeof assertion !== 'object' || assertion === null || Array.isArray(assertion)) {
            return assertion
        }
        const { place, ...rest } = assertion as Record<string, unknown>
        return { ...rest, newPlace: place }
    })
    : assertions)

/** Where a thing is in the record as the recorded changes leave it ("[cup1] is on [table1]"), or why it can't be said. */
export const whereNow = async (state: PersistToolsState, given: string): Promise<string> => {
    const thing = thingOf(state, given)
    if (isError(thing)) {
        return thing.error
    }
    const place = await currentPlaceOf(state, thing)
    if (isError(place)) {
        return place.error
    }
    const name = studyPlaceName(state, thing)
    if (place.host === state.world.actorId) {
        return `${name} is held by ${studyPlaceName(state, place.host)}.`
    }
    if (place.host === state.world.roomId) {
        return `${name} is on the floor.`
    }
    return `${name} is ${place.kind === 'In' ? 'in' : 'on'} ${studyPlaceName(state, place.host)}.`
}

/**
 * `assertPositions`: each assertion checked as a change is (its fields, its `marksMet`), then tested in the record as the changes recorded
 * before it leave it. One that holds carries out the open entries it names; one that doesn't leaves them open, saying where the thing is;
 * an entry a refused change claimed isn't answered by it (rule 3). A malformed call answers nothing. Writes no move; answers without the
 * scene.
 */
export const assertPositionsHandler = (arg: ArgumentName): LoopTool<PersistToolsState>['handle'] => async (given, { assertions }): Promise<ToolStep<PersistToolsState>> => {
    if (given.end !== undefined) {
        return { error: ENDED }
    }
    const { state: start, ...entries } = planEntriesOf(given)
    const named: ArgumentName = (code) => arg(ASSERTION_PATHS[code] ?? code)
    const changes = asChanges(assertions)
    const checked = checkedChanges(named, start, changes, 'Assertion')
    const marks = 'error' in checked ? checked : marksOf(named, entries, changes as unknown[], 'Assertion')
    if ('error' in checked || 'error' in marks) {
        return { text: `Not answered: ${'error' in checked ? checked.error : (marks as { error: string }).error}\nNothing was answered.`, state: start }
    }
    const state = start
    let checklist: PlanEntryChecklist = entries
    const lines: string[] = []
    for (const [index, input] of checked.inputs.entries()) {
        const ids = (marks as string[][])[index]
        const claimOf = (id: string): string | undefined => checklist.markOf(id)?.claim
        const claimed = ids.filter((id) => claimOf(id) !== undefined && isOpen(checklist, id))
        const free = ids.filter((id) => !claimed.includes(id))
        const holds = await positionHolds(state, input as MoveInput)
        const claimLines = claimed.map((id) => `Not answered: ${id} was claimed by a change that was not recorded (${inParentheses(claimOf(id) as string)}); record a change that carries it out, or answer it with ${CANNOT_MEET_TOOL}.`)
        if (holds === undefined) {
            const open = free.filter((id) => isOpen(checklist, id))
            const destination = destinationOf(state, input.to)
            const why = isError(destination) ? destination.error : await whereNow(state, input.thing)
            lines.push(`Does not hold: ${why}${open.length === 0 ? '' : ` ${LASTING_WORDS.openEntries}: ${open.join(', ')}.`}`, ...claimLines)
            continue
        }
        const step = carriedOut(checklist, free)
        checklist = step.checklist
        lines.push(step.line === '' ? `Holds: ${holds}.` : `Holds: ${holds}. ${step.line}`, ...claimLines)
    }
    return { text: lines.join('\n'), state: checklist.into(state) }
}

/** A refused `outsideTheRecord`: the fault, and nothing answered. */
const notAnswered = (fault: string): string => `Not answered: ${fault}\nNothing was answered.`

/**
 * `outsideTheRecord`: the entries named, each open and unclaimed, answered as outside the record for the kind given, a mark of `met`
 * with its `why` the kind, writing no move. Any fault refuses the whole call and answers nothing: entries not a non-empty list of ids,
 * a kind not one of the two, an id no entry has, an entry already answered, or one a refused change claimed (rule 3). Answers without the scene.
 */
export const outsideTheRecordHandler: LoopTool<PersistToolsState>['handle'] = (given, { entries: ids, kind }): ToolStep<PersistToolsState> => {
    if (given.end !== undefined) {
        return { error: ENDED }
    }
    const { state: start, ...checklist } = planEntriesOf(given)
    if (!Array.isArray(ids) || ids.length === 0 || ids.some((id) => typeof id !== 'string' || id.trim() === '')) {
        return { text: notAnswered('entries must be a list of the ids of the steps and consequences the record doesn\'t keep, as the plan shows them.'), state: start }
    }
    if (!isKind(kind)) {
        return { text: notAnswered(`kind must be one of: ${KIND_NAMES.join(', ')}.`), state: start }
    }
    const names = [...new Set((ids as string[]).map((id) => id.trim()))]
    const faults = names.flatMap((name) => {
        const mark = checklist.markOf(name)
        if (mark === undefined) {
            return [LASTING_WORDS.unknown(name)]
        }
        if (!isOpen(checklist, name)) {
            return [LASTING_WORDS.alreadySettled(name)]
        }
        if (mark.claim !== undefined) {
            return [`${name} was claimed by a change that was not recorded (${inParentheses(mark.claim)}); record a change that carries it out, or answer it with ${CANNOT_MEET_TOOL}.`]
        }
        return []
    })
    if (faults.length > 0) {
        return { text: notAnswered(faults.join(' ')), state: start }
    }
    const why = OUTSIDE_THE_RECORD_KINDS[kind]
    const marked = names.reduce((sofar, name) => sofar.withMark(name, { ...(sofar.markOf(name) as Persisted), status: 'met', why }), checklist as PlanEntryChecklist)
    return { text: `Outside the record: ${names.join(', ')} (${why}).`, state: marked.into(start) }
}

/** `outsideTheRecord`'s spec under its words: the entries, and one of the two kinds. */
export const outsideTheRecordSpecOf = (words: OutsideTheRecordWording): ToolSpec => ({
    name: OUTSIDE_THE_RECORD_TOOL,
    description: words.description,
    inputSchema: {
        type: 'object',
        properties: {
            entries: { type: 'array', items: { type: 'string' }, description: words.entries },
            kind: { type: 'string', enum: KIND_NAMES, description: words.kind },
        },
        required: ['entries', 'kind'],
    },
})

/** `assertPositions`' spec under its words: the assertions, each a thing, a place, a placement and the entries it carries out, required whole. */
export const assertPositionsSpecOf = (words: AssertPositionsWording): ToolSpec => ({
    name: ASSERT_POSITIONS_TOOL,
    description: words.description,
    inputSchema: {
        type: 'object',
        properties: {
            assertions: {
                type: 'array',
                description: words.assertions,
                items: {
                    type: 'object',
                    properties: {
                        thing: { type: 'string', description: words.thing },
                        place: { type: 'string', description: words.place },
                        placement: { type: 'string', enum: REQUIRED_HOW_VALUES, description: words.placement },
                        marksMet: { type: 'array', items: { type: 'string' }, description: words.marksMet },
                    },
                    required: ['thing', 'place', 'placement', 'marksMet'],
                },
            },
        },
        required: ['assertions'],
    },
})

/** A refused stub or gated `cannotMeet`: why, and nothing ended. */
const notEnded = (fault: string): string => `Not ended: ${fault}`

/** The relations the record shows between two things, on either as their subject, each as "[a] tied to [b]" (`Associated` is no relation a stub ends). */
const relationsBetween = (relations: { subject: string; relation: SceneRelation }[], one: string, other: string): string[] => relations
    .filter(({ subject, relation }) => relation.kind !== 'Associated' && relation.target.kind === 'thing'
        && ((subject === one && relation.target.handle === other) || (subject === other && relation.target.handle === one)))
    .map(({ subject, relation }) => `[${subject}] ${relation.kind === 'Custom' ? relation.label : 'secured to'} [${subject === one ? other : one}]`)

/** Every relation in the scene as the recorded changes leave it, with its subject. */
const sceneRelations = async (state: PersistToolsState): Promise<{ subject: string; relation: SceneRelation }[]> => {
    const after = await sceneAfter(state.world, state.moves, state.handles)
    if (after.verdict !== 'legal') {
        throw new Error(`lastingSplit: the accepted moves no longer dry-run (${after.reason})`)
    }
    return Object.entries(after.scene.things).flatMap(([subject, { relations }]) => relations.map((relation) => ({ subject, relation })))
}

/** Each stub's inputs beside `marksMet`: the handles code checks in the scene, and the words it reasons with. */
export const STUB_INPUTS: Record<StubTool, { handles: string[]; words?: string }> = {
    [CHANGE_THING_TOOL]: { handles: ['thing'], words: 'change' },
    [SET_STATE_TOOL]: { handles: ['thing'], words: 'state' },
    [RELATE_TOOL]: { handles: ['thing', 'other'], words: 'relation' },
    [UNRELATE_TOOL]: { handles: ['thing', 'other'] },
}

/**
 * Why a stub ends the command, in code's words, from its checked inputs (each handle as the scene names it); or, for `unrelate`, a refusal
 * for the scene where the record shows no relation between the two.
 */
export const stubReason = async (tool: StubTool, state: PersistToolsState, names: string[], words: string | undefined): Promise<{ reason: string } | { scene: string }> => {
    const [thing, other] = names
    switch (tool) {
        case CHANGE_THING_TOOL: return { reason: `there's no way to record a change to ${thing} yet (${words})` }
        case SET_STATE_TOOL: return { reason: `there's no way to record ${thing}'s state yet (${words})` }
        case RELATE_TOOL: return { reason: `there's no way to record ${thing} ${words} ${other} yet` }
        case UNRELATE_TOOL: {
            const between = relationsBetween(await sceneRelations(state), bareHandle(thing), bareHandle(other))
            if (between.length === 0) {
                return { scene: `the record shows nothing joining ${thing} and ${other}.` }
            }
            return { reason: `there's no way to record ${between.map((relation) => relation.replace(/^(\[[^\]]+\]) /, '$1 no longer ')).join(' and ')} yet` }
        }
    }
}

/**
 * A stub (Slice 4g): its inputs checked, then its entries ended (CS-14 (b)). A field missing or empty, or a `marksMet` that isn't a list of
 * ids, names an entry the plan hasn't, or names none still open, refuses it for its shape, with no claim. A handle the scene lacks, or for
 * `unrelate` no relation in the record between the two, refuses it for the scene, the open entries it named claimed with why. Accepted,
 * it writes nothing: the open entries it names are marked `cannotMeet`, with its reason, and the command ends as `cannotRecord`.
 */
export const stubHandlerOf = (tool: StubTool): LoopTool<PersistToolsState>['handle'] => async (given, input): Promise<ToolStep<PersistToolsState>> => {
    if (given.end !== undefined) {
        return { error: ENDED }
    }
    const { state: start, ...checklist } = planEntriesOf(given)
    const { handles, words } = STUB_INPUTS[tool]
    const fields = [...handles, ...(words === undefined ? [] : [words])]
    const missing = fields.filter((field) => typeof input[field] !== 'string' || (input[field] as string).trim() === '')
    if (missing.length > 0) {
        return { text: notEnded(`${missing.join(' and ')} must ${missing.length === 1 ? 'be' : 'each be'} given as a string.`), state: start }
    }
    const { marksMet } = input
    if (!Array.isArray(marksMet) || marksMet.length === 0 || !marksMet.every((id) => typeof id === 'string' && id.trim() !== '')) {
        return { text: notEnded('marksMet must name the steps or consequences this carries out, by their ids.'), state: start }
    }
    const ids = [...new Set((marksMet as string[]).map((id) => id.trim()))]
    const unknown = ids.find((id) => checklist.markOf(id) === undefined)
    if (unknown !== undefined) {
        return { text: notEnded(LASTING_WORDS.unknown(unknown)), state: start }
    }
    const open = ids.filter((id) => isOpen(checklist, id))
    if (open.length === 0) {
        return { text: notEnded(ids.map(LASTING_WORDS.alreadySettled).join(' ')), state: start }
    }
    const sceneClaim = (why: string): ToolStep<PersistToolsState> => (
        { text: notEnded(`${why} ${LASTING_WORDS.openEntries}: ${open.join(', ')}.`), state: claimed(checklist, open, why).checklist.into(start) }
    )
    const names: string[] = []
    for (const field of handles) {
        const id = thingOf(start, input[field] as string)
        if (isError(id)) {
            return sceneClaim(id.error)
        }
        names.push(studyPlaceName(start, id))
    }
    const why = await stubReason(tool, start, names, words === undefined ? undefined : (input[words] as string).trim())
    if ('scene' in why) {
        return sceneClaim(`${why.scene.charAt(0).toUpperCase()}${why.scene.slice(1)}`)
    }
    const marked = open.reduce((sofar, id) => sofar.withMark(id, { ...unclaimed(sofar.markOf(id) as Persisted), status: 'cannotMeet', why: why.reason }), checklist as PlanEntryChecklist)
    return {
        text: `Ended with nothing changed: ${why.reason}. Answers: ${open.join(', ')}.`,
        state: marked.into({ ...start, end: { cannotRecord: open.map((id) => `${id}: ${why.reason}`).join('; ') } }),
    }
}

/**
 * `cannotMeet` gated on an attempt (Slice 4g, CS-15): the entries named, by id alone, each one the record has refused (it carries a
 * claim), marked `cannotMeet` with that claim, and the command ended as `cannotRecord` with the claims as its reason. Any fault refuses
 * the whole call and ends nothing: not a list of ids, an id no entry has, an entry already answered, or one not refused (no claim).
 */
export const gatedCannotMeetHandler: LoopTool<PersistToolsState>['handle'] = (given, { entries: ids }): ToolStep<PersistToolsState> => {
    if (given.end !== undefined) {
        return { error: ENDED }
    }
    const { state: start, ...checklist } = planEntriesOf(given)
    if (!Array.isArray(ids) || ids.length === 0 || ids.some((id) => typeof id !== 'string' || id.trim() === '')) {
        return { error: notEnded('entries must be a list of the ids of the steps and consequences the record refused, as the plan shows them.') }
    }
    const names = [...new Set((ids as string[]).map((id) => id.trim()))]
    const faults = names.flatMap((name) => {
        const mark = checklist.markOf(name)
        if (mark === undefined) {
            return [LASTING_WORDS.unknown(name)]
        }
        if (!isOpen(checklist, name)) {
            return [LASTING_WORDS.alreadySettled(name)]
        }
        if (mark.claim === undefined) {
            return [`${name} hasn't been refused by the record. Try a change for it first, or answer it with ${STUB_TOOLS.join(', ').replace(/, ([^,]+)$/, ' or $1')}. ${CANNOT_MEET_TOOL} answers only what the record has refused.`]
        }
        return []
    })
    if (faults.length > 0) {
        return { error: notEnded(faults.join(' ')) }
    }
    const reasons = names.map((name) => ({ name, claim: inParentheses(checklist.markOf(name)?.claim as string) }))
    const marked = reasons.reduce((sofar, { name, claim }) => sofar.withMark(name, { ...unclaimed(sofar.markOf(name) as Persisted), status: 'cannotMeet', why: claim }), checklist as PlanEntryChecklist)
    return {
        text: `Ended with nothing changed: ${reasons.map(({ name, claim }) => `${name} (${claim})`).join('; ')}.`,
        state: marked.into({ ...start, end: { cannotRecord: reasons.map(({ name, claim }) => `${name}: ${claim}`).join('; ') } }),
    }
}

/** `cannotMeet`'s spec by id alone: its entries. */
export const gatedCannotMeetSpecOf = (words: CannotMeetIdsWording): ToolSpec => ({
    name: CANNOT_MEET_TOOL,
    description: words.description,
    inputSchema: {
        type: 'object',
        properties: { entries: { type: 'array', items: { type: 'string' }, description: words.entries } },
        required: ['entries'],
    },
})

export type StubWording = ChangeThingWording | SetStateWording | RelateWording | UnrelateWording

/** A stub's spec under its words: its handles, its words where it has them, and `marksMet`, each required. */
export const stubSpecOf = (tool: StubTool, words: StubWording): ToolSpec => {
    const { handles, words: field } = STUB_INPUTS[tool]
    const fields = [...handles, ...(field === undefined ? [] : [field])]
    const said = words as Record<string, string>
    return {
        name: tool,
        description: words.description,
        inputSchema: {
            type: 'object',
            properties: {
                ...Object.fromEntries(fields.map((name) => [name, { type: 'string', description: said[name] }])),
                marksMet: { type: 'array', items: { type: 'string' }, description: words.marksMet },
            },
            required: [...fields, 'marksMet'],
        },
    }
}

/** The stubs' words a draft gives, or the stubs it lacks; a draft with none runs without the stubs and the gate. */
const stubWordsOf = (wording: StudyWording): Record<StubTool, StubWording> | { missing: StubTool[] } | undefined => {
    const given = STUB_TOOLS.filter((tool) => wording[tool] !== undefined)
    if (given.length === 0) {
        return undefined
    }
    const missing = STUB_TOOLS.filter((tool) => wording[tool] === undefined)
    return missing.length > 0 ? { missing } : Object.fromEntries(STUB_TOOLS.map((tool) => [tool, wording[tool] as StubWording])) as Record<StubTool, StubWording>
}

const onlyLastingSplit = onlyStudyTools('lastingSplit', 'lasting-split')

/** The plan as the node takes it: classified, checked again since it crossed an edge (`ClassifiedPlan`). */
export const classifiedInputs = (inputs: TryToPersistInputs): TryToPersistInputs => {
    if (!isClassifiedPlan(inputs.plan)) {
        throw new Error('lastingSplit: the plan is not classified: every step without sub-steps needs its durability (the template\'s classify node)')
    }
    return inputs
}

/**
 * The lasting split's tools under a draft's words: `changePositions` with `marksMet` and no `id`, answering in the study scene, and
 * `assertPositions` and `outsideTheRecord`, each ending with the phase line; `cannotMeet` over entries; and `narrate`, `finish` under its name.
 */
export const lastingSplitToolsFor = (config: TryToPersistStudyConfig): LoopTool<PersistToolsState>[] => {
    onlyLastingSplit(config)
    const { changePositions, assertPositions, outsideTheRecord, alreadyHolds, markMethod, cannotMeet, narrate } = config.studyWording ?? {}
    if (
        changePositions === undefined || changePositions.marksMet === undefined || changePositions.id !== undefined
        || assertPositions === undefined || outsideTheRecord === undefined || alreadyHolds !== undefined || markMethod !== undefined
        || (!isCannotMeetEntriesWording(cannotMeet) && !isCannotMeetIdsWording(cannotMeet)) || narrate === undefined
    ) {
        throw new Error('lastingSplit: lastingSplit needs studyWording for changePositions (with marksMet, without id), assertPositions, outsideTheRecord, cannotMeet (over entries) and narrate, and none for alreadyHolds or markMethod')
    }
    const stubs = stubWordsOf(config.studyWording ?? {})
    if (stubs !== undefined && 'missing' in stubs) {
        throw new Error(`lastingSplit: a draft with stubs has all four; missing ${stubs.missing.join(', ')}`)
    }
    if ((stubs === undefined) !== isCannotMeetEntriesWording(cannotMeet)) {
        throw new Error('lastingSplit: the stubs come with cannotMeet by id alone (entries, no entry or reason), and cannotMeet by id alone with the stubs')
    }
    const names: ArgumentNames = changePositions.names ?? {}
    const changes = renamedTool({ spec: changePositionsSpecOf(changePositions), handle: lastingChangePositionsHandler(shownName(names)) }, names)
    const [, finish] = persistToolsFor(config.wording ?? DEFAULT_PERSIST_WORDING)
    const phased = withPhaseLineOf(LASTING_WORDS)
    const scene = [
        phased(studySceneAnswers(config)(changes)),
        phased({ spec: assertPositionsSpecOf(assertPositions), handle: assertPositionsHandler((code) => code) }),
        phased({ spec: outsideTheRecordSpecOf(outsideTheRecord), handle: outsideTheRecordHandler }),
    ]
    if (stubs === undefined) {
        return [
            ...scene,
            { spec: cannotMeetEntriesSpecOf(cannotMeet as Parameters<typeof cannotMeetEntriesSpecOf>[0]), handle: cannotMeetHandlerOf(LASTING_WORDS) },
            narrateToolOf(LASTING_WORDS)(finish, narrate.description),
        ]
    }
    return [
        ...scene,
        ...STUB_TOOLS.map((tool) => ({ spec: stubSpecOf(tool, stubs[tool]), handle: stubHandlerOf(tool) })),
        { spec: gatedCannotMeetSpecOf(cannotMeet as CannotMeetIdsWording), handle: gatedCannotMeetHandler },
        narrateToolOf(STUBBED_WORDS)(finish, narrate.description),
    ]
}

/**
 * The loop of the lasting split: a classified plan shown in persist's view under `leaves` (a passing step as `- in passing,`), every entry
 * open and no claims at the start. Its round runs the scene's calls and assertions in call order, then `cannotMeet`, then `narrate`
 * (`rank`); code stops it once the command has ended (`done`); a turn ended with the command open is reminded once with what remains.
 * Its tools' version is its own, written out (3 since 2026-12-31: the stubs and the gate, Slice 4g; 2 since 2026-12-30: `outsideTheRecord`,
 * and the reminder naming it)
 * (graphHarness AGENT.md, Versions: "A tool loop's code is versioned by hand, per node").
 */
export const tryToPersistLastingSplitNode = toolLoopNode({
    config: tryToPersistStudyNode.config as TryToPersistStudyConfig,
    render: (inputs: TryToPersistInputs, config: TryToPersistStudyConfig): string => checklistRender('leaves')(classifiedInputs(inputs), config),
    tools: {
        ...tryToPersistStudyNode.tools,
        version: 3,
        initial: (inputs: TryToPersistInputs, config: TryToPersistStudyConfig): PersistToolsState => {
            onlyLastingSplit(config)
            const { plan } = classifiedInputs(inputs)
            const stubbed = stubWordsOf(config.studyWording ?? {}) === undefined ? {} : { stubbed: true as const }
            return { ...tryToPersistStudyNode.tools.initial(inputs, config), ...planChecklistStart(plan, 'leaves'), ...stubbed } as PersistToolsState
        },
        tools: lastingSplitToolsFor,
        remind: lastingSplitReminder,
        rank: lastingSplitRank,
        done: criteriaStateDone,
    },
})
