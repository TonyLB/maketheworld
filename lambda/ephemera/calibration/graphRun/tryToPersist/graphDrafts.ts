//
// The try-to-persist study's drafts as node configurations (calibration/graphHarness/AGENT.md, "Arms: drafts, merge and prune"). A draft is
// one file in the oracleLoop drafts folder, `<draft>.wording.json`: the executor's whole wording (`PersistWording`, its instruction and its
// tools' descriptions), which the node's configuration carries as `wording`. Beside the wording a draft may name a study tool set,
// `"studyTools": "requiredHow"`, and a study scene, `"studyScene": "fiction"` (studyNode.ts), which the configuration carries under the same
// names; a draft without them runs production's tools and scene. A study set with tools of its own takes their words from `studyWording`
// (`changePositions`: `"studyWording": { "changePositions": … }`), carried as `studyWording`, and is refused without them. Under
// `"studyScene": "executor"` a draft may word the executor render's rules with `"studyRenderTemplates"`, checked here against the
// family's slot table (a typo fails the draft, not the run) and carried as `studyRenderTemplates`; and may name the actor by a handle
// with `"studyActor": "handle"` (L-23), refused without the executor scene and changePositions, carried as `studyActor`.
// `"studyTools": "criteriaState"` (the criteriaState plan; the primed template only) takes `studyWording` for `changePositions` with its
// `id`, `criteriaMet`, `cannotMeet` and `narrate`, and the executor scene, and is refused without them. `"studyTools": "planChecklist"`
// (the plan-checklist template only) takes `studyWording` for `changePositions` with its `id`, `markMet`, `markMethod`, `cannotMeet` over
// entries (`entries`, `entry`) and `narrate`, and the executor scene, and is refused without them. `"studyTools": "pairedMoves"` (the
// paired-moves template only) takes `studyWording` for `changePositions` with its `marksMet` and without an `id`, `alreadyHolds`,
// `markMethod`, `cannotMeet` over entries and `narrate`, and the executor scene, and is refused without them. `"studyTools":
// "lastingSplit"` (the lasting-split template only) takes the same `changePositions`, `assertPositions`, `outsideTheRecord` (since
// 2026-12-30), `cannotMeet` over entries and `narrate`, and the executor scene, and is refused without them, or with words for `alreadyHolds` or `markMethod`, which it has not.
// With the stubs (the criteriaState plan's Slice 4g, since 2026-12-31) it takes `changeThing`, `setState`, `relate` and `unrelate`, all four,
// and `cannotMeet` by id alone (`description` and `entries`); a draft with either and not the other is refused.
// `"studyTools": "lastingSplitMachine"` (the promptMachine plan's MA-9; the `tryToPersistClassifiedMachine` template only) is a machine
// draft: `studyMachine` (the tools' wording by id, the shared texts, each blueprint's instruction and tools; lastingSplitMachine.ts,
// `studyMachineProblems`), the executor scene, and optionally `studyRenderTemplates` and `studyActor`; nothing else, since nothing renders
// a `PersistWording` or a `studyWording` under it. Its configuration is the machine node's, with no `maxRounds` (the cap is the chooser's).
//
// `persistCriteria`'s drafts (CR-6) are `<draft>.criteria.json` in the same folder, its whole wording (`{ instruction }`), carried as its
// node's `wording` on the arm's base for `criteria` or its built-in configuration; the built-in wording leaves `wording` out. Drafts 19 to
// 26's other files (`.evaluate.json`, `.check.json`, `.narrate.json`, and wordings with `studyEnd`) are the record of a deleted
// experiment, no longer read.
//
// The durability classifier's drafts (`judge`, in `tryToPersistDurability` and `tryToPersistClassified`) are `<draft>.durability.json` in
// the drafts folder's sibling, `oracleLoopDrafts/durability/`, read by `durabilityDrafts.ts` (since the durability study retired,
// 2026-12-31).
//
import { existsSync, readFileSync } from 'fs'
import { resolve } from 'path'
import { DEFAULT_PERSIST_WORDING, isPersistWording } from '../../../dataSource/actions/tryToPersist/persistWording'
import { tryToPersistNode } from '../../../dataSource/actions/tryToPersist/tryToPersistNode'
import { canonicalJson, type NodeId } from '../../../llm/graph'
import { DURABILITY_DRAFTED_NODE, durabilityDraftConfig } from './durabilityDrafts'
import { studyMachineProblems, tryToPersistLastingSplitMachineNode } from './lastingSplitMachine'
import { EXECUTOR_TEMPLATE_SLOTS } from '../../../dataSource/actions/sceneProse/composition/executorRender'
import { templateProblems } from '../../../dataSource/actions/sceneProse/composition/templates'
import { DEFAULT_PERSIST_CRITERIA_WORDING, isInstructionWording, persistCriteriaNode, type InstructionWording } from './persistCriteria'
import {
    isCannotMeetEntriesWording, isCannotMeetIdsWording, isCannotMeetWording, isStudyActor, STUDY_ACTORS, isStudyScene, isStudyTools, isStudyWording, STUDY_SCENES, STUDY_TOOLS,
    type StudyWording,
} from './studyNode'

