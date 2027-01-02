//
// The lasting split as a prompt machine (2027-01-01; the rules and why in tryToPersist/AGENT.md, "The lasting split as a prompt machine"): the lasting split's tools (lastingSplit.ts) on a
// classified plan, each call a fresh conversation rendered from the history, with no tool result ever sent back. Study code, on its own
// template (`tryToPersistClassifiedMachine`, template.ts), asked for by a draft with `"studyTools": "lastingSplitMachine"` and a
// `studyMachine` (graphDrafts.ts).
//
// **The blueprints**, each with the draft's instruction and tool list, and `toolChoice` `any` (forced, which also turns Micro's thinking off):
// - `start`: an entry still to answer, and no refusal in the history naming one.
// - `refused`: an entry still to answer that a refusal named; the draft's list for it carries `cannotMeet`.
// - `narrate`: every entry answered, and the command not ended.
// And the endings, which make no call: `end`, the command ended (a narration, an accepted stub or `cannotMeet`); `unfinished`, at
// the cap of 8 replies, on a stall (a failed call sent a third time: the note shows it once, then "twice", then the chooser stops), or
// on a reply with no tool call (under `any`, only a cut-off or a fault; at temperature 0 it would repeat).
//
// **Failures have a kind** (the gate), decided in each tool's code: `refused`, the record refused a well-formed change (production's
// `MoveRefusal` tag, `unrelate` where the record shows nothing joining the two), which names the open entries it was for; and
// `malformed`, the call was wrong and can be corrected: a shape, an unknown handle (invented or mistyped alike: TP-5's spoon, accepted out
// of reach), an empty or unknown `marksMet`, an assertion that doesn't hold, `alreadyOnDestination`. Only a refusal opens `refused`, and
// `cannotMeet` answers only the entries a refusal named. **Claims are read from the calls, not stored:** `refusalsOf` reads them
// from the history's outcomes, and no handler writes a claim onto an entry.
//
// **Taking a reply in:** the calls that don't end the command run first, in the model's order; then the ending ones (the stubs,
// `cannotMeet`, `narrate`), each not taken where a call beside it failed, where the command has already ended, or (`cannotMeet`) where a
// change in the same reply carried out an entry it names. A call to a tool its node doesn't offer fails as malformed. Each call's outcome
// rides on its result as `{ json }`: the general layer sends nothing back.
//
// **The render:** the blueprint's instruction, in text and cache points, then code's: the scene as the recorded moves leave
// it, who "you" is, the plan under `leaves` (in `start` and `refused` only what is still to answer, `persistOpenPlanText`, tools v3; in
// `narrate` the whole plan), each open entry a refusal named with the record's reason, and the note.
// **The note:** last turn's calls (v2 left its successes out; v3 shows them again) and every earlier failed call, each in exact tool-call form, grouped by the first thing the call
// names (a destination never keys); identical failures once, with a count; the tools that name no thing after the groups.
//
import type { ToolChoice } from '@aws-sdk/client-bedrock-runtime'

import type { ActionPlanData, Persisted } from '../../../dataSource/actions/actionPlan/actionPlan'
import { bareHandle, destinationOf, isError, persistToolsFor, thingOf, type PersistToolsState } from '../../../dataSource/actions/tryToPersist/persistTools'
import { DEFAULT_PERSIST_WORDING } from '../../../dataSource/actions/tryToPersist/persistWording'
import { sceneAfter } from '../../../dataSource/actions/tryToPersist/sceneAfter'
import { persistPlanText, type PersistResult, type TryToPersistInputs } from '../../../dataSource/actions/tryToPersist/tryToPersistNode'
import { persistOpenPlanText } from '../../../dataSource/actions/tryToPersist/persistPlanView'
import type { SceneModel } from '../../../dataSource/positions/ludicCache/sceneModel'
import { toolLoopNode, type ToolLoopConfigBase } from '../../../llm/graph'
import {
    MachineNodeBlueprint, PromptMachine, userTurn, type MachineEndingBlueprint, type MachineReply, type NodeArguments, type TakenReply,
} from '../../../llm/promptMachine'
import type { LoopTool, ToolCall, ToolCallResult, ToolSpec } from '../../../llm/toolLoop'
import {
    CANNOT_MEET_TOOL, fieldsOf, inParentheses, isOpen, NARRATE_TOOL, planChecklistStart, planEntriesOf, type PlanChecklistState, type PlanEntryChecklist,
} from './criteriaStateTools'
import {
    ASSERT_POSITIONS_TOOL, asChanges, ASSERTION_PATHS, assertPositionsSpecOf, carriedOut, CHANGE_THING_TOOL, classifiedInputs, gatedCannotMeetSpecOf, isKind,
    KIND_NAMES, LASTING_WORDS, OUTSIDE_THE_RECORD_KINDS, OUTSIDE_THE_RECORD_TOOL, RELATE_TOOL, SET_STATE_TOOL, STUB_INPUTS, STUB_TOOLS, stubReason, stubSpecOf,
    UNRELATE_TOOL, whereNow, outsideTheRecordSpecOf, type StubTool, type StubWording,
} from './lastingSplit'
import { marksOf } from './pairedMoves'
import {
    applyChanges, CHANGE_POSITIONS_TOOL, changePositionsSpecOf, checkedChanges, isCannotMeetIdsWording, isStudyWording, positionHolds,
    studyPlaceName, studySceneText, tryToPersistStudyNode, type AssertPositionsWording, type CannotMeetIdsWording, type ChangePositionsState, type ChangePositionsWording, type MoveInput,
    type OutsideTheRecordWording, type StudyActor, type StudyRenderTemplates, type StudyScene, type TryToPersistStudyConfig,
} from './studyNode'

// --- The draft's form ---

