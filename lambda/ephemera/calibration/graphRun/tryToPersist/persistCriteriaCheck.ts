//
// The evaluation fanned out per claim (the user, 2026-12-21; thingOnAThing plan, "Design: the evaluation fanned out per claim", PC-1 to
// PC-6): after the one loop has ended, each claim is checked against its one finished scene in a call of its own, in parallel
// (`persistCriteriaCheck`, a list over the claims), and the narration is a call of its own beside them (`persistNarration`). The calls read
// the loop's result and change nothing, so no claim's call can conflict with another's. A single evaluation asked to keep a fixed list of
// statuses added items from whatever list-like text was nearest (runs 22 to 24); one claim to a call leaves no list to keep. The outcome is
// code, CR-5's rules over the gathered statuses.
//
// Study code until a pipeline using it is kept as a production candidate.
//
import { sceneAfter } from '../../../dataSource/actions/tryToPersist/sceneAfter'
import type { PersistScene } from '../../../dataSource/actions/tryToPersist/tryToPersistNode'
import {
    codeNode, list, listed, promptNode, zipListed, type Listed, type OutputOf, type PromptConfigBase, type PromptOutput,
} from '../../../llm/graph'
import { replyJsonObject } from '../../../llm/stageContract'
import {
    CRITERION_STATUSES, refusedText, type CriterionStatus, type PersistEvaluateWording, type StudyPersistReading,
} from './persistEvaluate'
import type { PersistCriteria } from './persistCriteria'
import { actorHandleFor, studySceneText, type tryToPersistStudyNode } from './studyNode'

type Attempt = OutputOf<typeof tryToPersistStudyNode>

/** The claims as a list (PC-1), each identified by its number, from 1, so every list computed from them pairs with them by `of`. */
export const claimList = codeNode({
    version: 1,
    run: ({ criteria }: { criteria: PersistCriteria }) => ({ value: listed(criteria.claims, (_claim, index) => ({ claim: index + 1 })) }),
})

/** The built-in wording of one claim's check (PC-2): run 22's four statuses for the one claim, describe-then-fenced-JSON. */
export const DEFAULT_PERSIST_CRITERIA_CHECK_WORDING: PersistEvaluateWording = {
    instruction: 'Check the claim against the scene after. It is met when the scene after shows it; noPosition when no place for a thing can show it (a thing that changes what it is like, a thing the scene doesn\'t have, or a relation made or ended); refused when a change it needs is among the changes the record refused; missed when a place for a thing could show it and the scene after doesn\'t.'
        + '\n\nFirst say in a sentence or two how the scene after stands to the claim. Then end your reply with one fenced JSON block and nothing after it, such as:'
        + '\n\n```json\n{"status": "met"}\n```',
}

/** The checks' and the narration's configuration: Micro at temperature 0, and a `wording` replacing the built-in one (a draft). */
export type PersistCheckConfig = PromptConfigBase & { wording?: PersistEvaluateWording }

/** What every claim's check shares, whole on its own ports: the scene and the attempt, from which the scene after; who "you" is. */
export type PersistCheckPorts = { scene: PersistScene; attempt: Attempt; actorName: string }

/** The scene after the attempt's moves in the executor render, the actor by handle; and that handle. */
const sceneAfterText = async ({ scene, attempt, actorName }: PersistCheckPorts): Promise<{ text: string; handle: string }> => {
    const handle = actorHandleFor(scene.handles, actorName)
    const after = await sceneAfter(scene.world, attempt.result.moves, [...scene.handles, { handle, id: scene.world.actorId }])
    if (after.verdict !== 'legal') {
        throw new Error(`persistCriteriaCheck: the attempt's moves no longer dry-run (${after.reason})`)
    }
    return { text: studySceneText('executor', undefined, { handle, name: actorName })(after.scene), handle }
}

/** The log the checks and the narration read the refusals from; the evaluate end keeps it. */
const logOf = (attempt: Attempt): string[] => {
    if (attempt.result.log === undefined) {
        throw new Error('persistCriteriaCheck: the attempt kept no log of its answers (studyEnd: evaluate)')
    }
    return attempt.result.log
}

/**
 * One claim's prompt (PC-2): who "you" is, the scene after, the changes the record refused, then the one claim and the instruction. Not
 * the command (settled, the user, 2026-12-21): the question is the claim against the scene, and the command invites judging feasibility
 * again (run 21's TP-4).
 */
export const persistCriteriaCheckRender = async ({ claim, ...ports }: { claim: string } & PersistCheckPorts, config: PersistCheckConfig): Promise<string> => {
    const log = logOf(ports.attempt)
    const { text, handle } = await sceneAfterText(ports)
    return [
        `In the scene, "you" is ${ports.actorName}, the player's character, [${handle}].`,
        `The scene after the changes:\n\n${text}`,
        refusedText(log),
        `The claim: ${claim}`,
        (config.wording ?? DEFAULT_PERSIST_CRITERIA_CHECK_WORDING).instruction,
    ].join('\n\n')
}

const persistCriteriaCheckCall = promptNode({
    config: { model: 'NovaMicro', temperature: 0, maxTokens: 512 } as PersistCheckConfig,
    render: persistCriteriaCheckRender,
})

