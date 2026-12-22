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
// **`"studyEnd": "reply"`** (the user, 2026-12-21; the plan's "Design: the ending as the reply", ER-1 to ER-6): the command ends with the
// loop, not a tool. `finish` and `cannotRecord` leave the tools (`changePositions` alone, so its double entry goes with `finish`), and the
// model ends its turn with a fenced JSON verdict, `{"narration": …}` or `{"cannotRecord": …}`, which `readStudyPersist` reads. The node's
// `form` (`'replyVerdict'`) marks such an output, so the reader reads the reply only there and every earlier draft reads as recorded. A
// narration after a refusal is read as any narration is (ER-3). Only with changePositions (graphDrafts.ts). The wording's `finish` and
// `cannotRecord` stay in the draft, unused under it.
//
// **`"studyEnd": "evaluate"`** (the user, 2026-12-21; the plan's "Design: `persistEvaluate`", PE-1 to PE-8): the same tools (`changePositions`
// alone), with no verdict in the reply: the turn's end ends the loop, and `persistEvaluate` (persistEvaluate.ts), a separate call, says
// what the command came to. The state keeps a log of every answer line (`ChangePositionsState.log`: recorded, already so and not
// recorded, in call order), started empty so only this option's render covers it, and the node's result carries it for the evaluation.
//
// A study set's spec may equal another's (`requiredHow` and `requiredHowFloorOn`), and the render check covers specs, not handlers: never
// swap one for the other under a variant that has entries; draft a new variant. Each study option is retired when a draft using it is kept
// (production takes it) or abandoned.
//
import {
    ACTOR_WORDS, bareHandle, currentPlaceOf, destinationOf, FLOOR_WORDS, HOW, isError, moveHandler, moveSpecOf, persistToolsFor, placeName, thingOf,
    type ArgumentName, type PersistEnd, type PersistToolsState,
} from '../../../dataSource/actions/tryToPersist/persistTools'
import { DEFAULT_PERSIST_WORDING, type PersistWording } from '../../../dataSource/actions/tryToPersist/persistWording'
import { explicitSceneText, sceneAfter } from '../../../dataSource/actions/tryToPersist/sceneAfter'
import {
    readPersistResult, tryToPersistNode, tryToPersistPrompt, type PersistReading, type PersistResult, type TryToPersistConfig, type TryToPersistInputs,
} from '../../../dataSource/actions/tryToPersist/tryToPersistNode'
import { FactsFamily } from '../../../dataSource/actions/sceneProse/composition/constraintsAsFacts'
import { ExecutorFamily, type ExecutorActor, type ExecutorTemplateKey } from '../../../dataSource/actions/sceneProse/composition/executorRender'
import { renderComposedScene } from '../../../dataSource/actions/sceneProse/composition/sceneRenderer'
import type { Templates } from '../../../dataSource/actions/sceneProse/composition/templates'
import { DEFAULT_FACTS } from '../../../dataSource/actions/sceneProse/composition/securingWording'
import { viewedSceneModel } from '../../../dataSource/actions/sceneProse/viewedSceneModel'
import { sceneHandle, sceneSlug, type SceneHandleTable, type SceneModel } from '../../../dataSource/positions/ludicCache/sceneModel'
import { codeNode, toolLoopNode, type OutputOf, type ToolLoopStopKind } from '../../../llm/graph'
import { replyJsonObject } from '../../../llm/stageContract'
import { renamedTool, shownName, type ArgumentNames, type LoopTool, type ToolSpec, type ToolStep } from '../../../llm/toolLoop'

/** The study tool sets a draft may ask for. */
export const STUDY_TOOLS = ['requiredHow', 'requiredHowFloorOn', 'changePositions'] as const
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

/** How a draft may end the command, with `changePositions`: a verdict in the model's reply (ER-1), or the turn's end with `persistEvaluate` after (PE-2). */
export const STUDY_ENDS = ['reply', 'evaluate'] as const
export type StudyEnd = typeof STUDY_ENDS[number]

