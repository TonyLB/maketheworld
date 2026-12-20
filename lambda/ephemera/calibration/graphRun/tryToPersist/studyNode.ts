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
// `cannotRecord` stays. `changePositions`'s words are the draft's `studyWording.changePositions`; the wording's `move` is unused under it.
//
// A study set's spec may equal another's (`requiredHow` and `requiredHowFloorOn`), and the render check covers specs, not handlers: never
// swap one for the other under a variant that has entries; draft a new variant. Each study option is retired when a draft using it is kept
// (production takes it) or abandoned.
//
import {
    ACTOR_WORDS, bareHandle, currentPlaceOf, destinationOf, FLOOR_WORDS, HOW, isError, moveHandler, moveSpecOf, persistToolsFor, placeName, thingOf,
    type ArgumentName, type PersistToolsState,
} from '../../../dataSource/actions/tryToPersist/persistTools'
import { DEFAULT_PERSIST_WORDING, type PersistWording } from '../../../dataSource/actions/tryToPersist/persistWording'
import { explicitSceneText, sceneAfter } from '../../../dataSource/actions/tryToPersist/sceneAfter'
import {
    tryToPersistNode, tryToPersistPrompt, type TryToPersistConfig, type TryToPersistInputs,
} from '../../../dataSource/actions/tryToPersist/tryToPersistNode'
import { FactsFamily } from '../../../dataSource/actions/sceneProse/composition/constraintsAsFacts'
import { ExecutorFamily, type ExecutorTemplateKey } from '../../../dataSource/actions/sceneProse/composition/executorRender'
import { renderComposedScene } from '../../../dataSource/actions/sceneProse/composition/sceneRenderer'
import type { Templates } from '../../../dataSource/actions/sceneProse/composition/templates'
import { DEFAULT_FACTS } from '../../../dataSource/actions/sceneProse/composition/securingWording'
import { viewedSceneModel } from '../../../dataSource/actions/sceneProse/viewedSceneModel'
import type { SceneModel } from '../../../dataSource/positions/ludicCache/sceneModel'
import { toolLoopNode } from '../../../llm/graph'
import { renamedTool, shownName, type ArgumentNames, type LoopTool, type ToolSpec, type ToolStep } from '../../../llm/toolLoop'

/** The study tool sets a draft may ask for. */
export const STUDY_TOOLS = ['requiredHow', 'requiredHowFloorOn', 'changePositions'] as const
export type StudyTools = typeof STUDY_TOOLS[number]

export const isStudyTools = (value: unknown): value is StudyTools => STUDY_TOOLS.includes(value as StudyTools)

/** The study scenes a draft may ask for. */
export const STUDY_SCENES = ['fiction', 'executor'] as const
export type StudyScene = typeof STUDY_SCENES[number]

export const isStudyScene = (value: unknown): value is StudyScene => STUDY_SCENES.includes(value as StudyScene)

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

/** The tools' state under changePositions: production's, and the changes the latest `changePositions` could not make. */
export type ChangePositionsState = PersistToolsState & { unresolved?: string[] }

const ENDED = 'The command has already ended; no more tools can be called.'

type MoveInput = { thing: string; to: string; how?: string }

/** One change as production's `move` takes it, or the reason it is malformed. */
const moveInputOf = (arg: ArgumentName, change: unknown, index: number): MoveInput | { error: string } => {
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
    const allowed = howsFor(newPlace, true)
    if (!allowed.includes(given)) {
        return { error: `${at}: with ${arg('changes.newPlace')} ${newPlace.trim()}, ${arg('changes.placement')} must be ${allowed.join(' or ')}, not ${given}.` }
    }
    return howsFor(newPlace, false).includes('on') ? { thing, to: newPlace, how: given } : { thing, to: newPlace }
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
    return `Already so: ${placeName(state, moved)} ${how === undefined ? '' : `${how} `}${placeName(state, destination)}.`
}

/** The line before the scene in an accepted move's answer (persistTools.ts). */
const SCENE_NOW = '\n\nThe scene now:\n\n'

/** The answer line of a change applied: production's move line ("Moved: [cup1] from [saucer1] onto [table1]."). */
const movedLine = (text: string): string => text.slice(0, text.indexOf(SCENE_NOW) === -1 ? undefined : text.indexOf(SCENE_NOW))

/**
 * `changePositions`'s handler: every change checked, then applied in whatever order the record allows (each pass applies the changes
 * legal now, through production's `move` handler, and counts those already so), keeping what it applied. It answers each change's result
 * and the scene after, and notes the changes it could not make as the state's `unresolved`, replacing the last call's note. Refused whole,
 * the state as it was, only for a malformed call: a change missing a field or with a wrong placement, or a thing named twice.
 */
