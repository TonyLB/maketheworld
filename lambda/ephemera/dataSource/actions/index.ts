/**
 * mtw.ephemera.actions DataSource.
 *
 * **`stableKey`** on **`Acme Order`** stream payloads: prefetch Coyote-wide occupancy,
 * **`parseCommand`** (Acme order enrich uses the same snapshot), then
 * **`finalizeStableKeysDeterministic`** before **`streamEvent`** ---
 * see **`Where enforcement runs`** in [`AGENT.md`](./AGENT.md) (**Acme catalog lines and `stableKey`**).
 */
import { isEphemeraCharacterId, isEphemeraObjectId, type EphemeraCharacterId, type EphemeraObjectId, type EphemeraRoomId } from '@tonylb/mtw-interfaces/ts/baseClasses'
import type { RenderTree } from '@tonylb/mtw-base/ts/renderTree'

import EphemeraDataSource from '../abstract'
import type { AcmeOrderPublishedOrder, ActionsPublishedPayload } from './publishedEvents'
import type { CommandAttemptData } from './commandAttempt'
import { lookedAtObjectIdOf } from './commandAttempt/lookedAtObjectId'
import { navigationTargetOf } from './commandAttempt/navigationTarget'
import type { ActionsSubscribedContent } from './subscribedEvents'
import {
    isActionsActionAssessedEnvelope,
    isActionsAnswerSubmittedEnvelope,
    isActionsParseRequestedEnvelope,
    isActionsSessionDisconnectEnvelope,
    isActionsSubscribedEnvelope,
} from './subscribedEvents'
import { isSessionDisconnectEvent } from '@tonylb/mtw-interfaces/ts/eventBridge/connections'
import {
    answerPending,
    clearSession,
    put as putPersistentCommand,
    resumePersistentCommand,
    transcriptContextForResume,
} from './persistentCommand'
import type { PersistentCommandPayload } from './persistentCommand/payload'
import { askRowPayload, selectQuestionFromConsult } from './selectQuestion'
import type { TranscriptContext } from './persistentCommand/transcript'
import {
    isActionAssessedCommand,
    isAnswerSubmittedCommand,
    isParseRequestedCommand,
    type ActionAssessedCommand,
    type AnswerSubmittedCommand,
    type ParseRequestedCommand,
} from '../localApiEvents'
import { v4 as uuidv4 } from 'uuid'
import type { CommandOutcome, CommandStatusOutcome } from '@tonylb/mtw-interfaces/ts/messages'
import messageBus from '../../messageBus'
import getCurrentTimestamp from '../../internalUtils/dateUtil'
import internalCache from '../../internalCache'
import { getRoomExitTargetsForCharacter } from './roomExitTargetsForCharacter'
import type { RoomExitTargetsForCharacter } from './roomExitTargetsForCharacter'
import {
    attachEmbeddingsToCatalogEntries,
    catalogObjectIds,
} from './attachEmbeddingsToCatalogEntries'
import { getActorCache } from './actorObjectCatalog'
import type { ActorLudicCache } from '../positions/ludicCache/actorCache'
import { resolveHomeTargetForCharacter } from './resolveHomeTargetForCharacter'
import {
    type ParseCommandAcmeOrderLine,
    type ParseCommandConsultAlternative,
    type ParseCommandConsultResult,
    type ParseCommandResult,
    type RoomExit,
    isParseCommandAbstainResult,
    isParseCommandInfoResult,
    isParseCommandAcmeOrderResult,
    isParseCommandAwaitRoadrunnerResult,
    isParseCommandCharacterSpokeResult,
    isParseCommandConsultResult,
    isParseCommandCoyoteAffinitiesTestResult,
    isParseCommandObjectManipulationParseTestResult,
    isParseCommandSceneTestResult,
    isParseCommandCoyoteEngineTestResult,
    isParseCommandErrorResult,
    isParseCommandHelpResult,
    isParseCommandHomeResult,
    isParseCommandLookRoomResult,
    isParseCommandLookComponentResult,
    isParseCommandMultipleCommandsResult,
    isParseCommandNavigationResult,
    isParseCommandCommandAttemptResult,
    isParseCommandPredictHypothesisResult,
    isParseCommandPromptInjectionAttemptResult,
    isParseCommandUnimplementedResult,
    isParseCommandUnknownResult,
} from './baseClasses'
import { MULTIPLE_COMMANDS_PLAYER_MESSAGE } from './multipleCommandsPlayerMessage'
import { parseCommand } from './parseCommand'
import { navigationIntentErrorMessages, objectManipulationErrorMessages } from './parseCommand'
import { collectCoyoteOccupiedStableKeys } from './stableKey/collectCoyoteOccupiedStableKeys'
import { finalizeStableKeysDeterministic } from './stableKey/finalizeStableKeysDeterministic'
import { runAcmeOrderAffinitiesHarness } from './actionHandlers/runAcmeOrderAffinitiesHarness'
import { runObjectManipulationParseHarness } from './actionHandlers/runObjectManipulationParseHarness'
import { runSceneTestHarness } from './actionHandlers/runSceneTestHarness'
import { runCoyoteEngineTestHarness } from '../coyoteGame/generators/testHarness/runCoyoteEngineTestHarness'
import { isCoyoteGameRoom } from '../coyoteGame/utilities/isCoyoteGameRoom'
import { commitAndPresentStepSequence } from '../positions/manipulation/kernel/commitAndPresentStepSequence'

