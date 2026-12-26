//
// The lasting split (the lastingSplit plan, Slice 1; LS-1 to LS-8): paired moves (pairedMoves.ts) on a plan whose steps are already
// classified `lasting` or `passing` (tryToPersist/classifiablePlan.ts, `ClassifiedPlan`), so persist sees only the entries that leave something lasting, and
// every answer it gives but `cannotMeet` is tested by the dry run. Persist's view under `leaves` (tryToPersist/persistPlanView.ts) makes a
// passing step no entry: its line stays, as `- in passing, <says>`, for context.
//
// **The tools:**
// - `changePositions` with `marksMet`, as paired moves have it: edge (a) (every change names an entry) and rule 3 (a refused change's
//   claim) kept. **No supersession** (LS-8, the user): an entry is an event, done when the change carrying it out was recorded, so a later
//   change moving the same thing (the mug set back) reopens nothing. No per-change keys, no `dependsUpon`.
// - `assertPositions` (LS-3, the user; the name mine): "[X] is `on` [Y]", carrying out the entries it names, as a change does, but a claim
//   rather than a write. Code checks it at its place in the loop's dry run, against the record as the changes recorded before it leave it
//   (`positionHolds`, the already-so change's own test), so it ranks with `changePositions`, in call order. One that holds carries out its
//   entries; one that doesn't leaves them open with where the thing is. An entry a refused change claimed can't be answered by it (rule
//   3). It writes no move: the first **loop-only** kind (tryToPersist/AGENT.md, "The loop's language and commit's").
// - `cannotMeet` and `narrate`, the checklist platform's. No `markMethod` (it left persist: a step that leaves nothing lasting is the
//   classification's) and no `alreadyHolds` (on the model's word).
//
// `"studyTools": "lastingSplit"` on its own node and template (`tryToPersistLastingSplit`, template.ts). Study code.
//
import { isClassifiedPlan } from '../../../dataSource/actions/tryToPersist/classifiablePlan'
import { currentPlaceOf, destinationOf, isError, persistToolsFor, thingOf, type ArgumentName, type PersistToolsState } from '../../../dataSource/actions/tryToPersist/persistTools'
import { DEFAULT_PERSIST_WORDING } from '../../../dataSource/actions/tryToPersist/persistWording'
import { tryToPersistPrompt, type TryToPersistInputs } from '../../../dataSource/actions/tryToPersist/tryToPersistNode'
import { toolLoopNode } from '../../../llm/graph'
import { renamedTool, shownName, type ArgumentNames, type LoopTool, type ToolSpec, type ToolStep } from '../../../llm/toolLoop'
import {
    CANNOT_MEET_TOOL, cannotMeetHandlerOf, checklistOf, checklistOfEntries, checklistRankOf, checklistReminderOf, criteriaStateDone, inParentheses,
    narrateToolOf, withPhaseLineOf, type ChecklistWords, type CriteriaState,
} from './criteriaStateTools'
import { marksOf, PAIRED_WORDS, pairedEntries, type PairedMovesState } from './pairedMoves'
import { cannotMeetEntriesSpecOf, type PlanEntry } from './planChecklist'
import {
    actorOf, applyChanges, CHANGE_POSITIONS_TOOL, changePositionsSpecOf, checkedChanges, ENDED, isCannotMeetEntriesWording, positionHolds, REQUIRED_HOW_VALUES,
    SCENE_NOW, studyPlaceName, studySceneAnswers, studySceneText, tryToPersistStudyNode, type AssertPositionsWording, type MoveInput,
    type TryToPersistStudyConfig,
} from './studyNode'

export const ASSERT_POSITIONS_TOOL = 'assertPositions'

/** The state under the lasting split: the plan's checklist, and each entry a refused change claimed, with the record's reason (rule 3). */
export type LastingSplitState = CriteriaState<PlanEntry> & { claims: Record<string, string> }

const lastingOf = (state: PersistToolsState): LastingSplitState => {
    const checklist = checklistOf(state) as CriteriaState<PlanEntry>
    return { ...checklist, claims: (state as Partial<LastingSplitState>).claims ?? {} }
}

/** The ways to answer an entry, in the reminder, a refused `narrate` and the refusals. */
const ANSWER_TOOLS = `${CHANGE_POSITIONS_TOOL}, ${ASSERT_POSITIONS_TOOL} or ${CANNOT_MEET_TOOL}`

/**
 * The lasting split's words on the checklist platform: paired moves' "answered" (draft 37), with its own answer tools. No tool marks an
 * entry on the model's word, so none ranks after the scene's calls: `assertPositions` runs in call order with `changePositions` (LS-3).
 */
