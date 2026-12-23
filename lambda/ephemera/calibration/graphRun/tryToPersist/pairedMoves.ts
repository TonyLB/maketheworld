//
// Paired moves (the paired-moves proof of concept, PM-1 to PM-6 in the criteriaState plan's paired-moves design section; drafts 34 to 37): the plan's checklist (planChecklist.ts), each scene
// change naming the entries it carries out. `changePositions` takes on every change a `marksMet`, the ids of the steps and consequences that
// change carries out, required and non-empty, and no `id`: a change recorded checks off its entries, and a change the record refuses leaves
// them open with its reason. An entry that needs no change is checked off with why: `alreadyHolds` (the scene already shows it) or
// `markMethod` (a step under another that leaves nothing the record keeps). `cannotMeet` and `narrate` are the plan checklist's.
//
// **The rules** (PM-2; the plan's Slice 1 build notes):
// - A change with no `marksMet`, an empty one, or an id no entry has refuses the whole call, with nothing changed (edge (a): every change
//   serves an entry).
// - **Supersession** (CS-7, keyed by change): code numbers each recorded change that writes a key (`placeOf:<thing>`); an entry it checks
//   off rests on that number. A later recorded change writing the same key reopens those entries before it checks off its own. An
//   already-so change writes nothing, may check off entries (the criteriaState plan's Slice 2 point 1, kept), and is never superseded.
// - **A refused change's claim** (rule 3): an entry a change named, where the record refused the change, can't then be checked off by
//   `alreadyHolds`; a later recorded change checking it off clears the claim. A call refused whole for its shape makes no claim.
//
// **The checklist is the plan's leaves** (the user, 2026-12-23, after run 35): a step with sub-steps is the heading of its sub-section, its
// words as their purpose, with no id and no status, since it is done exactly when its sub-steps and their consequences are. Only entries
// get ids, steps and consequences numbered apart in render order (`s1`…, `c1`…), so no id implies a parent. The plan checklist's ids and
// render are unchanged (planChecklist.ts).
//
// **`markMethod` takes any step** (the user, 2026-12-23, before run 36: CS-9's restriction lifted for this set): a top-level step that
// happens and leaves nothing the record keeps ("wave my hand jauntily") is method, since no other tool records it truly. A consequence is
// still refused: it is an outcome, not something that happens. The plan checklist keeps CS-9.
//
// **The term is "answer"** (draft 37, the attempt framing; the user's, 2026-12-23): the model tries to record the plan, and each tool call
// is its answer for the entries it names, a claim that can be wrong. Code's lines say "answered" and "still to answer", and the phase line
// once all are answered drops "so the record is complete". The plan checklist's and the criteria's lines are unchanged.
//
// `"studyTools": "pairedMoves"` on its own node and template (`tryToPersistPairedMoves`, template.ts). Study code.
//
import { viewPlan, type ActionPlan, type StepItem } from '../../../dataSource/actions/actionPlan/actionPlan'
import { persistToolsFor, type ArgumentName, type PersistToolsState } from '../../../dataSource/actions/tryToPersist/persistTools'
import { DEFAULT_PERSIST_WORDING } from '../../../dataSource/actions/tryToPersist/persistWording'
import { PERSIST_PLAN_VIEW, tryToPersistPrompt, type TryToPersistInputs } from '../../../dataSource/actions/tryToPersist/tryToPersistNode'
import { toolLoopNode } from '../../../llm/graph'
import { renamedTool, shownName, type ArgumentNames, type LoopTool, type ToolSpec, type ToolStep } from '../../../llm/toolLoop'
import {
    CANNOT_MEET_TOOL, cannotMeetHandlerOf, checklistOf, checklistOfEntries, checklistRankOf, checklistReminderOf, criteriaStateDone, fieldsOf,
    inParentheses, narrateToolOf, withPhaseLineOf, type ChecklistWords, type CriteriaState,
} from './criteriaStateTools'
import {
    cannotMeetEntriesSpecOf, entryLabelsOf, listToolSpec, MARK_METHOD_TOOL, markMethodHandlerOf, markMethodSpecOf, PLAN_WORDS, type MethodWords,
    type PlanEntry,
} from './planChecklist'
import {
    actorOf, applyChanges, CHANGE_POSITIONS_TOOL, changePositionsSpecOf, checkedChanges, ENDED, isCannotMeetEntriesWording, SCENE_NOW, studyPlaceName, studySceneAnswers,
    studySceneText, tryToPersistStudyNode, type AlreadyHoldsWording, type TryToPersistStudyConfig,
} from './studyNode'