const COYOTE_ENGINE_TEST_HARNESS_ENABLED = true
/**
 * The try-to-persist rung (steelThreadPipeline STP-7): temporary, while the steel thread is new. Off, the handler offers parsing no actor
 * scene and the ladder ends as it did before the rung.
 */
const PERSIST_RUNG_ENABLED = true
const COYOTE_AFFINITIES_TEST_HARNESS_ENABLED = true
const OBJECT_MANIPULATION_PARSE_TEST_HARNESS_ENABLED = true
const SCENE_TEST_HARNESS_ENABLED = true

type ParseCommandAcmeOrderValidLine = Extract<ParseCommandAcmeOrderLine, { valid: true }>
type ParseCommandAcmeOrderInvalidLine = Extract<ParseCommandAcmeOrderLine, { valid: false }>

const buildPublishedAcmeOrdersWithStableKeys = (
    orders: ParseCommandAcmeOrderLine[],
    coyoteOccupiedStableKeys: ReadonlySet<string>,
): AcmeOrderPublishedOrder[] => {
    const validLines = orders.filter((line): line is ParseCommandAcmeOrderValidLine => line.valid)
    const finalizedKeys = finalizeStableKeysDeterministic(
        validLines.map((line) => ({ name: line.name, proposedStableKey: line.stableKey })),
        coyoteOccupiedStableKeys,
    )
    return validLines.map((line, index) => ({
        shortName: line.name.trim(),
        stableKey: finalizedKeys[index],
        ...(line.tropeAffinities !== undefined ? { tropeAffinities: line.tropeAffinities } : {}),
        ...(line.tropeAffinitiesFailed === true ? { tropeAffinitiesFailed: true as const } : {}),
        ...(line.defaultSituation !== undefined ? { defaultSituation: line.defaultSituation } : {}),
        ...(line.defaultSituationFailed === true ? { defaultSituationFailed: true as const } : {}),
        ...(line.gloss !== undefined ? { gloss: line.gloss } : {}),
    }))
}

const invalidAcmeOrderMessages = (orders: ParseCommandAcmeOrderLine[]): string[] => (
    orders
        .filter((line): line is ParseCommandAcmeOrderInvalidLine => !line.valid)
        .map(({ name, errorType }) => {
            switch (errorType) {
                case 'Not a thing':
                    return `The courier apologizes: ${name} is not in the catalog.`
                case 'Not tangible':
                    return `The courier apologizes: Acme only sells tangible objects, ${name} doesn't qualify`
                case 'Too large':
                    return `The courier apologizes: You couldn't afford the shipping on ${name}`
                case 'Celebrity cameo':
                    return 'The courier apologizes: Acme no longer arranges celebrity cameos. Complaints about this policy should be directed to Yakko, Wakko, and Dot at the Warner lot. They know what they did.'
                default:
                    return `The courier apologizes: ${name} cannot be delivered.`
            }
        })
)

const linesToRenderTree = (lines: string[]): RenderTree => (
    lines.flatMap((line, index) => (
        index === 0
            ? [line]
            : [{ data: { tag: 'br' as const }, children: [] }, line]
    ))
)

