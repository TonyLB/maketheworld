//
// The plan as the checklist (taskPlanning's criteriaState plan, "Design: the plan as the checklist", CS-8 to CS-11): the try-to-persist
// loop settles the action plan's own steps and consequences, not a criteria call's claims. Code builds the checklist from the plan before
// the loop starts, one entry per step (the player's and every sub-step) and per consequence, each with a short id minted here (`s1`,
// `s1.2`, `s1.2.c1`), and the plan's render shows each id after its kind. Intents, concerns, a possibility's branches and improvised things
// are shown as context, with no id.
//
// The loop marks each entry with `markMet` (resting on the changes it names, or on none where it already holds), `markMethod` (a sub-step
// whose effect the record doesn't keep, or that a later step undoes) or `cannotMeet` (which ends the command as `cannotRecord`). `narrate`
// is accepted once every entry is marked. Code checks a `markMet`'s changes, never its claim, and can check neither label: both are the
// loop's assertion (CS-9). The checklist's handlers are the criteria-state platform's (criteriaStateTools.ts) under `PLAN_WORDS`.
//
// `"studyTools": "planChecklist"` on its own node and template (`tryToPersistPlanChecklist`, template.ts). Study code.
//
import { viewPlan, type ActionPlan, type StepItem } from '../../../dataSource/actions/actionPlan/actionPlan'
import { persistToolsFor, type PersistToolsState } from '../../../dataSource/actions/tryToPersist/persistTools'
import { DEFAULT_PERSIST_WORDING } from '../../../dataSource/actions/tryToPersist/persistWording'
import { PERSIST_PLAN_VIEW, tryToPersistPrompt, type TryToPersistInputs } from '../../../dataSource/actions/tryToPersist/tryToPersistNode'
import { toolLoopNode } from '../../../llm/graph'
import { renamedTool, shownName, type ArgumentNames, type LoopTool, type ToolSpec } from '../../../llm/toolLoop'
import {
    CANNOT_MEET_TOOL, cannotMeetHandlerOf, checklistOf, checklistOfEntries, checklistRankOf, checklistReminderOf, criteriaChangePositionsHandler,
    criteriaStateDone, fieldsOf, metHandlerOf, narrateToolOf, phaseLineOf, withPhaseLineOf, type ChecklistEntry, type ChecklistWords, type MetWords,
} from './criteriaStateTools'
import {
    actorOf, changePositionsSpecOf, ENDED, isCannotMeetEntriesWording, studySceneAnswers, studySceneText, tryToPersistStudyNode,
    type CannotMeetEntriesWording, type MarkMethodWording, type MarkMetWording, type TryToPersistStudyConfig,
} from './studyNode'

export const MARK_MET_TOOL = 'markMet'
export const MARK_METHOD_TOOL = 'markMethod'

/** What a plan entry is: a step (the player's or a sub-step) or a consequence. */
export type PlanEntryKind = 'step' | 'consequence'

/**
 * One entry of the plan's checklist: its short id as its name, the plan path it stands for, its kind and words, whether it is the plan's
 * own step (never method, CS-9), and, once marked method, why.
 */
export type PlanEntry = ChecklistEntry & { path: string; kind: PlanEntryKind; says: string; ownStep: boolean; why?: string }

/** An entry, open. */
const entry = (name: string, path: string, kind: PlanEntryKind, says: string, ownStep: boolean): PlanEntry => ({ name, path, kind, says, ownStep, status: 'open' })

/**
 * A step's items as entries, in render order: a sub-step `<step>.<n>` (counting sub-steps), its own items after it; a consequence
 * `<step>.c<n>` (counting consequences within the step). Other kinds are context.
 */
const itemEntries = (items: readonly StepItem[], stepName: string): PlanEntry[] => items.reduce<{ entries: PlanEntry[]; steps: number; consequences: number }>(
    ({ entries, steps, consequences }, item) => {
        if (item.kind === 'step') {
            const name = `${stepName}.${steps + 1}`
            return { entries: [...entries, entry(name, item.path, 'step', item.says, false), ...itemEntries(item.items, name)], steps: steps + 1, consequences }
        }
        if (item.kind === 'consequence') {
            return { entries: [...entries, entry(`${stepName}.c${consequences + 1}`, item.path, 'consequence', item.says, false)], steps, consequences: consequences + 1 }
        }
        return { entries, steps, consequences }
    },
    { entries: [], steps: 0, consequences: 0 },
).entries

/** The plan's checklist entries (CS-8, CS-10): every step and consequence in persist's view, in render order, each with its short id. */
export const planEntries = (plan: ActionPlan): PlanEntry[] => (
    viewPlan(plan, PERSIST_PLAN_VIEW).steps.flatMap(({ path, says, items }, index) => {
        const name = `s${index + 1}`
        return [entry(name, path, 'step', says, true), ...itemEntries(items, name)]
    })
)

