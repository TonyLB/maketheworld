//
// The archive, keeping and re-grading (calibration/graphHarness/AGENT.md, "The archive"; GH-8). Retention is by purpose: the working set
// is replaced run by run, and a deliberate keep copies a measurement out to the study's committed `archive/` with its whole lineage, every
// entry it graded and everything those consumed (upstream entries, golden versions, named inputs, corpus elements), so nothing it points to
// can change under it. A keep is one command with its reason; leaving the archive (`release`) is deliberate too. A kept result is re-graded
// under the rows of the day (`regrade`), from the working set where its entries are still there, else from the archive. A new arm is
// branched from a keep (`branch`, GH-7): its working set seeded from the keep's entries, and its configuration from the keep's, so it starts
// with no rerun.
//
//   archive/<measurement id>/keep.json          the reason, the kind, when, the arm
//   archive/<measurement id>/measurement.json   the measurement as kept
//   archive/<measurement id>/entries.json       the graded entries and every entry they consumed, transitively
//   archive/<measurement id>/pins.json          the golden versions and named inputs consumed
//   archive/<measurement id>/elements.json      each corpus element consumed, as it was at the version consumed
//   archive/<measurement id>/expectations.json  each expectation the measurement graded, as it was at the version graded (2026-12-13),
//                                               so a kept mark's rows survive an edit without git history
//   archive/<measurement id>/config.json        the arm's configurations when kept, by node, which its entries ran under
//
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'fs'
import { join } from 'path'
import { slotId, type NodeConfigurations, type SlotKey } from '../../llm/graph'
import { graphTemplates } from '../graphRun/templates'
import { gradedOutputOf, gradeSlots, measurementOf, type GradedStudy } from './grade'
import type { CorpusElement, Entry, Expectation, Golden, KeepKind, Measurement, NamedInput, RunMeasurement, Verdict } from './records'
import { recordStore } from './store'

export type Keep = { id: string; arm: string; reason: string; kind: KeepKind; keptAt: string }

export type Lineage = { entries: Entry[]; pins: { goldens: Golden[]; named: NamedInput[] }; elements: CorpusElement[]; expectations: Expectation[] }

const readJson = <T>(path: string): T => JSON.parse(readFileSync(path, 'utf8')) as T

const writeJson = (path: string, value: unknown): void => {
    mkdirSync(join(path, '..'), { recursive: true })
    writeFileSync(path, `${JSON.stringify(value, null, 2)}\n`)
}

const archiveRoot = (root: string) => join(root, 'archive')

/** The keeps in a study's archive. */
export const listKeeps = (root: string): Keep[] => (existsSync(archiveRoot(root))
    ? readdirSync(archiveRoot(root), { withFileTypes: true })
        .filter((entry) => entry.isDirectory() && existsSync(join(archiveRoot(root), entry.name, 'keep.json')))
        .map(({ name }) => readJson<Keep>(join(archiveRoot(root), name, 'keep.json')))
    : [])

/** A kept measurement's lineage, as copied. */
export const readLineage = (root: string, id: string): Lineage => ({
    entries: readJson<Entry[]>(join(archiveRoot(root), id, 'entries.json')),
    pins: readJson<Lineage['pins']>(join(archiveRoot(root), id, 'pins.json')),
    elements: readJson<CorpusElement[]>(join(archiveRoot(root), id, 'elements.json')),
    expectations: existsSync(join(archiveRoot(root), id, 'expectations.json')) ? readJson<Expectation[]>(join(archiveRoot(root), id, 'expectations.json')) : [],
})

/**
 * A measurement's whole lineage, walked from the working set and the records: the entries it graded, and everything they consumed, at the
 * versions consumed, and the expectations it graded, at the versions graded. What can't be found any more (an entry replaced, a golden or
 * named input deleted, an element or expectation edited since) is named.
 */