const parseErrorMessageForPlayer = (errorMessage?: string): string => {
    switch (errorMessage) {
        // A navigation the dry run refused (`discriminateIntent/exitResolution.ts`).
        case navigationIntentErrorMessages.noMatch:
            return 'There is no exit to that place from here.'
        case navigationIntentErrorMessages.ambiguousMatch:
            return "I can't tell which exit you mean from here."
        case objectManipulationErrorMessages.noCatalog:
            return "There is nothing here you can pick up."
        case objectManipulationErrorMessages.noMatch:
            return "You do not see that object here."
        case objectManipulationErrorMessages.ambiguousMatch:
            return "I can't tell which object you mean."
        case objectManipulationErrorMessages.noMembershipHost:
            return "You can't do that with that object."
        case objectManipulationErrorMessages.notCarryingObject:
            return 'You are not carrying that.'
        case objectManipulationErrorMessages.alreadyHoldingObject:
            return 'You are already holding that.'
        case objectManipulationErrorMessages.noHostRoom:
            return 'You are not in a room, so you cannot do that.'
        case objectManipulationErrorMessages.complexRelational:
        case objectManipulationErrorMessages.complexMultiObject:
        case objectManipulationErrorMessages.complexUnimplementedVerb:
        case objectManipulationErrorMessages.unimplementedAtomicOperation:
            return "That kind of object manipulation is not implemented yet."
        case objectManipulationErrorMessages.enrichInvokeFailed:
        case objectManipulationErrorMessages.enrichParseFailed:
            return "I couldn't understand how you want to manipulate that object."
        default:
            return errorMessage ?? 'Parse error'
    }
}

/** v1 OOC stub: perception owns steady-state Consult copy; actions assembles from structured alternatives. */
const consultMessageForPlayer = (
    alternatives: readonly ParseCommandConsultAlternative[]
): string => {
    const quoted = alternatives.map((alternative) => `"${alternative.proposedCommand}"`)
    if (quoted.length === 1) {
        return `Did you mean ${quoted[0]}?`
    }
    if (quoted.length === 2) {
        return `Did you mean ${quoted[0]} or ${quoted[1]}?`
    }
    const head = quoted.slice(0, -1).join(', ')
    const last = quoted[quoted.length - 1]
    return `Did you mean ${head}, or ${last}?`
}

type ResponseContext = {
    characterId: EphemeraCharacterId
    roomExitContext: RoomExitTargetsForCharacter
    coyoteOccupiedStableKeys: ReadonlySet<string>
    /** The actor's cache the command was parsed against, for the `/test scene` harness; absent for a character in no room. */
    actorCache?: ActorLudicCache
    parseResult: ParseCommandResult
    /** Absent when there is no echo to attach to (no sessionId, or an assessed-action entry). */
    transcript?: TranscriptContext
    /** Answers already given to this command (a resumed one), kept if it has to ask again. */
    priorAnswers?: Pick<PersistentCommandPayload, 'referentAnswers' | 'viewAnswers' | 'challengeAnswers'>
}

/**
 * Republishes the command's own transcript bubble with `outcome` (a revision resends the whole
 * body). With no `outcome` the bubble is just the echo again, which clears a Select the command
 * no longer waits on.
 */
const publishCommandOutcome = (
    { characterId, transcript }: { characterId: EphemeraCharacterId; transcript: TranscriptContext },
    outcome?: CommandOutcome,
): void => {
    messageBus.publish({
        type: 'PublishMessage',
        targets: [characterId],
        displayProtocol: 'CommandTranscriptMessage',
        message: linesToRenderTree([transcript.command]),
        messageId: transcript.messageId,
        createdTime: transcript.createdTime,
        sessionId: transcript.sessionId,
        ...(outcome ? { outcome } : {}),
    })
}

/**
 * Reports what happened to a command inside the command's own transcript bubble, or as a
 * standalone OOC line when there is no echo to attach to.
 */
const reportCommandOutcome = (
    { characterId, transcript }: Pick<ResponseContext, 'characterId' | 'transcript'>,
    kind: CommandStatusOutcome['Kind'],
    lines: string[],
): void => {
    if (transcript) {
        publishCommandOutcome({ characterId, transcript }, { Kind: kind, Message: linesToRenderTree(lines) })
        return
    }
    messageBus.publish({
        type: 'PublishMessage',
        targets: [characterId],
        displayProtocol: 'WorldOOCMessage',
        message: lines,
    })
}

/**
 * Asks the player which referent they meant, as a Select on the command's own bubble. The row is
 * written first, so an answer can never arrive before it. False when this Consult is not a
 * referent question, there is no bubble to ask on, or the row could not be stored (an unanswerable
 * Select is worse than the old line); the caller then keeps its `Error` copy.
 */