/** The machine's tools, by id: each id is also the tool's Converse name. The draft's `studyMachine.tools` has exactly these. */
export const MACHINE_TOOLS = [
    CHANGE_POSITIONS_TOOL, ASSERT_POSITIONS_TOOL, OUTSIDE_THE_RECORD_TOOL, ...STUB_TOOLS, CANNOT_MEET_TOOL, NARRATE_TOOL,
] as const
export type MachineToolId = typeof MACHINE_TOOLS[number]

/** The blueprints a draft words; the endings (`end`, `unfinished`) have no entry. */
export const MACHINE_BLUEPRINTS = ['start', 'refused', 'narrate'] as const
export type MachineBlueprintId = typeof MACHINE_BLUEPRINTS[number]

export const MACHINE_ENDINGS = ['end', 'unfinished'] as const

/** `narrate`'s words in a machine draft: its description and its `narration` field's (a machine draft has no `PersistWording`). */
export type MachineNarrateWording = { description: string; narration: string }

/** The tools' wording, by id, in the shapes `StudyWording` types (`cannotMeet` by id alone). */
export type MachineToolWording = {
    changePositions: ChangePositionsWording
    assertPositions: AssertPositionsWording
    outsideTheRecord: OutsideTheRecordWording
    changeThing: StubWording
    setState: StubWording
    relate: StubWording
    unrelate: StubWording
    cannotMeet: CannotMeetIdsWording
    narrate: MachineNarrateWording
}

/** An item of a blueprint's instruction: its own text, a shared text by id, or a cache point. */
export type MachineItem = { text: string } | { shared: string } | { cachePoint: true }

/** A draft's `studyMachine`: the tools' wording, the shared texts, and each blueprint's instruction and tools. */
export type StudyMachine = {
    tools: MachineToolWording
    shared?: Record<string, string>
    blueprints: Record<MachineBlueprintId, { instruction: MachineItem[]; tools: MachineToolId[] }>
}

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value)

const itemProblem = (item: unknown): string | undefined => {
    if (!isRecord(item) || Object.keys(item).length !== 1) {
        return 'an item is { "text": … }, { "shared": … } or { "cachePoint": true }'
    }
    if ('text' in item) {
        return typeof item.text === 'string' && item.text.trim() !== '' ? undefined : 'a text item\'s text is a non-empty string'
    }
    if ('shared' in item) {
        return typeof item.shared === 'string' ? undefined : 'a shared item names a shared text by id'
    }
    return item.cachePoint === true ? undefined : 'an item is { "text": … }, { "shared": … } or { "cachePoint": true }'
}

/** Why a value is not a whole `studyMachine` (the checks at load); none where it is. */
export const studyMachineProblems = (value: unknown): string[] => {
    if (!isRecord(value)) {
        return ['studyMachine is an object with tools, shared and blueprints']
    }
    const { tools, shared = {}, blueprints, ...rest } = value
    const problems: string[] = Object.keys(rest).map((key) => `studyMachine has ${key}: only tools, shared and blueprints`)
    if (!isRecord(tools)) {
        return [...problems, 'studyMachine.tools is the tools\' wording by id']
    }
    const ids = Object.keys(tools)
    const missing = MACHINE_TOOLS.filter((id) => !ids.includes(id))
    const extra = ids.filter((id) => !(MACHINE_TOOLS as readonly string[]).includes(id))
    if (missing.length > 0 || extra.length > 0) {
        problems.push(`studyMachine.tools has exactly ${MACHINE_TOOLS.join(', ')}${missing.length > 0 ? `; missing ${missing.join(', ')}` : ''}${extra.length > 0 ? `; not a tool: ${extra.join(', ')}` : ''}`)
    }
    const { narrate, cannotMeet, changePositions, ...studied } = tools
    if (!isStudyWording(studied) || (changePositions !== undefined && !isStudyWording({ changePositions }))) {
        problems.push('studyMachine.tools has a wording that isn\'t whole, in the shapes studyWording takes')
    }
    if (isRecord(changePositions) && (changePositions.marksMet === undefined || changePositions.id !== undefined || changePositions.names !== undefined)) {
        problems.push('studyMachine.tools.changePositions has marksMet, and no id or names')
    }
    if (cannotMeet !== undefined && !isCannotMeetIdsWording(cannotMeet)) {
        problems.push('studyMachine.tools.cannotMeet is by id alone: description and entries')
    }
    if (narrate !== undefined && !(isRecord(narrate) && Object.keys(narrate).sort().join() === 'description,narration'
        && typeof narrate.description === 'string' && typeof narrate.narration === 'string')) {
        problems.push('studyMachine.tools.narrate is its description and narration, each a string')
    }
    if (!isRecord(shared) || Object.values(shared).some((text) => typeof text !== 'string' || text.trim() === '')) {
        return [...problems, 'studyMachine.shared is texts by id, each a non-empty string']
    }
    if (!isRecord(blueprints)) {
        return [...problems, 'studyMachine.blueprints is each blueprint\'s instruction and tools, by id']
    }
    const named = Object.keys(blueprints)
    if (MACHINE_BLUEPRINTS.some((id) => !named.includes(id)) || named.some((id) => !(MACHINE_BLUEPRINTS as readonly string[]).includes(id))) {
        problems.push(`studyMachine.blueprints has exactly ${MACHINE_BLUEPRINTS.join(', ')} (the endings, ${MACHINE_ENDINGS.join(' and ')}, have none)`)
    }
    const used = new Set<string>()
    const offered = new Set<string>()
    Object.entries(blueprints).forEach(([id, blueprint]) => {
        if (!isRecord(blueprint) || !Array.isArray(blueprint.instruction) || !Array.isArray(blueprint.tools)) {
            problems.push(`studyMachine.blueprints.${id} is an instruction (a list of items) and tools (a list of tool ids)`)
            return
        }
        const { instruction, tools: list } = blueprint as { instruction: unknown[]; tools: unknown[] }
        if (instruction.length === 0) {
            problems.push(`studyMachine.blueprints.${id}.instruction has at least one item`)
        }
        instruction.forEach((item, index) => {
            const problem = itemProblem(item)
            if (problem !== undefined) {
                problems.push(`studyMachine.blueprints.${id}.instruction[${index}]: ${problem}`)
                return
            }
            const given = item as MachineItem
            if ('shared' in given) {
                used.add(given.shared)
                if (!(given.shared in shared)) {
                    problems.push(`studyMachine.blueprints.${id}.instruction[${index}] names shared ${given.shared}, which studyMachine.shared hasn't`)
                }
            }
            if ('cachePoint' in given && (index === 0 || 'cachePoint' in (instruction[index - 1] as object))) {
                problems.push(`studyMachine.blueprints.${id}.instruction[${index}]: a cache point neither starts the list nor follows another`)
            }
        })
        list.forEach((tool) => {
            if (typeof tool !== 'string' || !ids.includes(tool)) {
                problems.push(`studyMachine.blueprints.${id}.tools names ${JSON.stringify(tool)}, which studyMachine.tools hasn't`)
                return
            }
            offered.add(tool)
        })
        if (new Set(list).size !== list.length) {
            problems.push(`studyMachine.blueprints.${id}.tools names a tool twice`)
        }
    })
    Object.keys(shared).filter((id) => !used.has(id)).forEach((id) => problems.push(`studyMachine.shared.${id} is used by no blueprint`))
    ids.filter((id) => !offered.has(id)).forEach((id) => problems.push(`studyMachine.tools.${id} is offered by no blueprint`))
    const narrating = isRecord(blueprints.narrate) && Array.isArray(blueprints.narrate.tools) ? blueprints.narrate.tools : []
    if (!narrating.includes(NARRATE_TOOL)) {
        problems.push('studyMachine.blueprints.narrate offers narrate: without it no run ends with a narration')
    }
    return problems
}