export const lineageOf = (study: GradedStudy, arm: string, measurement: RunMeasurement): { lineage: Lineage; missing: string[] } => {
    const store = recordStore(study.root)
    const workingSet = store.workingSet(arm)
    const entries = new Map<string, Entry>()
    const goldens = new Map<string, Golden>()
    const named = new Map<string, NamedInput>()
    const elements = new Map<string, CorpusElement>()
    const missing: string[] = []
    const visit = (id: string, observedAt: string, combination: string): void => {
        const at = `${id}@${observedAt}`
        if (entries.has(at)) {
            return
        }
        const entry = workingSet.get(id)
        if (entry === undefined || entry.observedAt !== observedAt) {
            missing.push(`entry ${id} observed ${observedAt} is no longer in the working set${entry === undefined ? '' : ` (replaced by ${entry.observedAt})`}`)
            return
        }
        entries.set(at, entry)
        Object.values(entry.consumed).forEach((ref) => {
            if ('entry' in ref) {
                visit(slotId(ref.entry), ref.observedAt, combination)
            } else if ('missing' in ref) {
                // An optional port that read nothing: nothing to keep.
            } else if ('golden' in ref) {
                const found = store.goldenHistory(ref.golden, combination).find(({ version }) => version === ref.version)
                if (found === undefined) {
                    missing.push(`golden ${ref.golden} v${ref.version} in ${combination} is gone`)
                } else {
                    goldens.set(`${ref.golden}|${combination}|${ref.version}`, found)
                }
            } else if ('named' in ref) {
                const found = store.readNamed(ref.named, combination, ref.name)
                if (found === undefined) {
                    missing.push(`named input ${ref.named}:${ref.name} in ${combination} is gone`)
                } else {
                    named.set(`${ref.named}|${combination}|${ref.name}`, found)
                }
            } else {
                const found = study.corpus.elements[ref.element]
                if (found === undefined || found.version !== ref.version) {
                    missing.push(`element ${ref.element}@${ref.version} is ${found === undefined ? 'gone' : `now @${found.version}`}`)
                } else {
                    elements.set(ref.element, found)
                }
            }
        })
    }
    Object.entries(measurement.graded).forEach(([combination, slots]) => {
        Object.entries(slots).forEach(([id, { observedAt }]) => visit(id, observedAt, combination))
    })
    const current = new Map(study.expectations.map((expectation) => [expectation.id, expectation]))
    const expectations = new Map<string, Expectation>()
    measurement.verdicts.forEach(({ expectation: id, version }) => {
        const found = current.get(id)
        if (found === undefined || found.version !== version) {
            missing.push(`expectation ${id}@${version} is ${found === undefined ? 'gone' : `now @${found.version}`}: regrade, and keep the regrade`)
        } else {
            expectations.set(id, found)
        }
    })
    return {
        lineage: {
            entries: [...entries.values()],
            pins: { goldens: [...goldens.values()], named: [...named.values()] },
            elements: [...elements.values()],
            expectations: [...expectations.values()],
        },
        missing: [...new Set(missing)],
    }
}

export type KeepArgs = { study: GradedStudy; arm: string; measurementId: string; reason: string; kind: KeepKind; now?: () => string }

/**
 * A deliberate keep (GH-8): the measurement and its whole lineage copied to `archive/<id>/`, and the keep marked on the arm's measurement.
 * Refused, naming what is gone, where any of the lineage is no longer there: a replaced entry can't be reconstructed (GH-8's trade).
 */
export const keep = (args: KeepArgs): { kept: Keep; lineage: Lineage } | { refusals: string[] } => {
    const store = recordStore(args.study.root)
    const measurement = store.listMeasurements(args.arm).find(({ id }) => id === args.measurementId)
    if (measurement === undefined) {
        return { refusals: [`no measurement ${args.measurementId} in arm ${args.arm}`] }
    }
    if (measurement.kind === 'sample') {
        return { refusals: [`${measurement.id} is a sample: a sample confirms and is not kept (GH-12); keep a run as the mark`] }
    }
    if (args.reason.trim().length === 0) {
        return { refusals: ['a keep needs its reason'] }
    }
    const { lineage, missing } = lineageOf(args.study, args.arm, measurement)
    if (missing.length > 0) {
        return { refusals: missing }
    }
    const kept: Keep = { id: measurement.id, arm: args.arm, reason: args.reason, kind: args.kind, keptAt: (args.now ?? (() => new Date().toISOString()))() }
    const marked: RunMeasurement = { ...measurement, keep: { reason: args.reason, kind: args.kind } }
    const directory = join(archiveRoot(args.study.root), measurement.id)
    writeJson(join(directory, 'keep.json'), kept)
    writeJson(join(directory, 'measurement.json'), marked)
    writeJson(join(directory, 'entries.json'), lineage.entries)
    writeJson(join(directory, 'pins.json'), lineage.pins)
    writeJson(join(directory, 'elements.json'), lineage.elements)
    writeJson(join(directory, 'expectations.json'), lineage.expectations)
    writeJson(join(directory, 'config.json'), store.readArmConfig(args.arm))
    store.writeMeasurement(marked)
    return { kept, lineage }
}

/** A keep released: its archive copy deleted, and the keep cleared from the arm's measurement where it is still there. */
export const release = (root: string, id: string): { released: Keep } | { refusals: string[] } => {
    const directory = join(archiveRoot(root), id)
    if (!existsSync(join(directory, 'keep.json'))) {
        return { refusals: [`no keep ${id} in the archive`] }
    }
    const released = readJson<Keep>(join(directory, 'keep.json'))
    rmSync(directory, { recursive: true, force: true })
    const store = recordStore(root)
    const measurement = store.listMeasurements(released.arm).find(({ id: found }) => found === id)
    if (measurement !== undefined) {
        const { keep: _released, ...rest } = measurement
        store.writeMeasurement(rest)
    }
    return { released }
}

export type RegradeArgs = { study: GradedStudy; arm: string; measurementId: string; label?: string; now?: () => string }

