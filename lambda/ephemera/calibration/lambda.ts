// Handler for EphemeraCalibrationFunction: the calibration-only Lambda, built from this
// package as build/calibration.js beside app.ts's build/lambda.js.
//
// It imports nothing from app.ts and loads none of its data-source side-effect imports:
// calibration depends on no messageBus listener, since those listeners would reach past the
// Bedrock-only role this function runs under. Anything that is not a calibration event is
// refused by routeCalibrationEvent's own default (400, with supportedTypes).

import internalCache from '../internalCache'
import messageBus from '../messageBus'
import { routeCalibrationEvent, type CalibrationRouteResponse } from './routeCalibrationEvent'

const isRecord = (value: unknown): value is Record<string, unknown> =>
    typeof value === 'object' && value !== null && !Array.isArray(value)

export const handler = async (event: unknown): Promise<CalibrationRouteResponse> => {
    // Warm containers keep module state between invocations, as app.ts's handler clears it
    internalCache.clear()
    messageBus.clear()
    return routeCalibrationEvent(isRecord(event) ? event : {})
}
