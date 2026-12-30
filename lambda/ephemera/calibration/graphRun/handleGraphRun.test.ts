import { slotId, type Converse } from '../../llm/graph'
import { buildStamp, handleGraphRun, GRAPH_RUN_COMBINATION_CAP, type GraphRunPayload, type GraphRunResponse } from './handleGraphRun'

/** A fake model: answers the smoke prompt with the quoted word in capitals. */
const fakeModel = () => {
    const prompts: string[] = []
    const converse: Converse = async ({ prompt }) => {
        prompts.push(prompt)
        return { reply: (/"(.*)"/.exec(prompt)?.[1] ?? '').toUpperCase(), cost: { ms: 5, inputTokens: 20, outputTokens: 2 } }
    }
    return { prompts, converse }
}

const payload = (overrides: Partial<GraphRunPayload> = {}): GraphRunPayload => ({
    type: 'GraphRun',
    template: 'smoke',
    request: { terminals: ['readEcho'], combinations: ['S-1', 'S-2'] },
    roots: { 'S-1': { word: { element: 'apple', version: 'v1', content: 'apple' } }, 'S-2': { word: { element: 'pear', version: 'v1', content: 'pear' } } },
    ...overrides,
})

const body = (response: { statusCode: number; body: string }) => JSON.parse(response.body) as GraphRunResponse & { problems?: string[] }

describe('the GraphRun event', () => {
    it('runs the smoke template under the calibration setting: every slot, with what it consumed, the build and the code versions', async () => {
        const { prompts, converse } = fakeModel()
        const response = await handleGraphRun(payload(), { converse, build: 'b1' })
        expect(response.statusCode).toBe(200)
        const result = body(response)
        expect(result).toMatchObject({ template: 'smoke', build: 'b1', codeVersions: { readEcho: 1 }, unpaired: [], dryRun: false, calls: 2 })
        expect(prompts).toEqual(['Reply with the word "apple" in capital letters, and nothing else.', 'Reply with the word "pear" in capital letters, and nothing else.'])
        expect(result.outcomes['S-1'].map((outcome) => `${outcome.key.node}:${outcome.status}`)).toEqual(['echo:done', 'readEcho:done'])
        expect(result.outcomes['S-1'][0]).toMatchObject({
            origin: 'new', output: { reply: 'APPLE' }, consumed: { word: { root: 'word', element: 'apple', version: 'v1' } }, cost: { ms: 5, inputTokens: 20 },
        })
        expect(result.outcomes['S-1'][1]).toMatchObject({ origin: 'code', output: 'APPLE', codeVersion: 1 })
    })

    it('reuses candidates with no call and leaves their outputs out of the response', async () => {
        const first = body(await handleGraphRun(payload(), { converse: fakeModel().converse, build: 'b1' }))
        const candidates = Object.fromEntries(Object.values(first.outcomes).flat().flatMap((outcome) => (
            outcome.status === 'done' && outcome.origin === 'new' ? [[slotId(outcome.key), { observedAt: outcome.observedAt, output: outcome.output }]] : []
        )))
        const { prompts, converse } = fakeModel()
        const second = body(await handleGraphRun(payload({ candidates }), { converse, build: 'b1' }))
        expect(prompts).toEqual([])
        expect(second.calls).toBe(0)
        expect(second.outcomes['S-1'][0]).toMatchObject({ status: 'done', origin: 'reused' })
        expect(second.outcomes['S-1'][0]).not.toHaveProperty('output')
        expect(second.outcomes['S-1'][1]).toMatchObject({ origin: 'code', output: 'APPLE' })
    })

    it('makes no call in a dry run', async () => {
        const { prompts, converse } = fakeModel()
        const result = body(await handleGraphRun(payload({ dryRun: true }), { converse, build: 'b1' }))
        expect(prompts).toEqual([])
        expect(result.outcomes['S-2'].map(({ status }) => status)).toEqual(['stale', 'blocked'])
    })

    it('refuses a malformed payload before any call', async () => {
        const { prompts, converse } = fakeModel()
        const refused = body(await handleGraphRun({
            type: 'GraphRun', template: 'nope', request: { terminals: 'readEcho' }, roots: { 'S-1': { word: 'apple' } }, candidates: { x: {} }, dryRun: 'yes', cacheMarker: 7,
        }, { converse }))
        expect(refused.problems).toEqual([
            'template must be one of: smoke, triageFm3h, triageGs3B, triageGrounding, playByPlay, toolLoopSmoke, tryToPersist, tryToPersistPrimed, tryToPersistPlanChecklist, tryToPersistPairedMoves, tryToPersistLastingSplit, tryToPersistDurability, tryToPersistClassified, durabilityFanOut, durabilitySweep',
            'request must be { terminals: string[], combinations: string[], pins?, variants? }',
            'roots must map each combination to its roles, each { element, version, content }',
            'candidates must map a slot id to { observedAt, output }',
            'dryRun must be a boolean',
            'cacheMarker must be a non-empty string',
        ])
        const tooMany = body(await handleGraphRun(payload({ request: { terminals: ['readEcho'], combinations: Array.from({ length: GRAPH_RUN_COMBINATION_CAP + 1 }, (_, index) => `S-${index}`) } }), { converse }))
        expect(tooMany.problems).toEqual([`at most ${GRAPH_RUN_COMBINATION_CAP} combinations a call (GRAPH_RUN_COMBINATION_CAP); split the run`])
        const walk = await handleGraphRun(payload({ request: { terminals: ['readEcho'], combinations: ['S-3'] } }), { converse })
        expect(walk.statusCode).toBe(400)
        expect(body(walk).problems).toEqual(['combination S-3 does not exist'])
        expect(prompts).toEqual([])
    })

    it('stamps the build from the running code, the same within a container', () => {
        expect(buildStamp()).toMatch(/^[0-9a-f]{16}$/)
        expect(buildStamp()).toBe(buildStamp())
    })
})
