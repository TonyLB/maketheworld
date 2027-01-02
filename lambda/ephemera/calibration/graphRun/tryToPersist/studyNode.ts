//
// A study version of the try-to-persist node (the graph library's AGENT.md, "Tuning a tool node": its code, by a study variant; the
// thing-on-a-thing plan, L-13, the user, 2026-12-19). `move`'s `how` is required and names every destination: `on` or `in` for a thing,
// `held` for you, `floor` for the floor. The study's `move` wraps production's handler, never forks it: it checks that `how` agrees with
// `to`, then hands production the call with `held` and `floor` left out, which production reads as you and the floor. The other tools,
// the prompt and the reader are production's.
//
// A draft asks for it with `"studyTools": "requiredHow"` beside its wording (graphDrafts.ts); a configuration without it runs production's
// tools, so every draft before it renders as it was called. `requiredHowFloorOn` (draft 9, the user, 2026-12-19) is the same but takes `on`
// with the floor as well as `floor`, since "on the floor" is how English says it (run 8: five refused calls).
//
// **The study scene** (`"studyScene": "fiction"`, draft 9, the user, 2026-12-19): the prompt's scene, and each accepted move's scene after,
// rendered as the explicit render's Fiction alone, without its list of things, to test whether that list is what prompts the container
// procedure (TP-14, TP-15). Built from the explicit family, with only its Fiction section; no production render changes.
// **`"studyScene": "executor"`** (the plan's L-19 and RT-1 to RT-7, 2026-12-20): the executor family (production's composition,
// `executorRender.ts`), the Fiction and then the record's rules; a draft words the rules with `"studyRenderTemplates"`, checked by the
// family's slot table when the draft is read (graphDrafts.ts) and laid over its defaults.
//
// **`changePositions`** (draft 10, the user, 2026-12-20): `changePositions(changes)` takes the things the command leaves somewhere new,
// each once, with where it ends up (`thing`, `newPlace`, and `placement` over requiredHow's four values, `on` with the floor taken): end
// positions, not steps. The handler works out the order: each pass applies, through production's `move` handler, every change legal now,
// and counts one already so as satisfied, until a pass makes no progress. What it applied is kept; it answers each change's result and the
// scene after, and never ends the command. The changes it could not make are noted in the state (`unresolved`), the latest call's only: a
// later call replaces the note with its own. **`finish` judges the end** (the user: Micro, reading the scene, says when the command is done,
// before any call where nothing changes), **with a double entry:** while the note holds anything, `finish` answers with the refused changes
// and asks to be called again, clearing the note, so no `finish` closes a command blind to its refusals, in the same round or after.
// A call refused whole for its arguments is noted the same way (run 11), answered as "Not recorded:" rather than as a tool error; a
// refused hold names the place that holds a thing (`you`).
//
// **`"studyActor": "handle"`** (L-23, the user, 2026-12-20; the plan's "Design: the actor as a handled thing", AH-1 to AH-7): the actor
// gets a handle minted as a thing's (`[robin1]`), in the handle table and on the state, so `changePositions` takes it as a place, with
// `held` the only placement; `you` still taken. The executor scene's held sentence names it; the answers name it (composed from the move,
// production's `placeName` unchanged); moving it is refused, and a place naming nothing in the scene (`held`, `Robin`) is answered as any
// unknown handle. Only with the executor scene and changePositions (graphDrafts.ts). Both changed the handler under entries of `d10` and `d11`, whose recorded
// loops ran the old one: draft the next run as a new variant, never rerun those.
// `cannotRecord` stays. `changePositions`'s words are the draft's `studyWording.changePositions`; the wording's `move` is unused under it.
//
// **`criteriaState`** (the criteriaState plan, 2026-12-22): changePositions with an `id` on each change, beside `criteriaMet`, `cannotMeet`
// and `narrate`, over a checklist kept in the state (criteriaStateTools.ts). It runs on the primed template only, whose starting state
// carries the named criteria; asked for here it throws. The handler's checks and passes are shared (`checkedChanges`, `applyChanges`), and
// changePositions' own answers are as they were.
//
// **`planChecklist`** (the criteriaState plan's "Design: the plan as the checklist", Slice 4b): the same checklist, built by code from the
// action plan's steps and consequences, marked with `markMet`, `markMethod` and `cannotMeet` (planChecklist.ts). It runs on its own
// template only (`tryToPersistPlanChecklist`); asked for here it throws.
//
// **`pairedMoves`** (the paired-moves proof of concept, PM-1 to PM-6): the plan's checklist, each change naming the entries it carries
// out in its `marksMet`, with no `id`; `alreadyHolds` and `markMethod` check off entries that need no change (pairedMoves.ts). It runs on its
// own template only (`tryToPersistPairedMoves`); asked for here it throws.
//
// **`lastingSplit`** (2026-12-23): paired moves on a classified plan, with no supersession, no `markMethod`,
// and `alreadyHolds` replaced by `assertPositions`, an assertion code checks in the dry run (lastingSplit.ts), and since 2026-12-30
// `outsideTheRecord`, for an entry of a kind the record doesn't keep. It runs on its own
// template only (`tryToPersistLastingSplit`); asked for here it throws.
//
// A study set's spec may equal another's (`requiredHow` and `requiredHowFloorOn`), and the render check covers specs, not handlers: never
// swap one for the other under a variant that has entries; draft a new variant. Each study option is retired when a draft using it is kept
// (production takes it) or abandoned.
//
import {
    ACTOR_WORDS, bareHandle, currentPlaceOf, destinationOf, FLOOR_WORDS, HOW, isError, moveAttempt, moveHandler, moveSpecOf, persistToolsFor, placeName, thingOf,
    type ArgumentName, type PersistToolsState,
} from '../../../dataSource/actions/tryToPersist/persistTools'
import type { PersistPlanIds } from '../../../dataSource/actions/tryToPersist/persistPlanView'
import { DEFAULT_PERSIST_WORDING, type PersistWording } from '../../../dataSource/actions/tryToPersist/persistWording'
import { explicitSceneText, sceneAfter } from '../../../dataSource/actions/tryToPersist/sceneAfter'
import {
    readPersistResult, tryToPersistNode, tryToPersistPrompt, type TryToPersistConfig, type TryToPersistInputs,
} from '../../../dataSource/actions/tryToPersist/tryToPersistNode'
import { FactsFamily } from '../../../dataSource/actions/sceneProse/composition/constraintsAsFacts'
import { ExecutorFamily, type ExecutorActor, type ExecutorTemplateKey } from '../../../dataSource/actions/sceneProse/composition/executorRender'
import { renderComposedScene } from '../../../dataSource/actions/sceneProse/composition/sceneRenderer'
import type { Templates } from '../../../dataSource/actions/sceneProse/composition/templates'
import { DEFAULT_FACTS } from '../../../dataSource/actions/sceneProse/composition/securingWording'
import { viewedSceneModel } from '../../../dataSource/actions/sceneProse/viewedSceneModel'
import { sceneHandle, sceneSlug, type SceneHandleTable, type SceneModel } from '../../../dataSource/positions/ludicCache/sceneModel'
import type { ProposedMove } from '../../../dataSource/positions/manipulation/proposedMoves'
import { codeNode, toolLoopNode, type OutputOf } from '../../../llm/graph'
import { renamedTool, shownName, type ArgumentNames, type LoopTool, type ToolSpec, type ToolStep } from '../../../llm/toolLoop'

