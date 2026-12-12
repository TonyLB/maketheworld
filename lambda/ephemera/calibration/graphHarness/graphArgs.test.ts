import type { InvokeCommand } from '@aws-sdk/client-lambda'
import { lambdaSend, leadingWords, parseGraphArgs } from './graphArgs'
import { studies } from './studies'

describe('the graph CLIs\' arguments', () => {
    it('read a run over a study: terminals, pins, variants, batching, and every combination by default', () => {
        expect(parseGraphArgs(['smoke', 'base', '--terminals', 'readEcho', '--pins', 'echo=golden,readEcho=named:loud', '--variants', 'echo=7c', '--per-call', '2', '--gap', '5'], studies)).toMatchObject({
            studyId: 'smoke', arm: 'base', template: 'smoke', perCall: 2, gapMs: 5000, dryRun: false,
            request: {
                terminals: ['readEcho'], combinations: ['S-1', 'S-2'],
                pins: { echo: { golden: 'echo' }, readEcho: { named: 'readEcho', name: 'loud' } }, variants: { echo: '7c' },
            },
        })
        expect(parseGraphArgs(['smoke', 'base', '--terminals', 'readEcho', '--combinations', 'S-2', '--dry-run'], studies)).toMatchObject({ request: { combinations: ['S-2'] }, dryRun: true })
    })

    it('say everything that is wrong at once', () => {
        expect(parseGraphArgs(['nope', '--terminals'], studies)).toEqual({ problems: [
            'the study must be one of: smoke, triage',
            'an arm is required',
            '--terminals is required',
            '--template is required: the study runs none',
        ] })
        expect(parseGraphArgs(['smoke', 'base', '--terminals', 'readEcho', '--pins', 'echo=gold', '--per-call', '0', '--probe', 'p.json'], studies)).toEqual({ problems: [
            '--pins: echo=gold must be echo=golden or echo=named:<name>',
            '--per-call must be a positive whole number',
            '--probe records nothing, so it needs --out for the responses',
        ] })
    })
})

describe('the lambda send', () => {
    it('gives the function\'s answer, and throws on a FunctionError', async () => {
        const answer = { statusCode: 200, body: '{}' }
        const sent: InvokeCommand[] = []
        const send = lambdaSend(async (command) => { sent.push(command); return { Payload: new TextEncoder().encode(JSON.stringify(answer)) } }, 'fn')
        await expect(send({ type: 'GraphRun', template: 'smoke', request: { terminals: [], combinations: [] }, roots: {} })).resolves.toEqual(answer)
        expect(sent[0].input.FunctionName).toBe('fn')
        const failing = lambdaSend(async () => ({ FunctionError: 'Unhandled', Payload: new TextEncoder().encode('{"errorMessage":"Task timed out"}') }), 'fn')
        await expect(failing({ type: 'GraphRun', template: 'smoke', request: { terminals: [], combinations: [] }, roots: {} })).rejects.toThrow('Unhandled: {"errorMessage":"Task timed out"}')
    })
})

describe('the graph CLIs\' own arguments', () => {
    it('keep every flag and switch for the CLI that reads them, and may leave the terminals out', () => {
        expect(parseGraphArgs(['smoke', 'base', '--node', 'readEcho', '--label', 'draft 1', '--no-write'], studies, { terminalsOptional: true })).toMatchObject({
            request: { terminals: [] }, flags: { '--node': 'readEcho', '--label': 'draft 1' }, switches: ['--no-write'],
        })
    })

    it('split a command line\'s leading words from its flags', () => {
        expect(leadingWords(['smoke', 'base', 'compare', 'm1', 'm2', '--label', 'x'])).toEqual({ words: ['smoke', 'base', 'compare', 'm1', 'm2'], rest: ['--label', 'x'] })
        expect(leadingWords(['smoke', 'base', 'ledger'])).toEqual({ words: ['smoke', 'base', 'ledger'], rest: [] })
    })
})