export const changePositionsHandler = (arg: ArgumentName): LoopTool<PersistToolsState>['handle'] => {
    // Production's `move` messages name `thing`, `to` and `how`; here they are the changes' fields.
    const move = moveHandler((code) => arg(({ thing: 'changes.thing', to: 'changes.newPlace', how: 'changes.placement' } as Record<string, string>)[code] ?? code))
    return async (start, { changes }): Promise<ToolStep<PersistToolsState>> => {
        if (start.end !== undefined) {
            return { error: ENDED }
        }
        if (!Array.isArray(changes)) {
            return { error: `${arg('changes')} must be a list of changes.` }
        }
        const inputs = changes.map((change, index) => moveInputOf(arg, change, index))
        const malformed = inputs.find((input): input is { error: string } => 'error' in input)
        if (malformed !== undefined) {
            return malformed
        }
        const moves = inputs as MoveInput[]
        const things = moves.map(({ thing }) => bareHandle(thing))
        const twice = things.find((thing, index) => things.indexOf(thing) !== index)
        if (twice !== undefined) {
            return { error: `[${twice}] is in ${arg('changes')} twice: give each thing once, with where it ends up.` }
        }
        const { unresolved: _last, ...rest } = start as ChangePositionsState
        let current: PersistToolsState = rest
        let pending = moves
        const lines: string[] = []
        for (;;) {
            const stuck: { input: MoveInput; error: string }[] = []
            for (const input of pending) {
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
                    lines.push(movedLine('text' in step ? step.text : ''))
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
export const changePositionsToolsFor = (wording: PersistWording, words: ChangePositionsWording): LoopTool<PersistToolsState>[] => {
    const names: ArgumentNames = words.names ?? {}
    const [, finish, cannotRecord] = persistToolsFor(wording)
    return [renamedTool({ spec: changePositionsSpecOf(words), handle: changePositionsHandler(shownName(names)) }, names), guardedFinish(finish), cannotRecord]
}

/** The explicit render's Fiction alone: the scene's heading, its Fiction, and `End of scene.`, with no list of things. */
const fictionAlone = new FactsFamily({ tagged: false, wording: DEFAULT_FACTS }, undefined, ({ fiction }) => [fiction.render()])

export const fictionSceneText = (scene: SceneModel): string => renderComposedScene(fictionAlone, viewedSceneModel(scene))

/** A draft's executor render templates, as the drafts reader checked them against the family's slot table. */
export type StudyRenderTemplates = Partial<Templates<ExecutorTemplateKey>>

/** The prompt's and the answers' scene under a study scene: the Fiction alone, or the executor render in the draft's templates. */
export const studySceneText = (studyScene: StudyScene, templates?: StudyRenderTemplates): ((scene: SceneModel) => string) => {
    if (studyScene === 'fiction') {
        return fictionSceneText
    }
    const family = new ExecutorFamily(templates)
    return (scene) => renderComposedScene(family, viewedSceneModel(scene))
}

/** A tool whose accepted moves answer with the scene after in the given render, in place of the explicit render. */
export const withSceneAnswers = (sceneText: (scene: SceneModel) => string) => (tool: LoopTool<PersistToolsState>): LoopTool<PersistToolsState> => ({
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
        return { ...step, text: `${step.text.slice(0, step.text.indexOf(SCENE_NOW))}${SCENE_NOW}${sceneText(after.scene)}` }
    },
})

/** The study node's configuration: production's, and the study tool set and scene a draft asks for. */
export type TryToPersistStudyConfig = TryToPersistConfig & {
    studyTools?: StudyTools
    studyScene?: StudyScene
    studyWording?: StudyWording
    /** The executor render's templates over its defaults (`studyScene: 'executor'` only). */
    studyRenderTemplates?: StudyRenderTemplates
}

const toolSetFor = (config: TryToPersistStudyConfig, wording: PersistWording): LoopTool<PersistToolsState>[] => {
    if (config.studyTools === undefined) {
        return persistToolsFor(wording)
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

const studyToolsFor = (config: TryToPersistStudyConfig): LoopTool<PersistToolsState>[] => {
    const wording = config.wording ?? DEFAULT_PERSIST_WORDING
    const tools = toolSetFor(config, wording)
    if (config.studyScene === undefined) {
        return tools
    }
    const answered = withSceneAnswers(studySceneText(config.studyScene, config.studyRenderTemplates))
    return tools.map((tool) => (tool.spec.name === tools[0].spec.name ? answered(tool) : tool))
}

/** Production's node with its tools and scene chosen by `studyTools` and `studyScene`: production's where there are none. */
export const tryToPersistStudyNode = toolLoopNode({
    config: tryToPersistNode.config as TryToPersistStudyConfig,
    render: (inputs: TryToPersistInputs, config: TryToPersistStudyConfig) => (config.studyScene !== undefined
        ? tryToPersistPrompt(studySceneText(config.studyScene, config.studyRenderTemplates)(inputs.scene.scene), inputs.actorName, inputs.command, (config.wording ?? DEFAULT_PERSIST_WORDING).instruction)
        : tryToPersistNode.render(inputs, config)),
    tools: {
        ...tryToPersistNode.tools,
        tools: studyToolsFor,
    },
})