/**
 * The study tool sets a draft may ask for. `criteriaState` runs on the primed template only (persistCriteria.ts, criteriaStateTools.ts),
 * `planChecklist` on the plan-checklist template only (planChecklist.ts), `pairedMoves` on the paired-moves template only (pairedMoves.ts),
 * `lastingSplit` on the lasting-split template only (lastingSplit.ts).
 */
export const STUDY_TOOLS = ['requiredHow', 'requiredHowFloorOn', 'changePositions', 'criteriaState', 'planChecklist', 'pairedMoves', 'lastingSplit'] as const
export type StudyTools = typeof STUDY_TOOLS[number]

export const isStudyTools = (value: unknown): value is StudyTools => STUDY_TOOLS.includes(value as StudyTools)

/** The study scenes a draft may ask for. */
export const STUDY_SCENES = ['fiction', 'executor'] as const
export type StudyScene = typeof STUDY_SCENES[number]

export const isStudyScene = (value: unknown): value is StudyScene => STUDY_SCENES.includes(value as StudyScene)

/** How a draft may name the actor: by a handle of its own (L-23), under the executor scene. */
export const STUDY_ACTORS = ['handle'] as const
export type StudyActor = typeof STUDY_ACTORS[number]

export const isStudyActor = (value: unknown): value is StudyActor => STUDY_ACTORS.includes(value as StudyActor)

/** The actor's handle, minted as a thing's is (its name's slug, then the first counter no scene handle has): Robin is `robin1`. */
export const actorHandleFor = (handles: SceneHandleTable, actorName: string): string => {
    const slug = sceneSlug(actorName, 'Object')
    const taken = new Set(handles.map(({ handle }) => handle))
    const free = (counter: number): string => (taken.has(sceneHandle(slug, counter)) ? free(counter + 1) : sceneHandle(slug, counter))
    return free(1)
}

/** `how`'s four values: the kind on or in a thing, held by you, or on the floor. */
export const REQUIRED_HOW_VALUES = ['on', 'in', 'held', 'floor']

/** `move`'s spec with `how` required, over its four values. */
export const requiredHowMoveSpecOf = (wording: PersistWording): ToolSpec => {
    const spec = moveSpecOf(wording)
    return {
        ...spec,
        inputSchema: {
            ...spec.inputSchema,
            properties: { ...spec.inputSchema.properties, how: { type: 'string', enum: REQUIRED_HOW_VALUES, description: wording.move.how } },
            required: ['thing', 'to', 'how'],
        },
    }
}

/** The `how` a destination takes: `held` for you, `floor` (or, eased, `on` too) for the floor, `on` or `in` for a thing. */
const howsFor = (to: string, floorOn: boolean): string[] => {
    const word = to.trim().toLowerCase()
    return ACTOR_WORDS.includes(word) ? ['held'] : FLOOR_WORDS.includes(word) ? (floorOn ? ['floor', 'on'] : ['floor']) : ['on', 'in']
}

/**
 * The study's `move`: `how` checked against `to`, then production's handler, given `on` or `in` alone for a thing. With `floorOn`, `on`
 * with the floor is taken as `floor`.
 */