export const LASTING_WORDS: ChecklistWords = {
    ...PAIRED_WORDS,
    markTools: [],
    askToMark: `Answer each with ${ANSWER_TOOLS}`,
}

export const lastingSplitReminder = checklistReminderOf(LASTING_WORDS)
export const lastingSplitRank = checklistRankOf(LASTING_WORDS)

/** The entries an answer carries out: each open one met, its claim cleared, and the line saying which (no `dependsUpon`: LS-8). */
const carriedOut = (state: LastingSplitState, ids: string[]): { state: LastingSplitState; line: string } => {
    const open = ids.filter((id) => state.checklist.some(({ name, status }) => name === id && status === 'open'))
    const settled = ids.filter((id) => !open.includes(id))
    const checklist = state.checklist.map((entry) => (open.includes(entry.name) ? { ...entry, status: 'met' as const } : entry))
    const claims = Object.fromEntries(Object.entries(state.claims).filter(([name]) => !open.includes(name)))
    const line = [
        ...(open.length === 0 ? [] : [`Carries out: ${open.join(', ')}.`]),
        ...settled.map(LASTING_WORDS.alreadySettled),
    ].join(' ')
    return { state: { ...state, checklist, claims }, line }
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
    const start = lastingOf(given)
    const checked = checkedChanges(arg, start, changes)
    const marks = 'error' in checked ? checked : marksOf(arg, start as PairedMovesState, changes as unknown[])
    if ('error' in checked || 'error' in marks) {
        return { text: `Not recorded: ${'error' in checked ? checked.error : (marks as { error: string }).error}\nNothing was changed.`, state: start }
    }
    const { current, outcomes, sceneText } = await applyChanges(arg, start, checked.inputs.map((input, index) => ({ index, input })))
    let state = { ...start, ...current } as LastingSplitState
    const changeLines: string[] = []
    const notRecorded: { index: number; line: string }[] = []
    outcomes.forEach((outcome) => {
        const ids = (marks as string[][])[outcome.index]
        if (outcome.kind === 'refused') {
            const open = ids.filter((id) => state.checklist.some(({ name, status }) => name === id && status === 'open'))
            state = { ...state, claims: { ...state.claims, ...Object.fromEntries(open.map((id) => [id, outcome.error])) } }
            notRecorded.push({ index: outcome.index, line: `Not recorded: ${outcome.error}${open.length === 0 ? '' : ` ${LASTING_WORDS.openEntries}: ${open.join(', ')}.`}` })
            return
        }
        const step = carriedOut(state, ids)
        state = step.state
        changeLines.push(step.line === '' ? outcome.line : `${outcome.line} ${step.line}`)
    })
    const lines = [...changeLines, ...notRecorded.sort((a, b) => a.index - b.index).map(({ line }) => line)]
    return { text: (lines.length === 0 ? ['No changes.'] : lines).join('\n') + `${SCENE_NOW}${sceneText}`, state }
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
    const start = lastingOf(given)
    const named: ArgumentName = (code) => arg(ASSERTION_PATHS[code] ?? code)
    const changes = asChanges(assertions)
    const checked = checkedChanges(named, start, changes, 'Assertion')
    const marks = 'error' in checked ? checked : marksOf(named, start as PairedMovesState, changes as unknown[], 'Assertion')
    if ('error' in checked || 'error' in marks) {
        return { text: `Not answered: ${'error' in checked ? checked.error : (marks as { error: string }).error}\nNothing was answered.`, state: start }
    }
    let state = start
    const lines: string[] = []
    for (const [index, input] of checked.inputs.entries()) {
        const ids = (marks as string[][])[index]
        const claimed = ids.filter((id) => state.claims[id] !== undefined && state.checklist.some(({ name, status }) => name === id && status === 'open'))
        const free = ids.filter((id) => !claimed.includes(id))
        const holds = await positionHolds(state, input as MoveInput)
        const claimLines = claimed.map((id) => `Not answered: ${id} was claimed by a change that was not recorded (${inParentheses(state.claims[id])}); record a change that carries it out, or answer it with ${CANNOT_MEET_TOOL}.`)
        if (holds === undefined) {
            const open = free.filter((id) => state.checklist.some(({ name, status }) => name === id && status === 'open'))
            const destination = destinationOf(state, input.to)
            const why = isError(destination) ? destination.error : await whereNow(state, input.thing)
            lines.push(`Does not hold: ${why}${open.length === 0 ? '' : ` ${LASTING_WORDS.openEntries}: ${open.join(', ')}.`}`, ...claimLines)
            continue
        }
        const step = carriedOut(state, free)
        state = step.state
        lines.push(step.line === '' ? `Holds: ${holds}.` : `Holds: ${holds}. ${step.line}`, ...claimLines)
    }
    return { text: lines.join('\n'), state }
}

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

