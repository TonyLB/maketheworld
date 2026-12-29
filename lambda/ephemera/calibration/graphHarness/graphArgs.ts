//
// The graph harness CLIs' shared parts (calibration/graphHarness/AGENT.md, "The CLIs"): reading the arguments into a run request over a
// study, and the invoke of EphemeraCalibrationFunction that `runGraph` is given as its `send`.
//
import { InvokeCommand, type InvokeCommandOutput } from '@aws-sdk/client-lambda'
import type { Pin, RunRequest } from '../../llm/graph'
import type { GraphRunSend } from './runGraph'
import type { Study } from './studies'

export const GRAPH_ARGS_USAGE = [
    '<study> <arm> --terminals <node,…> [--template <id>] [--combinations <id,…>] [--pins <node=golden|node=named:name,…>]',
    '[--variants <node=variant,…>] [--per-call <n>] [--gap <seconds>] [--probe <configurations.json> [--fresh]] [--dry-run] [--out <file.json>]',
].join(' ')

export type GraphArgs = {
    studyId: string
    study: Study
    arm: string
    template: string
    request: RunRequest
    perCall?: number
    gapMs?: number
    probePath?: string
    /** A probe that sends no candidates (`--fresh`), so every prompt slot is called afresh and its trace returned; only with `--probe`. */
    fresh: boolean
    dryRun: boolean
    outPath?: string
    /** Every `--flag value` given, for a CLI's own flags (`--label`, `--sample`, `--node`, …). */
    flags: Readonly<Record<string, string>>
    /** Every switch given (`--dry-run`, `--fresh`, `--no-write`, `--force`). */
    switches: readonly string[]
}

const SWITCHES = new Set(['--dry-run', '--fresh', '--no-write', '--force', '--scratch', '--cold'])

/** A command line's leading words, before its first flag: a CLI's own positional arguments after the study and arm (a view, its ids). */
export const leadingWords = (argv: readonly string[]): { words: string[]; rest: string[] } => {
    const first = argv.findIndex((arg) => arg.startsWith('--'))
    return first === -1 ? { words: [...argv], rest: [] } : { words: argv.slice(0, first), rest: argv.slice(first) }
}

const list = (value: string | undefined): string[] => (value === undefined ? [] : value.split(',').map((item) => item.trim()).filter((item) => item.length > 0))

const pinOf = (node: string, value: string): Pin | string => {
    if (value === 'golden') {
        return { golden: node }
    }
    const named = /^named:(.+)$/.exec(value)
    return named === null ? `--pins: ${node}=${value} must be ${node}=golden or ${node}=named:<name>` : { named: node, name: named[1] }
}

/** The arguments as a run over a study, or what is wrong with them. `terminalsOptional` for a CLI that names its node otherwise (`--node`). */
export const parseGraphArgs = (
    argv: readonly string[], studies: Readonly<Record<string, Study>>, { terminalsOptional = false }: { terminalsOptional?: boolean } = {},
): GraphArgs | { problems: string[] } => {
    const [studyId, arm, ...rest] = argv
    const flags = new Map<string, string>()
    const switches = new Set<string>()
    const problems: string[] = []
    for (let index = 0; index < rest.length; index += 1) {
        const flag = rest[index]
        if (SWITCHES.has(flag)) {
            switches.add(flag)
        } else if (flag.startsWith('--') && index + 1 < rest.length) {
            flags.set(flag, rest[index + 1])
            index += 1
        } else {
            problems.push(`unexpected argument ${flag}`)
        }
    }
    const study = studyId === undefined ? undefined : studies[studyId]
    if (study === undefined) {
        problems.push(`the study must be one of: ${Object.keys(studies).join(', ')}`)
    }
    if (arm === undefined || arm.startsWith('--')) {
        problems.push('an arm is required')
    }
    const terminals = list(flags.get('--terminals'))
    if (terminals.length === 0 && !terminalsOptional) {
        problems.push('--terminals is required')
    }
    const template = flags.get('--template') ?? (study?.templates.length === 1 ? study.templates[0] : undefined)
    if (template === undefined) {
        problems.push(`--template is required: the study runs ${study?.templates.join(', ') ?? 'none'}`)
    }
    const pins = Object.fromEntries(list(flags.get('--pins')).map((item) => {
        const [node, value = ''] = item.split('=')
        return [node, pinOf(node, value)] as const
    }))
    Object.values(pins).forEach((pin) => { if (typeof pin === 'string') { problems.push(pin) } })
    const variants = Object.fromEntries(list(flags.get('--variants')).map((item) => item.split('=') as [string, string]))
    const number = (flag: string) => (flags.has(flag) ? Number(flags.get(flag)) : undefined)
    const perCall = number('--per-call')
    const gap = number('--gap')
    if (perCall !== undefined && !(Number.isInteger(perCall) && perCall > 0)) {
        problems.push('--per-call must be a positive whole number')
    }
    if (gap !== undefined && !(gap >= 0)) {
        problems.push('--gap must be a number of seconds')
    }
    if (flags.has('--probe') && !flags.has('--out')) {
        problems.push('--probe records nothing, so it needs --out for the responses')
    }
    if (switches.has('--fresh') && !flags.has('--probe')) {
        problems.push('--fresh is for a probe: a run that records replaces its entries with a refresh, which the CLI does not offer')
    }
    if (problems.length > 0 || study === undefined || template === undefined) {
        return { problems }
    }
    const combinations = list(flags.get('--combinations'))
    return {
        studyId: studyId as string,
        study,
        arm: arm as string,
        template,
        request: {
            terminals,
            combinations: combinations.length > 0 ? combinations : Object.keys(study.corpus.combinations),
            ...(Object.keys(pins).length === 0 ? {} : { pins: pins as Record<string, Pin> }),
            ...(Object.keys(variants).length === 0 ? {} : { variants }),
        },
        ...(perCall === undefined ? {} : { perCall }),
        ...(gap === undefined ? {} : { gapMs: gap * 1000 }),
        ...(flags.has('--probe') ? { probePath: flags.get('--probe') } : {}),
        fresh: switches.has('--fresh'),
        dryRun: switches.has('--dry-run'),
        ...(flags.has('--out') ? { outPath: flags.get('--out') } : {}),
        flags: Object.fromEntries(flags),
        switches: [...switches],
    }
}

