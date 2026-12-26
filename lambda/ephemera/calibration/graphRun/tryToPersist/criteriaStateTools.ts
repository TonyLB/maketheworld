//
// The criteria-state tools (taskPlanning's criteriaState plan, CS-1 to CS-7 and "Design: the tools' shapes and wording"): the loop keeps a
// checklist beside the scene. Each criterion the criteria call named has a status in the tools' state (open, met, cannot be met); the
// loop settles them with `criteriaMet` (each entry naming the recorded changes it rests on) and `cannotMeet` (each with its reason), and
// code derives the command's outcome: every criterion met, `narrate` is accepted and ends it as an act; any criterion that cannot be met
// ends it at once as `cannotRecord`, with those criteria's reasons. `changePositions` is the study's, each change with an optional `id`
// the model chooses so a mark can name it.
//
// **The state** keeps, beside production's: the checklist; each recorded change with an `id`, with the facts it writes as keys (a move
// writes its thing's place, `placeOf:<id>`; a change already so writes nothing) and the action that superseded it, if one has; and each
// refused `id`'s latest reason. A recorded `id` is never shadowed by a refused one (the plan's build note (d)).
//
// **Supersession** (CS-7): a later recorded change writing a key an earlier one wrote supersedes it there, and the met criteria resting on
// it reopen, in the `changePositions` call that supersedes it. The rule compares keys and knows no tool kinds.
//
// **The round** (CS-1): `rank` runs a round's scene calls first, then `criteriaMet`, `cannotMeet` and `narrate`, so a mark is checked
// against the changes made in its round. `done` stops the loop once the command has ended, with no further call (CS-6).
//
// **One checklist platform, two members** (the criteriaState plan's Slice 4b build note 1): the checklist, its marks, its ends and its
// answers are worded by a `ChecklistWords` record, so the same handlers settle the criteria call's named claims (`CRITERIA_WORDS`, the
// primed template, persistCriteria.ts) and the action plan's steps and consequences (`PLAN_WORDS`, planChecklist.ts). Study code.
//
// **The checklist is an interface** (`EntryChecklist`; the actionPlanClasses plan, AC-9 (4)): the platform reads and writes entries by
// name and mark (`Persisted`, actionPlan.ts), never a list's shape. Two implementations: criteria state's, over its plain list of
// criteria (its state and answers as Slice 2 built them); and the plan's, over persist's plan class (`PersistPlan`), whose steps and
// consequences carry their marks inline as `persisted`, an entry's name turned into its plan path here, at the tools' edge (AC-9 (3)).
//
// **The nodes this reaches** (the actionPlanClasses plan, AC-7): the primed loop (`tryToPersistPrimedNode`), the plan checklist, paired
// moves and the lasting split. A change here that alters an answer bumps each of their `tools.version` by hand; `checklistGuards.test.ts`
// fails on any that does.
//
import { type ToolCall, type LoopTool, type ToolSpec, type ToolStep, renamedTool, shownName, type ArgumentNames } from '../../../llm/toolLoop'
import { persistToolsFor, type ArgumentName, type PersistToolsState } from '../../../dataSource/actions/tryToPersist/persistTools'
import { DEFAULT_PERSIST_WORDING } from '../../../dataSource/actions/tryToPersist/persistWording'
import type { Persisted, PersistedStatus } from '../../../dataSource/actions/actionPlan/actionPlan'
import { PersistPlan } from '../../../dataSource/actions/tryToPersist/persistPlan'
import type { PersistPlanEntry, PersistPlanIds } from '../../../dataSource/actions/tryToPersist/persistPlanView'
import type { NamedCriterion } from './persistCriteria'
import {
    applyChanges, changePositionsSpecOf, checkedChanges, ENDED, isCannotMeetWording, SCENE_NOW, studyPlaceName, studySceneAnswers,
    type CannotMeetWording, type ChangeOutcome, type ChangePositionsState, type CriteriaMetWording, type TryToPersistStudyConfig,
} from './studyNode'

