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
// Runs on the primed template only (persistCriteria.ts), whose starting state carries the named criteria. Study code.
//
import { type ToolCall, type LoopTool, type ToolSpec, type ToolStep, renamedTool, shownName, type ArgumentNames } from '../../../llm/toolLoop'
import { persistToolsFor, type ArgumentName, type PersistToolsState } from '../../../dataSource/actions/tryToPersist/persistTools'
import { DEFAULT_PERSIST_WORDING } from '../../../dataSource/actions/tryToPersist/persistWording'
import type { NamedCriterion } from './persistCriteria'
import {
    applyChanges, changePositionsSpecOf, checkedChanges, ENDED, SCENE_NOW, studyPlaceName, studySceneAnswers,
    type CannotMeetWording, type ChangeOutcome, type ChangePositionsState, type CriteriaMetWording, type TryToPersistStudyConfig,
} from './studyNode'

export const CRITERIA_MET_TOOL = 'criteriaMet'
export const CANNOT_MEET_TOOL = 'cannotMeet'
export const NARRATE_TOOL = 'narrate'

/** One criterion on the checklist: its name and claim, its status, and, once met, the changes it rests on. */
export type ChecklistEntry = { name: string; claim: string; status: 'open' | 'met' | 'cannotMeet'; dependsUpon?: string[] }

/** A recorded change with an `id`: the keys it writes, and the change that superseded it there, if one has. */
export type RecordedAction = { id: string; writes: string[]; supersededBy?: string }

/** The checklist's part of the state. */
export type Checklist = { checklist: ChecklistEntry[]; actions: RecordedAction[]; refusedIds: Record<string, string> }

export type CriteriaState = ChangePositionsState & Checklist

/** The checklist a loop starts from: every named criterion open, no actions. An empty list starts with every criterion met. */
export const checklistStart = (criteria: readonly NamedCriterion[]): Checklist => ({
    checklist: criteria.map(({ name, claim }) => ({ name, claim, status: 'open' })),
    actions: [],
    refusedIds: {},
})

const hasChecklist = (state: PersistToolsState): state is CriteriaState => Array.isArray((state as Partial<CriteriaState>).checklist)

const checklistOf = (state: PersistToolsState): CriteriaState => {
    if (!hasChecklist(state)) {
        throw new Error('criteriaStateTools: the state has no checklist (criteriaState runs on the primed template only)')
    }
    return state
}

const openNames = (state: CriteriaState): string[] => state.checklist.filter(({ status }) => status === 'open').map(({ name }) => name)

/** The line that ends each answer of `changePositions` and `criteriaMet`: the criteria still open, or what remains once all are met. */
export const phaseLine = (state: CriteriaState): string => {
    const open = openNames(state)
    return open.length > 0
        ? `Still open: ${open.join(', ')}.`
        : `Every criterion is met, so the record is complete. Call ${NARRATE_TOOL} with one sentence saying what happens.`
}

/** The reminder at a turn ended with the command not ended, where the state has a checklist; none otherwise. */
export const criteriaStateReminder = (state: PersistToolsState): string | undefined => {
    if (!hasChecklist(state) || state.end !== undefined) {
        return undefined
    }
    const open = openNames(state)
    return open.length > 0
        ? `Still open: ${open.join(', ')}. Settle each with ${CRITERIA_MET_TOOL} or ${CANNOT_MEET_TOOL}.`
        : `Every criterion is met. Call ${NARRATE_TOOL} with one sentence saying what happens.`
}

/** The order a round's calls run in (CS-1): the scene's first, then the marks, the ends last. */
export const criteriaStateRank = ({ name }: ToolCall): number => ({ [CRITERIA_MET_TOOL]: 1, [CANNOT_MEET_TOOL]: 2, [NARRATE_TOOL]: 3 } as Record<string, number>)[name] ?? 0

/** Whether the loop is done: a checklist loop whose command has ended (CS-6). */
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
    const checklist = state.checklist.map((entry) => {
        const rested = entry.status === 'met' ? (entry.dependsUpon ?? []).find((dependency) => supersededIds.includes(dependency)) : undefined
        if (rested === undefined) {
            return entry
        }
        lines.push(`Reopened: ${entry.name}, which rested on ${rested}; ${thing ?? 'its thing'} has moved since.`)
        const { dependsUpon: _was, ...open } = entry
        return { ...open, status: 'open' as const }
    })
    const actions = state.actions.map((action) => (supersededIds.includes(action.id) ? { ...action, supersededBy: by } : action))
    if (id === undefined) {
        return { state: { ...state, checklist, actions }, lines }
    }
    const { [id]: _cleared, ...refusedIds } = state.refusedIds
    return { state: { ...state, checklist, actions: [...actions, { id, writes }], refusedIds }, lines }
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
const inParentheses = (reason: string): string => reason.trim().replace(/\.$/, '')

/** Why a mark cannot rest on a change named `id`, or none where it can (a recorded change not superseded). */
const dependencyProblem = (state: CriteriaState, id: string): string | undefined => {
    const action = state.actions.find((candidate) => candidate.id === id)
    if (action !== undefined) {
        return action.supersededBy === undefined ? undefined : `${id} was superseded by ${action.supersededBy}`
    }
    const reason = state.refusedIds[id]
    return reason === undefined ? `no change is named ${id}` : `${id} was not recorded (${inParentheses(reason)})`
}

type MetEntry = { criterion: string; dependsUpon: string[] }