/** A blueprint's instruction as segments: consecutive text (its own or shared) joined, each cache point closing one. */
export const instructionSegments = (items: readonly MachineItem[], shared: Readonly<Record<string, string>> = {}): string[] => items.reduce<string[][]>(
    (segments, item) => ('cachePoint' in item ? [...segments, []] : [
        ...segments.slice(0, -1), [...segments[segments.length - 1], 'text' in item ? item.text : shared[item.shared]],
    ]),
    [[]],
).map((texts) => texts.join('\n\n'))

// --- Outcomes, claims and the call's form ---

/** How a call failed: the record refused it (`refused`), or the call was wrong and can be corrected (`malformed`). */
export type FailureKind = 'malformed' | 'refused'

/**
 * A call's outcome: done, failed (with its kind) or not taken; the handler's lines, without the scene; the entries it carried out; and the
 * open entries a refusal named, each with the record's reason (the claims `cannotMeet` answers).
 */
export type CallOutcome = {
    status: 'done' | 'failed' | 'notTaken'
    failure?: FailureKind
    lines: string[]
    met: string[]
    refused: { entry: string; reason: string }[]
}

export type MachineState = PlanChecklistState

/** The machine's initial input: the starting state, who "you" is, the classified plan and the starting scene. */
export type MachineInitial = { state: MachineState; actorName: string; plan: ActionPlanData; scene: SceneModel }

type Step = { outcome: CallOutcome; state: MachineState }

const doneStep = (state: MachineState, lines: string[], met: string[] = []): Step => ({ outcome: { status: 'done', lines, met, refused: [] }, state })
const failedStep = (state: MachineState, failure: FailureKind, lines: string[], refused: CallOutcome['refused'] = [], met: string[] = []): Step => (
    { outcome: { status: 'failed', failure, lines, met, refused }, state }
)
const notTaken = (line: string): CallOutcome => ({ status: 'notTaken', lines: [line], met: [], refused: [] })

/** A call's outcome, as its result carries it. */
export const outcomeOf = (result: ToolCallResult<unknown>): CallOutcome => {
    if (!('json' in result.answer)) {
        throw new Error('lastingSplitMachine: a call\'s result carries no outcome')
    }
    return result.answer.json as unknown as CallOutcome
}

/** Each entry a refusal in the history named, with the latest reason (claims are read from the calls, not stored). */
export const refusalsOf = (history: readonly TakenReply<MachineState>[]): Map<string, string> => {
    const refusals = new Map<string, string>()
    history.forEach(({ results }) => results.forEach((result) => outcomeOf(result).refused.forEach(({ entry, reason }) => refusals.set(entry, reason))))
    return refusals
}

/** A call in its exact tool-call form: the tool's name and the input the model sent. */
export const callForm = ({ name, input }: Pick<ToolCall, 'name' | 'input'>): string => `${name} ${JSON.stringify(input)}`

// --- The tools ---

type Context = { refusals: ReadonlyMap<string, string> }

/** A tool of the machine: its spec, whether it ends the command (so it runs after the rest), its note key, and its step. */
export type MachineTool = {
    id: MachineToolId
    spec: ToolSpec
    ends: boolean
    key: (input: Record<string, unknown>) => string | undefined
    run: (state: MachineState, input: Record<string, unknown>, context: Context) => Promise<Step>
}

const same = (code: string): string => code

/** The key of a call whose list's first member names a thing: that thing, bracketed. */
const firstThingOf = (list: string) => (input: Record<string, unknown>): string | undefined => {
    const first = Array.isArray(input[list]) ? fieldsOf((input[list] as unknown[])[0]).thing : undefined
    return typeof first === 'string' && first.trim() !== '' ? `[${bareHandle(first)}]` : undefined
}

