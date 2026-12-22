//
// `persistEvaluate` (the user, 2026-12-21; thingOnAThing plan, "Design: `persistEvaluate`", PE-1 to PE-8): after the try-to-persist loop
// ends its turn, a separate call reads where it left the record and says what the command came to: a narration (the record shows the
// command done) or the reason it can't (`cannotRecord`). The loop carries no output form and this call no tools (the form leaked into the
// tool turns, run 18). Not a judge: triage judges whether the act can happen, upstream; this reads what the record shows happened, and
// takes the `persist` prefix of the attempt's reader (tryToPersist/AGENT.md, Naming).
//
// What it is shown (PE-3): the command; who "you" is; the scene before and the scene after, both in the executor render the loop saw, the
// actor by its handle; the changes asked for, one line each as the record answered them, refused ones included (the loop's log,
// `studyEnd: 'evaluate'`); and the loop's closing text, labelled as its account of why it stopped, its `<thinking>` blocks taken out. It
// replies by describe-then-fenced-JSON, ending `{"narration": …}` or `{"cannotRecord": …}`, read by `readPersistEvaluated`.
//
// Study code until a pair is kept (PE-7): then it moves to dataSource/actions/tryToPersist/ under the same name.
//
import { sceneAfter } from '../../../dataSource/actions/tryToPersist/sceneAfter'
import { readPersistResult, type PersistReading, type PersistScene } from '../../../dataSource/actions/tryToPersist/tryToPersistNode'
import { codeNode, promptNode, type OutputOf, type PromptConfigBase, type PromptOutput } from '../../../llm/graph'
import { replyJsonObject } from '../../../llm/stageContract'
import { actorHandleFor, replyVerdictOf, studySceneText, type tryToPersistStudyNode } from './studyNode'
import { numberedClaimsText } from './persistCriteria'

/** `persistEvaluate`'s wording: its instruction, after what it is shown. */
export type PersistEvaluateWording = { instruction: string }

export const isPersistEvaluateWording = (value: unknown): value is PersistEvaluateWording => (
    typeof value === 'object' && value !== null && typeof (value as Record<string, unknown>).instruction === 'string'
    && Object.keys(value).length === 1
)

/** The closed list (draft 16, the user's): what the scene can show and no position can. */
const NO_POSITION_CAN = 'a thing that changes what it is like (such as a cup that breaks), a thing the scene doesn\'t have (one made new, or one not here), a thing gone from the scene, a relation made between things (such as tied to or leaning against), or a relation ended (such as a thing no longer glued to another)'

/** The built-in wording: the comparison and the list (draft 16), a refused change the command needs, and run 18's form paragraph. */
export const DEFAULT_PERSIST_EVALUATE_WORDING: PersistEvaluateWording = {
    instruction: 'Compare the scene after with how things are once the command is done. '
        + 'When the scene after shows how things are once the command is done, the record shows the command: give its narration, one sentence in the third person saying what happened, naming people and things by their names, not their handles. '
        + `When what differs is something the scene can show but no position can, the record cannot show the command: give the reason. That is: ${NO_POSITION_CAN}. A change the record refused that the command needs is a reason too.`
        + '\n\nFirst say, in a few sentences, how the scene after compares with how things are once the command is done. Then end your reply with one fenced JSON block and nothing after it, either the narration:'
        + '\n\n```json\n{"narration": "Ada hangs the lantern on the hook."}\n```\n\nor the reason:'
        + '\n\n```json\n{"cannotRecord": "The lamp is lit: what it is like changes, which no position can show."}\n```',
}

/** Its configuration: Micro at temperature 0, as the loop runs, and a `wording` replacing the built-in one (a draft, on the harness). */
export type PersistEvaluateConfig = PromptConfigBase & { wording?: PersistEvaluateWording }

export type PersistEvaluateInputs = {
    scene: PersistScene
    attempt: OutputOf<typeof tryToPersistStudyNode>
    actorName: string
    command: string
}

/** The loop's closing text, its `<thinking>` blocks taken out; the whole text where nothing else is left. */
export const closingTextOf = (reply: string): string => {
    const outside = reply.replace(/<thinking>[\s\S]*?(<\/thinking>|$)/g, '').trim()
    return outside === '' ? reply.trim() : outside
}

