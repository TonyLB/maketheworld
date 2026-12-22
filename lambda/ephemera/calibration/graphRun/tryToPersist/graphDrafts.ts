//
// The try-to-persist study's drafts as node configurations (calibration/graphHarness/AGENT.md, "Arms: drafts, merge and prune"). A draft is
// one file in the oracleLoop drafts folder, `<draft>.wording.json`: the executor's whole wording (`PersistWording`, its instruction and its
// tools' descriptions), which the node's configuration carries as `wording`. Beside the wording a draft may name a study tool set,
// `"studyTools": "requiredHow"`, and a study scene, `"studyScene": "fiction"` (studyNode.ts), which the configuration carries under the same
// names; a draft without them runs production's tools and scene. A study set with tools of its own takes their words from `studyWording`
// (`changePositions`: `"studyWording": { "changePositions": … }`), carried as `studyWording`, and is refused without them. Under
// `"studyScene": "executor"` a draft may word the executor render's rules with `"studyRenderTemplates"`, checked here against the
// family's slot table (a typo fails the draft, not the run) and carried as `studyRenderTemplates`; and may name the actor by a handle
// with `"studyActor": "handle"` (L-23), refused without the executor scene and changePositions, carried as `studyActor`. A draft may end
// the command in the reply with `"studyEnd": "reply"` (ER-5), or with the turn's end and `persistEvaluate` after, `"studyEnd": "evaluate"`
// (PE-2), refused without changePositions, carried as `studyEnd`.
//
// `persistEvaluate`'s drafts (PE-6) are `<draft>.evaluate.json` in the same folder, its whole wording (`{ instruction }`), carried as its
// node's `wording` on the arm's base for `evaluate` or its built-in configuration; the built-in wording leaves `wording` out.
// `persistCriteria`'s (CR-6) are `<draft>.criteria.json`, the same shape, for node `criteria`; the fanned evaluation's (PC-5)
// `<draft>.check.json` for node `check` (one claim's check) and `<draft>.narrate.json` for node `narrate`.
//
import { existsSync, readFileSync } from 'fs'
import { resolve } from 'path'
import { DEFAULT_PERSIST_WORDING, isPersistWording } from '../../../dataSource/actions/tryToPersist/persistWording'
import { tryToPersistNode } from '../../../dataSource/actions/tryToPersist/tryToPersistNode'
import { canonicalJson, type NodeId } from '../../../llm/graph'
import { EXECUTOR_TEMPLATE_SLOTS } from '../../../dataSource/actions/sceneProse/composition/executorRender'
import { templateProblems } from '../../../dataSource/actions/sceneProse/composition/templates'
import { DEFAULT_PERSIST_EVALUATE_WORDING, isPersistEvaluateWording, persistEvaluateNode, type PersistEvaluateWording } from './persistEvaluate'
import { DEFAULT_PERSIST_CRITERIA_WORDING, persistCriteriaNode } from './persistCriteria'
import { DEFAULT_PERSIST_CRITERIA_CHECK_WORDING, DEFAULT_PERSIST_NARRATION_WORDING, persistCriteriaCheck, persistNarrationNode } from './persistCriteriaCheck'
import { isStudyActor, isStudyEnd, STUDY_ACTORS, STUDY_ENDS, isStudyScene, isStudyTools, isStudyWording, STUDY_SCENES, STUDY_TOOLS } from './studyNode'

/** The drafts folder, relative to lambda/ephemera, where the CLIs run. */
export const TRY_TO_PERSIST_DRAFTS = '../../taskPlanning/lambda/ephemera/dataSource/actions/oracleLoopDrafts/tryToPersist'

/** The study's prompt nodes: the attempt, and `persistEvaluate` (the evaluated template's). */
const DRAFTED_NODE = 'attempt'
const EVALUATE_NODE = 'evaluate'
const CRITERIA_NODE = 'criteria'
const CHECK_NODE = 'check'
const NARRATE_NODE = 'narrate'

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
    file: string, builtIn: Record<string, unknown>, defaults: PersistEvaluateWording, current: unknown, dir: string,
): { config: Record<string, unknown> } | { problems: string[] } => {
    const read = readDraft(dir, file)
    if ('problems' in read) {
        return read
    }
    if (!isPersistEvaluateWording(read.parsed)) {
        return { problems: [`${file} is not a whole wording: an instruction, a string, and nothing else`] }
    }
    const base = (typeof current === 'object' && current !== null ? current : builtIn) as Record<string, unknown>
    const { wording: _was, ...settings } = base
    return { config: { ...settings, ...(canonicalJson(read.parsed) === canonicalJson(defaults) ? {} : { wording: read.parsed }) } }
}

/** `persistEvaluate`'s configuration with a draft's wording in it (PE-6). */
export const persistEvaluateDraftConfig = (draft: string, current: unknown, dir: string = TRY_TO_PERSIST_DRAFTS) => (
    instructionDraftConfig(`${draft}.evaluate.json`, persistEvaluateNode.config, DEFAULT_PERSIST_EVALUATE_WORDING, current, dir)
)

