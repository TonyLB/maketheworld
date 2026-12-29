//
// The `GraphRun` calibration event (calibration AGENT.md, "Graph run"): a registered graph template run in the lambda, the production
// executor, under the calibration setting. The local side (calibration/graphHarness/runGraph.ts) finds the slots, sends the
// recorded prompt entries as candidates, and records what returns; this handler checks the payload, runs, and answers. Every refusal
// happens before the first call.
//
import { readFileSync } from 'fs'
import {
    bedrockConverse, bedrockConverseTools, codeVersionOf, runTemplate, shortHash,
    type Candidate, type Converse, type ConverseTools, type NodeConfigurations, type NodeId, type Role, type RunRequest, type SlotOutcome, type Template,
} from '../../llm/graph'
import { calibrationJsonResponse, type CalibrationRouteResponse } from '../calibrationResponse'
import { graphTemplates } from './templates'

/** Combinations one call may carry: the local side splits a run by combination to stay inside the Lambda's 120 s and 6 MB. */
export const GRAPH_RUN_COMBINATION_CAP = 12

/** Model calls one call may make; past it a slot is refused. A list makes the count unknowable before the run, so this is a backstop on spend. */
export const GRAPH_RUN_CALL_CAP = 96

/** A combination's root, as the payload carries it: the corpus element's id and version, and its content. */
export type GraphRunRoot = { element: string; version: string; content: unknown }

/** A pinned output, as the payload carries it: the golden's or named input's output, and a golden's version. */
export type GraphRunPinned = { output: unknown; version?: number }

export type GraphRunPayload = {
    type: 'GraphRun'
    template: string
    request: RunRequest
    /** Each combination's roots, by role. */
    roots: Record<string, Record<Role, GraphRunRoot>>
    /** Each combination's pinned outputs, by node. */
    pinned?: Record<string, Record<NodeId, GraphRunPinned>>
    /** Recorded prompt outputs, by slot id. */
    candidates?: Record<string, Candidate>
    /** The arm's configurations (its `config/`), or a probe's overrides. */
    configurations?: Record<NodeId, NodeConfigurations>
    dryRun?: boolean
    /** A sample's cold-start marker (`RunOptions.cacheMarker`; DF-3): sent by the harness with a sample only. */
    cacheMarker?: string
}

/** A slot's outcome as returned: a reused output is left out, since the local side already holds it. */
export type GraphRunOutcome = SlotOutcome

export type GraphRunResponse = {
    template: string
    /** The deployed bundle's stamp (the sensor for a missed version bump). */
    build: string
    /** The deployed code versions, by code node: the local side compares them with its working tree's. */
    codeVersions: Record<NodeId, number>
    /** The pins the pairing check reported. */
    unpaired: string[]
    dryRun: boolean
    /** Model calls made, a tool loop's rounds included. */
    calls: number
    outcomes: Record<string, GraphRunOutcome[]>
}

export type GraphRunDeps = { converse?: Converse; converseTools?: ConverseTools; templates?: Readonly<Record<string, Template>>; build?: string }

let stamp: string | undefined

/** The running bundle's hash, read once per cold start: it changes exactly when the deployed code does, with no build step to stamp it. */
export const buildStamp = (): string => {
    stamp ??= shortHash(readFileSync(__filename, 'utf8'))
    return stamp
}

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value)

const isStrings = (value: unknown): value is string[] => Array.isArray(value) && value.every((entry) => typeof entry === 'string')

const isStringRecord = (value: unknown): value is Record<string, string> => isRecord(value) && Object.values(value).every((entry) => typeof entry === 'string')

const isPin = (value: unknown): boolean => isRecord(value) && (
    (Object.keys(value).length === 1 && typeof value.golden === 'string')
    || (Object.keys(value).length === 2 && typeof value.named === 'string' && typeof value.name === 'string')
)