const askReferentQuestion = async (
    { characterId, transcript, priorAnswers }: ResponseContext,
    consult: ParseCommandConsultResult,
): Promise<boolean> => {
    if (!transcript) {
        return false
    }
    const question = selectQuestionFromConsult(consult, uuidv4)
    if (!question) {
        return false
    }
    try {
        await putPersistentCommand(characterId, transcript.sessionId, askRowPayload(question, transcript, priorAnswers))
    }
    catch (error) {
        console.error('Could not store persistent command', error)
        return false
    }
    publishCommandOutcome({ characterId, transcript }, question.outcome)
    return true
}

const respondImperativelyForIntent = async (context: ResponseContext): Promise<void> => {
    const { characterId, parseResult } = context
    if (isParseCommandErrorResult(parseResult)) {
        const line = parseErrorMessageForPlayer(parseResult.errorMessage)
        reportCommandOutcome(context, 'Error', [line])
    }
    else if (isParseCommandConsultResult(parseResult)) {
        if (!(await askReferentQuestion(context, parseResult))) {
            reportCommandOutcome(context, 'Error', [consultMessageForPlayer(parseResult.alternatives)])
        }
    }
    else if (isParseCommandAbstainResult(parseResult)) {
        reportCommandOutcome(context, 'Error', ["I couldn't understand that command."])
    }
    else if (isParseCommandInfoResult(parseResult)) {
        reportCommandOutcome(context, 'Info', [parseResult.message])
    }
    else if (isParseCommandCoyoteEngineTestResult(parseResult)) {
        if (!COYOTE_ENGINE_TEST_HARNESS_ENABLED) {
            reportCommandOutcome(context, 'Error', ['Coyote engine test harness is currently disabled.'])
        }
        else {
            await runCoyoteEngineTestHarness({
                characterId,
                messageBus,
                ...(parseResult.harnessInvocation !== undefined
                    ? { harnessInvocation: parseResult.harnessInvocation }
                    : {}),
            })
        }
    }
    else if (isParseCommandCoyoteAffinitiesTestResult(parseResult)) {
        if (!COYOTE_AFFINITIES_TEST_HARNESS_ENABLED) {
            reportCommandOutcome(context, 'Error', ['Acme affinities test harness is currently disabled.'])
        }
        else {
            await runAcmeOrderAffinitiesHarness({
                characterId,
                messageBus,
                ...(parseResult.harnessInvocation !== undefined
                    ? { harnessInvocation: parseResult.harnessInvocation }
                    : {}),
            })
        }
    }
    else if (isParseCommandObjectManipulationParseTestResult(parseResult)) {
        if (!OBJECT_MANIPULATION_PARSE_TEST_HARNESS_ENABLED) {
            reportCommandOutcome(context, 'Error', ['Object manipulation Parse test harness is currently disabled.'])
        }
        else {
            await runObjectManipulationParseHarness({
                characterId,
                messageBus,
                ...(parseResult.harnessInvocation !== undefined
                    ? { harnessInvocation: parseResult.harnessInvocation }
                    : {}),
            })
        }
    }
    else if (isParseCommandSceneTestResult(parseResult)) {
        if (!SCENE_TEST_HARNESS_ENABLED) {
            reportCommandOutcome(context, 'Error', ['Scene test harness is currently disabled.'])
        }
        else {
            runSceneTestHarness({
                characterId,
                messageBus,
                ...(context.actorCache ? { actorCache: context.actorCache } : {}),
                ...(parseResult.format !== undefined ? { format: parseResult.format } : {}),
            })
        }
    }
    else if (isParseCommandUnimplementedResult(parseResult)) {
        reportCommandOutcome(context, 'Error', ["I can tell you're trying to do something that hasn't been implemented in the game yet, sorry."])
    }
    else if (isParseCommandPromptInjectionAttemptResult(parseResult)) {
        reportCommandOutcome(context, 'Error', ["Prompt injection isn't going to get you any closer to catching the Road Runner."])
    }
    else if (isParseCommandMultipleCommandsResult(parseResult)) {
        reportCommandOutcome(context, 'Error', [MULTIPLE_COMMANDS_PLAYER_MESSAGE])
    }
    else if (isParseCommandHelpResult(parseResult)) {
        messageBus.publish({
            type: 'PublishMessage',
            targets: [characterId],
            displayProtocol: 'CoyoteGameHelpMessage',
        })
    }
    else if (isParseCommandUnknownResult(parseResult)) {
        reportCommandOutcome(context, 'Error', ["I'm sorry, I can't tell what you're trying to tell me to do."])
    }
}