/** The drafts folder, relative to lambda/ephemera, where the CLIs run. */
export const TRY_TO_PERSIST_DRAFTS = '../../taskPlanning/lambda/ephemera/dataSource/actions/oracleLoopDrafts/tryToPersist'

/** The study's prompt nodes: the attempt, and `persistCriteria` (the primed template's). */
const DRAFTED_NODE = 'attempt'
const CRITERIA_NODE = 'criteria'

/** A draft file read as JSON, or why not. */
const readDraft = (dir: string, file: string): { parsed: unknown } | { problems: string[] } => {
    const path = resolve(dir, file)
    if (!existsSync(path)) {
        return { problems: [`${file} is not in ${dir}`] }
    }
    try {
        return { parsed: JSON.parse(readFileSync(path, 'utf8')) }
    } catch (error) {
        return { problems: [`${file} is not JSON: ${error instanceof Error ? error.message : String(error)}`] }
    }
}

/** An instruction-only node's configuration with a draft's wording in it: the arm's base for it, or its built-in configuration. */
const instructionDraftConfig = (
    file: string, builtIn: Record<string, unknown>, defaults: InstructionWording, current: unknown, dir: string,
): { config: Record<string, unknown> } | { problems: string[] } => {
    const read = readDraft(dir, file)
    if ('problems' in read) {
        return read
    }
    if (!isInstructionWording(read.parsed)) {
        return { problems: [`${file} is not a whole wording: an instruction, a string, and nothing else`] }
    }
    const base = (typeof current === 'object' && current !== null ? current : builtIn) as Record<string, unknown>
    const { wording: _was, ...settings } = base
    return { config: { ...settings, ...(canonicalJson(read.parsed) === canonicalJson(defaults) ? {} : { wording: read.parsed }) } }
}

/** `persistCriteria`'s configuration with a draft's wording in it (CR-6). */
export const persistCriteriaDraftConfig = (draft: string, current: unknown, dir: string = TRY_TO_PERSIST_DRAFTS) => (
    instructionDraftConfig(`${draft}.criteria.json`, persistCriteriaNode.config, DEFAULT_PERSIST_CRITERIA_WORDING, current, dir)
)

/**
 * The node's configuration with a draft's wording in it: the arm's current base for the node, or the node's built-in configuration where
 * the arm has none (a draft's model settings are the node's until a base says otherwise), with `wording` replaced by the draft's. A draft
 * that is the built-in wording leaves `wording` out, so the configuration is the built-in one and its entries stay usable. `criteria`'s
 * and `judge`'s drafts are read by their own readers. Refused for any other node, and for a draft file that is missing or isn't a whole wording.
 */