export const CRITERIA_MET_TOOL = 'criteriaMet'
export const CANNOT_MEET_TOOL = 'cannotMeet'
export const NARRATE_TOOL = 'narrate'

/**
 * An entry's status: open until marked; `met`, resting on the changes named; `method`, a sub-step that needs no change of its own (the
 * plan's checklist only); `cannotMeet`, which ends the command. The plan's marks' statuses (actionPlan.ts, `PersistedStatus`).
 */
export type ChecklistStatus = PersistedStatus

/** One criterion on criteria state's checklist: its name, the claim it is, its status, and, once met, the changes it rests on. */
export type CriterionEntry = { name: string; claim: string; status: ChecklistStatus; dependsUpon?: string[] }

/** A recorded change with an `id`: the keys it writes, and the change that superseded it there, if one has. */
export type RecordedAction = { id: string; writes: string[]; supersededBy?: string }

/** The change record beside a checklist: each recorded change with an `id`, and each refused `id`'s latest reason. */
export type ChangeRecord = { actions: RecordedAction[]; refusedIds: Record<string, string> }

/** Criteria state's checklist (the primed loop): the criteria as a plain list. */
export type CriteriaListState = ChangePositionsState & ChangeRecord & { checklist: CriterionEntry[] }

/** A plan's checklist (the plan checklist, paired moves, the lasting split): persist's plan class, its marks inline, and its id scheme. */
export type PlanChecklistState = ChangePositionsState & ChangeRecord & { plan: PersistPlan; planIds: PersistPlanIds }

export type CriteriaState = CriteriaListState | PlanChecklistState

/**
 * The checklist as the platform reads and writes it: every entry's name, in order; an entry's mark by name (none where no entry has the
 * name; an entry not yet marked is `open`); the checklist with one entry's mark replaced; and the state holding it.
 */
export interface EntryChecklist {
    readonly names: readonly string[]
    markOf(name: string): Persisted | undefined
    withMark(name: string, mark: Persisted): EntryChecklist
    into<State extends CriteriaState>(state: State): State
}

/** A plan's checklist: an entry's id also gives what it stands for (its path, kind, words, and whether it is the plan's own step). */
export interface PlanEntryChecklist extends EntryChecklist {
    entry(name: string): PersistPlanEntry | undefined
    withMark(name: string, mark: Persisted): PlanEntryChecklist
}

/** A criterion's mark: its status and what it rests on. A criterion's `claim` is its text, not a refused change's (`Persisted`'s). */
const criterionMark = ({ status, dependsUpon }: CriterionEntry): Persisted => ({ status, ...(dependsUpon === undefined ? {} : { dependsUpon }) })

/** Criteria state's list as an `EntryChecklist`: a mark written back as the entry's status and what it rests on, its other fields kept. */
const criteriaChecklist = (checklist: readonly CriterionEntry[]): EntryChecklist => ({
    names: checklist.map(({ name }) => name),
    markOf: (name) => {
        const entry = checklist.find((candidate) => candidate.name === name)
        return entry === undefined ? undefined : criterionMark(entry)
    },
    withMark: (name, { status, dependsUpon }) => criteriaChecklist(checklist.map((entry) => {
        if (entry.name !== name) {
            return entry
        }
        const { status: _status, dependsUpon: _was, ...rest } = entry
        return { ...rest, status, ...(dependsUpon === undefined ? {} : { dependsUpon: [...dependsUpon] }) }
    })),
    into: (state) => ({ ...state, checklist: [...checklist] }),
})