/**
 * Publishes the generalized `Ludic Network Change Requested` hand-off for the membership,
 * relational and containment exits. No-op when `attempt` is undefined (a degenerate
 * fixture, never the live path --- every producer builds an attempt unconditionally).
 */
const publishLudicNetworkChangeRequested = async (
    streamEvent: StreamEventFn,
    characterId: EphemeraCharacterId,
    attempt: CommandAttemptData | undefined,
    confidence: number,
): Promise<void> => {
    if (attempt === undefined) {
        return
    }
    await streamEvent({
        streamKey: characterId,
        header: { type: 'Ludic Network Change Requested' },
        update: {
            type: 'Ludic Network Change Requested',
            characterId,
            attempt,
            confidence,
        },
    })
}

/**
 * Through an exit: the UI's exit click (a `Navigation` result) and a command's navigation attempt
 * both go here. The exit is rechecked against the exits read with the command, then the move is
 * the `Character Navigate` stream's.
 */
const navigateThroughExit = async (
    context: ResponseContext,
    streamEvent: StreamEventFn,
    { targetId, exitName }: { targetId: EphemeraRoomId; exitName?: string },
): Promise<void> => {
    const { characterId, roomExitContext } = context
    const { fromRoomId, toRoomIds } = roomExitContext
    if (!fromRoomId) {
        reportCommandOutcome(context, 'Error', ['You are not in a room, so you cannot go anywhere.'])
    }
    else if (!toRoomIds.includes(targetId)) {
        reportCommandOutcome(context, 'Error', ['There is no exit to that place from here.'])
    }
    else {
        await streamEvent({
            streamKey: characterId,
            header: { type: 'Character Navigate' },
            update: {
                type: 'Character Navigate',
                characterId,
                fromRoomId,
                toRoomId: targetId,
                ...(exitName !== undefined ? { exitName } : {}),
            },
        })
    }
}