export const requiredHowMoveHandler = (arg: ArgumentName, floorOn: boolean = false): LoopTool<PersistToolsState>['handle'] => {
    const production = moveHandler(arg)
    return (state, input) => {
        const { to, how } = input
        // An ended command, or a `to` that isn't a string, is production's to answer.
        if (state.end !== undefined || typeof to !== 'string') {
            return production(state, input)
        }
        const given = typeof how === 'string' ? how.trim().toLowerCase() : undefined
        if (given === undefined || !REQUIRED_HOW_VALUES.includes(given)) {
            return { error: `${arg('how')} must be on, in, held or floor.` }
        }
        const allowed = howsFor(to, floorOn)
        if (!allowed.includes(given)) {
            return { error: `With ${arg('to')} ${to.trim()}, ${arg('how')} must be ${allowed.join(' or ')}, not ${given}.` }
        }
        const { how: _how, ...rest } = input
        const toThing = howsFor(to, false).includes('on')
        return production(state, toThing ? { ...rest, how: given } : rest)
    }
}

/** The study's tools under a wording: production's, with `move` replaced by the required-how version, renamed as the wording says. */
export const requiredHowToolsFor = (wording: PersistWording, floorOn: boolean = false): LoopTool<PersistToolsState>[] => {
    const [, ...others] = persistToolsFor(wording)
    const names = wording.move.names ?? {}
    return [renamedTool({ spec: requiredHowMoveSpecOf(wording), handle: requiredHowMoveHandler(shownName(names), floorOn) }, names), ...others]
}

// --- changePositions ---

export const CHANGE_POSITIONS_TOOL = 'changePositions'

/** The argument paths of `changePositions` a draft may rename (llm/toolLoop.ts, `ArgumentNames`). */
export const CHANGE_POSITIONS_ARGUMENTS = ['changes', 'changes.id', 'changes.thing', 'changes.newPlace', 'changes.placement', 'changes.marksMet'] as const

/**
 * `changePositions`'s words: its description, each argument's, and optionally the names it shows them under. `id` is an optional field of
 * each change (the criteriaState plan, CS-4), in the schema only where its words are given. `marksMet` is a required field of each change
 * (the entries it carries out, `pairedMoves`), in the schema only where its words are given.
 */
export type ChangePositionsWording = {
    description: string
    changes: string
    id?: string
    marksMet?: string
    thing: string
    newPlace: string
    placement: string
    names?: Partial<Record<typeof CHANGE_POSITIONS_ARGUMENTS[number], string>>
}

/** `criteriaMet`'s words (criteriaState plan): its description, its list's, and each entry's fields'. */
export type CriteriaMetWording = { description: string; met: string; criterion: string; dependsUpon: string }

/** `cannotMeet`'s words over criteria: its description, its list's, and each entry's fields'. */
export type CannotMeetWording = { description: string; criteria: string; criterion: string; reason: string }

/** `cannotMeet`'s words over the plan's entries (`planChecklist`): its description, its list's, and each entry's fields'. */
export type CannotMeetEntriesWording = { description: string; entries: string; entry: string; reason: string }

/** `markMet`'s words (`planChecklist`): its description, its list's, and each entry's fields'. */
export type MarkMetWording = { description: string; met: string; entry: string; dependsUpon: string }

/** `markMethod`'s words (`planChecklist`): its description, its list's, and each entry's fields'. */
export type MarkMethodWording = { description: string; steps: string; entry: string; why: string }

/** `alreadyHolds`'s words (`pairedMoves`): its description, its list's, and each entry's fields'. */
export type AlreadyHoldsWording = { description: string; entries: string; entry: string; why: string }

/** `assertPositions`'s words (`lastingSplit`): its description, its list's, and each assertion's fields'. */
export type AssertPositionsWording = { description: string; assertions: string; thing: string; place: string; placement: string; marksMet: string }

/** `outsideTheRecord`'s words (`lastingSplit`): its description, its list's, and its kind's. */
export type OutsideTheRecordWording = { description: string; entries: string; kind: string }

/** `cannotMeet`'s words over the plan's entries by id alone (`lastingSplit` with its stubs): the reason is the record's, not the model's. */
export type CannotMeetIdsWording = { description: string; entries: string }

/** `changeThing`'s words (`lastingSplit`, a stub): what a thing is changed into, which the record can't show yet. */
export type ChangeThingWording = { description: string; thing: string; change: string; marksMet: string }

/** `setState`'s words (`lastingSplit`, a stub): the state a thing ends in, which the record can't show yet. */
export type SetStateWording = { description: string; thing: string; state: string; marksMet: string }

/** `relate`'s words (`lastingSplit`, a stub): a relation the record can't write, its label as the record would keep it. */
export type RelateWording = { description: string; thing: string; other: string; relation: string; marksMet: string }

/** `unrelate`'s words (`lastingSplit`, a stub): the relation the record shows between two things ended; no words for it. */
export type UnrelateWording = { description: string; thing: string; other: string; marksMet: string }

/** `narrate`'s words: its description; its `narration` is `finish`'s, in the draft's `PersistWording`. */
export type NarrateWording = { description: string }

/** A draft's words for a study set's own tools, beside its `PersistWording`. `cannotMeet` takes the shape of the set's checklist. */
export type StudyWording = {
    changePositions?: ChangePositionsWording
    criteriaMet?: CriteriaMetWording
    markMet?: MarkMetWording
    markMethod?: MarkMethodWording
    alreadyHolds?: AlreadyHoldsWording
    assertPositions?: AssertPositionsWording
    outsideTheRecord?: OutsideTheRecordWording
    changeThing?: ChangeThingWording
    setState?: SetStateWording
    relate?: RelateWording
    unrelate?: UnrelateWording
    cannotMeet?: CannotMeetWording | CannotMeetEntriesWording | CannotMeetIdsWording
    narrate?: NarrateWording
}