/** Each entry's id by its plan path: the render's labels. */
export const entryLabelsOf = (entries: readonly PlanEntry[]): Record<string, string> => Object.fromEntries(entries.map(({ path, name }) => [path, name]))

/**
 * `markMethod`'s answers: an entry marked, an entry refused (`why`: "is a consequence", "is the plan's own step") with the ways to mark it,
 * and the refusals of a list or an entry in the wrong shape.
 */
export type MethodWords = { method: { marked: (name: string) => string; refused: (name: string, why: string) => string; listError: string; entryError: (index: number) => string } }

/** The plan's words on the checklist platform (the design's "The answers"). */
export const PLAN_WORDS: ChecklistWords & MetWords & MethodWords = {
    markTools: [MARK_MET_TOOL, MARK_METHOD_TOOL],
    askToMark: `Mark each with ${MARK_MET_TOOL}, ${MARK_METHOD_TOOL} or ${CANNOT_MEET_TOOL}`,
    openEntries: 'Still open',
    allSettled: 'Every step and consequence is marked',
    settledTail: ', so the record is complete',
    unknown: (name) => `No entry is ${name}.`,
    alreadySettled: (name) => `Already marked: ${name}.`,
    met: {
        entry: 'entry',
        listError: 'met must be a list of steps and consequences, each with entry and dependsUpon.',
        entryError: (index) => `Entry ${index + 1}: entry must be a step's or consequence's id, as the plan shows it, given as a string.`,
        dependsUponError: (index) => `Entry ${index + 1}: dependsUpon must be a list of the changes' names; an empty list where it already holds.`,
    },
    method: {
        marked: (name) => `Method: ${name}.`,
        refused: (name, why) => `Not marked: ${name} ${why}; mark it with ${MARK_MET_TOOL} or ${CANNOT_MEET_TOOL}.`,
        listError: 'steps must be a list of steps under another step, each with entry and why.',
        entryError: (index) => `Entry ${index + 1}: entry and why must each be given as a string. Nothing was marked.`,
    },
    cannotMeet: {
        list: 'entries',
        entry: 'entry',
        listError: 'entries must be a list of the steps and consequences the record cannot show, each with entry and reason.',
        entryError: (index) => `Entry ${index + 1}: entry and reason must each be given as a string. Nothing was ended.`,
    },
}

/** The plan's phase line, reminder and round order. */
export const planPhaseLine = phaseLineOf(PLAN_WORDS)
export const planChecklistReminder = checklistReminderOf(PLAN_WORDS)
export const planChecklistRank = checklistRankOf(PLAN_WORDS)

/**
 * `markMethod` (CS-9): each named sub-step marked method, its `why` kept on its entry. A consequence is not marked, nor the plan's own
 * step unless `ownStep` is `accepted` (paired moves), and the answer says how to mark them (the set's `method` words); an entry already
 * marked answers so.
 * An entry missing its id or its `why` refuses the call, and nothing is marked. Answers each entry, without the scene.
 */
export const markMethodHandlerOf = (words: ChecklistWords & MethodWords, ownStep: 'refused' | 'accepted' = 'refused'): LoopTool<PersistToolsState>['handle'] => (given, { steps }) => {
    if (given.end !== undefined) {
        return { error: ENDED }
    }
    const start = checklistOf(given)
    if (!Array.isArray(steps) || steps.length === 0) {
        return { error: words.method.listError }
    }
    const marks: { name: string; why: string }[] = []
    for (const [index, given] of steps.entries()) {
        const { entry: name, why } = fieldsOf(given)
        if (typeof name !== 'string' || name.trim() === '' || typeof why !== 'string' || why.trim() === '') {
            return { error: words.method.entryError(index) }
        }
        marks.push({ name: name.trim(), why: why.trim() })
    }
    let checklist = start.checklist as PlanEntry[]
    const lines = marks.map(({ name, why }) => {
        const found = checklist.find((candidate) => candidate.name === name)
        if (found === undefined) {
            return words.unknown(name)
        }
        if (found.status !== 'open') {
            return words.alreadySettled(name)
        }
        if (found.ownStep && ownStep === 'refused') {
            return words.method.refused(name, "is the plan's own step")
        }
        if (found.kind === 'consequence') {
            return words.method.refused(name, 'is a consequence')
        }
        checklist = checklist.map((candidate) => (candidate.name === name ? { ...candidate, status: 'method' as const, why } : candidate))
        return words.method.marked(name)
    })
    return { text: lines.join('\n'), state: { ...start, checklist } }
}

/** The plan checklist's `markMethod`. */
export const markMethodHandler = markMethodHandlerOf(PLAN_WORDS)

/** A marking tool's spec: one list of objects, each entry's fields required. */
export const listToolSpec = (name: string, description: string, list: string, listDescription: string, fields: Record<string, { type: 'string' | 'list'; description: string }>): ToolSpec => ({
    name,
    description,
    inputSchema: {
        type: 'object',
        properties: {
            [list]: {
                type: 'array',
                description: listDescription,
                items: {
                    type: 'object',
                    properties: Object.fromEntries(Object.entries(fields).map(([field, { type, description: words }]) => [
                        field,
                        type === 'list' ? { type: 'array', items: { type: 'string' }, description: words } : { type: 'string', description: words },
                    ])),
                    required: Object.keys(fields),
                },
            },
        },
        required: [list],
    },
})

