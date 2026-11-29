jest.mock('../messageBus')
jest.mock('../internalCache')

jest.mock('./routeCalibrationEvent', () => {
    const actual = jest.requireActual('./routeCalibrationEvent')
    return {
        ...actual,
        routeCalibrationEvent: jest.fn(actual.routeCalibrationEvent),
    }
})

import internalCache from '../internalCache'
import messageBus from '../messageBus'
import { CALIBRATION_EVENT_TYPES, routeCalibrationEvent } from './routeCalibrationEvent'
import { handler } from './lambda'

const mockedRoute = routeCalibrationEvent as jest.MockedFunction<typeof routeCalibrationEvent>

const expectRefused = (response: { statusCode: number; body: string }) => {
    expect(response.statusCode).toBe(400)
    const body = JSON.parse(response.body)
    expect(body.error).toMatch(/^unknown calibration event type/)
    expect(body.supportedTypes).toEqual([...CALIBRATION_EVENT_TYPES])
}

describe('calibration handler', () => {
    beforeEach(() => {
        jest.clearAllMocks()
    })

    it('clears internalCache and messageBus, then routes a calibration event unchanged', async () => {
        const stub = { statusCode: 200, body: '{"ok":true}' }
        mockedRoute.mockResolvedValueOnce(stub)
        const event = { type: 'EmbeddingCompare', left: 'broom', right: 'sweeping tool' }

        const response = await handler(event)

        expect(response).toBe(stub)
        expect(mockedRoute).toHaveBeenCalledWith(event)
        const clearCache = internalCache.clear as jest.Mock
        const clearBus = messageBus.clear as jest.Mock
        expect(clearCache).toHaveBeenCalledTimes(1)
        expect(clearBus).toHaveBeenCalledTimes(1)
        const routedAt = mockedRoute.mock.invocationCallOrder[0]
        expect(clearCache.mock.invocationCallOrder[0]).toBeLessThan(routedAt)
        expect(clearBus.mock.invocationCallOrder[0]).toBeLessThan(routedAt)
    })

    it('refuses an EventBridge-shaped payload', async () => {
        expectRefused(await handler({
            source: 'mtw.connections',
            'detail-type': 'Connect',
            detail: { connectionId: 'abc' },
        }))
    })

    it('refuses an API Gateway-shaped payload', async () => {
        expectRefused(await handler({
            requestContext: { connectionId: 'abc', routeKey: '$default' },
            body: JSON.stringify({ message: 'fetchEphemera', RequestId: '1' }),
        }))
    })

    it('refuses an unknown type', async () => {
        expectRefused(await handler({ type: 'NotACalibrationEvent' }))
    })

    it('refuses a non-object payload without throwing', async () => {
        expectRefused(await handler(null))
        expectRefused(await handler('EmbeddingCompare'))
    })
})
