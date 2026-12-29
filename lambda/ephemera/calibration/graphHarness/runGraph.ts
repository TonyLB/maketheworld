//
// The local side of a graph run (calibration/graphHarness/AGENT.md, "Running"): find the run's slots (`slotsFor`), send the
// recorded prompt entries as candidates, split the run by combination, invoke the lambda's `GraphRun` for each batch, and record what
// returns into the arm's working set, batch by batch, so a failure loses only its own batch and a rerun resumes from what was recorded.
// The invoke is passed in (`send`), so tests need no AWS.
//
import {
    canonicalJson, codeVersionOf, slotId, slotsFor,
    type NodeConfigurations, type NodeId, type PlannedSlot, type RunRequest, type Template,
} from '../../llm/graph'
import type { GraphRunPayload, GraphRunResponse, GraphRunRoot, GraphRunPinned } from '../graphRun/handleGraphRun'
import { graphTemplates } from '../graphRun/templates'
import { slotsContext } from './context'
import type { Corpus, Entry } from './records'
import { pinRecord, recordStore } from './store'

/** A study: where its records are, its corpus, and the templates its arms run (calibration/graphHarness/studies.ts). */
export type StudyRecordsRoot = { root: string; corpus: Corpus }

/** One invocation: the payload sent, and the function's answer (`{ statusCode, body }`, as `routeCalibrationEvent` gives it). */
export type GraphRunSend = (payload: GraphRunPayload) => Promise<{ statusCode: number; body: string }>

/** A dry run's finding for a prompt slot: fresh (its entry would be reused), stale (it would need a call), or blocked by a stale slot above it. */
export type PromptStanding = 'fresh' | 'stale' | 'blocked'

export type RunGraphArgs = {
    study: StudyRecordsRoot
    arm: string
    template: string
    request: RunRequest
    send: GraphRunSend
    /** Combinations per invocation; 4 by default. */
    perCall?: number
    /**
     * The wait between invocations, in ms; none by default. Micro's request rate (4000 a minute) is far above a batch's calls, and it has
     * no token-a-minute quota, so a wait is only for the day throttling shows up.
     */
    gapMs?: number
    sleep?: (ms: number) => Promise<void>
    /** A probe run: these configurations override the arm's, and nothing is recorded. */
    probe?: Readonly<Record<NodeId, NodeConfigurations>>
    /** Render and compare, with model calls off; nothing is recorded. */
    dryRun?: boolean
    /**
     * A sample: nothing is recorded, and the terminals are called afresh. `node` sends every other prompt slot's entry as a
     * candidate, so only the terminals vary; `chain` sends none, so the whole chain runs live.
     */
    sample?: 'node' | 'chain'
    /**
     * A sample's cold-start marker (the durabilityFanOut plan's DF-3; `RunOptions.cacheMarker`): sent in the payload, so each combination's
     * segmented calls write their prompt cache afresh. Refused without `sample`, since a recorded reply would carry a call its render doesn't show.
     */
    cacheMarker?: string
    /**
     * A refresh ("rerun and replace"): no candidates are sent, so every prompt slot is called afresh and its entry replaced, as a
     * repeat would not be. Recorded, as a run is; with `probe`, nothing is recorded, and the responses carry every call's trace (the
     * CLI's `--probe … --fresh`).
     */
    refresh?: boolean
    templates?: Readonly<Record<string, Template>>
}

export type BatchReport = {
    combinations: string[]
    status: 'ok' | 'failed'
    problems?: string[]
    calls?: number
    /** Slots counted by what became of them: `new` and `code` are recorded, `reused` left as recorded. */
    counts?: Record<string, number>
}

export type RunGraphReport =
    | { refusals: string[] }
    | {
        unpaired: string[]
        batches: BatchReport[]
        warnings: string[]
        responses: GraphRunResponse[]
        /** A dry run's finding for each prompt slot it planned, by slot id. */
        promptStanding: Map<string, PromptStanding>
    }

const chunks = <T>(items: readonly T[], size: number): T[][] =>
    Array.from({ length: Math.ceil(items.length / size) }, (_, index) => items.slice(index * size, index * size + size))

/**
 * What an outcome consumed, its upstream entries named by the observation times the working set keeps: where an upstream code entry was
 * recomputed unchanged, the run reported its new time, and the entry in the slot (the same output, the same contract) is the old one. A
 * translation of which of two identical entries is named, never of what was read.
 */
