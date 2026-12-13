//
// Freshness of code entries, and the coverage report (calibration/graphHarness/AGENT.md). Because expectations are sparse, coverage is a
// report, not an assumption: for a run request, which pins are provided and valid, stale by contract, never provided, or unpaired; and
// which planned slots have a fresh entry, a stale one, or none. A prompt entry's freshness is the render check, which runs in the lambda
// with the deployed code (GH-4, GH-6): given a dry run's findings (`runGraph` with `dryRun`) it is `fresh` or `staleByRender`, and
// without them `unchecked`.
//
import {
    codeVersionOf, configurationFor, readableShape, slotId, slotsFor,
    type Pin, type PlannedSlot, type RunRequest, type SlotKey, type SlotsContext, type Template,
} from '../../llm/graph'
import { slotsContext, type StudyRecords } from './context'
import type { ConsumedRef, Entry } from './records'
import type { PromptStanding } from './runGraph'
import { configHash, pinRecord } from './store'

export type CodeStanding = { status: 'fresh' | 'staleByContract' | 'staleByShape'; reasons: string[] }

/** What a code entry is checked against: the node's current code version and configuration, and whether each thing it consumed still holds. */
export type CodeCurrent = { codeVersion: number | undefined; configHash: string; holds: (ref: ConsumedRef) => boolean }

const consumedText = (ref: ConsumedRef): string => {
    if ('entry' in ref) {
        return `entry ${slotId(ref.entry)} observed ${ref.observedAt}`
    }
    if ('missing' in ref) {
        return `nothing from ${slotId(ref.missing)}`
    }
    if ('golden' in ref) {
        return `golden ${ref.golden} v${ref.version}`
    }
    if ('named' in ref) {
        return `named ${ref.named}:${ref.name}`
    }
    return `${ref.root} ${ref.element} v${ref.version}`
}

/**
 * A code entry's freshness, a lookup (GH-4): stale by contract where its code version (GH-9) or configuration differs from the current
 * one; stale by shape where something it consumed no longer holds (an upstream entry replaced, a golden at a new version, an element
 * edited). Fresh otherwise.
 */
export const codeEntryStanding = (entry: Entry, current: CodeCurrent): CodeStanding => {
    const contract = [
        ...(entry.codeVersion === current.codeVersion ? [] : [`code version ${entry.codeVersion ?? 'none'}, now ${current.codeVersion ?? 'none'}`]),
        ...(entry.configuration.hash === current.configHash ? [] : [`configuration ${entry.configuration.hash}, now ${current.configHash}`]),
    ]
    const shape = Object.entries(entry.consumed)
        .filter(([, ref]) => !current.holds(ref))
        .map(([port, ref]) => `${port}: ${consumedText(ref)} no longer holds`)
    const status = contract.length > 0 ? 'staleByContract' : shape.length > 0 ? 'staleByShape' : 'fresh'
    return { status, reasons: [...contract, ...shape] }
}

/**
 * Whether a thing an entry consumed still holds, in a combination: the upstream slot still holds the entry it read, an optional port's
 * empty slot is still empty, the golden is at the version it read, the named input is there, the element is at the version it read.
 */
export const consumedHolds = (records: Pick<StudyRecords, 'corpus' | 'pins'>, entries: ReadonlyMap<string, Entry>) => (combination: string) => (ref: ConsumedRef): boolean => {
    if ('entry' in ref) {
        return entries.get(slotId(ref.entry))?.observedAt === ref.observedAt
    }
    if ('missing' in ref) {
        // An optional port read nothing, its input blocked: it holds while that slot is still empty.
        return entries.get(slotId(ref.missing)) === undefined
    }
    if ('golden' in ref) {
        const golden = pinRecord(records.pins, combination, { golden: ref.golden })
        return golden !== undefined && 'version' in golden && golden.version === ref.version
    }
    if ('named' in ref) {
        return pinRecord(records.pins, combination, ref) !== undefined
    }
    return records.corpus.combinations[combination]?.roles[ref.root] === ref.element && records.corpus.elements[ref.element]?.version === ref.version
}