/** `runGraph`'s `send` over EphemeraCalibrationFunction: the function's `{ statusCode, body }`, or a throw on a FunctionError (a timeout, say). */
export const lambdaSend = (
    send: (command: InvokeCommand) => Promise<Pick<InvokeCommandOutput, 'FunctionError' | 'Payload'>>, functionName: string,
): GraphRunSend => async (payload) => {
    const response = await send(new InvokeCommand({ FunctionName: functionName, Payload: new TextEncoder().encode(JSON.stringify(payload)) }))
    const text = new TextDecoder().decode(response.Payload ?? new Uint8Array())
    if (response.FunctionError) {
        throw new Error(`${response.FunctionError}: ${text}`)
    }
    return JSON.parse(text) as { statusCode: number; body: string }
}

export const GRAPH_ARM_USAGE = [
    'usage: npm run calibration -- graph-arm <study> <arm> draft <node> <draft> [--variant <name>]',
    '       npm run calibration -- graph-arm <study> <arm> merge <node> <variant> [--template <id>] [--keep <variant,…>] [--no-write] [--force]',
    '       npm run calibration -- graph-arm <study> <arm> prune [--template <id>] [--no-write] [--force]',
    '       AWS_PROFILE=<profile> CALIBRATION_FUNCTION=<function name> npm run calibration -- graph-arm <study> <arm> prune --dry-run --terminals <node,…> [--template <id>] [--combinations …] [--pins …] [--variants …] [--no-write] [--force]',
].join('\n')

/** An edit to an arm (`graph-arm`): a draft into a node, a merge of a variant, or a prune. */
export type ArmCommand =
    | { action: 'draft'; studyId: string; study: Study; arm: string; node: string; draft: string; variant?: string }
    | { action: 'merge'; args: GraphArgs; node: string; variant: string; keep: string[]; write: boolean; force: boolean }
    | { action: 'prune'; args: GraphArgs; write: boolean; force: boolean }

/** `graph-arm`'s arguments, or what is wrong with them. A merge or a prune names the arm's template; a prune's `--dry-run` a request too. */
export const parseArmCommand = (argv: readonly string[], studies: Readonly<Record<string, Study>>): ArmCommand | { problems: string[] } => {
    const { words, rest } = leadingWords(argv)
    const [studyId, arm, action, ...positional] = words
    if (action === 'draft') {
        const [node, draft, ...extra] = positional
        const study = studyId === undefined ? undefined : studies[studyId]
        const variantAt = rest.indexOf('--variant')
        const variant = variantAt === -1 ? undefined : rest[variantAt + 1]
        const problems = [
            ...(study === undefined ? [`the study must be one of: ${Object.keys(studies).join(', ')}`] : []),
            ...(arm === undefined ? ['an arm is required'] : []),
            ...(node === undefined || draft === undefined ? ['draft needs a node and a draft'] : []),
            ...extra.map((word) => `unexpected argument ${word}`),
            ...rest.filter((_, index) => variantAt === -1 || (index !== variantAt && index !== variantAt + 1)).map((flag) => `unexpected argument ${flag}`),
            ...(variantAt !== -1 && (variant === undefined || variant.startsWith('--')) ? ['--variant needs a name'] : []),
        ]
        if (problems.length > 0 || study === undefined) {
            return { problems }
        }
        return { action, studyId: studyId as string, study, arm: arm as string, node: node as string, draft: draft as string, ...(variant === undefined ? {} : { variant }) }
    }
    if (action !== 'merge' && action !== 'prune') {
        return { problems: [action === undefined ? 'an action is required: draft, merge or prune' : `unknown action ${action}: draft, merge or prune`] }
    }
    const dryRun = rest.includes('--dry-run')
    const parsed = parseGraphArgs([studyId ?? '', arm ?? '--', ...rest], studies, { terminalsOptional: action === 'merge' || !dryRun })
    const extra = action === 'merge' ? positional.slice(2) : positional
    const problems = [
        ...('problems' in parsed ? parsed.problems : []),
        ...(action === 'merge' && positional.length < 2 ? ['merge needs a node and a variant'] : []),
        ...extra.map((word) => `unexpected argument ${word}`),
        ...(action === 'merge' && dryRun ? ['--dry-run is for a prune'] : []),
    ]
    if (problems.length > 0 || 'problems' in parsed) {
        return { problems }
    }
    const write = !parsed.switches.includes('--no-write')
    const force = parsed.switches.includes('--force')
    return action === 'merge'
        ? { action, args: parsed, node: positional[0], variant: positional[1], keep: list(parsed.flags['--keep']), write, force }
        : { action, args: parsed, write, force }
}