/** The prompt: the command, who "you" is, the scene before, the changes asked for, the scene after, the attempt's account, the instruction. */
export const persistEvaluateRender = async ({ scene, attempt, actorName, command }: PersistEvaluateInputs, config: PersistEvaluateConfig): Promise<string> => {
    const { log, moves } = attempt.result
    if (log === undefined) {
        throw new Error('persistEvaluate: the attempt kept no log of its answers (studyEnd: evaluate)')
    }
    const handle = actorHandleFor(scene.handles, actorName)
    const render = studySceneText('executor', undefined, { handle, name: actorName })
    const after = await sceneAfter(scene.world, moves, [...scene.handles, { handle, id: scene.world.actorId }])
    if (after.verdict !== 'legal') {
        throw new Error(`persistEvaluate: the attempt's moves no longer dry-run (${after.reason})`)
    }
    return [
        `The player's command: ${command}`,
        `In the scene, "you" is ${actorName}, the player's character, [${handle}].`,
        `The scene before the command:\n\n${render(scene.scene)}`,
        `The changes asked for, as the record answered them:\n${log.length === 0 ? 'No change was made.' : log.join('\n')}`,
        `The scene after the changes:\n\n${render(after.scene)}`,
        `How the attempt said it stopped: ${closingTextOf(attempt.reply)}`,
        (config.wording ?? DEFAULT_PERSIST_EVALUATE_WORDING).instruction,
    ].join('\n\n')
}

export const persistEvaluateNode = promptNode({
    config: { model: 'NovaMicro', temperature: 0, maxTokens: 1024 } as PersistEvaluateConfig,
    render: persistEvaluateRender,
})

/**
 * What a command came to (PE-5): the loop stopped by anything but its turn's end, `unfinished`, the evaluation not read; otherwise the
 * evaluation's verdict, read as production reads a tool's end (a narration an act with the attempt's moves, none where it was already
 * so; `cannotRecord` with its reason, the moves dropped), and no readable verdict `unfinished`. A narration after a refusal is read as
 * any narration (ER-3).
 */
export const readPersistEvaluatedResult = (
    attempt: Pick<OutputOf<typeof tryToPersistStudyNode>, 'result' | 'stop'>, evaluate: Pick<PromptOutput, 'reply'>,
): PersistReading => {
    if (attempt.stop !== 'endTurn') {
        return { kind: 'unfinished', stop: attempt.stop }
    }
    const verdict = replyVerdictOf(evaluate.reply)
    return 'problem' in verdict ? { kind: 'unfinished', stop: attempt.stop } : readPersistResult({ moves: attempt.result.moves, end: verdict }, attempt.stop)
}

/** The reader: the attempt and its evaluation, read. */
export const readPersistEvaluated = codeNode({
    version: 1,
    run: ({ attempt, evaluate }: { attempt: OutputOf<typeof tryToPersistStudyNode>; evaluate: OutputOf<typeof persistEvaluateNode> }) => (
        { value: readPersistEvaluatedResult(attempt, evaluate) }
    ),
})

// ---- Against the criteria (CR-4, CR-5) ----------------------------------------------------------------------------------------------

/** A criterion's status (CR-4): shown by the scene after; no position can show it; a change it needs was refused; a position could, and didn't. */
export const CRITERION_STATUSES = ['met', 'noPosition', 'refused', 'missed'] as const
export type CriterionStatus = typeof CRITERION_STATUSES[number]

/** What a command came to under the criteria: production's reading, or the third outcome (the user, 2026-12-21), an upstream error. */
export type StudyPersistReading = PersistReading | { kind: 'missed'; claims: string[] }

/** The built-in wording (CR-4): each numbered claim checked against the scene after, a narration where all are met, describe-then-fenced-JSON with a status by number. */
export const DEFAULT_PERSIST_CRITERIA_EVALUATE_WORDING: PersistEvaluateWording = {
    instruction: 'Check each numbered claim against the scene after. It is met when the scene after shows it; noPosition when no place for a thing can show it (a thing that changes what it is like, a thing the scene doesn\'t have, or a relation made or ended); refused when a change it needs was not recorded; missed when a place for a thing could show it and the scene after doesn\'t. When every claim is met (or there are none), write the narration too: one sentence in the third person saying what happened, naming people and things by their names, not their handles.'
        + '\n\nFirst go through the claims by number, a sentence each. Then end your reply with one fenced JSON block and nothing after it, a status for each claim\'s number, such as:'
        + '\n\n```json\n{"statuses": {"1": "met"}, "narration": "Ada hangs the lantern on the hook."}\n```'
        + '\n\nor, where a claim is not met, with no narration:'
        + '\n\n```json\n{"statuses": {"1": "met", "2": "noPosition"}}\n```',
}

export type PersistCriteriaEvaluateInputs = PersistEvaluateInputs & { criteria: { claims: string[] } }

/**
 * The prompt (CR-4): the command, who "you" is, the claims numbered, the scene after (the executor render, the actor by handle), then the
 * changes the record refused (the log's "Not recorded:" lines; the moves made show in the scene after, and a log beside the numbered
 * claims was read as more of them, run 23), the instruction.
 */