export const isStudyEnd = (value: unknown): value is StudyEnd => STUDY_ENDS.includes(value as StudyEnd)

/** The study node's reply form: `'replyVerdict'` where the command ends in the reply, none otherwise. */
export type StudyForm = 'replyVerdict' | undefined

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
export const CHANGE_POSITIONS_ARGUMENTS = ['changes', 'changes.thing', 'changes.newPlace', 'changes.placement'] as const

/** `changePositions`'s words: its description, each argument's, and optionally the names it shows them under. */
export type ChangePositionsWording = {
    description: string
    changes: string
    thing: string
    newPlace: string
    placement: string
    names?: Partial<Record<typeof CHANGE_POSITIONS_ARGUMENTS[number], string>>
}

/** A draft's words for a study set's own tools, beside its `PersistWording`. */
export type StudyWording = { changePositions?: ChangePositionsWording }

export const isStudyWording = (value: unknown): value is StudyWording => {
    if (typeof value !== 'object' || value === null || Array.isArray(value)) {
        return false
    }
    const { changePositions, ...rest } = value as Record<string, unknown>
    if (Object.keys(rest).length > 0) {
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
                        thing: { type: 'string', description: words.thing },
                        newPlace: { type: 'string', description: words.newPlace },
                        placement: { type: 'string', enum: REQUIRED_HOW_VALUES, description: words.placement },
                    },
                    required: ['thing', 'newPlace', 'placement'],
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
    log?: string[]
    /** The handles the criteria name (CR-3): a change to any other thing is refused. Absent, nothing is refused for it. */
    criteriaHandles?: string[]
}

/** The study node's result: production's, and under `studyEnd: 'evaluate'` the answers' log. */
export type StudyPersistResult = PersistResult & { log?: string[] }

/** A place as the study's answers name it: by the handle table first, so the actor with a handle is named by it; otherwise production's. */
const studyPlaceName = (state: PersistToolsState, id: string): string => {
    const entry = state.handles.find((candidate) => candidate.id === id)
    return entry === undefined ? placeName(state, id) : `[${entry.handle}]`
}

const ENDED = 'The command has already ended; no more tools can be called.'

type MoveInput = { thing: string; to: string; how?: string }

/** One change as production's `move` takes it, or the reason it is malformed. */
/** Under the actor's handle: the handle, and what names no place in the scene (production's message), or nothing. */
type ActorContext = { handle: string; unknown: (place: string) => string | undefined }