const metEntriesOf = (met: unknown): MetEntry[] | { error: string } => {
    if (!Array.isArray(met)) {
        return { error: 'met must be a list of criteria, each with criterion and dependsUpon.' }
    }
    const entries: MetEntry[] = []
    for (const [index, entry] of met.entries()) {
        const { criterion, dependsUpon } = (typeof entry === 'object' && entry !== null && !Array.isArray(entry) ? entry : {}) as Record<string, unknown>
        if (typeof criterion !== 'string' || criterion.trim() === '') {
            return { error: `Entry ${index + 1}: criterion must be a criterion's name, given as a string.` }
        }
        if (!Array.isArray(dependsUpon) || !dependsUpon.every((id) => typeof id === 'string')) {
            return { error: `Entry ${index + 1}: dependsUpon must be a list of the changes' names; an empty list where the scene already shows it.` }
        }
        entries.push({ criterion: criterion.trim(), dependsUpon: dependsUpon.map((id) => id.trim()) })
    }
    return entries
}

/**
 * `criteriaMet`: each entry's criterion marked met where every change it names is recorded and not superseded, or where it names none
 * (CS-2: true in the scene as it stands). Otherwise it stays open, and the answer says why. Answers each entry, without the scene.
 */
export const criteriaMetHandler: LoopTool<PersistToolsState>['handle'] = (given, { met }) => {
    if (given.end !== undefined) {
        return { error: ENDED }
    }
    const start = checklistOf(given)
    const entries = metEntriesOf(met)
    if ('error' in entries) {
        return entries
    }
    let checklist = start.checklist
    const lines = entries.map(({ criterion, dependsUpon }) => {
        const entry = checklist.find(({ name }) => name === criterion)
        if (entry === undefined) {
            return `No criterion is named ${criterion}.`
        }
        if (entry.status === 'met') {
            return `Already met: ${criterion}.`
        }
        const problems = dependsUpon.flatMap((id) => { const problem = dependencyProblem(start, id); return problem === undefined ? [] : [problem] })
        if (problems.length > 0) {
            return `Still open: ${criterion}: ${problems.join('; ')}.`
        }
        checklist = checklist.map((candidate) => (candidate.name === criterion ? { ...candidate, status: 'met' as const, dependsUpon } : candidate))
        return `Met: ${criterion}.`
    })
    return { text: lines.join('\n'), state: { ...start, checklist } }
}

/**
 * `cannotMeet`: the named criteria marked as not to be met, and the command ended with nothing changed, its reason those criteria's
 * (CS-6). A name no criterion has, or an entry without its reason, refuses the call, and nothing ends.
 */
export const cannotMeetHandler: LoopTool<PersistToolsState>['handle'] = (given, { criteria }) => {
    if (given.end !== undefined) {
        return { error: ENDED }
    }
    const start = checklistOf(given)
    if (!Array.isArray(criteria) || criteria.length === 0) {
        return { error: 'criteria must be a list of the criteria the record cannot show, each with criterion and reason.' }
    }
    const entries: { criterion: string; reason: string }[] = []
    for (const [index, entry] of criteria.entries()) {
        const { criterion, reason } = (typeof entry === 'object' && entry !== null && !Array.isArray(entry) ? entry : {}) as Record<string, unknown>
        if (typeof criterion !== 'string' || criterion.trim() === '' || typeof reason !== 'string' || reason.trim() === '') {
            return { error: `Entry ${index + 1}: criterion and reason must each be given as a string. Nothing was ended.` }
        }
        if (!start.checklist.some(({ name }) => name === criterion.trim())) {
            return { error: `No criterion is named ${criterion.trim()}. Nothing was ended.` }
        }
        entries.push({ criterion: criterion.trim(), reason: reason.trim() })
    }
    const names = entries.map(({ criterion }) => criterion)
    return {
        text: 'Recorded: nothing will change.',
        state: {
            ...start,
            checklist: start.checklist.map((entry) => (names.includes(entry.name) ? { ...entry, status: 'cannotMeet' as const } : entry)),
            end: { cannotRecord: entries.map(({ criterion, reason }) => `${criterion}: ${reason}`).join('; ') },
        },
    }
}

/** `narrate`: production's `finish`, accepted only once every criterion is met; before that, refused with the open criteria named. */
export const narrateTool = (finish: LoopTool<PersistToolsState>, description: string): LoopTool<PersistToolsState> => ({
    spec: { ...finish.spec, name: NARRATE_TOOL, description },
    handle: (given, input) => {
        if (given.end !== undefined) {
            return { error: ENDED }
        }
        const open = openNames(checklistOf(given))
        if (open.length > 0) {
            return { error: `Not ended. Still open: ${open.join(', ')}. Settle each with ${CRITERIA_MET_TOOL} or ${CANNOT_MEET_TOOL} first.` }
        }
        return finish.handle(given, input)
    },
})

/** A tool whose answers end with the phase line, after the scene where there is one. */
export const withPhaseLine = (tool: LoopTool<PersistToolsState>): LoopTool<PersistToolsState> => ({
    spec: tool.spec,
    handle: async (state, input) => {
        const step = await tool.handle(state, input)
        if (!('text' in step) || !hasChecklist(step.state)) {
            return step
        }
        return { ...step, text: `${step.text}\n\n${phaseLine(step.state)}` }
    },
})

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
    if (changePositions === undefined || changePositions.id === undefined || criteriaMet === undefined || cannotMeet === undefined || narrate === undefined) {
        throw new Error('criteriaStateTools: criteriaState needs studyWording for changePositions (with id), criteriaMet, cannotMeet and narrate')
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
