import { mkdtempSync, readFileSync, writeFileSync } from 'fs'
import { tmpdir } from 'os'
import { join } from 'path'
import { InvokeCommand } from '@aws-sdk/client-lambda'
import { INVOKE_TIMEOUT_MS, invokeProbe, lambdaClientConfig, reportDurations, summaryLine } from './invokeProbe'

const tail = (lines: string[]) => Buffer.from(lines.join('\n')).toString('base64')
const REPORT = 'REPORT RequestId: abc\tDuration: 763.12 ms\tBilled Duration: 764 ms\tMemory Size: 512 MB\tMax Memory Used: 98 MB\tInit Duration: 607.40 ms\t'

describe('invokeProbe', () => {
    let dir: string
    let payloadPath: string
    let outPath: string
    const payload = { type: 'EmbeddingCompare', left: 'broom', right: 'sweeping tool' }
    beforeEach(() => {
        dir = mkdtempSync(join(tmpdir(), 'invokeProbe-'))
        payloadPath = join(dir, 'payload.json')
        outPath = join(dir, 'out.json')
        writeFileSync(payloadPath, JSON.stringify(payload))
    })

    it('sends the payload file to the named function, with the log tail asked for', async () => {
        const send = jest.fn().mockResolvedValue({ StatusCode: 200, Payload: new TextEncoder().encode('{}') })
        await invokeProbe({ send, functionName: 'calibrationFn', payloadPath, outPath })
        expect(send).toHaveBeenCalledTimes(1)
        const command = send.mock.calls[0][0]
        expect(command).toBeInstanceOf(InvokeCommand)
        expect(command.input.FunctionName).toBe('calibrationFn')
        expect(command.input.LogType).toBe('Tail')
        expect(JSON.parse(new TextDecoder().decode(command.input.Payload))).toEqual(payload)
    })

    it('writes the response payload verbatim and reports status and durations', async () => {
        const body = '{"statusCode":200,"body":"{\\"similarity\\":0.158}"}'
        const send = jest.fn().mockResolvedValue({ StatusCode: 200, LogResult: tail(['START', 'END', REPORT]), Payload: new TextEncoder().encode(body) })
        let clock = 1000
        const result = await invokeProbe({ send, functionName: 'calibrationFn', payloadPath, outPath, now: () => (clock += 900) })
        expect(readFileSync(outPath, 'utf8')).toBe(body)
        expect(result).toEqual({ functionName: 'calibrationFn', statusCode: 200, functionError: undefined, durationMs: 763.12, initDurationMs: 607.4, elapsedMs: 900 })
        expect(summaryLine(result)).toBe('calibrationFn: status 200, duration 763 ms, cold start 607 ms (wall 0.9 s)')
    })

    it('surfaces a FunctionError, and still writes the error payload', async () => {
        const body = '{"errorType":"AccessDeniedException","errorMessage":"not authorized"}'
        const send = jest.fn().mockResolvedValue({ StatusCode: 200, FunctionError: 'Unhandled', Payload: new TextEncoder().encode(body) })
        const result = await invokeProbe({ send, functionName: 'calibrationFn', payloadPath, outPath })
        expect(result.functionError).toBe('Unhandled')
        expect(readFileSync(outPath, 'utf8')).toBe(body)
        expect(summaryLine(result)).toMatch(/, FunctionError: Unhandled$/)
    })

    it('refuses a payload that is not JSON before any call', async () => {
        writeFileSync(payloadPath, '{ "type": ')
        const send = jest.fn()
        await expect(invokeProbe({ send, functionName: 'calibrationFn', payloadPath, outPath })).rejects.toThrow(/not JSON/)
        expect(send).not.toHaveBeenCalled()
    })
})

describe('lambdaClientConfig', () => {
    it('waits past the function\'s 120 s timeout, and never retries', () => {
        const config = lambdaClientConfig()
        expect(INVOKE_TIMEOUT_MS).toBeGreaterThan(120_000)
        expect(config.requestHandler.requestTimeout).toBe(INVOKE_TIMEOUT_MS)
        expect(config.maxAttempts).toBe(1)
    })
})

describe('reportDurations', () => {
    it('gives nothing, without throwing, when there is no tail or no REPORT line', () => {
        expect(reportDurations(undefined)).toEqual({})
        expect(reportDurations(tail(['START', 'some log line']))).toEqual({})
    })

    it('reads a warm REPORT line, with no init duration', () => {
        expect(reportDurations(tail(['REPORT RequestId: abc\tDuration: 12.50 ms\tBilled Duration: 13 ms\t']))).toEqual({ durationMs: 12.5, initDurationMs: undefined })
    })
})