const publishStreamEventsForIntent = async (
    context: ResponseContext,
    streamEvent: (event: {
        streamKey: string
        header: { type: string }
        update: Record<string, unknown>
    }) => Promise<void>
): Promise<void> => {
    const { characterId, roomExitContext, coyoteOccupiedStableKeys, parseResult } = context
    if (isParseCommandNavigationResult(parseResult)) {
        await navigateThroughExit(context, streamEvent, parseResult)
    }
    else if (isParseCommandHomeResult(parseResult)) {
        const resolution = await resolveHomeTargetForCharacter(characterId)
        if (resolution.type === 'NoExitContext') {
            reportCommandOutcome(context, 'Error', ['You are not in a room, so you cannot go anywhere.'])
        }
        else if (resolution.type === 'AlreadyHome') {
            reportCommandOutcome(context, 'Info', ['You are already home.'])
        }
        else {
            await streamEvent({
                streamKey: characterId,
                header: { type: 'Character Home' },
                update: {
                    type: 'Character Home',
                    characterId,
                    fromRoomId: resolution.fromRoomId,
                    toRoomId: resolution.toRoomId,
                },
            })
        }
    }
    else if (isParseCommandLookRoomResult(parseResult)) {
        const { fromRoomId } = roomExitContext
        if (!fromRoomId) {
            reportCommandOutcome(context, 'Error', ['You are not in a room, so you cannot go anywhere.'])
        }
        else {
            await streamEvent({
                streamKey: characterId,
                header: { type: 'Look Command Requested' },
                update: {
                    type: 'Look Command Requested',
                    characterId,
                    componentId: fromRoomId,
                    confidence: parseResult.confidence,
                },
            })
        }
    }
    else if (isParseCommandLookComponentResult(parseResult)) {
        if (isEphemeraObjectId(parseResult.componentId)) {
            // Iteration 9, Phase 4: object-directed look routes through the perception
            // kernel (commitAndPresentStepSequence -> commitStepSequence + presentStepSequence),
            // in-process, rather than publishing 'Look Command Requested' directly here
            // the way Room/Feature/Knowledge look still does. Not a bus hop to
            // positions/index.ts: presentStepSequence's 'Look Command Requested' publish
            // must carry dataSourceKey 'mtw.ephemera.actions' (renderOrchestration's
            // subscription is keyed to it), and a DataSource's streamEvent always stamps
            // its own dataSourceKey -- positions/index.ts's streamEvent could never
            // produce that header, so this call has to happen from here, where
            // streamEvent is already 'mtw.ephemera.actions'-bound. The commit leg is
            // never actually invoked (zero mutation steps for a pure describe), so its
            // deps are structural only.
            const objectId = parseResult.componentId
            await commitAndPresentStepSequence(
                { steps: [{ kind: 'describe', referentId: objectId, referentKind: 'object' }] },
                characterId,
                {
                    commit: {
                        messageBus,
                        streamEvent: async () => {},
                        getCurrentHost: () => undefined,
                    },
                    perceive: { streamEvent, messageBus },
                }
            )
        }
        else {
            await streamEvent({
                streamKey: characterId,
                header: { type: 'Look Command Requested' },
                update: {
                    type: 'Look Command Requested',
                    characterId,
                    componentId: parseResult.componentId,
                    confidence: parseResult.confidence,
                },
            })
        }
    }
    else if (isParseCommandCharacterSpokeResult(parseResult)) {
        await streamEvent({
            streamKey: characterId,
            header: { type: 'Character Spoke' },
            update: {
                type: 'Character Spoke',
                characterId,
                message: parseResult.message,
                displayProtocol: parseResult.displayProtocol,
                confidence: parseResult.confidence,
            },
        })
    }
    else if (isParseCommandAcmeOrderResult(parseResult)) {
        const orders = buildPublishedAcmeOrdersWithStableKeys(parseResult.orders, coyoteOccupiedStableKeys)
        await streamEvent({
            streamKey: characterId,
            header: { type: 'Acme Order' },
            update: {
                type: 'Acme Order',
                characterId,
                orders,
                confidence: parseResult.confidence,
            },
        })
        messageBus.publish({
            type: 'PublishMessage',
            targets: [characterId],
            displayProtocol: 'WorldMessage',
            message: linesToRenderTree([
                ...(orders.length > 0 ? ['An Acme courier delivers your order'] : []),
                ...invalidAcmeOrderMessages(parseResult.orders),
            ]),
        })
    }
    else if (isParseCommandAwaitRoadrunnerResult(parseResult)) {
        await streamEvent({
            streamKey: characterId,
            header: { type: 'Await RoadRunner' },
            update: {
                type: 'Await RoadRunner',
                characterId,
                confidence: parseResult.confidence,
            },
        })
        reportCommandOutcome(context, 'Info', ['Awaiting Road Runner'])
    }
    else if (isParseCommandPredictHypothesisResult(parseResult)) {
        const { fromRoomId } = roomExitContext
        if (!fromRoomId || !(await isCoyoteGameRoom(fromRoomId))) {
            reportCommandOutcome(context, 'Error', ['You can only predict your Coyote plan from a Coyote Game room.'])
        }
        else {
            await streamEvent({
                streamKey: characterId,
                header: { type: 'Predict Hypothesis' },
                update: {
                    type: 'Predict Hypothesis',
                    characterId,
                    confidence: parseResult.confidence,
                },
            })
        }
    }
    else if (isParseCommandCommandAttemptResult(parseResult) && navigationTargetOf(parseResult.attempt) !== undefined) {
        // A navigation attempt moves the character, not the world: the exit's own stream, as the UI's click.
        await navigateThroughExit(context, streamEvent, navigationTargetOf(parseResult.attempt)!)
    }
    else if (isParseCommandCommandAttemptResult(parseResult)) {
        // One exit for every command attempt (ISS8203 slice 4). The not-in-a-room check is
        // the same for every route, looks included.
        const { fromRoomId } = roomExitContext
        if (!fromRoomId) {
            reportCommandOutcome(context, 'Error', ['You are not in a room, so you cannot do that.'])
        }
        else {
            // An attempt whose primary action narrates is a look (its assertions, if qualified, were
            // judged by the dry run): it runs in-process, the same way a UI look does. Everything else
            // is a world change and goes to the ludic network.
            const lookedAtObjectId = lookedAtObjectIdOf(parseResult.attempt)
            if (lookedAtObjectId !== undefined) {
                await commitAndPresentStepSequence(
                    { steps: [{ kind: 'describe', referentId: lookedAtObjectId, referentKind: 'object' }] },
                    characterId,
                    {
                        commit: {
                            messageBus,
                            streamEvent: async () => {},
                            getCurrentHost: () => undefined,
                        },
                        perceive: { streamEvent, messageBus },
                    }
                )
            }
            else {
                await publishLudicNetworkChangeRequested(streamEvent, characterId, parseResult.attempt, parseResult.confidence)
            }
        }
    }
}