/** A slot's key from its id (`slotId`'s form: `node[@variant]|combination|shape`). */
const keyOfSlotId = (id: string): SlotKey => {
    const [nodePart, combination, shape] = id.split('|')
    const at = nodePart.indexOf('@')
    return at < 0 ? { node: nodePart, combination, shape } : { node: nodePart.slice(0, at), variant: nodePart.slice(at + 1), combination, shape }
}

/**
 * A measurement re-graded under the study's current expectations ("the rows of the day"): the same slots, from the working set where
 * their entries are still there, else from the archive. The slots are the original's, filled or not: one it graded with no entry
 * (`unfilled`) is `noEntry` again, and so is one whose entry is in neither place (reported, too), so the totals count what the original
 * counted (2026-12-14). A new measurement, labelled as a regrade, for the caller to write and compare.
 */
export const regrade = (args: RegradeArgs): { measurement: RunMeasurement; verdicts: Verdict[]; unresolved: string[]; unreached: string[]; notProvided: Record<string, number> } | { refusals: string[] } => {
    const store = recordStore(args.study.root)
    const kept = existsSync(join(archiveRoot(args.study.root), args.measurementId, 'measurement.json'))
        ? readJson<Measurement>(join(archiveRoot(args.study.root), args.measurementId, 'measurement.json'))
        : undefined
    const original = store.listMeasurements(args.arm).find(({ id }) => id === args.measurementId) ?? kept
    if (original === undefined) {
        return { refusals: [`no measurement ${args.measurementId} in arm ${args.arm} or the archive`] }
    }
    if (original.kind === 'sample') {
        return { refusals: [`${original.id} is a sample: its summary names no entries to grade again (GH-12)`] }
    }
    const workingSet = store.workingSet(args.arm)
    const archived = listKeeps(args.study.root).flatMap(({ id }) => readLineage(args.study.root, id).entries)
    const unresolved: string[] = []
    const resolved = Object.entries(original.graded).flatMap(([, slots]) => Object.entries(slots).flatMap(([id, { observedAt }]) => {
        const live = workingSet.get(id)
        const found = live?.observedAt === observedAt ? live : archived.find((entry) => slotId(entry.key) === id && entry.observedAt === observedAt)
        if (found === undefined) {
            unresolved.push(`entry ${id} observed ${observedAt} is in neither the working set nor the archive`)
            return []
        }
        return [found]
    }))
    const byId = new Map(resolved.map((entry) => [slotId(entry.key), entry]))
    const slots = [
        ...Object.values(original.graded).flatMap((byCombination) => Object.keys(byCombination).map((id) => ({ key: byId.get(id)?.key ?? keyOfSlotId(id) }))),
        ...Object.values(original.unfilled).flat().map((key) => ({ key })),
    ]
    const graded = gradeSlots(args.study, slots, original.combinations, (slot) => {
        const entry = byId.get(slotId(slot.key))
        return entry === undefined ? undefined : gradedOutputOf(entry)
    }, undefined, original.template === undefined ? undefined : graphTemplates[original.template])
    const takenAt = (args.now ?? (() => new Date().toISOString()))()
    const measurement = measurementOf(
        {
            study: args.study,
            arm: args.arm,
            template: original.template ?? '',
            request: { ...original.request, combinations: [...original.combinations] },
            label: args.label ?? `regrade of ${original.label ?? original.id}`,
        },
        takenAt,
        original.build,
        graded,
    )
    return { measurement, verdicts: graded.verdicts, unresolved, unreached: graded.unreached, notProvided: graded.notProvided }
}

export type BranchArgs = { root: string; keepId: string; arm: string }

/**
 * A new arm branched from a keep (GH-7): every entry of the keep's lineage written into the new arm's working set, each in its slot, and the
 * keep's configurations into its `config/`, so its entries are as fresh as they were when kept and nothing is rerun. Refused where the keep
 * isn't there, holds no configurations (one kept before keeps copied them), or the arm exists.
 */
export const branch = (args: BranchArgs): { branched: { arm: string; from: string; entries: number } } | { refusals: string[] } => {
    const directory = join(archiveRoot(args.root), args.keepId)
    if (!existsSync(join(directory, 'keep.json'))) {
        return { refusals: [`no keep ${args.keepId} in the archive`] }
    }
    if (!existsSync(join(directory, 'config.json'))) {
        return { refusals: [`keep ${args.keepId} holds no configurations: keep its measurement again to branch from it`] }
    }
    if (existsSync(join(args.root, 'arms', args.arm))) {
        return { refusals: [`arm ${args.arm} exists: branch into a new arm`] }
    }
    const store = recordStore(args.root)
    const { entries } = readLineage(args.root, args.keepId)
    Object.entries(readJson<Record<string, NodeConfigurations>>(join(directory, 'config.json'))).forEach(([node, configurations]) => store.writeArmConfig(args.arm, node, configurations))
    entries.forEach((entry) => store.writeEntry(args.arm, entry))
    return { branched: { arm: args.arm, from: args.keepId, entries: entries.length } }
}