const thingKey = (input: Record<string, unknown>): string | undefined => (
    typeof input.thing === 'string' && input.thing.trim() !== '' ? `[${bareHandle(input.thing)}]` : undefined
)

/** The open entries among `ids`, each claimed by a refusal with `reason`. */
const claimsFor = (checklist: PlanEntryChecklist, ids: readonly string[], reason: string): CallOutcome['refused'] => (
    ids.filter((id) => isOpen(checklist, id)).map((entry) => ({ entry, reason }))
)

const claimedLine = (id: string, reason: string): string => (
    `Not answered: ${id} was claimed by a change that was not recorded (${inParentheses(reason)}); record a change that carries it out, or answer it with ${CANNOT_MEET_TOOL}.`
)

/** `changePositions`: the lasting split's checks and passes; a change the record refuses claims its open entries, any other failure claims none. */
const changePositionsTool = (words: ChangePositionsWording): MachineTool => ({
    id: CHANGE_POSITIONS_TOOL,
    spec: changePositionsSpecOf(words),
    ends: false,
    key: firstThingOf('changes'),
    run: async (state, { changes }) => {
        const checked = checkedChanges(same, state, changes)
        const { state: _start, ...entries } = planEntriesOf(state)
        const marks = 'error' in checked ? checked : marksOf(same, entries, changes as unknown[])
        if ('error' in checked || 'error' in marks) {
            return failedStep(state, 'malformed', [`Not recorded: ${'error' in checked ? checked.error : (marks as { error: string }).error} Nothing was changed.`])
        }
        const { current, outcomes } = await applyChanges(same, state, checked.inputs.map((input, index) => ({ index, input })))
        let checklist: PlanEntryChecklist = entries
        const lines: string[] = []
        const notRecorded: { index: number; line: string }[] = []
        const refused: CallOutcome['refused'] = []
        const met: string[] = []
        let failure: FailureKind | undefined
        outcomes.forEach((outcome) => {
            const ids = (marks as string[][])[outcome.index]
            if (outcome.kind === 'refused') {
                failure = failure === 'refused' || outcome.failure === 'refused' ? 'refused' : 'malformed'
                if (outcome.failure === 'refused') {
                    refused.push(...claimsFor(checklist, ids, outcome.error))
                }
                notRecorded.push({ index: outcome.index, line: `Not recorded: ${outcome.error}` })
                return
            }
            met.push(...ids.filter((id) => isOpen(checklist, id)))
            const step = carriedOut(checklist, ids)
            checklist = step.checklist
            lines.push(step.line === '' ? outcome.line : `${outcome.line} ${step.line}`)
        })
        const after = checklist.into({ ...state, ...current } as MachineState)
        const all = [...lines, ...notRecorded.sort((a, b) => a.index - b.index).map(({ line }) => line)]
        return failure === undefined ? doneStep(after, all, met) : failedStep(after, failure, all, refused, met)
    },
})

/** `assertPositions`: each assertion tested as the recorded changes leave the record; one that doesn't hold, or names a claimed entry, fails as malformed. */
const assertPositionsTool = (words: AssertPositionsWording): MachineTool => ({
    id: ASSERT_POSITIONS_TOOL,
    spec: assertPositionsSpecOf(words),
    ends: false,
    key: firstThingOf('assertions'),
    run: async (state, { assertions }, { refusals }) => {
        const named = (code: string): string => ASSERTION_PATHS[code] ?? code
        const changes = asChanges(assertions)
        const checked = checkedChanges(named, state, changes, 'Assertion')
        const { state: _start, ...entries } = planEntriesOf(state)
        const marks = 'error' in checked ? checked : marksOf(named, entries, changes as unknown[], 'Assertion')
        if ('error' in checked || 'error' in marks) {
            return failedStep(state, 'malformed', [`Not answered: ${'error' in checked ? checked.error : (marks as { error: string }).error} Nothing was answered.`])
        }
        let checklist: PlanEntryChecklist = entries
        const lines: string[] = []
        const met: string[] = []
        let failed = false
        for (const [index, input] of checked.inputs.entries()) {
            const ids = (marks as string[][])[index]
            const claimed = ids.filter((id) => refusals.has(id) && isOpen(checklist, id))
            const free = ids.filter((id) => !claimed.includes(id))
            const holds = await positionHolds(state, input as MoveInput)
            const claimLines = claimed.map((id) => claimedLine(id, refusals.get(id) as string))
            failed = failed || claimed.length > 0
            if (holds === undefined) {
                failed = true
                const destination = destinationOf(state, input.to)
                lines.push(`Does not hold: ${isError(destination) ? destination.error : await whereNow(state, input.thing)}`, ...claimLines)
                continue
            }
            met.push(...free.filter((id) => isOpen(checklist, id)))
            const step = carriedOut(checklist, free)
            checklist = step.checklist
            lines.push(step.line === '' ? `Holds: ${holds}.` : `Holds: ${holds}. ${step.line}`, ...claimLines)
        }
        const after = checklist.into(state)
        return failed ? failedStep(after, 'malformed', lines, [], met) : doneStep(after, lines, met)
    },
})