type StreamEventFn = (event: {
    streamKey: string
    header: { type: string }
    update: Record<string, unknown>
}) => Promise<void>

const processAssessedParseResult = async (
    responseContext: ResponseContext,
    streamEvent: StreamEventFn,
): Promise<void> => {
    await respondImperativelyForIntent(responseContext)
    await publishStreamEventsForIntent(responseContext, streamEvent)
}

const publishReturnValueForRequest = (requestId: string | undefined, message: string): void => {
    if (requestId) {
        messageBus.publish({
            type: 'ReturnValue',
            body: {
                messageType: 'Success',
                RequestId: requestId,
                message,
            },
        })
    }
}

/** The exits from the actor's room, as parsing reads them (`RoomExit`). */
const roomExitsOf = ({ exits }: RoomExitTargetsForCharacter): RoomExit[] => exits.map(({ normalizedName, toRoomId }) => ({ normalizedName, targetId: toRoomId }))

/** The world a command is parsed or resumed against, read fresh each time (a stored row holds none of it). */
const loadCommandWorld = async (characterId: EphemeraCharacterId) => {
    // The embedding batch below keys off the catalog's object ids, so the actor's cache (the room row and the
    // actor's own fold) must be built before that fetch runs --- keep this awaited as a batch, not started in
    // parallel with the embedding fetch.
    const [roomExitContext, actorCache] = await Promise.all([
        getRoomExitTargetsForCharacter(characterId),
        getActorCache(characterId),
    ])
    const catalogEntries = actorCache?.entries() ?? []
    const catalogObjectIdList = catalogObjectIds(catalogEntries)
    const embeddingMap = catalogObjectIdList.length > 0
        ? await internalCache.ObjectEmbedding.get(catalogObjectIdList)
        : {}
    const objectCatalog = attachEmbeddingsToCatalogEntries(catalogEntries, embeddingMap)
    const coyoteOccupiedStableKeys = await collectCoyoteOccupiedStableKeys()
    return { roomExitContext, objectCatalog, actorCache, coyoteOccupiedStableKeys }
}

const handleParseRequested = async (
    content: ParseRequestedCommand,
    streamEvent: StreamEventFn,
): Promise<void> => {
    if (!isEphemeraCharacterId(content.characterId)) {
        return
    }
    // The id is minted here, and only when a session can see the echo: an outcome is a revision of
    // this bubble, and the client shows only the latest echo per session.
    const command = content.command.trim()
    const transcript: TranscriptContext | undefined = content.sessionId
        ? { messageId: `MESSAGE#${uuidv4()}`, createdTime: getCurrentTimestamp(), command, sessionId: content.sessionId }
        : undefined
    messageBus.publish({
        type: 'PublishMessage',
        targets: [content.characterId],
        displayProtocol: 'CommandTranscriptMessage',
        message: linesToRenderTree([command]),
        ...(transcript
            ? { sessionId: transcript.sessionId, messageId: transcript.messageId, createdTime: transcript.createdTime }
            : {}),
    })
    const {
        roomExitContext,
        objectCatalog,
        actorCache,
        coyoteOccupiedStableKeys,
    } = await loadCommandWorld(content.characterId)
    const parseResult = await parseCommand({
        command: content.command,
        characterId: content.characterId,
        hostRoomId: roomExitContext.fromRoomId ?? undefined,
        roomExits: roomExitsOf(roomExitContext),
        objectCatalog,
        actorCache,
        ...(PERSIST_RUNG_ENABLED && actorCache ? { actorScene: actorCache } : {}),
        occupiedStableKeys: [...coyoteOccupiedStableKeys],
    }, { messageBus })
    const responseContext: ResponseContext = {
        characterId: content.characterId,
        roomExitContext,
        coyoteOccupiedStableKeys,
        ...(actorCache ? { actorCache } : {}),
        parseResult,
        ...(transcript ? { transcript } : {}),
    }

    await processAssessedParseResult(responseContext, streamEvent)
    publishReturnValueForRequest(content.requestId, 'parse_request_handled')
}

const STALE_ANSWER_MESSAGE = 'That choice is no longer available.'