/** Whether a value is an object whose `required` keys are strings, whose `optional` keys are strings where present, and has no others. */
const isWords = (value: unknown, required: string[], optional: string[] = []): boolean => (
    typeof value === 'object' && value !== null && !Array.isArray(value)
    && required.every((key) => typeof (value as Record<string, unknown>)[key] === 'string')
    && optional.every((key) => (value as Record<string, unknown>)[key] === undefined || typeof (value as Record<string, unknown>)[key] === 'string')
    && Object.keys(value).every((key) => [...required, ...optional].includes(key))
)

/** Whether `cannotMeet`'s words are over criteria. */
export const isCannotMeetWording = (value: unknown): value is CannotMeetWording => isWords(value, ['description', 'criteria', 'criterion', 'reason'])

/** Whether `cannotMeet`'s words are over the plan's entries. */
export const isCannotMeetEntriesWording = (value: unknown): value is CannotMeetEntriesWording => isWords(value, ['description', 'entries', 'entry', 'reason'])

/** Whether `cannotMeet`'s words are over the plan's entries by id alone. */
export const isCannotMeetIdsWording = (value: unknown): value is CannotMeetIdsWording => isWords(value, ['description', 'entries'])

/** The lasting split's stubs' fields, each tool's words required whole. */
const STUB_FIELDS = {
    changeThing: ['description', 'thing', 'change', 'marksMet'],
    setState: ['description', 'thing', 'state', 'marksMet'],
    relate: ['description', 'thing', 'other', 'relation', 'marksMet'],
    unrelate: ['description', 'thing', 'other', 'marksMet'],
} as const

export const isStudyWording = (value: unknown): value is StudyWording => {
    if (typeof value !== 'object' || value === null || Array.isArray(value)) {
        return false
    }
    const { changePositions, criteriaMet, markMet, markMethod, alreadyHolds, assertPositions, outsideTheRecord, changeThing, setState, relate, unrelate, cannotMeet, narrate, ...rest } = value as Record<string, unknown>
    if (Object.keys(rest).length > 0) {
        return false
    }
    const stubs: Record<keyof typeof STUB_FIELDS, unknown> = { changeThing, setState, relate, unrelate }
    if ((Object.keys(STUB_FIELDS) as (keyof typeof STUB_FIELDS)[]).some((tool) => stubs[tool] !== undefined && !isWords(stubs[tool], [...STUB_FIELDS[tool]]))) {
        return false
    }
    if (criteriaMet !== undefined && !isWords(criteriaMet, ['description', 'met', 'criterion', 'dependsUpon'])) {
        return false
    }
    if (markMet !== undefined && !isWords(markMet, ['description', 'met', 'entry', 'dependsUpon'])) {
        return false
    }
    if (markMethod !== undefined && !isWords(markMethod, ['description', 'steps', 'entry', 'why'])) {
        return false
    }
    if (alreadyHolds !== undefined && !isWords(alreadyHolds, ['description', 'entries', 'entry', 'why'])) {
        return false
    }
    if (assertPositions !== undefined && !isWords(assertPositions, ['description', 'assertions', 'thing', 'place', 'placement', 'marksMet'])) {
        return false
    }
    if (outsideTheRecord !== undefined && !isWords(outsideTheRecord, ['description', 'entries', 'kind'])) {
        return false
    }
    if (cannotMeet !== undefined && !isCannotMeetWording(cannotMeet) && !isCannotMeetEntriesWording(cannotMeet) && !isCannotMeetIdsWording(cannotMeet)) {
        return false
    }
    if (narrate !== undefined && !isWords(narrate, ['description'])) {
        return false
    }
    if (changePositions === undefined) {
        return true
    }
    if (typeof changePositions !== 'object' || changePositions === null) {
        return false
    }
    const words = changePositions as Record<string, unknown>
    const { names } = words
    return ['description', 'changes', 'thing', 'newPlace', 'placement'].every((key) => typeof words[key] === 'string')
        && (words.id === undefined || typeof words.id === 'string')
        && (words.marksMet === undefined || typeof words.marksMet === 'string')
        && (names === undefined || (typeof names === 'object' && names !== null && Object.entries(names).every(([path, name]) => (
            (CHANGE_POSITIONS_ARGUMENTS as readonly string[]).includes(path) && typeof name === 'string' && name.length > 0))))
}

/** `changePositions`'s spec under its words: the changes, an array of objects, each required whole. */
export const changePositionsSpecOf = (words: ChangePositionsWording): ToolSpec => ({
    name: CHANGE_POSITIONS_TOOL,
    description: words.description,
    inputSchema: {
        type: 'object',
        properties: {
            changes: {
                type: 'array',
                description: words.changes,
                items: {
                    type: 'object',
                    properties: {
                        ...(words.id === undefined ? {} : { id: { type: 'string', description: words.id } }),
                        thing: { type: 'string', description: words.thing },
                        newPlace: { type: 'string', description: words.newPlace },
                        placement: { type: 'string', enum: REQUIRED_HOW_VALUES, description: words.placement },
                        ...(words.marksMet === undefined ? {} : { marksMet: { type: 'array', items: { type: 'string' }, description: words.marksMet } }),
                    },
                    required: ['thing', 'newPlace', 'placement', ...(words.marksMet === undefined ? [] : ['marksMet'])],
                },
            },
        },
        required: ['changes'],
    },
})

/**
 * The tools' state under changePositions: production's, the changes the latest `changePositions` could not make, and, under
 * `studyActor: 'handle'`, the actor's handle and name (its entry is in the handle table too, so the tools resolve it as a thing's).
 */