/** A plan's checklist as an `EntryChecklist`: its scheme's entries, each id turned into its path for the plan's marks. */
export const planChecklist = (plan: PersistPlan, ids: PersistPlanIds): PlanEntryChecklist => {
    const entries = plan.entries(ids)
    const entryNamed = (name: string): PersistPlanEntry | undefined => entries.find((entry) => entry.name === name)
    const over = (current: PersistPlan): PlanEntryChecklist => ({
        names: entries.map(({ name }) => name),
        entry: entryNamed,
        markOf: (name) => {
            const entry = entryNamed(name)
            return entry === undefined ? undefined : current.persistedAt(entry.path) ?? { status: 'open' }
        },
        withMark: (name, mark) => {
            const entry = entryNamed(name)
            if (entry === undefined) {
                throw new Error(`criteriaStateTools: no entry is named ${name}`)
            }
            return over(current.withPersisted(entry.path, mark))
        },
        into: (state) => ({ ...state, plan: current }),
    })
    return over(plan)
}

/** A plan checklist loop's start: the plan as persist's plan class under its scheme, every entry open, no actions. */
export const planChecklistStart = (plan: Parameters<typeof PersistPlan.from>[0], planIds: PersistPlanIds): Pick<PlanChecklistState, 'plan' | 'planIds'> & ChangeRecord => (
    { plan: PersistPlan.from(plan), planIds, actions: [], refusedIds: {} }
)

/** The checklist a loop starts from: every named criterion open, no actions. An empty list starts with every criterion met. */
export const checklistStart = (criteria: readonly NamedCriterion[]): Pick<CriteriaListState, 'checklist'> & ChangeRecord => (
    { checklist: criteria.map(({ name, claim }) => ({ name, claim, status: 'open' as const })), actions: [], refusedIds: {} }
)

/**
 * How a checklist is worded, in the tools' answers and refusals (a member's settings on the platform): what an entry is called, the tools
 * that mark entries, and the fields of `cannotMeet`'s entries. A member with a met tool adds its words (`MetWords`).
 */
export type ChecklistWords = {
    /** The tools that mark entries, run after the scene's calls in a round. */
    markTools: readonly string[]
    /** How the reminder and a refused `narrate` ask for marks: `Settle each with criteriaMet or cannotMeet`. */
    askToMark: string
    /** Before the entries still open, in the phase line, the reminder and a refused `narrate`: `Still open`. */
    openEntries: string
    /** Every entry settled: `Every criterion is met`. */
    allSettled: string
    /** After `allSettled` in the phase line: `, so the record is complete`; empty for none. */
    settledTail: string
    /** A name no entry has: `No criterion is named x.` */
    unknown: (name: string) => string
    /** A mark on an entry already settled: `Already met: x.` */
    alreadySettled: (name: string) => string
    /** `cannotMeet`'s list and entry fields, and the refusals of a list or an entry in the wrong shape. */
    cannotMeet: { list: string; entry: string; listError: string; entryError: (index: number) => string }
}

/** The met tool's entries: the entry's field, and the refusals of a list or an entry in the wrong shape. */
export type MetWords = { met: { entry: string; listError: string; entryError: (index: number) => string; dependsUponError: (index: number) => string } }

/** The criteria's words (the criteriaState plan, Slice 1's design): every answer as Slice 2 built it. */
export const CRITERIA_WORDS: ChecklistWords & MetWords = {
    markTools: [CRITERIA_MET_TOOL],
    askToMark: `Settle each with ${CRITERIA_MET_TOOL} or ${CANNOT_MEET_TOOL}`,
    openEntries: 'Still open',
    allSettled: 'Every criterion is met',
    settledTail: ', so the record is complete',
    unknown: (name) => `No criterion is named ${name}.`,
    alreadySettled: (name) => `Already met: ${name}.`,
    met: {
        entry: 'criterion',
        listError: 'met must be a list of criteria, each with criterion and dependsUpon.',
        entryError: (index) => `Entry ${index + 1}: criterion must be a criterion's name, given as a string.`,
        dependsUponError: (index) => `Entry ${index + 1}: dependsUpon must be a list of the changes' names; an empty list where the scene already shows it.`,
    },
    cannotMeet: {
        list: 'criteria',
        entry: 'criterion',
        listError: 'criteria must be a list of the criteria the record cannot show, each with criterion and reason.',
        entryError: (index) => `Entry ${index + 1}: criterion and reason must each be given as a string. Nothing was ended.`,
    },
}