const keptConsumed = (consumed: Entry['consumed'], kept: ReadonlyMap<string, string>): Entry['consumed'] =>
    Object.fromEntries(Object.entries(consumed).map(([port, ref]) => {
        const observedAt = 'entry' in ref ? kept.get(slotId(ref.entry)) : undefined
        return [port, observedAt === undefined ? ref : { ...ref, observedAt }]
    }))

/**
 * Whether a recomputed code entry is the one already in its slot: the same output (or refusal), code version, configuration, and the same
 * things consumed. If so the run observed nothing new, and the recorded entry stays, with its observation time, so measurements and keeps
 * that name it still resolve. The build is left out: a new deploy that gives the same output is the same observation.
 */
const sameObservation = (recorded: Entry, recomputed: Entry): boolean =>
    canonicalJson([recorded.output, recorded.codeVersion ?? null, recorded.configuration, recorded.consumed])
        === canonicalJson([recomputed.output, recomputed.codeVersion ?? null, recomputed.configuration, recomputed.consumed])

/** An outcome as an entry for the working set, where it is one to record: a new call's or a code node's, done or refused. */
const entryOf = (outcome: GraphRunResponse['outcomes'][string][number], slot: PlannedSlot, build: string, kept: ReadonlyMap<string, string>): Entry | undefined => {
    if (outcome.status !== 'done' && outcome.status !== 'refused') {
        return undefined
    }
    if (outcome.origin === 'reused') {
        return undefined
    }
    return {
        key: outcome.key,
        shapeRecord: slot.record,
        observedAt: outcome.observedAt,
        kind: slot.kind,
        list: slot.list,
        output: outcome.status === 'done' ? { value: outcome.output } : { problems: outcome.problems },
        consumed: keptConsumed(outcome.consumed, kept),
        build,
        configuration: { ...(outcome.key.variant === undefined ? {} : { variant: outcome.key.variant }), hash: outcome.configHash },
        ...(outcome.codeVersion === undefined ? {} : { codeVersion: outcome.codeVersion }),
        ...(outcome.cost === undefined ? {} : { cost: outcome.cost }),
    }
}