/** `persistCriteria`'s configuration with a draft's wording in it (CR-6). */
export const persistCriteriaDraftConfig = (draft: string, current: unknown, dir: string = TRY_TO_PERSIST_DRAFTS) => (
    instructionDraftConfig(`${draft}.criteria.json`, persistCriteriaNode.config, DEFAULT_PERSIST_CRITERIA_WORDING, current, dir)
)

/**
 * The node's configuration with a draft's wording in it: the arm's current base for the node, or the node's built-in configuration where
 * the arm has none (a draft's model settings are the node's until a base says otherwise), with `wording` replaced by the draft's. A draft
 * that is the built-in wording leaves `wording` out, so the configuration is the built-in one and its entries stay usable. Refused for any
 * other node, and for a draft file that is missing or isn't a whole wording.
 */
export const tryToPersistDraftConfig = (
    node: NodeId, draft: string, current: unknown, dir: string = TRY_TO_PERSIST_DRAFTS,
): { config: Record<string, unknown> } | { problems: string[] } => {
    if (node === EVALUATE_NODE) {
        return persistEvaluateDraftConfig(draft, current, dir)
    }
    if (node === CRITERIA_NODE) {
        return persistCriteriaDraftConfig(draft, current, dir)
    }
    if (node === CHECK_NODE) {
        return instructionDraftConfig(`${draft}.check.json`, persistCriteriaCheck.body.config, DEFAULT_PERSIST_CRITERIA_CHECK_WORDING, current, dir)
    }
    if (node === NARRATE_NODE) {
        return instructionDraftConfig(`${draft}.narrate.json`, persistNarrationNode.config, DEFAULT_PERSIST_NARRATION_WORDING, current, dir)
    }
    if (node !== DRAFTED_NODE) {
        return { problems: [`${node} takes no draft: the study's drafts are for ${DRAFTED_NODE}, ${EVALUATE_NODE}, ${CRITERIA_NODE}, ${CHECK_NODE} and ${NARRATE_NODE}`] }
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
    const { studyTools, studyScene, studyWording, studyRenderTemplates, studyActor, studyEnd, ...wording } = (typeof parsed === 'object' && parsed !== null ? parsed : {}) as Record<string, unknown>
    if (studyTools !== undefined && !isStudyTools(studyTools)) {
        return { problems: [`${draft}.wording.json names study tools ${JSON.stringify(studyTools)}: one of ${STUDY_TOOLS.join(', ')}`] }
    }
    if (studyWording !== undefined && !isStudyWording(studyWording)) {
        return { problems: [`${draft}.wording.json has a studyWording that isn't whole: changePositions' description, changes, thing, newPlace and placement, each a string, and any names a map of its argument paths to strings`] }
    }
    if (studyTools === 'changePositions' && (studyWording === undefined || studyWording.changePositions === undefined)) {
        return { problems: [`${draft}.wording.json asks for changePositions with no studyWording.changePositions`] }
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
    if (studyActor !== undefined && (studyScene !== 'executor' || studyTools !== 'changePositions')) {
        return { problems: [`${draft}.wording.json has studyActor without "studyScene": "executor" and "studyTools": "changePositions"`] }
    }
    if (studyEnd !== undefined && !isStudyEnd(studyEnd)) {
        return { problems: [`${draft}.wording.json names study end ${JSON.stringify(studyEnd)}: one of ${STUDY_ENDS.join(', ')}`] }
    }
    if (studyEnd !== undefined && studyTools !== 'changePositions') {
        return { problems: [`${draft}.wording.json has studyEnd without "studyTools": "changePositions"`] }
    }
    if (!isPersistWording(wording)) {
        return { problems: [`${draft}.wording.json is not a whole wording: instruction, and move's, finish's and cannotRecord's descriptions, each a string, and any names a map of the tool's inputs to strings`] }
    }
    const base = (typeof current === 'object' && current !== null ? current : tryToPersistNode.config) as Record<string, unknown>
    const { wording: _was, studyTools: _wasTools, studyScene: _wasScene, studyWording: _wasWords, studyRenderTemplates: _wasTemplates, studyActor: _wasActor, studyEnd: _wasEnd, ...settings } = base
    return {
        config: {
            ...settings,
            ...(canonicalJson(wording) === canonicalJson(DEFAULT_PERSIST_WORDING) ? {} : { wording }),
            ...(studyTools !== undefined ? { studyTools } : {}),
            ...(studyScene !== undefined ? { studyScene } : {}),
            ...(studyWording !== undefined ? { studyWording } : {}),
            ...(studyRenderTemplates !== undefined ? { studyRenderTemplates } : {}),
            ...(studyActor !== undefined ? { studyActor } : {}),
            ...(studyEnd !== undefined ? { studyEnd } : {}),
        },
    }
}