/** The checks (PC-1): one call per claim, in parallel, what they share passed whole. No claims, no calls. */
export const persistCriteriaCheck = list(persistCriteriaCheckCall, 'claim')

/** The built-in wording of the narration (PC-3): one third-person sentence saying what happened, names not handles, describe-then-fenced-JSON. */
export const DEFAULT_PERSIST_NARRATION_WORDING: PersistEvaluateWording = {
    instruction: 'Narrate what happened: one sentence in the third person, naming people and things by their names, not their handles.'
        + '\n\nFirst say in a sentence or two how the scene after differs from the scene before. Then end your reply with one fenced JSON block and nothing after it, such as:'
        + '\n\n```json\n{"narration": "Ada hangs the lantern on the hook."}\n```',
}

/** The narration's prompt (PC-3): the command, who "you" is, the scene before and after, the changes the record refused, the instruction. */
export const persistNarrationRender = async ({ command, ...ports }: { command: string } & PersistCheckPorts, config: PersistCheckConfig): Promise<string> => {
    const log = logOf(ports.attempt)
    const { text, handle } = await sceneAfterText(ports)
    return [
        `The player's command: ${command}`,
        `In the scene, "you" is ${ports.actorName}, the player's character, [${handle}].`,
        `The scene before:\n\n${studySceneText('executor', undefined, { handle, name: ports.actorName })(ports.scene.scene)}`,
        `The scene after the changes:\n\n${text}`,
        refusedText(log),
        (config.wording ?? DEFAULT_PERSIST_NARRATION_WORDING).instruction,
    ].join('\n\n')
}

/** The narration (PC-3): its own call, beside the checks; the outcome uses it only where every claim is met. */
export const persistNarrationNode = promptNode({
    config: { model: 'NovaMicro', temperature: 0, maxTokens: 512 } as PersistCheckConfig,
    render: persistNarrationRender,
})

/** One check's status: its reply's last JSON object's `status`, one of the four; or why not. */
export const checkStatusOf = (reply: string): CriterionStatus | { problem: string } => {
    const read = replyJsonObject(reply)
    if ('malformed' in read) {
        return { problem: read.malformed }
    }
    const { status } = read.object
    return CRITERION_STATUSES.includes(status as CriterionStatus) ? status as CriterionStatus : { problem: `status: not one of ${CRITERION_STATUSES.join(', ')}` }
}

/** The narration: its reply's last JSON object's `narration`, a non-empty string; or none. */
export const narrationOf = (reply: string): string | undefined => {
    const read = replyJsonObject(reply)
    const narration = 'malformed' in read ? undefined : read.object.narration
    return typeof narration === 'string' && narration.trim() !== '' ? narration.trim() : undefined
}

/**
 * The outcome, in code (PC-4, CR-5's rules): the loop stopped by anything but its turn's end, a check that can't be read, or every claim
 * met with no narration, `unfinished`; any claim `missed`, the third outcome with those claims; any `noPosition` or `refused`,
 * `cannotRecord`, its reason those claims; every claim met (none, vacuously), an act with the attempt's moves and the narration. The
 * statuses are paired with the claims by `of`; lists that don't line up refuse.
 */
export const readPersistCriteriaCheckedResult = (
    attempt: Pick<Attempt, 'result' | 'stop'>, claims: Listed<string>, checks: Listed<Pick<PromptOutput, 'reply'>>, narrate: Pick<PromptOutput, 'reply'>,
): { value: StudyPersistReading } | { problems: string[] } => {
    const unfinished: StudyPersistReading = { kind: 'unfinished', stop: attempt.stop }
    if (attempt.stop !== 'endTurn') {
        return { value: unfinished }
    }
    const paired = zipListed(claims, checks, (claim, check) => (
        'absent' in claim || 'absent' in check ? undefined : { claim: claim.value, status: checkStatusOf(check.value.reply) }
    ))
    if ('problems' in paired) {
        return paired
    }
    if (paired.value.some((pair) => pair === undefined || typeof pair.status !== 'string')) {
        return { value: unfinished }
    }
    const read = paired.value as { claim: string; status: CriterionStatus }[]
    const missed = read.filter(({ status }) => status === 'missed').map(({ claim }) => claim)
    if (missed.length > 0) {
        return { value: { kind: 'missed', claims: missed } }
    }
    const unmet = read.filter(({ status }) => status !== 'met').map(({ claim, status }) => `${claim} (${status})`)
    if (unmet.length > 0) {
        return { value: { kind: 'cannotRecord', reason: unmet.join(' ') } }
    }
    const narration = narrationOf(narrate.reply)
    return { value: narration === undefined ? unfinished : { kind: 'act', moves: attempt.result.moves, narration } }
}

/** The reader under the fanned evaluation: the attempt, the claims, their checks and the narration, read. */
export const readPersistCriteriaChecked = codeNode({
    version: 1,
    run: ({ attempt, claims, check, narrate }: {
        attempt: Attempt; claims: Listed<string>; check: OutputOf<typeof persistCriteriaCheck>; narrate: OutputOf<typeof persistNarrationNode>
    }) => readPersistCriteriaCheckedResult(attempt, claims, check, narrate),
})