const isPlanChecklist = (state: PersistToolsState): state is PlanChecklistState => (state as Partial<PlanChecklistState>).plan instanceof PersistPlan
const hasChecklist = (state: PersistToolsState): state is CriteriaState => (
    isPlanChecklist(state) || Array.isArray((state as Partial<CriteriaListState>).checklist)
)

export const checklistOf = (state: PersistToolsState): CriteriaState => {
    if (!hasChecklist(state)) {
        throw new Error('criteriaStateTools: the state has no checklist (a checklist set runs on its own template only)')
    }
    return state
}

/** The state's checklist, as the platform reads it, whichever form the state holds. */
export const entriesOf = (state: CriteriaState): EntryChecklist => (
    isPlanChecklist(state) ? planChecklist(state.plan, state.planIds) : criteriaChecklist((state as CriteriaListState).checklist)
)

/** The state's plan checklist: a set's own tools that need what an entry stands for. */
export const planEntriesOf = (state: PersistToolsState): PlanEntryChecklist & { state: PlanChecklistState } => {
    const checked = checklistOf(state)
    if (!isPlanChecklist(checked)) {
        throw new Error('criteriaStateTools: the state has no plan checklist (a plan checklist set runs on its own template only)')
    }
    return { ...planChecklist(checked.plan, checked.planIds), state: checked }
}

/** Each entry's name with its mark, in order. */
export const entryMarks = (checklist: EntryChecklist): { name: string; mark: Persisted }[] => (
    checklist.names.map((name) => ({ name, mark: checklist.markOf(name) as Persisted }))
)

/** The names of the entries whose status is `status`, in order. */
export const namesWith = (checklist: EntryChecklist, status: ChecklistStatus): string[] => (
    checklist.names.filter((name) => checklist.markOf(name)?.status === status)
)

/** Whether the named entry is open. */
export const isOpen = (checklist: EntryChecklist, name: string): boolean => checklist.markOf(name)?.status === 'open'

/** A mark reopened: `open`, resting on nothing, its other fields kept. */
export const reopenedMark = ({ dependsUpon: _was, ...rest }: Persisted): Persisted => ({ ...rest, status: 'open' })

/** A mark without its claim. */
export const unclaimed = ({ claim: _claim, ...rest }: Persisted): Persisted => rest

const openNames = (state: CriteriaState): string[] => namesWith(entriesOf(state), 'open')

/** The line that ends each answer of `changePositions` and the marking tools: the entries still open, or what remains once all are settled. */
export const phaseLineOf = (words: ChecklistWords) => (state: CriteriaState): string => {
    const open = openNames(state)
    return open.length > 0
        ? `${words.openEntries}: ${open.join(', ')}.`
        : `${words.allSettled}${words.settledTail}. Call ${NARRATE_TOOL} with one sentence saying what happens.`
}

/** The criteria's phase line. */
export const phaseLine = phaseLineOf(CRITERIA_WORDS)

/** The reminder at a turn ended with the command not ended, where the state has a checklist; none otherwise. */
export const checklistReminderOf = (words: ChecklistWords) => (state: PersistToolsState): string | undefined => {
    if (!hasChecklist(state) || state.end !== undefined) {
        return undefined
    }
    const open = openNames(state)
    return open.length > 0
        ? `${words.openEntries}: ${open.join(', ')}. ${words.askToMark}.`
        : `${words.allSettled}. Call ${NARRATE_TOOL} with one sentence saying what happens.`
}

/** The criteria's reminder. */
export const criteriaStateReminder = checklistReminderOf(CRITERIA_WORDS)