/** A run to the request's terminals, from the arm's records, in batches; recorded unless it is a probe run, a dry run or a sample. */
export const runGraph = async (args: RunGraphArgs): Promise<RunGraphReport> => {
    if (args.cacheMarker !== undefined && args.sample === undefined) {
        return { refusals: ['a cache marker is sent only with a sample: a recorded reply would carry a call its render does not show'] }
    }
    const templates = args.templates ?? graphTemplates
    const template = templates[args.template]
    if (template === undefined) {
        return { refusals: [`template ${args.template} is not registered; one of: ${Object.keys(templates).join(', ')}`] }
    }
    const store = recordStore(args.study.root)
    const pins = store.pinIndex()
    const configurations = { ...store.readArmConfig(args.arm), ...(args.probe ?? {}) }
    const planned = slotsFor(template, args.request, slotsContext({ corpus: args.study.corpus, pins, config: configurations }))
    if ('refusals' in planned) {
        return planned
    }
    const record = args.probe === undefined && !args.dryRun && args.sample === undefined
    const offered = (slot: PlannedSlot): boolean =>
        slot.kind === 'prompt' && !args.refresh && args.sample !== 'chain' && !(args.sample === 'node' && args.request.terminals.includes(slot.key.node))
    const slots = new Map(planned.slots.map((slot) => [slotId(slot.key), slot]))
    const workingSet = store.workingSet(args.arm)
    const localVersions = Object.fromEntries(Object.keys(template.nodes).flatMap((node) => {
        const version = codeVersionOf(template, node)
        return version === undefined ? [] : [[node, version]]
    }))
    const sleep = args.sleep ?? ((ms: number) => new Promise<void>((resolve) => { setTimeout(resolve, ms) }))
    const warnings = new Set<string>()
    const batches: BatchReport[] = []
    const responses: GraphRunResponse[] = []
    const promptStanding = new Map<string, PromptStanding>()
    const groups = chunks(args.request.combinations, args.perCall ?? 4)
    for (const [index, combinations] of groups.entries()) {
        const gapMs = args.gapMs ?? 0
        if (index > 0 && gapMs > 0) {
            await sleep(gapMs)
        }
        const inBatch = planned.slots.filter(({ key }) => combinations.includes(key.combination))
        const payload: GraphRunPayload = {
            type: 'GraphRun',
            template: args.template,
            request: { ...args.request, combinations },
            roots: Object.fromEntries(combinations.map((combination) => [combination, Object.fromEntries(
                Object.entries(args.study.corpus.combinations[combination].roles).map(([role, element]): [string, GraphRunRoot] => {
                    const found = args.study.corpus.elements[element]
                    return [role, { element, version: found.version, content: found.content }]
                }),
            )])),
            pinned: Object.fromEntries(combinations.map((combination) => [combination, Object.fromEntries(
                Object.entries(args.request.pins ?? {}).flatMap(([node, pin]): [string, GraphRunPinned][] => {
                    const found = pinRecord(pins, combination, pin)
                    return found === undefined ? [] : [[node, { output: found.output, ...('version' in found ? { version: found.version } : {}) }]]
                }),
            )])),
            candidates: Object.fromEntries(inBatch.flatMap((slot) => {
                const entry = offered(slot) ? workingSet.get(slotId(slot.key)) : undefined
                return entry === undefined || !('value' in entry.output) ? [] : [[slotId(slot.key), { observedAt: entry.observedAt, output: entry.output.value }]]
            })),
            configurations,
            ...(args.dryRun ? { dryRun: true } : {}),
            ...(args.cacheMarker === undefined ? {} : { cacheMarker: args.cacheMarker }),
        }
        let response: GraphRunResponse
        try {
            const answer = await args.send(payload)
            const parsed = JSON.parse(answer.body) as GraphRunResponse & { problems?: string[]; error?: string }
            if (answer.statusCode !== 200) {
                batches.push({ combinations, status: 'failed', problems: parsed.problems ?? [parsed.error ?? `status ${answer.statusCode}`] })
                continue
            }
            response = parsed
        } catch (error) {
            batches.push({ combinations, status: 'failed', problems: [error instanceof Error ? error.message : String(error)] })
            continue
        }
        responses.push(response)
        const deployed = response.codeVersions
        const differ = [...new Set([...Object.keys(deployed), ...Object.keys(localVersions)])]
            .filter((node) => deployed[node] !== localVersions[node])
            .map((node) => `${node} v${deployed[node] ?? 'none'} deployed, v${localVersions[node] ?? 'none'} here`)
        if (differ.length > 0) {
            warnings.add(`the deployed code versions differ from the working tree's (${differ.join('; ')}): deploy before trusting freshness`)
        }
        const counts: Record<string, number> = {}
        const count = (label: string) => { counts[label] = (counts[label] ?? 0) + 1 }
        // A code entry this run recomputed unchanged keeps the entry already in its slot, and its observation time: by slot id, the time
        // kept. Outcomes come in plan order, each after what it reads, so a node's upstream is settled before the node is.
        const kept = new Map<string, string>()
        Object.values(response.outcomes).flat().forEach((outcome) => {
            const label = outcome.status === 'done' || outcome.status === 'refused' ? `${outcome.status} ${outcome.origin}` : outcome.status
            const slot = slots.get(slotId(outcome.key))
            if (slot === undefined) {
                count(label)
                return
            }
            if (slot.kind === 'prompt') {
                promptStanding.set(slotId(slot.key), outcome.status === 'stale' ? 'stale' : outcome.status === 'blocked' ? 'blocked' : 'fresh')
            }
            const entry = record ? entryOf(outcome, slot, response.build, kept) : undefined
            if (entry === undefined) {
                count(label)
                return
            }
            const recorded = workingSet.get(slotId(slot.key))
            if (entry.kind === 'code' && recorded !== undefined && sameObservation(recorded, entry)) {
                kept.set(slotId(slot.key), recorded.observedAt)
                count(`${label} unchanged`)
                return
            }
            count(label)
            store.writeEntry(args.arm, entry)
        })
        if (record) {
            const mark = store.readBuildMark(args.arm)
            if (mark !== undefined && mark.build !== response.build && canonicalJson(mark.codeVersions) === canonicalJson(deployed)) {
                warnings.add(`the deployed build changed (${mark.build} to ${response.build}) and no code version did: if a code node's output could differ, bump its version`)
            }
            store.writeBuildMark(args.arm, { build: response.build, codeVersions: deployed })
        }
        batches.push({ combinations, status: 'ok', calls: response.calls, counts })
    }
    return { unpaired: planned.unpaired.map(({ problem }) => problem), batches, warnings: [...warnings], responses, promptStanding }
}