export type ChangePositionsState = PersistToolsState & {
    unresolved?: string[]
    actor?: ExecutorActor
}

/** A place as the study's answers name it: by the handle table first, so the actor with a handle is named by it; otherwise production's. */
export const studyPlaceName = (state: PersistToolsState, id: string): string => {
    const entry = state.handles.find((candidate) => candidate.id === id)
    return entry === undefined ? placeName(state, id) : `[${entry.handle}]`
}

export const ENDED = 'The command has already ended; no more tools can be called.'

export type MoveInput = { thing: string; to: string; how?: string }

/** One change as production's `move` takes it, or the reason it is malformed. */
/** Under the actor's handle: the handle, and what names no place in the scene (production's message), or nothing. */
type ActorContext = { handle: string; unknown: (place: string) => string | undefined }

const moveInputOf = (arg: ArgumentName, change: unknown, index: number, actor?: ActorContext, label: string = 'Change'): MoveInput | { error: string; scene?: true } => {
    const at = `${label} ${index + 1}`
    if (typeof change !== 'object' || change === null || Array.isArray(change)) {
        return { error: `${at} must be an object with ${arg('changes.thing')}, ${arg('changes.newPlace')} and ${arg('changes.placement')}.` }
    }
    const { thing, newPlace, placement } = change as Record<string, unknown>
    if (typeof thing !== 'string' || typeof newPlace !== 'string' || typeof placement !== 'string') {
        return { error: `${at}: ${arg('changes.thing')}, ${arg('changes.newPlace')} and ${arg('changes.placement')} must each be given as a string.` }
    }
    const given = placement.trim().toLowerCase()
    if (!REQUIRED_HOW_VALUES.includes(given)) {
        return { error: `${at}: ${arg('changes.placement')} must be on, in, held or floor.` }
    }
    if (actor !== undefined) {
        // L-23: a place that names nothing in the scene (`held`, `Robin`) is answered as any unknown handle is, not with what to write.
        const unknown = actor.unknown(newPlace)
        if (unknown !== undefined) {
            return { error: `${at}: ${unknown}`, scene: true }
        }
    }
    const place = actor !== undefined && bareHandle(newPlace) === actor.handle ? 'you' : newPlace
    const allowed = howsFor(place, true)
    // Run 11: `held` or the actor's name given as the place, with `held`; the answer names the place that holds a thing.
    if (actor === undefined && ((given === 'held' && !allowed.includes('held')) || newPlace.trim().toLowerCase() === 'held')) {
        return { error: `${at}: to hold ${thing.trim()}, ${arg('changes.newPlace')} is you, with ${arg('changes.placement')} held.` }
    }
    if (!allowed.includes(given)) {
        return { error: `${at}: with ${arg('changes.newPlace')} ${newPlace.trim()}, ${arg('changes.placement')} must be ${allowed.join(' or ')}, not ${given}.` }
    }
    return howsFor(place, false).includes('on') ? { thing, to: newPlace, how: given } : { thing, to: newPlace }
}

/**
 * A position that holds in the record as the accepted moves leave it ("[cup1] on [saucer1]"): the thing directly at its destination, of the
 * kind asked for where one is (production's own test for a move to where a thing already is). Undefined where it doesn't hold, or names
 * nothing in the scene, which production's `move` says. An already-so change's line, and `assertPositions`' check (lastingSplit.ts).
 */
export const positionHolds = async (state: PersistToolsState, { thing, to, how }: MoveInput): Promise<string | undefined> => {
    const moved = thingOf(state, thing)
    const destination = destinationOf(state, to)
    if (isError(moved) || isError(destination)) {
        return undefined
    }
    const place = await currentPlaceOf(state, moved)
    if (isError(place) || place.host !== destination) {
        return undefined
    }
    const kind = how === undefined ? undefined : HOW[how]
    if (kind !== undefined && kind !== place.kind) {
        return undefined
    }
    return `${studyPlaceName(state, moved)} ${how === undefined ? '' : `${how} `}${studyPlaceName(state, destination)}`
}

/** The answer line of a change that already holds ("Already so: [cup1] on [saucer1]."). */
const alreadyHolds = async (state: PersistToolsState, input: MoveInput): Promise<string | undefined> => {
    const holds = await positionHolds(state, input)
    return holds === undefined ? undefined : `Already so: ${holds}.`
}

/** The line before the scene in an accepted move's answer (persistTools.ts). */
export const SCENE_NOW = '\n\nThe scene now:\n\n'

/** The answer line of a change applied: production's move line ("Moved: [cup1] from [saucer1] onto [table1]."). */
const movedLine = (text: string): string => text.slice(0, text.indexOf(SCENE_NOW) === -1 ? undefined : text.indexOf(SCENE_NOW))

/** The same line composed from the move with the study's names (L-23, AH-7): the actor with a handle is named by it. */
const studyMovedLine = (state: PersistToolsState): string => {
    const { moved, from, to, hostingKind } = state.moves[state.moves.length - 1]
    const preposition = hostingKind === 'In' ? 'into' : hostingKind === 'On' ? 'onto' : 'to'
    return `Moved: ${studyPlaceName(state, moved)} from ${studyPlaceName(state, from)} ${preposition} ${studyPlaceName(state, to)}.`
}

/**
 * A call refused whole, answered as its changes not recorded and noted as `unresolved`, so a `finish` after it meets the double entry as
 * after a refused change (run 11: a bare error noted nothing, and a `finish` in the same round closed the command).
 */