export const tryToPersistDraftConfig = (
    node: NodeId, draft: string, current: unknown, dir: string = TRY_TO_PERSIST_DRAFTS,
): { config: Record<string, unknown> } | { problems: string[] } => {
    if (node === CRITERIA_NODE) {
        return persistCriteriaDraftConfig(draft, current, dir)
    }
    if (node === DURABILITY_DRAFTED_NODE) {
        return durabilityDraftConfig(draft, current, resolve(dir, '..', 'durability'))
    }
    if (node !== DRAFTED_NODE) {
        return { problems: [`${node} takes no draft: the study's drafts are for ${DRAFTED_NODE}, ${CRITERIA_NODE} and ${DURABILITY_DRAFTED_NODE}`] }
    }
    const file = resolve(dir, `${draft}.wording.json`)
    if (!existsSync(file)) {
        return { problems: [`${draft}.wording.json is not in ${dir}`] }
    }
    let parsed: unknown
    try {
        parsed = JSON.parse(readFileSync(file, 'utf8'))
    } catch (error) {
        return { problems: [`${draft}.wording.json is not JSON: ${error instanceof Error ? error.message : String(error)}`] }
    }
    const { studyTools, studyScene, studyWording, studyRenderTemplates, studyActor, ...wording } = (typeof parsed === 'object' && parsed !== null ? parsed : {}) as Record<string, unknown>
    if (studyTools === MACHINE_TOOLS) {
        return machineDraftConfig(draft, parsed as Record<string, unknown>, current)
    }
    if (studyTools !== undefined && !isStudyTools(studyTools)) {
        return { problems: [`${draft}.wording.json names study tools ${JSON.stringify(studyTools)}: one of ${STUDY_TOOLS.join(', ')}`] }
    }
    if (studyWording !== undefined && !isStudyWording(studyWording)) {
        return { problems: [`${draft}.wording.json has a studyWording that isn't whole: changePositions' description, changes, thing, newPlace and placement, each a string (and id and marksMet, optional), any names a map of its argument paths to strings; criteriaMet's description, met, criterion and dependsUpon; markMet's description, met, entry and dependsUpon; markMethod's description, steps, entry and why; alreadyHolds' description, entries, entry and why; assertPositions' description, assertions, thing, place, placement and marksMet; outsideTheRecord's description, entries and kind; changeThing's description, thing, change and marksMet; setState's description, thing, state and marksMet; relate's description, thing, other, relation and marksMet; unrelate's description, thing, other and marksMet; cannotMeet's description and entries, with reason and either criteria and criterion or entry; narrate's description`] }
    }
    if (studyTools === 'changePositions' && (studyWording === undefined || studyWording.changePositions === undefined)) {
        return { problems: [`${draft}.wording.json asks for changePositions with no studyWording.changePositions`] }
    }
    if (studyTools === 'criteriaState' || studyTools === 'planChecklist' || studyTools === 'pairedMoves' || studyTools === 'lastingSplit') {
        const words = studyWording ?? {}
        const tools: readonly (keyof StudyWording)[] = {
            criteriaState: ['criteriaMet', 'cannotMeet', 'narrate'],
            planChecklist: ['markMet', 'markMethod', 'cannotMeet', 'narrate'],
            pairedMoves: ['alreadyHolds', 'markMethod', 'cannotMeet', 'narrate'],
            lastingSplit: ['assertPositions', 'outsideTheRecord', 'cannotMeet', 'narrate'],
        }[studyTools] as readonly (keyof StudyWording)[]
        // Each change carries an `id` (criteriaState, planChecklist), or its `marksMet` (pairedMoves, lastingSplit).
        const paired = studyTools === 'pairedMoves' || studyTools === 'lastingSplit'
        const field = paired ? 'marksMet' : 'id'
        const missing = [
            ...(words.changePositions === undefined ? ['changePositions'] : words.changePositions[field] === undefined ? [`changePositions.${field}`] : []),
            ...tools.filter((tool) => words[tool] === undefined),
        ]
        if (missing.length > 0) {
            return { problems: [`${draft}.wording.json asks for ${studyTools} with no studyWording for ${missing.join(', ')}`] }
        }
        if (paired && words.changePositions?.id !== undefined) {
            return { problems: [`${draft}.wording.json asks for ${studyTools} with changePositions.id: its changes name the entries they carry out, not an id`] }
        }
        const absent = studyTools === 'lastingSplit' ? (['alreadyHolds', 'markMethod'] as const).filter((tool) => words[tool] !== undefined) : []
        if (absent.length > 0) {
            return { problems: [`${draft}.wording.json asks for lastingSplit with studyWording for ${absent.join(', ')}, which it has not`] }
        }
        const stubs = (['changeThing', 'setState', 'relate', 'unrelate'] as const).filter((tool) => words[tool] !== undefined)
        if (studyTools !== 'lastingSplit' && stubs.length > 0) {
            return { problems: [`${draft}.wording.json asks for ${studyTools} with studyWording for ${stubs.join(', ')}, which it has not`] }
        }
        if (stubs.length > 0 && stubs.length < 4) {
            return { problems: [`${draft}.wording.json asks for lastingSplit's stubs without all four: changeThing, setState, relate and unrelate`] }
        }
        if (studyTools === 'lastingSplit' && (stubs.length > 0) !== isCannotMeetIdsWording(words.cannotMeet)) {
            return { problems: [`${draft}.wording.json asks for lastingSplit with ${stubs.length > 0 ? 'the stubs and cannotMeet not by id alone (description and entries wanted)' : 'cannotMeet by id alone and no stubs'}`] }
        }
        const shaped = studyTools === 'criteriaState' ? isCannotMeetWording(words.cannotMeet)
            : isCannotMeetEntriesWording(words.cannotMeet) || (studyTools === 'lastingSplit' && isCannotMeetIdsWording(words.cannotMeet))
        if (!shaped) {
            return { problems: [`${draft}.wording.json asks for ${studyTools} with cannotMeet's words over ${studyTools === 'criteriaState' ? 'entries (criteria and criterion wanted)' : 'criteria (entries and entry wanted)'}`] }
        }
        if (studyScene !== 'executor') {
            return { problems: [`${draft}.wording.json asks for ${studyTools} without "studyScene": "executor"`] }
        }
    }
    if (studyScene !== undefined && !isStudyScene(studyScene)) {
        return { problems: [`${draft}.wording.json names study scene ${JSON.stringify(studyScene)}: one of ${STUDY_SCENES.join(', ')}`] }
    }
    if (studyRenderTemplates !== undefined && studyScene !== 'executor') {
        return { problems: [`${draft}.wording.json has studyRenderTemplates without "studyScene": "executor"`] }
    }
    const templateFaults = studyRenderTemplates === undefined ? [] : templateProblems(EXECUTOR_TEMPLATE_SLOTS, studyRenderTemplates)
    if (templateFaults.length > 0) {
        return { problems: templateFaults.map((fault) => `${draft}.wording.json studyRenderTemplates: ${fault}`) }
    }
    if (studyActor !== undefined && !isStudyActor(studyActor)) {
        return { problems: [`${draft}.wording.json names study actor ${JSON.stringify(studyActor)}: one of ${STUDY_ACTORS.join(', ')}`] }
    }
    if (studyActor !== undefined && (studyScene !== 'executor' || (studyTools !== 'changePositions' && studyTools !== 'criteriaState' && studyTools !== 'planChecklist' && studyTools !== 'pairedMoves' && studyTools !== 'lastingSplit'))) {
        return { problems: [`${draft}.wording.json has studyActor without "studyScene": "executor" and "studyTools": "changePositions", "criteriaState", "planChecklist", "pairedMoves" or "lastingSplit"`] }
    }
    if (!isPersistWording(wording)) {
        return { problems: [`${draft}.wording.json is not a whole wording: instruction, and move's, finish's and cannotRecord's descriptions, each a string, and any names a map of the tool's inputs to strings`] }
    }
    const base = (typeof current === 'object' && current !== null ? current : tryToPersistNode.config) as Record<string, unknown>
    const { wording: _was, studyTools: _wasTools, studyScene: _wasScene, studyWording: _wasWords, studyRenderTemplates: _wasTemplates, studyActor: _wasActor, ...settings } = base
    return {
        config: {
            ...settings,
            ...(canonicalJson(wording) === canonicalJson(DEFAULT_PERSIST_WORDING) ? {} : { wording }),
            ...(studyTools !== undefined ? { studyTools } : {}),
            ...(studyScene !== undefined ? { studyScene } : {}),
            ...(studyWording !== undefined ? { studyWording } : {}),
            ...(studyRenderTemplates !== undefined ? { studyRenderTemplates } : {}),
            ...(studyActor !== undefined ? { studyActor } : {}),
        },
    }
}