/**
 * A click on one option of a Select. The row decides everything: `answerPending` marks the open
 * question answered (once), and the command resumes from its frozen root with the chosen answers.
 * The client's `messageId` is only trusted to pick the bubble a stale-answer error lands on.
 */
const handleAnswerSubmitted = async (
    content: AnswerSubmittedCommand,
    streamEvent: StreamEventFn,
): Promise<void> => {
    const { characterId, sessionId, messageId, optionId } = content
    if (!isEphemeraCharacterId(characterId) || !sessionId) {
        return
    }
    const answered = await answerPending(characterId, sessionId, optionId)
    if (answered.outcome === 'duplicate') {
        // The first answer's outcome owns the bubble; an error here would overwrite it.
        publishReturnValueForRequest(content.requestId, 'answer_handled')
        return
    }
    if (answered.outcome === 'stale') {
        const staleTranscript: TranscriptContext | undefined = answered.transcript?.messageId === messageId
            ? { ...answered.transcript, sessionId }
            : undefined
        reportCommandOutcome({ characterId, transcript: staleTranscript }, 'Error', [STALE_ANSWER_MESSAGE])
        publishReturnValueForRequest(content.requestId, 'answer_handled')
        return
    }
    const { payload } = answered
    const { roomExitContext, objectCatalog, actorCache, coyoteOccupiedStableKeys } = await loadCommandWorld(characterId)
    const parseResult = await resumePersistentCommand(payload, {
        characterId,
        hostRoomId: roomExitContext.fromRoomId ?? undefined,
        objectCatalog,
        actorCache,
        roomExits: roomExitsOf(roomExitContext),
    })
    const transcript = transcriptContextForResume(payload, sessionId)
    if (transcript && isParseCommandCommandAttemptResult(parseResult)) {
        // An accepted command reports no outcome of its own: clear the Select the bubble still shows.
        publishCommandOutcome({ characterId, transcript })
    }
    await processAssessedParseResult({
        characterId,
        roomExitContext,
        coyoteOccupiedStableKeys,
        parseResult,
        priorAnswers: { referentAnswers: payload.referentAnswers, viewAnswers: payload.viewAnswers, challengeAnswers: payload.challengeAnswers },
        ...(transcript ? { transcript } : {}),
    }, streamEvent)
    publishReturnValueForRequest(content.requestId, 'answer_handled')
}

const handleActionAssessed = async (
    content: ActionAssessedCommand,
    streamEvent: StreamEventFn,
): Promise<void> => {
    if (!isActionAssessedCommand(content)) {
        return
    }
    const roomExitContext = await getRoomExitTargetsForCharacter(content.characterId)
    const coyoteOccupiedStableKeys = await collectCoyoteOccupiedStableKeys()
    const responseContext: ResponseContext = {
        characterId: content.characterId,
        roomExitContext,
        coyoteOccupiedStableKeys,
        parseResult: content.assessed,
    }

    await processAssessedParseResult(responseContext, streamEvent)
    publishReturnValueForRequest(content.requestId, 'action_assessed_handled')
}

export const ephemeraActionsDataSource = new EphemeraDataSource<
    never,
    ActionsPublishedPayload,
    ActionsSubscribedContent
>({
    dataSourceKey: 'mtw.ephemera.actions',
    replayable: false,
    publisherStrategy: 'busOnly',
    subscribedEventTypeGuard: isActionsSubscribedEnvelope,
    receiveEvents: async ({ events, streamEvent }) => {
        const streamEventFn = streamEvent as StreamEventFn
        await Promise.all(events.map(async (event) => {
            if (isActionsParseRequestedEnvelope(event)) {
                const content = await event.getContent()
                if (!isParseRequestedCommand(content)) {
                    return
                }
                await handleParseRequested(content, streamEventFn)
                return
            }
            if (isActionsAnswerSubmittedEnvelope(event)) {
                const content = await event.getContent()
                if (!isAnswerSubmittedCommand(content)) {
                    return
                }
                await handleAnswerSubmitted(content, streamEventFn)
                return
            }
            if (isActionsActionAssessedEnvelope(event)) {
                const content = await event.getContent()
                await handleActionAssessed(content, streamEventFn)
                return
            }
            if (isActionsSessionDisconnectEnvelope(event)) {
                const content = await event.getContent()
                if (!isSessionDisconnectEvent(content)) {
                    return
                }
                await clearSession(content.sessionId)
            }
        }))
    },
})

ephemeraActionsDataSource.subscribe()

export default ephemeraActionsDataSource