const onlyLastingSplit = (config: TryToPersistStudyConfig): void => {
    if (config.studyTools !== 'lastingSplit') {
        throw new Error(`lastingSplit: the lasting-split template runs "studyTools": "lastingSplit" only, not ${JSON.stringify(config.studyTools)}`)
    }
}

/** The plan as the node takes it: classified, checked again since it crossed an edge (`ClassifiedPlan`). */
const classifiedInputs = (inputs: TryToPersistInputs): TryToPersistInputs => {
    if (!isClassifiedPlan(inputs.plan)) {
        throw new Error('lastingSplit: the plan is not classified: every step without sub-steps needs its effect (the template\'s classify node)')
    }
    return inputs
}

/**
 * The lasting split's tools under a draft's words: `changePositions` with `marksMet` and no `id`, answering in the study scene, and
 * `assertPositions`, each ending with the phase line; `cannotMeet` over entries; and `narrate`, `finish` under its name.
 */
export const lastingSplitToolsFor = (config: TryToPersistStudyConfig): LoopTool<PersistToolsState>[] => {
    onlyLastingSplit(config)
    const { changePositions, assertPositions, alreadyHolds, markMethod, cannotMeet, narrate } = config.studyWording ?? {}
    if (
        changePositions === undefined || changePositions.marksMet === undefined || changePositions.id !== undefined
        || assertPositions === undefined || alreadyHolds !== undefined || markMethod !== undefined || !isCannotMeetEntriesWording(cannotMeet) || narrate === undefined
    ) {
        throw new Error('lastingSplit: lastingSplit needs studyWording for changePositions (with marksMet, without id), assertPositions, cannotMeet (over entries) and narrate, and none for alreadyHolds or markMethod')
    }
    const names: ArgumentNames = changePositions.names ?? {}
    const changes = renamedTool({ spec: changePositionsSpecOf(changePositions), handle: lastingChangePositionsHandler(shownName(names)) }, names)
    const [, finish] = persistToolsFor(config.wording ?? DEFAULT_PERSIST_WORDING)
    const phased = withPhaseLineOf(LASTING_WORDS)
    return [
        phased(studySceneAnswers(config)(changes)),
        phased({ spec: assertPositionsSpecOf(assertPositions), handle: assertPositionsHandler((code) => code) }),
        { spec: cannotMeetEntriesSpecOf(cannotMeet), handle: cannotMeetHandlerOf(LASTING_WORDS) },
        narrateToolOf(LASTING_WORDS)(finish, narrate.description),
    ]
}

/**
 * The loop of the lasting split: a classified plan shown in persist's view under `leaves` (a passing step as `- in passing,`), every entry
 * open and no claims at the start. Its round runs the scene's calls and assertions in call order, then `cannotMeet`, then `narrate`
 * (`rank`); code stops it once the command has ended (`done`); a turn ended with the command open is reminded once with what remains.
 */
export const tryToPersistLastingSplitNode = toolLoopNode({
    config: tryToPersistStudyNode.config as TryToPersistStudyConfig,
    render: (inputs: TryToPersistInputs, config: TryToPersistStudyConfig): string => {
        const { scene, actorName, plan } = classifiedInputs(inputs)
        const sceneText = studySceneText(config.studyScene ?? 'executor', config.studyRenderTemplates, actorOf(config, inputs))(scene.scene)
        return tryToPersistPrompt(sceneText, actorName, plan, (config.wording ?? DEFAULT_PERSIST_WORDING).instruction, 'leaves')
    },
    tools: {
        ...tryToPersistStudyNode.tools,
        initial: (inputs: TryToPersistInputs, config: TryToPersistStudyConfig): PersistToolsState => {
            onlyLastingSplit(config)
            const { plan } = classifiedInputs(inputs)
            return { ...tryToPersistStudyNode.tools.initial(inputs, config), ...checklistOfEntries(pairedEntries(plan)), claims: {} } as PersistToolsState
        },
        tools: lastingSplitToolsFor,
        remind: lastingSplitReminder,
        rank: lastingSplitRank,
        done: criteriaStateDone,
    },
})