const moveInputOf = (arg: ArgumentName, change: unknown, index: number, actor?: ActorContext): MoveInput | { error: string } => {
    const at = `Change ${index + 1}`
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
            return { error: `${at}: ${unknown}` }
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
 * The answer line of a change that already holds in the record as the accepted moves leave it ("Already so: [cup1] on [saucer1]."): the
 * thing directly at its destination, of the kind asked for where one is (production's own test for a move to where a thing already is).
 * Undefined where it doesn't hold, or names nothing in the scene, which production's `move` says.
 */
const alreadyHolds = async (state: PersistToolsState, { thing, to, how }: MoveInput): Promise<string | undefined> => {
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
    return `Already so: ${studyPlaceName(state, moved)} ${how === undefined ? '' : `${how} `}${studyPlaceName(state, destination)}.`
}

/** The line before the scene in an accepted move's answer (persistTools.ts). */
const SCENE_NOW = '\n\nThe scene now:\n\n'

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

/**
 * `changePositions`'s handler: every change checked, then applied in whatever order the record allows (each pass applies the changes
 * legal now, through production's `move` handler, and counts those already so), keeping what it applied. It answers each change's result
 * and the scene after, and notes the changes it could not make as the state's `unresolved`, replacing the last call's note. Refused whole,
 * nothing changed, only for a malformed call (a change missing a field or with a wrong placement, or a thing named twice), and noted too
 * (`refusedWhole`).
 */
export const changePositionsHandler = (arg: ArgumentName): LoopTool<PersistToolsState>['handle'] => {
    // Production's `move` messages name `thing`, `to` and `how`; here they are the changes' fields.
    const move = moveHandler((code) => arg(({ thing: 'changes.thing', to: 'changes.newPlace', how: 'changes.placement' } as Record<string, string>)[code] ?? code))
    return async (start, { changes }): Promise<ToolStep<PersistToolsState>> => {
        if (start.end !== undefined) {
            return { error: ENDED }
        }
        if (!Array.isArray(changes)) {
            return refusedWhole(start, `${arg('changes')} must be a list of changes.`)
        }
        const { actor } = start as ChangePositionsState
        const context: ActorContext | undefined = actor === undefined ? undefined : {
            handle: actor.handle,
            unknown: (place) => {
                const found = destinationOf(start, place)
                return isError(found) ? found.error : undefined
            },
        }
        const inputs = changes.map((change, index) => moveInputOf(arg, change, index, context))
        const malformed = inputs.find((input): input is { error: string } => 'error' in input)
        if (malformed !== undefined) {
            return refusedWhole(start, malformed.error)
        }
        const moves = inputs as MoveInput[]
        const things = moves.map(({ thing }) => bareHandle(thing))
        const twice = things.find((thing, index) => things.indexOf(thing) !== index)
        if (twice !== undefined) {
            return refusedWhole(start, `[${twice}] is in ${arg('changes')} twice: give each thing once, with where it ends up.`)
        }
        const { unresolved: _last, ...rest } = start as ChangePositionsState
        let current: PersistToolsState = rest
        let pending = moves
        const lines: string[] = []
        for (;;) {
            const stuck: { input: MoveInput; error: string }[] = []
            for (const input of pending) {
                if (actor !== undefined && bareHandle(input.thing) === actor.handle) {
                    stuck.push({ input, error: `[${actor.handle}] is you: a change gives things places, not you.` })
                    continue
                }
                const holds = await alreadyHolds(current, input)
                if (holds !== undefined) {
                    lines.push(holds)
                    continue
                }
                const step = await move(current, input)
                if ('error' in step) {
                    stuck.push({ input, error: step.error })
                } else {
                    current = step.state
                    lines.push(actor === undefined ? movedLine('text' in step ? step.text : '') : studyMovedLine(current))
                }
            }
            if (stuck.length === 0 || stuck.length === pending.length) {
                const notMade = stuck.map(({ error }) => `Not recorded: ${error}`)
                const after = await sceneAfter(current.world, current.moves, current.handles)
                if (after.verdict !== 'legal') {
                    throw new Error(`studyNode: the accepted moves no longer dry-run (${after.reason})`)
                }
                const state: ChangePositionsState = stuck.length === 0 ? current : { ...current, unresolved: notMade }
                return {
                    text: [...(lines.length + notMade.length === 0 ? ['No changes.'] : [...lines, ...notMade])].join('\n') + `${SCENE_NOW}${explicitSceneText(after.scene)}`,
                    state,
                }
            }
            pending = stuck.map(({ input }) => input)
        }
    }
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
export const changePositionsToolsFor = (wording: PersistWording, words: ChangePositionsWording, endInReply: boolean = false): LoopTool<PersistToolsState>[] => {
    const names: ArgumentNames = words.names ?? {}
    const changePositions = renamedTool({ spec: changePositionsSpecOf(words), handle: criteriaGuarded(changePositionsHandler(shownName(names))) }, names)
    if (endInReply) {
        return [changePositions]
    }
    const [, finish, cannotRecord] = persistToolsFor(wording)
    return [changePositions, guardedFinish(finish), cannotRecord]
}

/**
 * The moves guard (CR-3; the user, 2026-12-21): where the state names the criteria's handles, a change to a thing none of them names is
 * refused, in L-28's form ("Not recorded: [teapot1] is named by no criterion."), and the rest go to the handler. A thing the scene doesn't
 * have goes to the handler too, whose answer ("There is no [spoon] in the scene") is the true one (run 23). A thing carried along is no
 * change, so it is never refused. Where the state names none, the handler alone.
 */
export const criteriaGuarded = (handle: LoopTool<PersistToolsState>['handle']): LoopTool<PersistToolsState>['handle'] => async (start, input) => {
    const named = (start as ChangePositionsState).criteriaHandles
    const { changes } = input
    if (named === undefined || !Array.isArray(changes)) {
        return handle(start, input)
    }
    const thingOf = (change: unknown): string | undefined => {
        const thing = typeof change === 'object' && change !== null ? (change as Record<string, unknown>).thing : undefined
        return typeof thing === 'string' ? bareHandle(thing) : undefined
    }
    const state = start as ChangePositionsState
    const known = new Set([...state.handles.map(({ handle: known }) => known), ...(state.actor !== undefined ? [state.actor.handle] : [])])
    const outside = changes.filter((change) => { const thing = thingOf(change); return thing !== undefined && known.has(thing) && !named.includes(thing) })
    if (outside.length === 0) {
        return handle(start, input)
    }
    const lines = outside.map((change) => `Not recorded: [${thingOf(change)}] is named by no criterion.`)
    const kept = changes.filter((change) => !outside.includes(change))
    if (kept.length === 0) {
        return { text: `${lines.join('\n')}\nNothing was changed.`, state: start }
    }
    const step = await handle(start, { ...input, changes: kept })
    return 'text' in step ? { ...step, text: `${lines.join('\n')}\n${step.text}` } : step
}

/**
 * A reply's verdict (ER-1): its last fenced JSON object, holding exactly one of `narration` and `cannotRecord`, a non-empty string; or why
 * there is none.
 */
export const replyVerdictOf = (reply: string): PersistEnd | { problem: string } => {
    const read = replyJsonObject(reply)
    if ('malformed' in read) {
        return { problem: read.malformed }
    }
    const keys = (['narration', 'cannotRecord'] as const).filter((key) => key in read.object)
    if (keys.length !== 1) {
        return { problem: keys.length === 0 ? 'neither narration nor cannotRecord' : 'both narration and cannotRecord' }
    }
    const value = read.object[keys[0]]
    if (typeof value !== 'string' || value.trim() === '') {
        return { problem: `${keys[0]} is not a non-empty string` }
    }
    return keys[0] === 'narration' ? { narration: value.trim() } : { cannotRecord: value.trim() }
}

/**
 * What a command came to, under the study (ER-2): where the output ends in the reply, an ended turn's verdict read into production's
 * reading (a narration an act, `cannotRecord` with its moves dropped), and no verdict, or any other stop, `unfinished`; otherwise
 * production's reading of the tools' end.
 */
export const readStudyPersistResult = (
    { form, reply, result, stop }: { form?: StudyForm; reply: string; result: PersistResult; stop: ToolLoopStopKind },
): PersistReading => {
    if (form !== 'replyVerdict') {
        return readPersistResult(result, stop)
    }
    if (stop !== 'endTurn') {
        return { kind: 'unfinished', stop }
    }
    const verdict = replyVerdictOf(reply)
    return 'problem' in verdict ? { kind: 'unfinished', stop } : readPersistResult({ moves: result.moves, end: verdict }, stop)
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

/** A tool whose answer lines (all but the scene after, and "Nothing was changed.") are added to the state's log, where it keeps one (PE-3). */
export const withAnswerLog = (tool: LoopTool<PersistToolsState>): LoopTool<PersistToolsState> => ({
    spec: tool.spec,
    handle: async (state, input) => {
        const step = await tool.handle(state, input)
        const log = (step as { state?: ChangePositionsState }).state?.log
        if (!('text' in step) || log === undefined) {
            return step
        }
        const lines = movedLine(step.text).split('\n').filter((line) => line.trim() !== '' && line !== 'Nothing was changed.')
        return { ...step, state: { ...step.state, log: [...log, ...lines] } as ChangePositionsState }
    },
})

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
    /** The command ended in the reply, not by a tool (ER-1 to ER-6; `studyTools: 'changePositions'` only). */
    studyEnd?: StudyEnd
}

/** The actor a configuration names by a handle, for a command's inputs; none without `studyActor`. */
export const actorOf = (config: TryToPersistStudyConfig, { scene, actorName }: TryToPersistInputs): ExecutorActor | undefined => (
    config.studyActor === 'handle' ? { handle: actorHandleFor(scene.handles, actorName), name: actorName } : undefined
)

const toolSetFor = (config: TryToPersistStudyConfig, wording: PersistWording): LoopTool<PersistToolsState>[] => {
    if (config.studyTools === undefined) {
        return persistToolsFor(wording)
    }
    if (config.studyTools === 'changePositions') {
        const words = config.studyWording?.changePositions
        if (words === undefined) {
            throw new Error('studyNode: changePositions needs studyWording.changePositions')
        }
        const tools = changePositionsToolsFor(wording, words, config.studyEnd !== undefined)
        return config.studyEnd === 'evaluate' ? tools.map(withAnswerLog) : tools
    }
    return requiredHowToolsFor(wording, config.studyTools === 'requiredHowFloorOn')
}

export const studyToolsFor = (config: TryToPersistStudyConfig): LoopTool<PersistToolsState>[] => {
    const wording = config.wording ?? DEFAULT_PERSIST_WORDING
    const tools = toolSetFor(config, wording)
    if (config.studyScene === undefined) {
        return tools
    }
    const { studyScene, studyRenderTemplates } = config
    const answered = withSceneAnswers((scene, state) => studySceneText(studyScene, studyRenderTemplates, (state as ChangePositionsState).actor)(scene))
    return tools.map((tool) => (tool.spec.name === tools[0].spec.name ? answered(tool) : tool))
}

/** Production's node with its tools and scene chosen by `studyTools` and `studyScene`: production's where there are none. */
export const tryToPersistStudyNode = toolLoopNode({
    config: tryToPersistNode.config as TryToPersistStudyConfig,
    form: (config: TryToPersistStudyConfig): StudyForm => (config.studyEnd === 'reply' ? 'replyVerdict' : undefined),
    render: (inputs: TryToPersistInputs, config: TryToPersistStudyConfig) => (config.studyScene !== undefined
        ? tryToPersistPrompt(studySceneText(config.studyScene, config.studyRenderTemplates, actorOf(config, inputs))(inputs.scene.scene), inputs.actorName, inputs.command, (config.wording ?? DEFAULT_PERSIST_WORDING).instruction)
        : tryToPersistNode.render(inputs, config)),
    tools: {
        ...tryToPersistNode.tools,
        // Under `studyActor`, the actor's handle in the table and on the state (L-23, AH-1); otherwise production's starting state.
        // Under `studyEnd: 'evaluate'`, an empty log (PE-3).
        initial: (inputs: TryToPersistInputs, config: TryToPersistStudyConfig): PersistToolsState => {
            const produced = tryToPersistNode.tools.initial(inputs, config)
            const start = config.studyEnd === 'evaluate' ? { ...produced, log: [] } as ChangePositionsState : produced
            const actor = actorOf(config, inputs)
            return actor === undefined ? start : { ...start, handles: [...start.handles, { handle: actor.handle, id: start.world.actorId }], actor } as ChangePositionsState
        },
        tools: studyToolsFor,
        // Production's result, and the log where the state keeps one.
        result: (state: PersistToolsState): StudyPersistResult => {
            const { log } = state as ChangePositionsState
            return { ...tryToPersistNode.tools.result!(state), ...(log !== undefined ? { log } : {}) }
        },
    },
})

/** The study's reader: the study node's output, read as `readStudyPersistResult` reads it. */
export const readStudyPersist = codeNode({
    version: 1,
    run: ({ attempt }: { attempt: OutputOf<typeof tryToPersistStudyNode> }) => ({ value: readStudyPersistResult(attempt) }),
})