export const ALREADY_HOLDS_TOOL = 'alreadyHolds'

/** Whether a step's items hold sub-steps: then it is a heading, not an entry. */
const hasSubSteps = (items: readonly StepItem[]): boolean => items.some(({ kind }) => kind === 'step')

/**
 * The plan's checklist under paired moves: its leaves in persist's view, in render order. Each step without sub-steps is an entry `s<n>`
 * (the plan's own step where it is a top-level one), each consequence an entry `c<n>`, numbered apart; a step with
 * sub-steps is a heading, and its items are visited in its place.
 */
export const pairedEntries = (plan: ActionPlan): PlanEntry[] => {
    const counts = { steps: 0, consequences: 0 }
    const entryOf = (name: string, path: string, kind: PlanEntry['kind'], says: string, ownStep: boolean): PlanEntry => ({ name, path, kind, says, ownStep, status: 'open' })
    const visit = (path: string, says: string, items: readonly StepItem[], ownStep: boolean): PlanEntry[] => [
        ...(hasSubSteps(items) ? [] : [entryOf(`s${++counts.steps}`, path, 'step', says, ownStep)]),
        ...items.flatMap((item) => (
            item.kind === 'step' ? visit(item.path, item.says, item.items, false)
                : item.kind === 'consequence' ? [entryOf(`c${++counts.consequences}`, item.path, 'consequence', item.says, false)]
                    : []
        )),
    ]
    return viewPlan(plan, PERSIST_PLAN_VIEW).steps.flatMap(({ path, says, items }) => visit(path, says, items, true))
}

/** The prompt: the study's, the plan rendered with each entry's id after its kind and each step with sub-steps as a heading. */
const pairedMovesRender = (inputs: TryToPersistInputs, config: TryToPersistStudyConfig): string => {
    const sceneText = studySceneText(config.studyScene ?? 'executor', config.studyRenderTemplates, actorOf(config, inputs))(inputs.scene.scene)
    const marks = { entryLabels: entryLabelsOf(pairedEntries(inputs.plan)), expandedSteps: 'headings' as const }
    return tryToPersistPrompt(sceneText, inputs.actorName, inputs.plan, (config.wording ?? DEFAULT_PERSIST_WORDING).instruction, marks)
}

/** The state under paired moves: the plan's checklist, and each entry a refused change claimed, with the record's reason (rule 3). */
export type PairedMovesState = CriteriaState<PlanEntry> & { claims: Record<string, string> }

const pairedOf = (state: PersistToolsState): PairedMovesState => {
    const checklist = checklistOf(state) as CriteriaState<PlanEntry>
    return { ...checklist, claims: (state as Partial<PairedMovesState>).claims ?? {} }
}

/** The ways to answer an entry, in the reminder, a refused `narrate` and the refusals. */
const ANSWER_TOOLS = `${CHANGE_POSITIONS_TOOL}, ${ALREADY_HOLDS_TOOL}, ${MARK_METHOD_TOOL} or ${CANNOT_MEET_TOOL}`

/**
 * The paired moves' words on the checklist platform: "answered", the instruction's term (draft 37, the attempt framing: each answer is
 * the model's claim, and closing every entry is not what makes the record right, so the settled phase line has no tail).
 */