/** The order a round's calls run in (CS-1): the scene's first, then the marks, the ends last. */
export const checklistRankOf = (words: ChecklistWords) => ({ name }: ToolCall): number => (
    words.markTools.includes(name) ? 1 : ({ [CANNOT_MEET_TOOL]: 2, [NARRATE_TOOL]: 3 } as Record<string, number>)[name] ?? 0
)

/** The criteria's round order. */
export const criteriaStateRank = checklistRankOf(CRITERIA_WORDS)

/** Whether the loop is done: a checklist loop whose command has ended (CS-6). The same for every member. */
export const criteriaStateDone = (state: PersistToolsState): boolean => hasChecklist(state) && state.end !== undefined

/** A change's `id` as given: a non-empty string, trimmed, or none (CS-4 (d)). */
const idOf = (change: unknown): string | undefined => {
    if (typeof change !== 'object' || change === null || Array.isArray(change)) {
        return undefined
    }
    const { id } = change as Record<string, unknown>
    return typeof id === 'string' && id.trim() !== '' ? id.trim() : undefined
}

/** A line with its change's `id` after its verb: `Moved (cup-to-table): …`. */
const withId = (line: string, id: string | undefined): string => (
    id === undefined ? line : line.replace(/^(Moved|Already so|Not recorded):/, `$1 (${id}):`)
)

/** A refused `id`'s reason kept, unless the `id` names a recorded change (build note (d)). */
const keepRefusal = (state: CriteriaState, id: string | undefined, reason: string): CriteriaState => (
    id === undefined || state.actions.some((action) => action.id === id) ? state : { ...state, refusedIds: { ...state.refusedIds, [id]: reason } }
)

/**
 * A change recorded: the actions it supersedes (an earlier action writing a key it writes) marked so, the met criteria resting on them
 * reopened, and, where it has an `id`, itself kept, its `id` cleared from the refusals. Answers the reopening lines.
 */
const recorded = (state: CriteriaState, id: string | undefined, writes: string[], thing: string | undefined): { state: CriteriaState; lines: string[] } => {
    const by = id ?? 'a later change'
    const superseded = state.actions.filter((action) => action.supersededBy === undefined && action.writes.some((key) => writes.includes(key)))
    const supersededIds = superseded.map((action) => action.id)
    const lines: string[] = []
    const checklist = entryMarks(entriesOf(state)).reduce((sofar, { name, mark }) => {
        const rested = mark.status === 'met' ? (mark.dependsUpon ?? []).find((dependency) => supersededIds.includes(dependency)) : undefined
        if (rested === undefined) {
            return sofar
        }
        lines.push(`Reopened: ${name}, which rested on ${rested}; ${thing ?? 'its thing'} has moved since.`)
        return sofar.withMark(name, reopenedMark(mark))
    }, entriesOf(state))
    const actions = state.actions.map((action) => (supersededIds.includes(action.id) ? { ...action, supersededBy: by } : action))
    if (id === undefined) {
        return { state: checklist.into({ ...state, actions }), lines }
    }
    const { [id]: _cleared, ...refusedIds } = state.refusedIds
    return { state: checklist.into({ ...state, actions: [...actions, { id, writes }], refusedIds }), lines }
}

/**
 * `changePositions` with `id`s: the study's checks and passes (`checkedChanges`, `applyChanges`), and before them CS-4's: changes sharing
 * an `id` in one call are both refused, and an `id` that names a recorded change is refused; the others go on. Each line names its
 * change's `id`; each recorded change writes its keys and supersedes what they overwrite (CS-7), answered by the reopening lines.
 */