/** The payload's problems, before anything runs. */
const payloadProblems = (event: Record<string, unknown>, templates: Readonly<Record<string, Template>>): string[] => {
    const { template, request, roots, pinned, candidates, configurations, dryRun, cacheMarker } = event
    const problems: string[] = []
    if (typeof template !== 'string' || !(template in templates)) {
        problems.push(`template must be one of: ${Object.keys(templates).join(', ')}`)
    }
    if (!isRecord(request) || !isStrings(request.terminals) || !isStrings(request.combinations)) {
        problems.push('request must be { terminals: string[], combinations: string[], pins?, variants? }')
    } else {
        if (request.pins !== undefined && !(isRecord(request.pins) && Object.values(request.pins).every(isPin))) {
            problems.push('request.pins must map a node to { golden } or { named, name }')
        }
        if (request.variants !== undefined && !isStringRecord(request.variants)) {
            problems.push('request.variants must map a node to a variant name')
        }
        if (request.combinations.length > GRAPH_RUN_COMBINATION_CAP) {
            problems.push(`at most ${GRAPH_RUN_COMBINATION_CAP} combinations a call (GRAPH_RUN_COMBINATION_CAP); split the run`)
        }
    }
    const isRoot = (value: unknown) => isRecord(value) && typeof value.element === 'string' && typeof value.version === 'string' && 'content' in value
    if (!isRecord(roots) || !Object.values(roots).every((byRole) => isRecord(byRole) && Object.values(byRole).every(isRoot))) {
        problems.push('roots must map each combination to its roles, each { element, version, content }')
    }
    const isPinned = (value: unknown) => isRecord(value) && 'output' in value && (value.version === undefined || typeof value.version === 'number')
    if (pinned !== undefined && !(isRecord(pinned) && Object.values(pinned).every((byNode) => isRecord(byNode) && Object.values(byNode).every(isPinned)))) {
        problems.push('pinned must map each combination to its nodes, each { output, version? }')
    }
    if (candidates !== undefined && !(isRecord(candidates) && Object.values(candidates).every((candidate) => isRecord(candidate) && typeof candidate.observedAt === 'string' && 'output' in candidate))) {
        problems.push('candidates must map a slot id to { observedAt, output }')
    }
    if (configurations !== undefined && !(isRecord(configurations) && Object.values(configurations).every((each) => isRecord(each) && (each.variants === undefined || isRecord(each.variants))))) {
        problems.push('configurations must map a node to { base?, variants? }')
    }
    if (dryRun !== undefined && typeof dryRun !== 'boolean') {
        problems.push('dryRun must be a boolean')
    }
    if (cacheMarker !== undefined && (typeof cacheMarker !== 'string' || cacheMarker === '')) {
        problems.push('cacheMarker must be a non-empty string')
    }
    return problems
}

/** Each output reused from a candidate left out of the response: the local side holds it already. */
const lean = (outcome: SlotOutcome): GraphRunOutcome => {
    if (outcome.status === 'done' && outcome.origin === 'reused') {
        const { output: _held, ...rest } = outcome
        return rest as GraphRunOutcome
    }
    return outcome
}

export const handleGraphRun = async (event: Record<string, unknown>, deps: GraphRunDeps = {}): Promise<CalibrationRouteResponse> => {
    const templates = deps.templates ?? graphTemplates
    const problems = payloadProblems(event, templates)
    if (problems.length > 0) {
        return calibrationJsonResponse(400, { error: 'GraphRun refused', problems })
    }
    const payload = event as unknown as GraphRunPayload
    const template = templates[payload.template]
    let calls = 0
    const converse = deps.converse ?? bedrockConverse
    const counted: Converse = async (call) => {
        calls += 1
        return converse(call)
    }
    const converseTools = deps.converseTools ?? bedrockConverseTools
    const countedTools: ConverseTools = async (call) => {
        calls += 1
        return converseTools(call)
    }
    const byCombination = <T>(read: (value: { [role: string]: GraphRunRoot }) => T) =>
        Object.fromEntries(Object.entries(payload.roots).map(([combination, byRole]) => [combination, read(byRole)]))
    const pinnedOf = <T>(read: (value: GraphRunPinned) => T | undefined) => Object.fromEntries(Object.entries(payload.pinned ?? {}).map(([combination, byNode]) =>
        [combination, Object.fromEntries(Object.entries(byNode).flatMap(([node, value]) => {
            const found = read(value)
            return found === undefined ? [] : [[node, found]]
        }))]))
    const result = await runTemplate(template, payload.request, {
        combinations: byCombination((byRole) => Object.fromEntries(Object.entries(byRole).map(([role, { content }]) => [role, content]))),
        elements: byCombination((byRole) => Object.fromEntries(Object.entries(byRole).map(([role, { element, version }]) => [role, { element, version }]))),
        pinned: pinnedOf(({ output }) => output),
        pinVersions: pinnedOf(({ version }) => version),
        ...(payload.candidates === undefined ? {} : { candidates: payload.candidates }),
        ...(payload.configurations === undefined ? {} : { configurations: payload.configurations }),
        dryRun: payload.dryRun ?? false,
        ...(payload.cacheMarker === undefined ? {} : { cacheMarker: payload.cacheMarker }),
        calibration: true,
        maxCalls: GRAPH_RUN_CALL_CAP,
        converse: counted,
        converseTools: countedTools,
    })
    if ('refusals' in result) {
        return calibrationJsonResponse(400, { error: 'GraphRun refused', problems: result.refusals })
    }
    const response: GraphRunResponse = {
        template: payload.template,
        build: deps.build ?? buildStamp(),
        codeVersions: Object.fromEntries(Object.keys(template.nodes).flatMap((node) => {
            const version = codeVersionOf(template, node)
            return version === undefined ? [] : [[node, version]]
        })),
        unpaired: result.unpaired.map(({ problem }) => problem),
        dryRun: payload.dryRun ?? false,
        calls,
        outcomes: Object.fromEntries(Object.entries(result.outcomes).map(([combination, outcomes]) => [combination, outcomes.map(lean)])),
    }
    return calibrationJsonResponse(200, response as unknown as Record<string, unknown>)
}
