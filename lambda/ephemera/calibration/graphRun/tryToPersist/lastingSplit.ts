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
// `"studyTools": "lastingSplit"` on its own node and template (`tryToPersistLastingSplit`, template.ts). Study code.
//
import { isClassifiedPlan } from '../../../dataSource/actions/tryToPersist/persistPlan'
import { currentPlaceOf, destinationOf, isError, persistToolsFor, thingOf, type ArgumentName, type PersistToolsState } from '../../../dataSource/actions/tryToPersist/persistTools'
import { DEFAULT_PERSIST_WORDING } from '../../../dataSource/actions/tryToPersist/persistWording'
import type { TryToPersistInputs } from '../../../dataSource/actions/tryToPersist/tryToPersistNode'
import { toolLoopNode } from '../../../llm/graph'
import { renamedTool, shownName, type ArgumentNames, type LoopTool, type ToolSpec, type ToolStep } from '../../../llm/toolLoop'
import type { Persisted } from '../../../dataSource/actions/actionPlan/actionPlan'
import {
    CANNOT_MEET_TOOL, cannotMeetHandlerOf, checklistRankOf, checklistReminderOf, criteriaStateDone, inParentheses, isOpen, narrateToolOf,
    planChecklistStart, planEntriesOf, unclaimed, withPhaseLineOf, type ChecklistWords, type PlanChecklistState, type PlanEntryChecklist,
} from './criteriaStateTools'
import { marksOf, PAIRED_WORDS } from './pairedMoves'
import { cannotMeetEntriesSpecOf } from './planChecklist'
import {
    applyChanges, CHANGE_POSITIONS_TOOL, changePositionsSpecOf, checkedChanges, checklistRender, ENDED, isCannotMeetEntriesWording, onlyStudyTools, positionHolds,
    REQUIRED_HOW_VALUES, SCENE_NOW, studyPlaceName, studySceneAnswers, tryToPersistStudyNode, type AssertPositionsWording, type MoveInput, type OutsideTheRecordWording,
    type TryToPersistStudyConfig,
} from './studyNode'

export const ASSERT_POSITIONS_TOOL = 'assertPositions'
export const OUTSIDE_THE_RECORD_TOOL = 'outsideTheRecord'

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

const KIND_NAMES = Object.keys(OUTSIDE_THE_RECORD_KINDS) as OutsideTheRecordKind[]
const isKind = (value: unknown): value is OutsideTheRecordKind => typeof value === 'string' && (KIND_NAMES as string[]).includes(value)

/** The state under the lasting split: the plan's checklist, each entry's mark inline on the plan, a refused change's claim among them (rule 3). */
export type LastingSplitState = PlanChecklistState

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

export const lastingSplitReminder = checklistReminderOf(LASTING_WORDS)
export const lastingSplitRank = checklistRankOf(LASTING_WORDS)

/** The entries an answer carries out: each open one met, its claim cleared, and the line saying which (no `dependsUpon`: an entry is an event). */
const carriedOut = (checklist: PlanEntryChecklist, ids: string[]): { checklist: PlanEntryChecklist; line: string } => {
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

/** The argument paths of `assertPositions`, as `checkedChanges` and `marksOf` name a change's. */
const ASSERTION_PATHS: Readonly<Record<string, string>> = {
    changes: 'assertions', 'changes.thing': 'thing', 'changes.newPlace': 'place', 'changes.placement': 'placement', 'changes.marksMet': 'marksMet',
}

/** Each assertion as a change, its `place` as `newPlace`, so it is checked as a change is. */
const asChanges = (assertions: unknown): unknown => (Array.isArray(assertions)
    ? assertions.map((assertion) => {
        if (typeof assertion !== 'object' || assertion === null || Array.isArray(assertion)) {
            return assertion
        }
        const { place, ...rest } = assertion as Record<string, unknown>
        return { ...rest, newPlace: place }
    })
    : assertions)

/** Where a thing is in the record as the recorded changes leave it ("[cup1] is on [table1]"), or why it can't be said. */
const whereNow = async (state: PersistToolsState, given: string): Promise<string> => {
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

const onlyLastingSplit = onlyStudyTools('lastingSplit', 'lasting-split')

/** The plan as the node takes it: classified, checked again since it crossed an edge (`ClassifiedPlan`). */
const classifiedInputs = (inputs: TryToPersistInputs): TryToPersistInputs => {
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
        || assertPositions === undefined || outsideTheRecord === undefined || alreadyHolds !== undefined || markMethod !== undefined || !isCannotMeetEntriesWording(cannotMeet) || narrate === undefined
    ) {
        throw new Error('lastingSplit: lastingSplit needs studyWording for changePositions (with marksMet, without id), assertPositions, outsideTheRecord, cannotMeet (over entries) and narrate, and none for alreadyHolds or markMethod')
    }
    const names: ArgumentNames = changePositions.names ?? {}
    const changes = renamedTool({ spec: changePositionsSpecOf(changePositions), handle: lastingChangePositionsHandler(shownName(names)) }, names)
    const [, finish] = persistToolsFor(config.wording ?? DEFAULT_PERSIST_WORDING)
    const phased = withPhaseLineOf(LASTING_WORDS)
    return [
        phased(studySceneAnswers(config)(changes)),
        phased({ spec: assertPositionsSpecOf(assertPositions), handle: assertPositionsHandler((code) => code) }),
        phased({ spec: outsideTheRecordSpecOf(outsideTheRecord), handle: outsideTheRecordHandler }),
        { spec: cannotMeetEntriesSpecOf(cannotMeet), handle: cannotMeetHandlerOf(LASTING_WORDS) },
        narrateToolOf(LASTING_WORDS)(finish, narrate.description),
    ]
}

/**
 * The loop of the lasting split: a classified plan shown in persist's view under `leaves` (a passing step as `- in passing,`), every entry
 * open and no claims at the start. Its round runs the scene's calls and assertions in call order, then `cannotMeet`, then `narrate`
 * (`rank`); code stops it once the command has ended (`done`); a turn ended with the command open is reminded once with what remains.
 * Its tools' version is its own, written out (2 since 2026-12-30: `outsideTheRecord`, and the reminder naming it)
 * (graphHarness AGENT.md, Versions: "A tool loop's code is versioned by hand, per node").
 */
export const tryToPersistLastingSplitNode = toolLoopNode({
    config: tryToPersistStudyNode.config as TryToPersistStudyConfig,
    render: (inputs: TryToPersistInputs, config: TryToPersistStudyConfig): string => checklistRender('leaves')(classifiedInputs(inputs), config),
    tools: {
        ...tryToPersistStudyNode.tools,
        version: 2,
        initial: (inputs: TryToPersistInputs, config: TryToPersistStudyConfig): PersistToolsState => {
            onlyLastingSplit(config)
            const { plan } = classifiedInputs(inputs)
            return { ...tryToPersistStudyNode.tools.initial(inputs, config), ...planChecklistStart(plan, 'leaves') } as PersistToolsState
        },
        tools: lastingSplitToolsFor,
        remind: lastingSplitReminder,
        rank: lastingSplitRank,
        done: criteriaStateDone,
    },
})