export const persistCriteriaEvaluateRender = async ({ scene, attempt, actorName, command, criteria }: PersistCriteriaEvaluateInputs, config: PersistEvaluateConfig): Promise<string> => {
    const { log, moves } = attempt.result
    if (log === undefined) {
        throw new Error('persistEvaluate: the attempt kept no log of its answers (studyEnd: evaluate)')
    }
    const handle = actorHandleFor(scene.handles, actorName)
    const after = await sceneAfter(scene.world, moves, [...scene.handles, { handle, id: scene.world.actorId }])
    if (after.verdict !== 'legal') {
        throw new Error(`persistEvaluate: the attempt's moves no longer dry-run (${after.reason})`)
    }
    return [
        `The player's command: ${command}`,
        `In the scene, "you" is ${actorName}, the player's character, [${handle}].`,
        numberedClaimsText(criteria.claims),
        `The scene after the changes:\n\n${studySceneText('executor', undefined, { handle, name: actorName })(after.scene)}`,
        refusedText(log),
        (config.wording ?? DEFAULT_PERSIST_CRITERIA_EVALUATE_WORDING).instruction,
    ].join('\n\n')
}

/** The changes the record refused, from the answers' log; none, so. */
export const refusedText = (log: readonly string[]): string => {
    const refused = log.filter((line) => line.startsWith('Not recorded:'))
    return refused.length === 0 ? 'Changes the record refused: none.' : `Changes the record refused:\n${refused.join('\n')}`
}

export const persistCriteriaEvaluateNode = promptNode({
    config: { model: 'NovaMicro', temperature: 0, maxTokens: 1024 } as PersistEvaluateConfig,
    render: persistCriteriaEvaluateRender,
})

/** The statuses read: one for each claim's number and no other, each one of the four (none where there are no claims); the narration where every one is met; or why not. */
export const criteriaVerdictOf = (reply: string, claims: readonly string[]): { statuses: CriterionStatus[]; narration?: string } | { problem: string } => {
    const read = replyJsonObject(reply)
    if ('malformed' in read) {
        return { problem: read.malformed }
    }
    const given = read.object.statuses ?? (claims.length === 0 ? {} : undefined)
    const numbers = claims.map((_claim, index) => String(index + 1))
    if (typeof given !== 'object' || given === null || Array.isArray(given)
        || Object.keys(given).length !== numbers.length || numbers.some((number) => !(number in given))) {
        return { problem: `statuses: not one status for each of the claims numbered 1 to ${claims.length}` }
    }
    const statuses = numbers.map((number) => (given as Record<string, unknown>)[number])
    if (statuses.some((status) => !CRITERION_STATUSES.includes(status as CriterionStatus))) {
        return { problem: `statuses: a status not one of ${CRITERION_STATUSES.join(', ')}` }
    }
    const narration = read.object.narration
    return { statuses: statuses as CriterionStatus[], ...(typeof narration === 'string' && narration.trim() !== '' ? { narration: narration.trim() } : {}) }
}

/**
 * The outcome, in code (CR-5): the loop stopped by anything but its turn's end, or no readable statuses, `unfinished`; any claim `missed`,
 * the third outcome with those claims; any `noPosition` or `refused`, `cannotRecord`, its reason those claims; every claim `met`, an act
 * with the attempt's moves and the narration (none given, `unfinished`).
 */
export const readPersistCriteriaEvaluatedResult = (
    attempt: Pick<OutputOf<typeof tryToPersistStudyNode>, 'result' | 'stop'>, evaluate: Pick<PromptOutput, 'reply'>, claims: readonly string[],
): StudyPersistReading => {
    const unfinished: StudyPersistReading = { kind: 'unfinished', stop: attempt.stop }
    if (attempt.stop !== 'endTurn') {
        return unfinished
    }
    const verdict = criteriaVerdictOf(evaluate.reply, claims)
    if ('problem' in verdict) {
        return unfinished
    }
    const having = (wanted: readonly CriterionStatus[]) => claims.filter((_claim, index) => wanted.includes(verdict.statuses[index]))
    const missed = having(['missed'])
    if (missed.length > 0) {
        return { kind: 'missed', claims: missed }
    }
    const unmet = claims.map((claim, index) => `${claim} (${verdict.statuses[index]})`).filter((_line, index) => verdict.statuses[index] !== 'met')
    if (unmet.length > 0) {
        return { kind: 'cannotRecord', reason: unmet.join(' ') }
    }
    return verdict.narration === undefined ? unfinished : { kind: 'act', moves: attempt.result.moves, narration: verdict.narration }
}

/** The reader under the criteria: the attempt, its evaluation and the criteria, read. */
export const readPersistCriteriaEvaluated = codeNode({
    version: 2,
    run: ({ attempt, evaluate, criteria }: {
        attempt: OutputOf<typeof tryToPersistStudyNode>; evaluate: OutputOf<typeof persistCriteriaEvaluateNode>; criteria: { claims: string[] }
    }) => ({ value: readPersistCriteriaEvaluatedResult(attempt, evaluate, criteria.claims) }),
})
