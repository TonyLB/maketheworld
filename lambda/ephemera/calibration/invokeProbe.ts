//
// Runs one calibration payload on EphemeraCalibrationFunction and saves the response: the module behind `npm run calibration -- invoke-probe`
// (invokeProbeCli.ts). The client's `send` is passed in, so tests need no AWS.
//
import { readFileSync, writeFileSync } from 'fs'
import { InvokeCommand, type InvokeCommandOutput } from '@aws-sdk/client-lambda'

/** Past the function's 120 s timeout, so the function's own timeout is what a long run reports. */
export const INVOKE_TIMEOUT_MS = 150_000

/**
 * The Lambda client's settings. One attempt: the SDK's default retries would run a whole Bedrock batch again after a timeout
 * or a throttle, doubling its cost and mixing two runs' results.
 */
export const lambdaClientConfig = () => ({
    maxAttempts: 1,
    requestHandler: { requestTimeout: INVOKE_TIMEOUT_MS },
})

export type InvokeProbeArgs = {
    send: (command: InvokeCommand) => Promise<Pick<InvokeCommandOutput, 'StatusCode' | 'FunctionError' | 'LogResult' | 'Payload'>>
    functionName: string
    payloadPath: string
    outPath: string
    now?: () => number
}

export type InvokeProbeResult = {
    functionName: string
    statusCode?: number
    functionError?: string
    /** From the log tail's REPORT line, in ms; absent when the tail has none. */
    durationMs?: number
    initDurationMs?: number
    elapsedMs: number
}

/** The REPORT line's durations, from the base64 log tail that `LogType: 'Tail'` returns. */
export const reportDurations = (logResult: string | undefined): { durationMs?: number; initDurationMs?: number } => {
    if (!logResult) {
        return {}
    }
    const report = Buffer.from(logResult, 'base64').toString('utf8').split('\n').find((line) => line.startsWith('REPORT'))
    if (!report) {
        return {}
    }
    const read = (label: string): number | undefined => {
        const match = report.match(new RegExp(`(?:^|\\t| )${label}: ([0-9.]+) ms`))
        return match ? Number(match[1]) : undefined
    }
    return { durationMs: read('Duration'), initDurationMs: read('Init Duration') }
}

/** Reads the payload (refusing bad JSON before any call), invokes the function, and writes the response bytes verbatim. */
export const invokeProbe = async ({ send, functionName, payloadPath, outPath, now = Date.now }: InvokeProbeArgs): Promise<InvokeProbeResult> => {
    const text = readFileSync(payloadPath, 'utf8')
    try {
        JSON.parse(text)
    } catch (error: unknown) {
        throw new Error(`${payloadPath}: not JSON (${error instanceof Error ? error.message : String(error)})`)
    }
    const start = now()
    const response = await send(new InvokeCommand({
        FunctionName: functionName,
        Payload: new TextEncoder().encode(text),
        LogType: 'Tail',
    }))
    const elapsedMs = now() - start
    writeFileSync(outPath, response.Payload ?? new Uint8Array())
    return {
        functionName,
        statusCode: response.StatusCode,
        functionError: response.FunctionError,
        ...reportDurations(response.LogResult),
        elapsedMs,
    }
}

/** The line the CLI prints. */
export const summaryLine = ({ functionName, statusCode, functionError, durationMs, initDurationMs, elapsedMs }: InvokeProbeResult): string => {
    const duration = durationMs === undefined ? 'duration unknown' : `duration ${Math.round(durationMs)} ms`
    const init = initDurationMs === undefined ? '' : `, cold start ${Math.round(initDurationMs)} ms`
    const error = functionError ? `, FunctionError: ${functionError}` : ''
    return `${functionName}: status ${statusCode ?? 'none'}, ${duration}${init} (wall ${(elapsedMs / 1000).toFixed(1)} s)${error}`
}