export type PinStatus = 'valid' | 'staleByContract' | 'neverProvided' | 'unpaired'
export type SlotStatus = 'noEntry' | 'fresh' | 'staleByContract' | 'staleByShape' | 'staleByRender' | 'unchecked'

export type PinStanding = { combination: string; node: string; pin: Pin; status: PinStatus; reasons: string[] }
export type SlotStanding = { key: SlotKey; readable: string; status: SlotStatus; reasons: string[] }

export type Coverage = {
    pins: PinStanding[]
    slots: SlotStanding[]
    counts: { pins: Record<PinStatus, number>; slots: Record<SlotStatus, number> }
}

const countOf = <S extends string>(statuses: readonly S[], of: readonly { status: S }[]): Record<S, number> =>
    Object.fromEntries(statuses.map((status) => [status, of.filter((item) => item.status === status).length])) as Record<S, number>

const label = ({ node, variant, combination }: SlotKey) => `${node}${variant === undefined ? '' : `@${variant}`} in ${combination}`

/**
 * The coverage of a run request over a study's records and an arm's working set (`recordStore(root).workingSet(arm)`). Pins a combination
 * lacks and pins that would not pair are reported, not refused; anything else `slotsFor` refuses (unknown names, a missing role, a cycle)
 * is returned as refusals.
 */
export const coverage = (
    template: Template, request: RunRequest, records: StudyRecords, entries: ReadonlyMap<string, Entry>,
    promptStanding?: ReadonlyMap<string, PromptStanding>,
): Coverage | { refusals: string[] } => {
    const context = slotsContext(records)
    // The walk with every pin taken as provided: a missing pin is reported below, not refused.
    const permissive: SlotsContext = { ...context, pin: (combination, pin) => context.pin(combination, pin) ?? {} }
    const planned = slotsFor(template, request, permissive)
    if ('refusals' in planned) {
        return planned
    }
    const { unpaired } = planned
    const pins = request.combinations.flatMap((combination) => Object.entries(request.pins ?? {}).map(([node, pin]): PinStanding => {
        const record = pinRecord(records.pins, combination, pin)
        if (record === undefined) {
            return { combination, node, pin, status: 'neverProvided', reasons: [] }
        }
        const current = codeVersionOf(template, node)
        if (record.contract !== undefined && current !== undefined && record.contract.codeVersion !== current) {
            return { combination, node, pin, status: 'staleByContract', reasons: [`written under code version ${record.contract.codeVersion}, now ${current}`] }
        }
        const problems = unpaired.filter((found) => found.combination === combination && found.node === node).map(({ problem }) => problem)
        return { combination, node, pin, status: problems.length > 0 ? 'unpaired' : 'valid', reasons: problems }
    }))
    const holds = consumedHolds(records, entries)
    const slots = planned.slots.map((slot: PlannedSlot): SlotStanding => {
        const readable = `${label(slot.key)}: ${readableShape(slot.shape)}`
        const entry = entries.get(slotId(slot.key))
        if (entry === undefined) {
            return { key: slot.key, readable, status: 'noEntry', reasons: [] }
        }
        if (slot.kind === 'prompt') {
            const found = promptStanding?.get(slotId(slot.key))
            if (found === 'fresh') {
                return { key: slot.key, readable, status: 'fresh', reasons: [] }
            }
            if (found === 'stale') {
                return { key: slot.key, readable, status: 'staleByRender', reasons: ['its render, model or temperature differs from what it was sent'] }
            }
            return { key: slot.key, readable, status: 'unchecked', reasons: found === 'blocked' ? ['a slot it reads is stale, so its render could not be checked'] : [] }
        }
        const standing = codeEntryStanding(entry, {
            codeVersion: codeVersionOf(template, slot.key.node),
            configHash: configHash(configurationFor(template, slot.key.node, slot.key.variant, records.config)),
            holds: holds(slot.key.combination),
        })
        return { key: slot.key, readable, ...standing }
    })
    return {
        pins,
        slots,
        counts: {
            pins: countOf<PinStatus>(['valid', 'staleByContract', 'neverProvided', 'unpaired'], pins),
            slots: countOf<SlotStatus>(['noEntry', 'fresh', 'staleByContract', 'staleByShape', 'staleByRender', 'unchecked'], slots),
        },
    }
}