export const criteriaChangePositionsHandler = (arg: ArgumentName): LoopTool<PersistToolsState>['handle'] => async (given, { changes }): Promise<ToolStep<PersistToolsState>> => {
    if (given.end !== undefined) {
        return { error: ENDED }
    }
    const start = checklistOf(given)
    const checked = checkedChanges(arg, start, changes)
    if ('error' in checked) {
        const ids = Array.isArray(changes) ? changes.map(idOf) : []
        const state = ids.reduce((sofar, id) => keepRefusal(sofar, id, checked.error), start)
        return { text: `Not recorded: ${checked.error}\nNothing was changed.`, state }
    }
    const ids = (changes as unknown[]).map(idOf)
    const recordedIds = new Set(start.actions.map(({ id }) => id))
    const early = new Map<number, string>()
    ids.forEach((id, index) => {
        if (id === undefined) {
            return
        }
        if (ids.filter((other) => other === id).length > 1) {
            early.set(index, `two changes are named ${id}; give each its own name.`)
        } else if (recordedIds.has(id)) {
            early.set(index, `${id} already names a recorded change; give this one a new name.`)
        }
    })
    const toApply = checked.inputs.flatMap((input, index) => (early.has(index) ? [] : [{ index, input }]))
    const { current, outcomes, sceneText } = await applyChanges(arg, start, toApply)
    let state = current as CriteriaState
    const changeLines: string[] = []
    const reopened: string[] = []
    const notRecorded: { index: number; line: string }[] = []
    outcomes.forEach((outcome: ChangeOutcome) => {
        const id = ids[outcome.index]
        if (outcome.kind === 'refused') {
            state = keepRefusal(state, id, outcome.error)
            notRecorded.push({ index: outcome.index, line: withId(`Not recorded: ${outcome.error}`, id) })
            return
        }
        changeLines.push(withId(outcome.line, id))
        const writes = outcome.kind === 'moved' ? [`placeOf:${outcome.move.moved}`] : []
        const thing = outcome.kind === 'moved' ? studyPlaceName(state, outcome.move.moved) : undefined
        const step = recorded(state, id, writes, thing)
        state = step.state
        reopened.push(...step.lines)
    })
    early.forEach((reason, index) => {
        // A duplicate within the call keeps its refusal; an `id` already recorded keeps none (build note (d)).
        state = recordedIds.has(ids[index] as string) ? state : keepRefusal(state, ids[index], reason)
        notRecorded.push({ index, line: withId(`Not recorded: ${reason}`, ids[index]) })
    })
    const lines = [...changeLines, ...notRecorded.sort((a, b) => a.index - b.index).map(({ line }) => line), ...reopened]
    return { text: (lines.length === 0 ? ['No changes.'] : lines).join('\n') + `${SCENE_NOW}${sceneText}`, state }
}

/** A reason as it reads inside parentheses: trimmed, its closing full stop dropped. */
export const inParentheses = (reason: string): string => reason.trim().replace(/\.$/, '')

/** Why a mark cannot rest on a change named `id`, or none where it can (a recorded change not superseded). */
const dependencyProblem = (state: CriteriaState, id: string): string | undefined => {
    const action = state.actions.find((candidate) => candidate.id === id)
    if (action !== undefined) {
        return action.supersededBy === undefined ? undefined : `${id} was superseded by ${action.supersededBy}`
    }
    const reason = state.refusedIds[id]
    return reason === undefined ? `no change is named ${id}` : `${id} was not recorded (${inParentheses(reason)})`
}

type MetEntry = { name: string; dependsUpon: string[] }

/** An entry of a list given to a tool, as a record of its fields (none where it isn't an object). */
export const fieldsOf = (entry: unknown): Record<string, unknown> => (
    (typeof entry === 'object' && entry !== null && !Array.isArray(entry) ? entry : {}) as Record<string, unknown>
)