/** `outsideTheRecord`: the entries answered for the kind given; any fault, a claimed entry among them, fails the whole call as malformed. */
const outsideTheRecordTool = (words: OutsideTheRecordWording): MachineTool => ({
    id: OUTSIDE_THE_RECORD_TOOL,
    spec: outsideTheRecordSpecOf(words),
    ends: false,
    key: () => undefined,
    run: async (state, { entries: ids, kind }, { refusals }) => {
        const { state: _start, ...checklist } = planEntriesOf(state)
        const fault = (why: string): Step => failedStep(state, 'malformed', [`Not answered: ${why} Nothing was answered.`])
        if (!Array.isArray(ids) || ids.length === 0 || ids.some((id) => typeof id !== 'string' || id.trim() === '')) {
            return fault('entries must be a list of the ids of the steps and consequences the record doesn\'t keep, as the plan shows them.')
        }
        if (!isKind(kind)) {
            return fault(`kind must be one of: ${KIND_NAMES.join(', ')}.`)
        }
        const names = [...new Set((ids as string[]).map((id) => id.trim()))]
        const faults = names.flatMap((name) => {
            if (checklist.markOf(name) === undefined) {
                return [LASTING_WORDS.unknown(name)]
            }
            if (!isOpen(checklist, name)) {
                return [LASTING_WORDS.alreadySettled(name)]
            }
            const claim = refusals.get(name)
            return claim === undefined ? [] : [`${name} was claimed by a change that was not recorded (${inParentheses(claim)}); record a change that carries it out, or answer it with ${CANNOT_MEET_TOOL}.`]
        })
        if (faults.length > 0) {
            return fault(faults.join(' '))
        }
        const why = OUTSIDE_THE_RECORD_KINDS[kind]
        const marked = names.reduce((sofar, name) => sofar.withMark(name, { ...(sofar.markOf(name) as Persisted), status: 'met', why }), checklist as PlanEntryChecklist)
        return doneStep(marked.into(state), [`Outside the record: ${names.join(', ')} (${why}).`], names)
    },
})

const notEnded = (why: string): string => `Not ended: ${why}`

/** A stub: its shape checked, then its handles (an unknown one malformed); `unrelate` with nothing between the two refused; accepted, it ends the command. */
const stubTool = (tool: StubTool, words: StubWording): MachineTool => ({
    id: tool,
    spec: stubSpecOf(tool, words),
    ends: true,
    key: thingKey,
    run: async (state, input) => {
        const { state: _start, ...checklist } = planEntriesOf(state)
        const malformed = (why: string): Step => failedStep(state, 'malformed', [notEnded(why)])
        const { handles, words: field } = STUB_INPUTS[tool]
        const fields = [...handles, ...(field === undefined ? [] : [field])]
        const missing = fields.filter((name) => typeof input[name] !== 'string' || (input[name] as string).trim() === '')
        if (missing.length > 0) {
            return malformed(`${missing.join(' and ')} must ${missing.length === 1 ? 'be' : 'each be'} given as a string.`)
        }
        const { marksMet } = input
        if (!Array.isArray(marksMet) || marksMet.length === 0 || !marksMet.every((id) => typeof id === 'string' && id.trim() !== '')) {
            return malformed('marksMet must name the steps or consequences this carries out, by their ids.')
        }
        const ids = [...new Set((marksMet as string[]).map((id) => id.trim()))]
        const unknown = ids.find((id) => checklist.markOf(id) === undefined)
        if (unknown !== undefined) {
            return malformed(LASTING_WORDS.unknown(unknown))
        }
        const open = ids.filter((id) => isOpen(checklist, id))
        if (open.length === 0) {
            return malformed(ids.map(LASTING_WORDS.alreadySettled).join(' '))
        }
        const names: string[] = []
        for (const name of handles) {
            const id = thingOf(state, input[name] as string)
            if (isError(id)) {
                return malformed(id.error)
            }
            names.push(studyPlaceName(state, id))
        }
        const why = await stubReason(tool, state, names, field === undefined ? undefined : (input[field] as string).trim())
        if ('scene' in why) {
            const reason = `${why.scene.charAt(0).toUpperCase()}${why.scene.slice(1)}`
            return failedStep(state, 'refused', [notEnded(reason)], claimsFor(checklist as PlanEntryChecklist, open, reason))
        }
        const marked = open.reduce((sofar, id) => sofar.withMark(id, { ...(sofar.markOf(id) as Persisted), status: 'cannotMeet', why: why.reason }), checklist as PlanEntryChecklist)
        return doneStep(
            marked.into({ ...state, end: { cannotRecord: open.map((id) => `${id}: ${why.reason}`).join('; ') } }),
            [`Ended with nothing changed: ${why.reason}. Answers: ${open.join(', ')}.`],
            open,
        )
    },
})

/** `cannotMeet` by id alone: accepted only on entries a refusal in the history named, with the record's reason; any other id fails the call as malformed. */
const cannotMeetTool = (words: CannotMeetIdsWording): MachineTool => ({
    id: CANNOT_MEET_TOOL,
    spec: gatedCannotMeetSpecOf(words),
    ends: true,
    key: () => undefined,
    run: async (state, { entries: ids }, { refusals }) => {
        const { state: _start, ...checklist } = planEntriesOf(state)
        if (!Array.isArray(ids) || ids.length === 0 || ids.some((id) => typeof id !== 'string' || id.trim() === '')) {
            return failedStep(state, 'malformed', [notEnded('entries must be a list of the ids of the steps and consequences the record refused, as the plan shows them.')])
        }
        const names = [...new Set((ids as string[]).map((id) => id.trim()))]
        const faults = names.flatMap((name) => {
            if (checklist.markOf(name) === undefined) {
                return [LASTING_WORDS.unknown(name)]
            }
            if (!isOpen(checklist, name)) {
                return [LASTING_WORDS.alreadySettled(name)]
            }
            return refusals.has(name) ? [] : [`${name} hasn't been refused by the record. ${CANNOT_MEET_TOOL} answers only what the record has refused.`]
        })
        if (faults.length > 0) {
            return failedStep(state, 'malformed', [notEnded(faults.join(' '))])
        }
        const reasons = names.map((name) => ({ name, claim: inParentheses(refusals.get(name) as string) }))
        const marked = reasons.reduce((sofar, { name, claim }) => sofar.withMark(name, { ...(sofar.markOf(name) as Persisted), status: 'cannotMeet', why: claim }), checklist as PlanEntryChecklist)
        return doneStep(
            marked.into({ ...state, end: { cannotRecord: reasons.map(({ name, claim }) => `${name}: ${claim}`).join('; ') } }),
            [`Ended with nothing changed: ${reasons.map(({ name, claim }) => `${name} (${claim})`).join('; ')}.`],
            names,
        )
    },
})