const refusedWhole = (start: PersistToolsState, error: string): ToolStep<PersistToolsState> => {
    const { unresolved: _last, ...rest } = start as ChangePositionsState
    const line = `Not recorded: ${error}`
    return { text: `${line}\nNothing was changed.`, state: { ...rest, unresolved: [line] } as ChangePositionsState }
}

/** The changes' fields in place of `move`'s `thing`, `to` and `how`, in its messages. */
const changesArg = (arg: ArgumentName): ArgumentName => (code) => arg(({ thing: 'changes.thing', to: 'changes.newPlace', how: 'changes.placement' } as Record<string, string>)[code] ?? code)

/**
 * Why a whole call was refused: its reason, and, where the refusal is the scene's (a place naming nothing in it) rather than the call's
 * shape, the change it was refused at (`sceneAt`, by its place in the call). The lasting split claims that change's entries with the reason
 * (the criteriaState plan, CS-15 (1)); a shape refusal claims nothing.
 */
export type WholeCallRefusal = { error: string; sceneAt?: number }

/**
 * A call's changes checked as a whole, each as production's `move` takes it; or the reason the whole call is refused: not a list, a change
 * missing a field or with a wrong placement, a place the scene doesn't have (`sceneAt`), or a thing named twice. `label` names one in the
 * messages (`Change 1`; an assertion's, lastingSplit.ts).
 */
export const checkedChanges = (arg: ArgumentName, start: PersistToolsState, changes: unknown, label: string = 'Change'): { inputs: MoveInput[] } | WholeCallRefusal => {
    if (!Array.isArray(changes)) {
        return { error: `${arg('changes')} must be a list of changes.` }
    }
    const { actor } = start as ChangePositionsState
    const context: ActorContext | undefined = actor === undefined ? undefined : {
        handle: actor.handle,
        unknown: (place) => {
            const found = destinationOf(start, place)
            return isError(found) ? found.error : undefined
        },
    }
    const inputs = changes.map((change, index) => moveInputOf(arg, change, index, context, label))
    const at = inputs.findIndex((input) => 'error' in input)
    if (at !== -1) {
        const { error, scene } = inputs[at] as { error: string; scene?: true }
        return scene === true ? { error, sceneAt: at } : { error }
    }
    const moves = inputs as MoveInput[]
    const things = moves.map(({ thing }) => bareHandle(thing))
    const twice = things.find((thing, index) => things.indexOf(thing) !== index)
    if (twice !== undefined) {
        return { error: `[${twice}] is in ${arg('changes')} twice: give each thing once, with where it ends up.` }
    }
    return { inputs: moves }
}

/**
 * One change's outcome, by its place in the call: moved (with its line and the move), already so (its line), or not recorded (why, and
 * whether the world refused it, `refused`, or the change was wrong, `malformed`: production's `MoveRefusal` tag, which only the prompt
 * machine reads).
 */
export type ChangeOutcome = { index: number } & (
    | { kind: 'moved'; line: string; move: ProposedMove }
    | { kind: 'already'; line: string }
    | { kind: 'refused'; error: string; failure: 'malformed' | 'refused' }
)

/**
 * Checked changes applied in whatever order the record allows: each pass applies, through production's `move` handler, every change legal
 * now and counts one already so, until a pass makes no progress. The state they leave, each change's outcome (those made, in the order made,
 * then those not), and the scene after in the explicit render.
 */
export const applyChanges = async (
    arg: ArgumentName, start: PersistToolsState, changes: { index: number; input: MoveInput }[],
): Promise<{ current: PersistToolsState; outcomes: ChangeOutcome[]; sceneText: string }> => {
    const move = moveAttempt(changesArg(arg))
    const { actor } = start as ChangePositionsState
    let current: PersistToolsState = start
    let pending = changes
    const made: ChangeOutcome[] = []
    for (;;) {
        const stuck: { index: number; input: MoveInput; error: string; failure: 'malformed' | 'refused' }[] = []
        for (const { index, input } of pending) {
            if (actor !== undefined && bareHandle(input.thing) === actor.handle) {
                stuck.push({ index, input, error: `[${actor.handle}] is you: a change gives things places, not you.`, failure: 'malformed' })
                continue
            }
            const holds = await alreadyHolds(current, input)
            if (holds !== undefined) {
                made.push({ index, kind: 'already', line: holds })
                continue
            }
            const step = await move(current, input as unknown as Record<string, unknown>)
            if ('error' in step) {
                stuck.push({ index, input, error: step.error, failure: 'refused' in step ? 'refused' : 'malformed' })
            } else {
                current = step.state
                const line = actor === undefined ? movedLine('text' in step ? step.text : '') : studyMovedLine(current)
                made.push({ index, kind: 'moved', line, move: current.moves[current.moves.length - 1] })
            }
        }
        if (stuck.length === 0 || stuck.length === pending.length) {
            const after = await sceneAfter(current.world, current.moves, current.handles)
            if (after.verdict !== 'legal') {
                throw new Error(`studyNode: the accepted moves no longer dry-run (${after.reason})`)
            }
            const notMade: ChangeOutcome[] = stuck.map(({ index, error, failure }) => ({ index, kind: 'refused', error, failure }))
            return { current, outcomes: [...made, ...notMade], sceneText: explicitSceneText(after.scene) }
        }
        pending = stuck.map(({ index, input }) => ({ index, input }))
    }
}