const metEntriesOf = (words: MetWords, met: unknown): MetEntry[] | { error: string } => {
    if (!Array.isArray(met)) {
        return { error: words.met.listError }
    }
    const entries: MetEntry[] = []
    for (const [index, entry] of met.entries()) {
        const { [words.met.entry]: name, dependsUpon } = fieldsOf(entry)
        if (typeof name !== 'string' || name.trim() === '') {
            return { error: words.met.entryError(index) }
        }
        if (!Array.isArray(dependsUpon) || !dependsUpon.every((id) => typeof id === 'string')) {
            return { error: words.met.dependsUponError(index) }
        }
        entries.push({ name: name.trim(), dependsUpon: dependsUpon.map((id) => id.trim()) })
    }
    return entries
}

/**
 * The met tool (`criteriaMet`, `markMet`): each entry marked met where every change it names is recorded and not superseded, or where it
 * names none (CS-2: true in the scene as it stands). Otherwise it stays open, and the answer says why. Answers each entry, without the scene.
 */
export const metHandlerOf = (words: ChecklistWords & MetWords): LoopTool<PersistToolsState>['handle'] => (given, { met }) => {
    if (given.end !== undefined) {
        return { error: ENDED }
    }
    const start = checklistOf(given)
    const entries = metEntriesOf(words, met)
    if ('error' in entries) {
        return entries
    }
    let checklist = entriesOf(start)
    const lines = entries.map(({ name, dependsUpon }) => {
        const mark = checklist.markOf(name)
        if (mark === undefined) {
            return words.unknown(name)
        }
        if (mark.status !== 'open') {
            return words.alreadySettled(name)
        }
        const problems = dependsUpon.flatMap((id) => { const problem = dependencyProblem(start, id); return problem === undefined ? [] : [problem] })
        if (problems.length > 0) {
            return `Still open: ${name}: ${problems.join('; ')}.`
        }
        checklist = checklist.withMark(name, { ...mark, status: 'met', dependsUpon })
        return `Met: ${name}.`
    })
    return { text: lines.join('\n'), state: checklist.into(start) }
}

/** `criteriaMet`. */
export const criteriaMetHandler = metHandlerOf(CRITERIA_WORDS)

/**
 * `cannotMeet`: the named entries marked as not to be met, and the command ended with nothing changed, its reason those entries'
 * (CS-6), each as `name: reason`, joined by `; `. A name no entry has, or an entry without its reason, refuses the call, and nothing ends.
 */
export const cannotMeetHandlerOf = (words: ChecklistWords): LoopTool<PersistToolsState>['handle'] => (given, input) => {
    if (given.end !== undefined) {
        return { error: ENDED }
    }
    const start = checklistOf(given)
    const list = input[words.cannotMeet.list]
    if (!Array.isArray(list) || list.length === 0) {
        return { error: words.cannotMeet.listError }
    }
    const entries: { name: string; reason: string }[] = []
    for (const [index, entry] of list.entries()) {
        const { [words.cannotMeet.entry]: name, reason } = fieldsOf(entry)
        if (typeof name !== 'string' || name.trim() === '' || typeof reason !== 'string' || reason.trim() === '') {
            return { error: words.cannotMeet.entryError(index) }
        }
        if (entriesOf(start).markOf(name.trim()) === undefined) {
            return { error: `${words.unknown(name.trim())} Nothing was ended.` }
        }
        entries.push({ name: name.trim(), reason: reason.trim() })
    }
    const names = entries.map(({ name }) => name)
    const checklist = entriesOf(start)
    const marked = checklist.names.filter((name) => names.includes(name))
        .reduce((sofar, name) => sofar.withMark(name, { ...(sofar.markOf(name) as Persisted), status: 'cannotMeet' }), checklist)
    return {
        text: 'Recorded: nothing will change.',
        state: marked.into({ ...start, end: { cannotRecord: entries.map(({ name, reason }) => `${name}: ${reason}`).join('; ') } }),
    }
}

/** `cannotMeet` over criteria. */
export const cannotMeetHandler = cannotMeetHandlerOf(CRITERIA_WORDS)