/** `narrate`: production's `finish` under the draft's words, accepted only once every entry is answered. */
const narrateTool = (words: MachineNarrateWording): MachineTool => {
    const [, finish] = persistToolsFor({ ...DEFAULT_PERSIST_WORDING, finish: { description: words.description, narration: words.narration } })
    return {
        id: NARRATE_TOOL,
        spec: { ...finish.spec, name: NARRATE_TOOL },
        ends: true,
        key: () => undefined,
        run: async (state, input) => {
            const { state: _start, ...checklist } = planEntriesOf(state)
            const open = checklist.names.filter((name) => isOpen(checklist, name))
            if (open.length > 0) {
                return failedStep(state, 'malformed', [notEnded(`${LASTING_WORDS.openEntries}: ${open.join(', ')}.`)])
            }
            const step = await finish.handle(state, input)
            if ('error' in step) {
                return failedStep(state, 'malformed', [notEnded(step.error)])
            }
            return doneStep(step.state as MachineState, ['Recorded.'])
        },
    }
}

/** The machine's tool table under a draft's words, by id. */
export const machineToolsOf = (words: MachineToolWording): Readonly<Record<MachineToolId, MachineTool>> => ({
    changePositions: changePositionsTool(words.changePositions),
    assertPositions: assertPositionsTool(words.assertPositions),
    outsideTheRecord: outsideTheRecordTool(words.outsideTheRecord),
    changeThing: stubTool(CHANGE_THING_TOOL, words.changeThing),
    setState: stubTool(SET_STATE_TOOL, words.setState),
    relate: stubTool(RELATE_TOOL, words.relate),
    unrelate: stubTool(UNRELATE_TOOL, words.unrelate),
    cannotMeet: cannotMeetTool(words.cannotMeet),
    narrate: narrateTool(words.narrate),
})

// --- Taking a reply in ---

const ENDING_BESIDE_FAILURE = 'Not taken: a call beside it was not recorded, so the command does not end in the same reply.'
const AFTER_THE_END = 'Not taken: the command had already ended.'

/**
 * A reply taken in with a node's tools: the calls that don't end the command in the model's order, then the ending calls under the
 * rules. Each call's outcome by its id, and the state after.
 */
export const takeReplyIn = async (
    tools: readonly MachineTool[], state: MachineState, calls: readonly ToolCall[], refusals: ReadonlyMap<string, string>,
): Promise<{ outcomes: Map<string, CallOutcome>; state: MachineState }> => {
    const toolOf = (name: string): MachineTool | undefined => tools.find(({ id }) => id === name)
    const outcomes = new Map<string, CallOutcome>()
    let current = state
    const run = async (call: ToolCall, tool: MachineTool): Promise<void> => {
        const step = await tool.run(current, fieldsOf(call.input), { refusals })
        outcomes.set(call.toolUseId, step.outcome)
        current = step.state
    }
    const ending = calls.filter((call) => toolOf(call.name)?.ends === true)
    for (const call of calls.filter((each) => !ending.includes(each))) {
        const tool = toolOf(call.name)
        if (tool === undefined) {
            outcomes.set(call.toolUseId, { status: 'failed', failure: 'malformed', lines: [`Not recorded: ${call.name} is not one of the tools you were given.`], met: [], refused: [] })
            continue
        }
        await run(call, tool)
    }
    const beside = calls.filter((call) => !ending.includes(call)).map((call) => outcomes.get(call.toolUseId) as CallOutcome)
    const failedBeside = beside.some(({ status }) => status === 'failed')
    const metBeside = new Set(beside.flatMap(({ met }) => met))
    for (const call of ending) {
        if (failedBeside) {
            outcomes.set(call.toolUseId, notTaken(ENDING_BESIDE_FAILURE))
            continue
        }
        if (current.end !== undefined) {
            outcomes.set(call.toolUseId, notTaken(AFTER_THE_END))
            continue
        }
        const named = call.name === CANNOT_MEET_TOOL && Array.isArray(fieldsOf(call.input).entries)
            ? (fieldsOf(call.input).entries as unknown[]).filter((id): id is string => typeof id === 'string').map((id) => id.trim()).filter((id) => metBeside.has(id))
            : []
        if (named.length > 0) {
            outcomes.set(call.toolUseId, notTaken(`Not taken: a change in the same reply carried out ${named.join(', ')}.`))
            continue
        }
        await run(call, toolOf(call.name) as MachineTool)
    }
    return { outcomes, state: current }
}

// --- The note and the render ---

/** The note's count of a failure: none for once, "twice", or "<n> times". */
const countOf = (count: number): string => (count === 1 ? '' : count === 2 ? ' (failed twice)' : ` (failed ${count} times)`)

/**
 * The note: last turn's calls, each with its outcome, and every earlier failed call once, with its count, grouped by the thing a call
 * names first (`key`); the calls that name no thing after the groups. None before the first reply. Tools v2 left last turn's successes
 * out (an experiment after draft 44); run 44n re-sent them as often without the note, so v3 shows them again, as v1 did.
 */