/** An outcome's answer line: its own line, or "Not recorded:" and why. */
export const outcomeLine = (outcome: ChangeOutcome): string => (outcome.kind === 'refused' ? `Not recorded: ${outcome.error}` : outcome.line)

/**
 * `changePositions`'s handler: every change checked (`checkedChanges`), then applied in whatever order the record allows (`applyChanges`),
 * keeping what it applied. It answers each change's result and the scene after, and notes the changes it could not make as the state's
 * `unresolved`, replacing the last call's note. Refused whole, nothing changed, only for a malformed call, and noted too (`refusedWhole`).
 */
export const changePositionsHandler = (arg: ArgumentName): LoopTool<PersistToolsState>['handle'] => async (start, { changes }): Promise<ToolStep<PersistToolsState>> => {
    if (start.end !== undefined) {
        return { error: ENDED }
    }
    const checked = checkedChanges(arg, start, changes)
    if ('error' in checked) {
        return refusedWhole(start, checked.error)
    }
    const { unresolved: _last, ...rest } = start as ChangePositionsState
    const { current, outcomes, sceneText } = await applyChanges(arg, rest, checked.inputs.map((input, index) => ({ index, input })))
    const lines = outcomes.map(outcomeLine)
    const notMade = outcomes.filter(({ kind }) => kind === 'refused').map(outcomeLine)
    const state: ChangePositionsState = notMade.length === 0 ? current : { ...current, unresolved: notMade }
    return { text: (lines.length === 0 ? ['No changes.'] : lines).join('\n') + `${SCENE_NOW}${sceneText}`, state }
}

/**
 * `finish` with the double entry: while the latest `changePositions` left changes unmade, it answers with them and asks to be called
 * again, clearing the note; otherwise it is production's `finish`.
 */
export const guardedFinish = (finish: LoopTool<PersistToolsState>): LoopTool<PersistToolsState> => ({
    spec: finish.spec,
    handle: (state, input) => {
        const { unresolved, ...rest } = state as ChangePositionsState
        if (state.end !== undefined || unresolved === undefined || unresolved.length === 0) {
            return finish.handle(state, input)
        }
        return {
            text: [
                'The command is not ended. The latest changes were not all recorded:',
                ...unresolved,
                `If the scene shows where the command leaves things, call ${finish.spec.name} again; otherwise change positions, or call cannotRecord.`,
            ].join('\n'),
            state: rest,
        }
    },
})

/** The changePositions tools under a draft's words: `changePositions`, renamed as its words say, production's `finish` guarded, and `cannotRecord`. */
export const changePositionsToolsFor = (wording: PersistWording, words: ChangePositionsWording): LoopTool<PersistToolsState>[] => {
    const names: ArgumentNames = words.names ?? {}
    const changePositions = renamedTool({ spec: changePositionsSpecOf(words), handle: changePositionsHandler(shownName(names)) }, names)
    const [, finish, cannotRecord] = persistToolsFor(wording)
    return [changePositions, guardedFinish(finish), cannotRecord]
}

/** The explicit render's Fiction alone: the scene's heading, its Fiction, and `End of scene.`, with no list of things. */
const fictionAlone = new FactsFamily({ tagged: false, wording: DEFAULT_FACTS }, undefined, ({ fiction }) => [fiction.render()])

export const fictionSceneText = (scene: SceneModel): string => renderComposedScene(fictionAlone, viewedSceneModel(scene))

/** A draft's executor render templates, as the drafts reader checked them against the family's slot table. */
export type StudyRenderTemplates = Partial<Templates<ExecutorTemplateKey>>

/** The prompt's and the answers' scene under a study scene: the Fiction alone, or the executor render in the draft's templates. */
export const studySceneText = (studyScene: StudyScene, templates?: StudyRenderTemplates, actor?: ExecutorActor): ((scene: SceneModel) => string) => {
    if (studyScene === 'fiction') {
        return fictionSceneText
    }
    const family = new ExecutorFamily(templates, actor)
    return (scene) => renderComposedScene(family, viewedSceneModel(scene))
}

/** A tool whose accepted moves answer with the scene after in the given render (given the state, for the actor), in place of the explicit render. */
export const withSceneAnswers = (sceneText: (scene: SceneModel, state: PersistToolsState) => string) => (tool: LoopTool<PersistToolsState>): LoopTool<PersistToolsState> => ({
    spec: tool.spec,
    handle: async (state, input) => {
        const step = await tool.handle(state, input)
        if (!('text' in step) || !step.text.includes(SCENE_NOW)) {
            return step
        }
        const after = await sceneAfter(step.state.world, step.state.moves, step.state.handles)
        if (after.verdict !== 'legal') {
            throw new Error(`studyNode: an accepted move no longer dry-runs (${after.reason})`)
        }
        return { ...step, text: `${step.text.slice(0, step.text.indexOf(SCENE_NOW))}${SCENE_NOW}${sceneText(after.scene, step.state)}` }
    },
})

/** The study node's configuration: production's, and the study tool set and scene a draft asks for. */
export type TryToPersistStudyConfig = TryToPersistConfig & {
    studyTools?: StudyTools
    studyScene?: StudyScene
    studyWording?: StudyWording
    /** The executor render's templates over its defaults (`studyScene: 'executor'` only). */
    studyRenderTemplates?: StudyRenderTemplates
    /** The actor as a handled thing (L-23; `studyScene: 'executor'` and `studyTools: 'changePositions'` only). */
    studyActor?: StudyActor
}