/** `narrate`: production's `finish`, accepted only once every entry is settled; before that, refused with the open entries named. */
export const narrateToolOf = (words: ChecklistWords) => (finish: LoopTool<PersistToolsState>, description: string): LoopTool<PersistToolsState> => ({
    spec: { ...finish.spec, name: NARRATE_TOOL, description },
    handle: (given, input) => {
        if (given.end !== undefined) {
            return { error: ENDED }
        }
        const open = openNames(checklistOf(given))
        if (open.length > 0) {
            return { error: `Not ended. ${words.openEntries}: ${open.join(', ')}. ${words.askToMark} first.` }
        }
        return finish.handle(given, input)
    },
})

/** `narrate` over criteria. */
export const narrateTool = narrateToolOf(CRITERIA_WORDS)

/** A tool whose answers end with the phase line, after the scene where there is one. */
export const withPhaseLineOf = (words: ChecklistWords) => (tool: LoopTool<PersistToolsState>): LoopTool<PersistToolsState> => ({
    spec: tool.spec,
    handle: async (state, input) => {
        const step = await tool.handle(state, input)
        if (!('text' in step) || !hasChecklist(step.state)) {
            return step
        }
        return { ...step, text: `${step.text}\n\n${phaseLineOf(words)(step.state)}` }
    },
})

/** The criteria's phase-line wrapper. */
export const withPhaseLine = withPhaseLineOf(CRITERIA_WORDS)

export const criteriaMetSpecOf = (words: CriteriaMetWording): ToolSpec => ({
    name: CRITERIA_MET_TOOL,
    description: words.description,
    inputSchema: {
        type: 'object',
        properties: {
            met: {
                type: 'array',
                description: words.met,
                items: {
                    type: 'object',
                    properties: {
                        criterion: { type: 'string', description: words.criterion },
                        dependsUpon: { type: 'array', items: { type: 'string' }, description: words.dependsUpon },
                    },
                    required: ['criterion', 'dependsUpon'],
                },
            },
        },
        required: ['met'],
    },
})

export const cannotMeetSpecOf = (words: CannotMeetWording): ToolSpec => ({
    name: CANNOT_MEET_TOOL,
    description: words.description,
    inputSchema: {
        type: 'object',
        properties: {
            criteria: {
                type: 'array',
                description: words.criteria,
                items: {
                    type: 'object',
                    properties: {
                        criterion: { type: 'string', description: words.criterion },
                        reason: { type: 'string', description: words.reason },
                    },
                    required: ['criterion', 'reason'],
                },
            },
        },
        required: ['criteria'],
    },
})

/**
 * The criteria-state tools under a draft's words: `changePositions` with `id`s, answering in the study scene, then `criteriaMet`, both
 * ending with the phase line; `cannotMeet`; and `narrate`, `finish` under its name.
 */
export const criteriaStateToolsFor = (config: TryToPersistStudyConfig): LoopTool<PersistToolsState>[] => {
    const words = config.studyWording
    const { changePositions, criteriaMet, cannotMeet, narrate } = words ?? {}
    if (changePositions === undefined || changePositions.id === undefined || criteriaMet === undefined || !isCannotMeetWording(cannotMeet) || narrate === undefined) {
        throw new Error('criteriaStateTools: criteriaState needs studyWording for changePositions (with id), criteriaMet, cannotMeet (over criteria) and narrate')
    }
    const names: ArgumentNames = changePositions.names ?? {}
    const changes = renamedTool({ spec: changePositionsSpecOf(changePositions), handle: criteriaChangePositionsHandler(shownName(names)) }, names)
    const [, finish] = persistToolsFor(config.wording ?? DEFAULT_PERSIST_WORDING)
    return [
        withPhaseLine(studySceneAnswers(config)(changes)),
        withPhaseLine({ spec: criteriaMetSpecOf(criteriaMet), handle: criteriaMetHandler }),
        { spec: cannotMeetSpecOf(cannotMeet), handle: cannotMeetHandler },
        narrateTool(finish, narrate.description),
    ]
}