export const noteOf = (history: readonly TakenReply<MachineState>[], keyOf: (call: ToolCall) => string | undefined): string | undefined => {
    const last = history[history.length - 1]
    if (last === undefined) {
        return undefined
    }
    type Shown = { key: string | undefined; line: string }
    const failures = new Map<string, { call: ToolCall; outcome: CallOutcome; count: number }>()
    history.forEach(({ reply, results }) => reply.calls.forEach((call) => {
        const result = results.find(({ toolUseId }) => toolUseId === call.toolUseId)
        const outcome = result === undefined ? undefined : outcomeOf(result)
        if (outcome?.status === 'failed') {
            const form = callForm(call)
            failures.set(form, { call, outcome, count: (failures.get(form)?.count ?? 0) + 1 })
        }
    }))
    const lastForms = new Set(last.reply.calls.map(callForm))
    const shown: Shown[] = [
        ...last.reply.calls.map((call): Shown => {
            const result = last.results.find(({ toolUseId }) => toolUseId === call.toolUseId)
            const outcome = result === undefined ? notTaken('Not taken.') : outcomeOf(result)
            const count = outcome.status === 'failed' ? countOf(failures.get(callForm(call))?.count ?? 1) : ''
            return { key: keyOf(call), line: `- Last turn you called ${callForm(call)}${count}. ${outcome.lines.join(' ')}` }
        }),
        ...[...failures.entries()].filter(([form]) => !lastForms.has(form)).map(([, { call, outcome, count }]): Shown => (
            { key: keyOf(call), line: `- Earlier you called ${callForm(call)}${countOf(count)}. ${outcome.lines.join(' ')}` }
        )),
    ]
    if (shown.length === 0) {
        return 'Last turn you called no tool.'
    }
    const keys = [...new Set(shown.flatMap(({ key }) => (key === undefined ? [] : [key])))]
    const groups = keys.map((key) => [`${key}:`, ...shown.filter((each) => each.key === key).map(({ line }) => line)].join('\n'))
    const keyless = shown.filter(({ key }) => key === undefined).map(({ line }) => line)
    return [
        'What you called last turn, and every earlier call that failed (the scene and the plan above show what the others did):',
        ...groups,
        ...(keyless.length === 0 ? [] : [['Calls that name no thing:', ...keyless].join('\n')]),
    ].join('\n\n')
}

/**
 * The refusals still standing: each open entry a refusal named, with the record's reason (draft 45: the plan shows only what is still
 * to answer, so the standing list of draft 44 shrinks to this). `undefined` where none is open.
 */
export const refusedOf = (state: MachineState, refusals: ReadonlyMap<string, string>): string | undefined => {
    const { state: _start, ...checklist } = planEntriesOf(state)
    const lines = checklist.names.flatMap((name) => {
        const reason = refusals.get(name)
        return reason === undefined || !isOpen(checklist, name) ? [] : [`- ${name}: ${reason}`]
    })
    return lines.length === 0 ? undefined : ['The record refused a change for:', ...lines].join('\n')
}

/** The paths of the entries still open: what `start` and `refused` show of the plan. */
export const openPathsOf = (state: MachineState): Set<string> => {
    const { state: _start, ...checklist } = planEntriesOf(state)
    return new Set(checklist.names.flatMap((name) => {
        const entry = checklist.entry(name)
        return entry === undefined || !isOpen(checklist, name) ? [] : [entry.path]
    }))
}

/** The machine's configuration: a prompt's, its study scene, templates and actor, and the draft's machine. */
export type LastingSplitMachineConfig = ToolLoopConfigBase & {
    studyTools?: 'lastingSplitMachine'
    studyScene?: StudyScene
    studyRenderTemplates?: StudyRenderTemplates
    studyActor?: StudyActor
    studyMachine?: StudyMachine
}

const ANY: ToolChoice = { any: {} }

/** One of the three prompting blueprints, under the draft's instruction and tool list. */
class LastingSplitBlueprint extends MachineNodeBlueprint<MachineInitial, MachineState> {
    override readonly toolChoice = ANY
    readonly tools: readonly LoopTool<MachineState>[]

    constructor(
        readonly id: MachineBlueprintId,
        private readonly offered: readonly MachineTool[],
        private readonly every: readonly MachineTool[],
        private readonly instruction: readonly string[],
        private readonly config: LastingSplitMachineConfig,
    ) {
        super()
        this.tools = offered.map(({ spec }) => ({
            spec,
            handle: () => { throw new Error('lastingSplitMachine: its calls are taken in by the machine, not stepped one by one') },
        }))
    }

    /**
     * Code's part of the render: the scene now, who "you" is, the plan, the refusals standing, and the note. `narrate` shows the whole
     * plan; `start` and `refused` only what is still to answer (draft 45, the user, 2027-01-01).
     */
    private async coded({ initial, history, state }: NodeArguments<MachineInitial, MachineState>): Promise<string> {
        const { studyScene = 'executor', studyRenderTemplates } = this.config
        // The actor's handle is on the starting state (the study's `initial`, L-23), as the lasting split's answers read it.
        const { actor } = state as ChangePositionsState
        let scene = initial.scene
        if (state.moves.length > 0) {
            const after = await sceneAfter(state.world, state.moves, state.handles)
            if (after.verdict !== 'legal') {
                throw new Error(`lastingSplitMachine: the recorded moves no longer dry-run (${after.reason})`)
            }
            scene = after.scene
        }
        // A note shows earlier calls made under other blueprints, so a call's key is read from every tool of the machine.
        const note = noteOf(history, (call) => this.every.find(({ id }) => id === call.name)?.key(fieldsOf(call.input)))
        const plan = this.id === 'narrate' ? persistPlanText(initial.plan, 'leaves') : persistOpenPlanText(initial.plan, 'leaves', openPathsOf(state))
        const refused = refusedOf(state, refusalsOf(history))
        return [
            studySceneText(studyScene, studyRenderTemplates, actor)(scene),
            `In the scene, "you" is ${initial.actorName}, the player's character.`,
            `The plan:\n${plan}`,
            ...(refused === undefined ? [] : [refused]),
            ...(note === undefined ? [] : [note]),
        ].join('\n\n')
    }