export const PAIRED_WORDS: ChecklistWords & MethodWords = {
    markTools: [ALREADY_HOLDS_TOOL, MARK_METHOD_TOOL],
    askToMark: `Answer each with ${ANSWER_TOOLS}`,
    openEntries: 'Still to answer',
    allSettled: 'Every step and consequence is answered',
    settledTail: '',
    unknown: PLAN_WORDS.unknown,
    alreadySettled: (name) => `Already answered: ${name}.`,
    method: {
        marked: (name) => `Answered on your word: ${name}.`,
        refused: (name, why) => `Not answered: ${name} ${why}; answer it with ${CHANGE_POSITIONS_TOOL}, ${ALREADY_HOLDS_TOOL} or ${CANNOT_MEET_TOOL}.`,
        listError: 'steps must be a list of the steps you answer, each with entry and why.',
        entryError: (index) => `Entry ${index + 1}: entry and why must each be given as a string. Nothing was answered.`,
    },
    cannotMeet: PLAN_WORDS.cannotMeet,
}

export const pairedMovesReminder = checklistReminderOf(PAIRED_WORDS)
export const pairedMovesRank = checklistRankOf(PAIRED_WORDS)

/** Each change's `marksMet`, by its place in the call, each id once; or why the whole call is refused (build note 1). */
const marksOf = (arg: ArgumentName, state: PairedMovesState, changes: unknown[]): string[][] | { error: string } => {
    const marks: string[][] = []
    for (const [index, change] of changes.entries()) {
        const { marksMet } = fieldsOf(change)
        if (!Array.isArray(marksMet) || marksMet.length === 0 || !marksMet.every((id) => typeof id === 'string' && id.trim() !== '')) {
            return { error: `Change ${index + 1}: ${arg('changes.marksMet')} must name the steps or consequences this change carries out, by their ids.` }
        }
        const ids = [...new Set((marksMet as string[]).map((id) => id.trim()))]
        const unknown = ids.find((id) => !state.checklist.some(({ name }) => name === id))
        if (unknown !== undefined) {
            return { error: `Change ${index + 1}: ${PAIRED_WORDS.unknown(unknown)}` }
        }
        marks.push(ids)
    }
    return marks
}

/** The entries a change recorded checks off: each open one met, resting on its change (none for an already-so change), its claim cleared. */
const checkedOff = (state: PairedMovesState, ids: string[], key: string | undefined): { state: PairedMovesState; line: string } => {
    const open = ids.filter((id) => state.checklist.some(({ name, status }) => name === id && status === 'open'))
    const settled = ids.filter((id) => !open.includes(id))
    const checklist = state.checklist.map((entry) => (open.includes(entry.name) ? { ...entry, status: 'met' as const, dependsUpon: key === undefined ? [] : [key] } : entry))
    const claims = Object.fromEntries(Object.entries(state.claims).filter(([name]) => !open.includes(name)))
    const line = [
        ...(open.length === 0 ? [] : [`Carries out: ${open.join(', ')}.`]),
        ...settled.map(PAIRED_WORDS.alreadySettled),
    ].join(' ')
    return { state: { ...state, checklist, claims }, line }
}

/** A change recorded that writes keys: the earlier changes writing them superseded, the entries resting on those reopened (build note 4). */
const superseding = (state: PairedMovesState, key: string, writes: string[], thing: string): { state: PairedMovesState; lines: string[] } => {
    const superseded = state.actions.filter((action) => action.supersededBy === undefined && action.writes.some((written) => writes.includes(written))).map(({ id }) => id)
    const lines: string[] = []
    const checklist = state.checklist.map((entry) => {
        if (entry.status !== 'met' || !(entry.dependsUpon ?? []).some((dependency) => superseded.includes(dependency))) {
            return entry
        }
        lines.push(`Reopened: ${entry.name}; ${thing} has moved since.`)
        const { dependsUpon: _was, ...open } = entry
        return { ...open, status: 'open' as const }
    })
    const actions = state.actions.map((action) => (superseded.includes(action.id) ? { ...action, supersededBy: key } : action))
    return { state: { ...state, checklist, actions: [...actions, { id: key, writes }] }, lines }
}

/**
 * `changePositions` with `marksMet`: the study's checks and passes (`checkedChanges`, `applyChanges`), and before them each change's
 * `marksMet` checked. Each change recorded checks off the open entries it names; a change refused leaves them open, claimed with its
 * reason. Answers each change's line with what it checked off, the reopening lines, and the scene after.
 */
