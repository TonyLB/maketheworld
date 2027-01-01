import { handleEmbeddingAsymmetricLadder } from './objectMatch/handlers/runAsymmetricLadder'
import { handleEmbeddingDistanceLadder } from './objectMatch/handlers/runDistanceLadder'
import { handleEmbeddingCompare } from './objectMatch/handlers/comparePair'
import { handleEmbeddingCalibrationCorpus } from './objectMatch/handlers/runCorpus'
import { handleEmbeddingSimulateIdentity } from './objectMatch/handlers/simulateIdentity'
import { handleEmbeddingVerifyRepeat } from './objectMatch/handlers/verifyRepeatEmbed'
import { handleJudgeProbe } from './sceneReasoning/handlers/runJudgeProbe'
import { handleOracleProbe } from './oracleLoop/handleOracleProbe'
import { handleCompositionProbe } from './compositionProbe/handleCompositionProbe'
import { handleGraphRun } from './graphRun/handleGraphRun'
import { handlePieceProbe } from './pieceProbe/handlePieceProbe'
import { handleSceneReasoningFixtures } from './sceneReasoning/handlers/runFixtures'
import { handleSceneReasoningProbe } from './sceneReasoning/handlers/runProbe'
import { handleToolLoopProbe } from './toolLoopProbe/handleToolLoopProbe'
import { handleConverseProbe } from './converseProbe/handleConverseProbe'
import { calibrationJsonResponse, type CalibrationRouteResponse } from './calibrationResponse'

export const CALIBRATION_EVENT_TYPES = [
    'EmbeddingCompare',
    'EmbeddingCalibrationCorpus',
    'EmbeddingSimulateIdentity',
    'EmbeddingVerifyRepeat',
    'EmbeddingDistanceLadder',
    'EmbeddingAsymmetricLadder',
    'SceneReasoningFixtures',
    'SceneReasoningProbe',
    'JudgeProbe',
    'OracleProbe',
    'PieceProbe',
    'CompositionProbe',
    'GraphRun',
    'ToolLoopProbe',
    'ConverseProbe',
] as const

export type CalibrationEventType = (typeof CALIBRATION_EVENT_TYPES)[number]

export type { CalibrationRouteResponse }

export async function routeCalibrationEvent(event: {
    type?: string
    [key: string]: unknown
}): Promise<CalibrationRouteResponse> {
    switch (event.type) {
        case 'EmbeddingCompare':
            return handleEmbeddingCompare(event as Parameters<typeof handleEmbeddingCompare>[0])
        case 'EmbeddingCalibrationCorpus':
            return handleEmbeddingCalibrationCorpus(
                event as Parameters<typeof handleEmbeddingCalibrationCorpus>[0]
            )
        case 'EmbeddingSimulateIdentity':
            return handleEmbeddingSimulateIdentity(
                event as Parameters<typeof handleEmbeddingSimulateIdentity>[0]
            )
        case 'EmbeddingVerifyRepeat':
            return handleEmbeddingVerifyRepeat(
                event as Parameters<typeof handleEmbeddingVerifyRepeat>[0]
            )
        case 'EmbeddingDistanceLadder':
            return handleEmbeddingDistanceLadder(
                event as Parameters<typeof handleEmbeddingDistanceLadder>[0]
            )
        case 'EmbeddingAsymmetricLadder':
            return handleEmbeddingAsymmetricLadder(
                event as Parameters<typeof handleEmbeddingAsymmetricLadder>[0]
            )
        case 'SceneReasoningFixtures':
            return handleSceneReasoningFixtures(
                event as Parameters<typeof handleSceneReasoningFixtures>[0]
            )
        case 'SceneReasoningProbe':
            return handleSceneReasoningProbe(
                event as Parameters<typeof handleSceneReasoningProbe>[0]
            )
        case 'JudgeProbe':
            return handleJudgeProbe(event as Parameters<typeof handleJudgeProbe>[0])
        case 'OracleProbe':
            return handleOracleProbe(event as Parameters<typeof handleOracleProbe>[0])
        case 'PieceProbe':
            return handlePieceProbe(event as Parameters<typeof handlePieceProbe>[0])
        case 'CompositionProbe':
            return handleCompositionProbe(event as Parameters<typeof handleCompositionProbe>[0])
        case 'GraphRun':
            return handleGraphRun(event)
        case 'ToolLoopProbe':
            return handleToolLoopProbe(event as Parameters<typeof handleToolLoopProbe>[0])
        case 'ConverseProbe':
            return handleConverseProbe(event as Parameters<typeof handleConverseProbe>[0])
        default:
            return calibrationJsonResponse(400, {
                error: `unknown calibration event type: ${String(event.type)}`,
                supportedTypes: [...CALIBRATION_EVENT_TYPES],
            })
    }
}