    protected async messages(node: NodeArguments<MachineInitial, MachineState>) {
        const coded = await this.coded(node)
        const segments = [...this.instruction]
        const lastIndex = segments.length - 1
        segments[lastIndex] = segments[lastIndex] === '' ? coded : `${segments[lastIndex]}\n\n${coded}`
        return [userTurn(segments)]
    }

    override async takeIn(node: NodeArguments<MachineInitial, MachineState>, reply: MachineReply) {
        if (reply.stopReason !== 'tool_use' || reply.calls.length === 0) {
            return { results: [], state: node.state }
        }
        const { outcomes, state } = await takeReplyIn(this.offered, node.state, reply.calls, refusalsOf(node.history))
        const results: ToolCallResult<MachineState>[] = reply.calls.map(({ toolUseId }) => (
            { toolUseId, answer: { json: outcomes.get(toolUseId) as unknown as Record<string, unknown> } }
        ))
        return { results, state }
    }
}

/** The most replies before `unfinished` (the user, 2027-01-01). */
export const MACHINE_CAP = 8

/** How many times a failed call is sent before the chooser stops (the note shows it once, then "twice"). */
export const STALL_REPEATS = 3

/** Whether the last reply sent a failed call for the STALL_REPEATS-th time. */
export const stalled = (history: readonly TakenReply<MachineState>[]): boolean => {
    const last = history[history.length - 1]
    if (last === undefined) {
        return false
    }
    const failedForms = (taken: TakenReply<MachineState>): string[] => taken.reply.calls
        .filter((call) => { const result = taken.results.find(({ toolUseId }) => toolUseId === call.toolUseId); return result !== undefined && outcomeOf(result).status === 'failed' })
        .map(callForm)
    const all = history.flatMap(failedForms)
    return failedForms(last).some((form) => all.filter((each) => each === form).length >= STALL_REPEATS)
}

/** The lasting split's machine under a configuration's draft (its blueprints, chooser and stopping rules). */
export class LastingSplitMachine extends PromptMachine<MachineInitial, MachineState> {
    protected readonly blueprints: readonly LastingSplitBlueprint[]
    protected readonly endings: readonly MachineEndingBlueprint<MachineInitial, MachineState>[] = MACHINE_ENDINGS.map((id) => ({
        id, stop: () => ({ kind: 'ended' as const, ending: id }),
    }))

    constructor(config: LastingSplitMachineConfig) {
        super()
        const { studyMachine } = config
        const problems = studyMachineProblems(studyMachine)
        if (studyMachine === undefined || problems.length > 0) {
            throw new Error(`lastingSplitMachine: the configuration needs a whole studyMachine (a machine draft): ${problems.join('; ')}`)
        }
        const table = machineToolsOf(studyMachine.tools)
        const every = Object.values(table)
        this.blueprints = MACHINE_BLUEPRINTS.map((id) => {
            const { instruction, tools } = studyMachine.blueprints[id]
            return new LastingSplitBlueprint(id, tools.map((tool) => table[tool]), every, instructionSegments(instruction, studyMachine.shared), config)
        })
    }

    protected initialState(initial: MachineInitial): MachineState {
        return initial.state
    }

    protected choose({ history, state }: NodeArguments<MachineInitial, MachineState>): string {
        if (state.end !== undefined) {
            return 'end'
        }
        const last = history[history.length - 1]
        if (last !== undefined && (last.reply.stopReason !== 'tool_use' || last.reply.calls.length === 0)) {
            return 'unfinished'
        }
        if (history.length >= MACHINE_CAP || stalled(history)) {
            return 'unfinished'
        }
        const { state: _start, ...checklist } = planEntriesOf(state)
        const open = checklist.names.filter((name) => isOpen(checklist, name))
        if (open.length === 0) {
            return 'narrate'
        }
        const refusals = refusalsOf(history)
        return open.some((name) => refusals.has(name)) ? 'refused' : 'start'
    }
}

/** What the node outputs of its end state: the moves and how the command ended, as the lasting split's loop does. */
const machineResult = ({ moves, end }: MachineState): PersistResult => ({ moves, ...(end !== undefined ? { end } : {}) })

/**
 * The lasting split as a prompt machine: a classified plan's checklist, the study's starting state with the actor's handle,
 * Micro at greedy decoding. Its configuration runs a machine draft only (`studyMachine`). Its tools' version is its own, written out
 * (graphHarness AGENT.md, Versions): 3 since 2027-01-01 (`start` and `refused` show only what is still to answer, the refusals standing in
 * place of every entry's standing, the note as v1's); 2 the note without last turn's successful calls (after draft 44); 1 before it.
 */
export const tryToPersistLastingSplitMachineNode = toolLoopNode({
    config: { model: 'NovaMicro', temperature: 0, topK: 1, maxTokens: 1024, studyTools: 'lastingSplitMachine', studyScene: 'executor' } as LastingSplitMachineConfig,
    tools: {
        version: 3,
        initial: (inputs: TryToPersistInputs, config: LastingSplitMachineConfig): MachineInitial => {
            const { plan } = classifiedInputs(inputs)
            const studyConfig = { ...tryToPersistStudyNode.config, studyScene: config.studyScene ?? 'executor', ...(config.studyActor === undefined ? {} : { studyActor: config.studyActor }) } as TryToPersistStudyConfig
            const start = tryToPersistStudyNode.tools.initial(inputs, studyConfig) as PersistToolsState
            return { state: { ...start, ...planChecklistStart(plan, 'leaves') } as MachineState, actorName: inputs.actorName, plan, scene: inputs.scene.scene }
        },
        machine: (config: LastingSplitMachineConfig) => new LastingSplitMachine(config),
        result: machineResult,
    },
})
