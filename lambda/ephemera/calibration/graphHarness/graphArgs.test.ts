import type { InvokeCommand } from '@aws-sdk/client-lambda'
import { lambdaSend, leadingWords, parseArmCommand, parseGraphArgs } from './graphArgs'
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
        expect(parseGraphArgs(['smoke', 'base', '--terminals', 'readEcho', '--combinations', 'S-2', '--dry-run'], studies)).toMatchObject({ request: { combinations: ['S-2'] }, dryRun: true, fresh: false })
    })

    it('read --fresh only on a probe, which then sends no candidates', () => {
        expect(parseGraphArgs(['smoke', 'base', '--terminals', 'readEcho', '--probe', 'p.json', '--out', 'o.json', '--fresh'], studies)).toMatchObject({ probePath: 'p.json', outPath: 'o.json', fresh: true })
        expect(parseGraphArgs(['smoke', 'base', '--terminals', 'readEcho', '--fresh'], studies)).toEqual({ problems: [
            '--fresh is for a probe: a run that records replaces its entries with a refresh, which the CLI does not offer',
        ] })
    })

    it('say everything that is wrong at once', () => {
        expect(parseGraphArgs(['nope', '--terminals'], studies)).toEqual({ problems: [
            'the study must be one of: smoke, triage, oracle, toolLoopSmoke, tryToPersist, durability',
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

describe('graph-arm\'s arguments', () => {
    it('read a draft, a merge and a prune; a merge and a prune write unless --no-write', () => {
        expect(parseArmCommand(['triage', 'fm3h', 'draft', 'match', 'Fm3i', '--variant', 'i'], studies)).toMatchObject({ action: 'draft', studyId: 'triage', arm: 'fm3h', node: 'match', draft: 'Fm3i', variant: 'i' })
        expect(parseArmCommand(['triage', 'fm3h', 'draft', 'match', 'Fm3i'], studies)).not.toHaveProperty('variant')
        expect(parseArmCommand(['triage', 'fm3h', 'merge', 'match', 'i', '--template', 'triageFm3h', '--keep', 'j,k', '--force'], studies)).toMatchObject({
            action: 'merge', node: 'match', variant: 'i', keep: ['j', 'k'], write: true, force: true, args: { arm: 'fm3h', template: 'triageFm3h' },
        })
        expect(parseArmCommand(['smoke', 'base', 'prune', '--no-write'], studies)).toMatchObject({ action: 'prune', write: false, force: false, args: { template: 'smoke', dryRun: false } })
        expect(parseArmCommand(['smoke', 'base', 'prune', '--dry-run', '--terminals', 'readEcho'], studies)).toMatchObject({ action: 'prune', args: { dryRun: true, request: { terminals: ['readEcho'] } } })
    })

    it('say what is wrong', () => {
        expect(parseArmCommand(['smoke', 'base'], studies)).toEqual({ problems: ['an action is required: draft, merge or prune'] })
        expect(parseArmCommand(['nope', 'base', 'draft', 'echo', '--variant'], studies)).toEqual({ problems: [
            'the study must be one of: smoke, triage, oracle, toolLoopSmoke, tryToPersist, durability', 'draft needs a node and a draft', '--variant needs a name',
        ] })
        expect(parseArmCommand(['smoke', 'base', 'draft', 'echo', 'D1', '--keep', 'x'], studies)).toEqual({ problems: ['unexpected argument --keep', 'unexpected argument x'] })
        expect(parseArmCommand(['triage', 'fm3h', 'merge', 'match'], studies)).toEqual({ problems: [
            '--template is required: the study runs triageFm3h, triageGs3B, triageGrounding', 'merge needs a node and a variant',
        ] })
        expect(parseArmCommand(['smoke', 'base', 'prune', '--dry-run'], studies)).toEqual({ problems: ['--terminals is required'] })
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

    it('take --scratch as a switch, for a sample\'s outputs', () => {
        expect(parseGraphArgs(['smoke', 'base', '--terminals', 'echo,readEcho', '--sample', '3', '--extent', 'node', '--scratch'], studies)).toMatchObject({
            flags: { '--sample': '3', '--extent': 'node' }, switches: ['--scratch'],
        })
    })

    it('split a command line\'s leading words from its flags', () => {
        expect(leadingWords(['smoke', 'base', 'compare', 'm1', 'm2', '--label', 'x'])).toEqual({ words: ['smoke', 'base', 'compare', 'm1', 'm2'], rest: ['--label', 'x'] })
        expect(leadingWords(['smoke', 'base', 'ledger'])).toEqual({ words: ['smoke', 'base', 'ledger'], rest: [] })
    })
})