/** The actor a configuration names by a handle, for a command's inputs; none without `studyActor`. */
export const actorOf = (config: TryToPersistStudyConfig, { scene, actorName }: TryToPersistInputs): ExecutorActor | undefined => (
    config.studyActor === 'handle' ? { handle: actorHandleFor(scene.handles, actorName), name: actorName } : undefined
)

const toolSetFor = (config: TryToPersistStudyConfig, wording: PersistWording): LoopTool<PersistToolsState>[] => {
    if (config.studyTools === undefined) {
        return persistToolsFor(wording)
    }
    if (config.studyTools === 'criteriaState') {
        throw new Error('studyNode: criteriaState runs on the primed template only (tryToPersistPrimed), which gives it the criteria')
    }
    if (config.studyTools === 'planChecklist') {
        throw new Error('studyNode: planChecklist runs on the plan-checklist template only (tryToPersistPlanChecklist), which builds its checklist')
    }
    if (config.studyTools === 'pairedMoves') {
        throw new Error('studyNode: pairedMoves runs on the paired-moves template only (tryToPersistPairedMoves), which builds its checklist')
    }
    if (config.studyTools === 'lastingSplit') {
        throw new Error('studyNode: lastingSplit runs on the lasting-split template only (tryToPersistLastingSplit), which classifies its plan')
    }
    if (config.studyTools === 'changePositions') {
        const words = config.studyWording?.changePositions
        if (words === undefined) {
            throw new Error('studyNode: changePositions needs studyWording.changePositions')
        }
        return changePositionsToolsFor(wording, words)
    }
    return requiredHowToolsFor(wording, config.studyTools === 'requiredHowFloorOn')
}

/** A tool answering with the scene after in the configuration's study scene; the tool itself where there is none. */
export const studySceneAnswers = (config: TryToPersistStudyConfig) => (tool: LoopTool<PersistToolsState>): LoopTool<PersistToolsState> => {
    if (config.studyScene === undefined) {
        return tool
    }
    const { studyScene, studyRenderTemplates } = config
    return withSceneAnswers((scene, state) => studySceneText(studyScene, studyRenderTemplates, (state as ChangePositionsState).actor)(scene))(tool)
}

export const studyToolsFor = (config: TryToPersistStudyConfig): LoopTool<PersistToolsState>[] => {
    const wording = config.wording ?? DEFAULT_PERSIST_WORDING
    const tools = toolSetFor(config, wording)
    const answered = studySceneAnswers(config)
    return tools.map((tool) => (tool.spec.name === tools[0].spec.name ? answered(tool) : tool))
}

/**
 * A checklist set's guard (the plan checklist, paired moves, the lasting split): its node and its template run its own `studyTools` only,
 * worded as `<set>: the <template> template runs "studyTools": "<set>" only, not <given>`.
 */
export const onlyStudyTools = (tools: StudyTools, template: string) => (config: TryToPersistStudyConfig): void => {
    if (config.studyTools !== tools) {
        throw new Error(`${tools}: the ${template} template runs "studyTools": "${tools}" only, not ${JSON.stringify(config.studyTools)}`)
    }
}

/** A checklist set's prompt: the study's scene (the executor's unless the draft names another), then the plan under the set's id scheme. */
export const checklistRender = (ids: PersistPlanIds) => (inputs: TryToPersistInputs, config: TryToPersistStudyConfig): string => {
    const sceneText = studySceneText(config.studyScene ?? 'executor', config.studyRenderTemplates, actorOf(config, inputs))(inputs.scene.scene)
    return tryToPersistPrompt(sceneText, inputs.actorName, inputs.plan, (config.wording ?? DEFAULT_PERSIST_WORDING).instruction, ids)
}

/**
 * Production's node with its tools and scene chosen by `studyTools` and `studyScene`: production's where there are none. Its tools'
 * version is its own, written out (graphHarness AGENT.md, Versions), not inherited from production's: a bump of one never stales the other.
 */
export const tryToPersistStudyNode = toolLoopNode({
    config: tryToPersistNode.config as TryToPersistStudyConfig,
    render: (inputs: TryToPersistInputs, config: TryToPersistStudyConfig) => (config.studyScene !== undefined
        ? tryToPersistPrompt(studySceneText(config.studyScene, config.studyRenderTemplates, actorOf(config, inputs))(inputs.scene.scene), inputs.actorName, inputs.plan, (config.wording ?? DEFAULT_PERSIST_WORDING).instruction)
        : tryToPersistNode.render(inputs, config)),
    tools: {
        ...tryToPersistNode.tools,
        version: 1,
        // Under `studyActor`, the actor's handle in the table and on the state (L-23, AH-1); otherwise production's starting state.
        initial: (inputs: TryToPersistInputs, config: TryToPersistStudyConfig): PersistToolsState => {
            const start = tryToPersistNode.tools.initial(inputs, config)
            const actor = actorOf(config, inputs)
            return actor === undefined ? start : { ...start, handles: [...start.handles, { handle: actor.handle, id: start.world.actorId }], actor } as ChangePositionsState
        },
        tools: studyToolsFor,
    },
})

/**
 * The study's reader: production's reading of the study node's output. Its version stays 1: it reads every recorded output that a live arm
 * holds as it did when the study also ended commands in the reply (an option since deleted).
 */
export const readStudyPersist = codeNode({
    version: 1,
    run: ({ attempt }: { attempt: OutputOf<typeof tryToPersistStudyNode> }) => ({ value: readPersistResult(attempt.result, attempt.stop) }),
})