/** The study tools a machine draft names. */
const MACHINE_TOOLS = 'lastingSplitMachine'

/**
 * A machine draft's configuration (MA-9): its `studyMachine` checked whole, the executor scene and its templates and actor checked as any
 * draft's, on the arm's base for the node or the machine node's built-in configuration, with no `maxRounds` and no `PersistWording`.
 */
const machineDraftConfig = (draft: string, parsed: Record<string, unknown>, current: unknown): { config: Record<string, unknown> } | { problems: string[] } => {
    const { studyTools, studyScene, studyRenderTemplates, studyActor, studyMachine, ...rest } = parsed
    const file = `${draft}.wording.json`
    const others = Object.keys(rest)
    if (others.length > 0) {
        return { problems: [`${file} is a machine draft: it has studyTools, studyScene, studyMachine and optionally studyRenderTemplates and studyActor, not ${others.join(', ')}`] }
    }
    if (studyScene !== 'executor') {
        return { problems: [`${file} asks for ${MACHINE_TOOLS} without "studyScene": "executor"`] }
    }
    const machineFaults = studyMachineProblems(studyMachine)
    if (machineFaults.length > 0) {
        return { problems: machineFaults.map((fault) => `${file}: ${fault}`) }
    }
    const templateFaults = studyRenderTemplates === undefined ? [] : templateProblems(EXECUTOR_TEMPLATE_SLOTS, studyRenderTemplates)
    if (templateFaults.length > 0) {
        return { problems: templateFaults.map((fault) => `${file} studyRenderTemplates: ${fault}`) }
    }
    if (studyActor !== undefined && !isStudyActor(studyActor)) {
        return { problems: [`${file} names study actor ${JSON.stringify(studyActor)}: one of ${STUDY_ACTORS.join(', ')}`] }
    }
    const base = (typeof current === 'object' && current !== null ? current : tryToPersistLastingSplitMachineNode.config) as Record<string, unknown>
    const {
        wording: _wording, maxRounds: _maxRounds, studyTools: _tools, studyScene: _scene, studyWording: _words, studyRenderTemplates: _templates,
        studyActor: _actor, studyMachine: _machine, ...settings
    } = base
    return {
        config: {
            ...settings,
            studyTools,
            studyScene,
            studyMachine,
            ...(studyRenderTemplates !== undefined ? { studyRenderTemplates } : {}),
            ...(studyActor !== undefined ? { studyActor } : {}),
        },
    }
}