export const markMetSpecOf = (words: MarkMetWording): ToolSpec => listToolSpec(MARK_MET_TOOL, words.description, 'met', words.met, {
    entry: { type: 'string', description: words.entry },
    dependsUpon: { type: 'list', description: words.dependsUpon },
})

export const markMethodSpecOf = (words: MarkMethodWording): ToolSpec => listToolSpec(MARK_METHOD_TOOL, words.description, 'steps', words.steps, {
    entry: { type: 'string', description: words.entry },
    why: { type: 'string', description: words.why },
})

export const cannotMeetEntriesSpecOf = (words: CannotMeetEntriesWording): ToolSpec => listToolSpec(CANNOT_MEET_TOOL, words.description, 'entries', words.entries, {
    entry: { type: 'string', description: words.entry },
    reason: { type: 'string', description: words.reason },
})

/**
 * The plan-checklist tools under a draft's words: `changePositions` with `id`s, answering in the study scene, then `markMet` and
 * `markMethod`, each ending with the phase line; `cannotMeet` over entries; and `narrate`, `finish` under its name.
 */
export const planChecklistToolsFor = (config: TryToPersistStudyConfig): LoopTool<PersistToolsState>[] => {
    if (config.studyTools !== 'planChecklist') {
        throw new Error(`planChecklist: the plan-checklist template runs "studyTools": "planChecklist" only, not ${JSON.stringify(config.studyTools)}`)
    }
    const { changePositions, markMet, markMethod, cannotMeet, narrate } = config.studyWording ?? {}
    if (changePositions === undefined || changePositions.id === undefined || markMet === undefined || markMethod === undefined || !isCannotMeetEntriesWording(cannotMeet) || narrate === undefined) {
        throw new Error('planChecklist: planChecklist needs studyWording for changePositions (with id), markMet, markMethod, cannotMeet (over entries) and narrate')
    }
    const names: ArgumentNames = changePositions.names ?? {}
    const changes = renamedTool({ spec: changePositionsSpecOf(changePositions), handle: criteriaChangePositionsHandler(shownName(names)) }, names)
    const [, finish] = persistToolsFor(config.wording ?? DEFAULT_PERSIST_WORDING)
    const phased = withPhaseLineOf(PLAN_WORDS)
    return [
        phased(studySceneAnswers(config)(changes)),
        phased({ spec: markMetSpecOf(markMet), handle: metHandlerOf(PLAN_WORDS) }),
        phased({ spec: markMethodSpecOf(markMethod), handle: markMethodHandler }),
        { spec: cannotMeetEntriesSpecOf(cannotMeet), handle: cannotMeetHandlerOf(PLAN_WORDS) },
        narrateToolOf(PLAN_WORDS)(finish, narrate.description),
    ]
}

/** The prompt: the study's, the plan rendered with each entry's id after its kind. */
const planChecklistRender = (inputs: TryToPersistInputs, config: TryToPersistStudyConfig): string => {
    const sceneText = studySceneText(config.studyScene ?? 'executor', config.studyRenderTemplates, actorOf(config, inputs))(inputs.scene.scene)
    return tryToPersistPrompt(sceneText, inputs.actorName, inputs.plan, (config.wording ?? DEFAULT_PERSIST_WORDING).instruction, { entryLabels: entryLabelsOf(planEntries(inputs.plan)) })
}

/**
 * The loop over the plan's checklist: the study node as its draft configures it (the actor's handle under `studyActor`), its plan shown
 * with entry ids, starting with every entry open. Its round runs the scene's calls first, then the marks (`rank`); code stops it once the
 * command has ended (`done`); a turn ended with the command open is reminded once with what the checklist still needs. A new node, so its
 * tools' version is the study node's.
 */
export const tryToPersistPlanChecklistNode = toolLoopNode({
    config: tryToPersistStudyNode.config as TryToPersistStudyConfig,
    render: planChecklistRender,
    tools: {
        ...tryToPersistStudyNode.tools,
        initial: (inputs: TryToPersistInputs, config: TryToPersistStudyConfig): PersistToolsState => {
            if (config.studyTools !== 'planChecklist') {
                throw new Error(`planChecklist: the plan-checklist template runs "studyTools": "planChecklist" only, not ${JSON.stringify(config.studyTools)}`)
            }
            return { ...tryToPersistStudyNode.tools.initial(inputs, config), ...checklistOfEntries(planEntries(inputs.plan)) } as PersistToolsState
        },
        tools: planChecklistToolsFor,
        remind: planChecklistReminder,
        rank: planChecklistRank,
        done: criteriaStateDone,
    },
})