export const pairedChangePositionsHandler = (arg: ArgumentName): LoopTool<PersistToolsState>['handle'] => async (given, { changes }): Promise<ToolStep<PersistToolsState>> => {
    if (given.end !== undefined) {
        return { error: ENDED }
    }
    const start = pairedOf(given)
    const checked = checkedChanges(arg, start, changes)
    const marks = 'error' in checked ? checked : marksOf(arg, start, changes as unknown[])
    if ('error' in checked || 'error' in marks) {
        return { text: `Not recorded: ${'error' in checked ? checked.error : (marks as { error: string }).error}\nNothing was changed.`, state: start }
    }
    const { current, outcomes, sceneText } = await applyChanges(arg, start, checked.inputs.map((input, index) => ({ index, input })))
    let state = { ...start, ...current } as PairedMovesState
    const changeLines: string[] = []
    const notRecorded: { index: number; line: string }[] = []
    const reopened: string[] = []
    outcomes.forEach((outcome) => {
        const ids = (marks as string[][])[outcome.index]
        if (outcome.kind === 'refused') {
            const open = ids.filter((id) => state.checklist.some(({ name, status }) => name === id && status === 'open'))
            state = { ...state, claims: { ...state.claims, ...Object.fromEntries(open.map((id) => [id, outcome.error])) } }
            notRecorded.push({ index: outcome.index, line: `Not recorded: ${outcome.error}${open.length === 0 ? '' : ` ${PAIRED_WORDS.openEntries}: ${open.join(', ')}.`}` })
            return
        }
        let key: string | undefined
        if (outcome.kind === 'moved') {
            key = `change ${state.actions.length + 1}`
            const step = superseding(state, key, [`placeOf:${outcome.move.moved}`], studyPlaceName(state, outcome.move.moved))
            state = step.state
            reopened.push(...step.lines)
        }
        const step = checkedOff(state, ids, key)
        state = step.state
        changeLines.push(step.line === '' ? outcome.line : `${outcome.line} ${step.line}`)
    })
    const lines = [...changeLines, ...notRecorded.sort((a, b) => a.index - b.index).map(({ line }) => line), ...reopened]
    return { text: (lines.length === 0 ? ['No changes.'] : lines).join('\n') + `${SCENE_NOW}${sceneText}`, state }
}

/**
 * `alreadyHolds`: each named entry checked off as already so in the scene, on the model's word (nothing checks it, so the answer says so:
 * `Answered on your word: s1.`, draft 35's assertion framing, worded "answered" since draft 37), its `why` kept on its entry; any entry. An entry a refused change
 * claimed is not (rule 3), and the answer says why; an entry already checked off answers so. An entry missing its id or its `why` refuses
 * the call, and nothing is checked off. Answers each entry, without the scene.
 */
export const alreadyHoldsHandler: LoopTool<PersistToolsState>['handle'] = (given, { entries }) => {
    if (given.end !== undefined) {
        return { error: ENDED }
    }
    const start = pairedOf(given)
    if (!Array.isArray(entries) || entries.length === 0) {
        return { error: 'entries must be a list of the steps and consequences you answer, each with entry and why.' }
    }
    const holds: { name: string; why: string }[] = []
    for (const [index, given] of entries.entries()) {
        const { entry: name, why } = fieldsOf(given)
        if (typeof name !== 'string' || name.trim() === '' || typeof why !== 'string' || why.trim() === '') {
            return { error: PAIRED_WORDS.method.entryError(index) }
        }
        holds.push({ name: name.trim(), why: why.trim() })
    }
    let checklist = start.checklist
    const lines = holds.map(({ name, why }) => {
        const found = checklist.find((candidate) => candidate.name === name)
        if (found === undefined) {
            return PAIRED_WORDS.unknown(name)
        }
        if (found.status !== 'open') {
            return PAIRED_WORDS.alreadySettled(name)
        }
        const claim = start.claims[name]
        if (claim !== undefined) {
            return `Not answered: ${name} was claimed by a change that was not recorded (${inParentheses(claim)}); record a change that carries it out, or answer it with ${CANNOT_MEET_TOOL}.`
        }
        checklist = checklist.map((candidate) => (candidate.name === name ? { ...candidate, status: 'met' as const, why } : candidate))
        return `Answered on your word: ${name}.`
    })
    return { text: lines.join('\n'), state: { ...start, checklist } }
}

export const alreadyHoldsSpecOf = (words: AlreadyHoldsWording): ToolSpec => listToolSpec(ALREADY_HOLDS_TOOL, words.description, 'entries', words.entries, {
    entry: { type: 'string', description: words.entry },
    why: { type: 'string', description: words.why },
})

const onlyPairedMoves = (config: TryToPersistStudyConfig): void => {
    if (config.studyTools !== 'pairedMoves') {
        throw new Error(`pairedMoves: the paired-moves template runs "studyTools": "pairedMoves" only, not ${JSON.stringify(config.studyTools)}`)
    }
}

/**
 * The paired-moves tools under a draft's words: `changePositions` with `marksMet` and no `id`, answering in the study scene, then
 * `alreadyHolds` and `markMethod`, each ending with the phase line; `cannotMeet` over entries; and `narrate`, `finish` under its name.
 */
export const pairedMovesToolsFor = (config: TryToPersistStudyConfig): LoopTool<PersistToolsState>[] => {
    onlyPairedMoves(config)
    const { changePositions, alreadyHolds, markMethod, cannotMeet, narrate } = config.studyWording ?? {}
    if (
        changePositions === undefined || changePositions.marksMet === undefined || changePositions.id !== undefined
        || alreadyHolds === undefined || markMethod === undefined || !isCannotMeetEntriesWording(cannotMeet) || narrate === undefined
    ) {
        throw new Error('pairedMoves: pairedMoves needs studyWording for changePositions (with marksMet, without id), alreadyHolds, markMethod, cannotMeet (over entries) and narrate')
    }
    const names: ArgumentNames = changePositions.names ?? {}
    const changes = renamedTool({ spec: changePositionsSpecOf(changePositions), handle: pairedChangePositionsHandler(shownName(names)) }, names)
    const [, finish] = persistToolsFor(config.wording ?? DEFAULT_PERSIST_WORDING)
    const phased = withPhaseLineOf(PAIRED_WORDS)
    return [
        phased(studySceneAnswers(config)(changes)),
        phased({ spec: alreadyHoldsSpecOf(alreadyHolds), handle: alreadyHoldsHandler }),
        phased({ spec: markMethodSpecOf(markMethod), handle: markMethodHandlerOf(PAIRED_WORDS, 'accepted') }),
        { spec: cannotMeetEntriesSpecOf(cannotMeet), handle: cannotMeetHandlerOf(PAIRED_WORDS) },
        narrateToolOf(PAIRED_WORDS)(finish, narrate.description),
    ]
}

/**
 * The loop of paired moves: the plan shown with its entries' ids and its steps with sub-steps as headings, starting with every entry open
 * and no claims. Its
 * round runs the scene's calls first, then `alreadyHolds` and `markMethod` (`rank`); code stops it once the command has ended (`done`); a
 * turn ended with the command open is reminded once with what the checklist still needs. A new node, so its tools' version is the study
 * node's.
 */
export const tryToPersistPairedMovesNode = toolLoopNode({
    config: tryToPersistStudyNode.config as TryToPersistStudyConfig,
    render: pairedMovesRender,
    tools: {
        ...tryToPersistStudyNode.tools,
        initial: (inputs: TryToPersistInputs, config: TryToPersistStudyConfig): PersistToolsState => {
            onlyPairedMoves(config)
            return { ...tryToPersistStudyNode.tools.initial(inputs, config), ...checklistOfEntries(pairedEntries(inputs.plan)), claims: {} } as PersistToolsState
        },
        tools: pairedMovesToolsFor,
        remind: pairedMovesReminder,
        rank: pairedMovesRank,
        done: criteriaStateDone,
    },
})
