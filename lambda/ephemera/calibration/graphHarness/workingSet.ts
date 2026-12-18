//
// Edits to an arm (calibration/graphHarness/AGENT.md, "Arms: drafts, merge and prune"): a draft written into a node's configuration, the
// merge that adopts a variant as the base, and prune, the working set's general clean-up.
//
// - A draft into the base is "new instructions": the render check stales the old entries and the next run overwrites them. A draft
//   into a variant runs beside the base, in slots of its own.
// - The merge moves the variant's entries into the base's slots, relabelling every entry below them, so nothing is rerun: the merged
//   configuration is the base's now, so prompt entries render the same text and code entries carry the same configuration hash. Then the
//   sweep: everything that names a dropped variant, at any depth, and the stale code entries downstream of the merged node.
// - Prune deletes what can't be used again: entries under a variant gone from the config or a node gone from the study's templates (the
//   size sensor's "unreachable", by the same rule), entries stranded by an upstream slot gone empty, stale code entries, and, given a dry
//   run's findings, prompt entries stale by render. It also deletes every sample scratch file: a scratch not being worked with is
//   always eligible for deletion, so it never refuses for one.
//
// Each refuses while an unkept measurement still names an entry it would remove or move, unless forced: keep the measurement first.
//
import {
    canonicalJson, codeVersionOf, configHash, configurationFor, shortHash, slotId,
    type ConsumedRef, type NodeConfigurations, type NodeId, type ShapeRecord, type SlotKey, type Template,
} from '../../llm/graph'
import { graphTemplates } from '../graphRun/templates'
import { codeEntryStanding, consumedHolds } from './coverage'
import type { Corpus, Entry, Measurement } from './records'
import type { PromptStanding } from './runGraph'
import { studyTemplateNodes, unreachableReason } from './size'
import { recordStore, type RecordStore } from './store'
import type { StudyDrafts } from './studies'

/** What these edits need of a study: its root, its corpus (for what entries consumed), and the templates its arms run. */
export type ArmStudy = { root: string; corpus: Corpus; templates: readonly string[]; drafts?: StudyDrafts }

// --- Drafts ---

export type ConfigurationChange = { node: NodeId; target: 'base' | { variant: string }; before?: string; after: string }

/** A node's base, or one of its variants, set to a configuration, the node's other configurations kept; the hashes before and after. */
export const setNodeConfiguration = (store: RecordStore, arm: string, node: NodeId, config: unknown, variant?: string): ConfigurationChange => {
    const current: NodeConfigurations = store.readArmConfig(arm)[node] ?? {}
    const before = variant === undefined ? current.base : current.variants?.[variant]
    const next: NodeConfigurations = variant === undefined
        ? { ...current, base: config }
        : { ...current, variants: { ...(current.variants ?? {}), [variant]: config } }
    store.writeArmConfig(arm, node, next)
    return { node, target: variant === undefined ? 'base' : { variant }, ...(before === undefined ? {} : { before: configHash(before) }), after: configHash(config) }
}

/** A study's draft written into a node of an arm: its base, or a variant. Refused for a study with no drafts, or a node in none of its templates. */
export const draftIntoArm = (
    { study, arm, node, draft, variant, templates = graphTemplates }:
    { study: ArmStudy; arm: string; node: NodeId; draft: string; variant?: string; templates?: Readonly<Record<string, Template>> },
): ConfigurationChange | { refusals: string[] } => {
    if (study.drafts === undefined) {
        return { refusals: ['the study has no drafts'] }
    }
    if (!studyTemplateNodes(study, templates).has(node)) {
        return { refusals: [`${node} is in none of the study's templates (${study.templates.join(', ')})`] }
    }
    const store = recordStore(study.root)
    const made = study.drafts.configFor(node, draft, store.readArmConfig(arm)[node]?.base, study.drafts.dir)
    if ('problems' in made) {
        return { refusals: made.problems }
    }
    return setNodeConfiguration(store, arm, node, made.config, variant)
}

// --- What can't be used again ---

/** An entry an edit removes, and why. */
export type Removal = { key: SlotKey; observedAt: string; reason: string }

type Planning = {
    config: Readonly<Record<NodeId, NodeConfigurations>>
    templateNodes: ReadonlySet<string>
    template: Template
    records: { corpus: Corpus; pins: ReturnType<RecordStore['pinIndex']> }
    promptStanding?: ReadonlyMap<string, PromptStanding>
    /** Where the stale-code pass looks; every node where absent. */
    staleCodeNodes?: ReadonlySet<NodeId>
}

const label = ({ node, variant }: { node: NodeId; variant?: string }) => `${node}${variant === undefined ? '' : `@${variant}`}`

/** Why an entry can't be used again, among the entries still standing, or undefined where it can. */
const removalReason = (entry: Entry, standing: ReadonlyMap<string, Entry>, planning: Planning): string | undefined => {
    const { key } = entry
    const unreachable = unreachableReason(key.node, key.variant, planning.config, planning.templateNodes)
    if (unreachable !== undefined) {
        return `unreachable: ${unreachable}`
    }
    const gone = Object.values(entry.shapeRecord).find((source) => 'node' in source && source.variant !== undefined
        && planning.config[source.node]?.variants?.[source.variant] === undefined)
    if (gone !== undefined && 'node' in gone) {
        return `unreachable: it reads ${label(gone)}, a variant not in the arm's config`
    }
    const stranded = Object.entries(entry.consumed).find(([, ref]) => 'entry' in ref && !standing.has(slotId(ref.entry)))
    if (stranded !== undefined) {
        const [port, ref] = stranded as [string, Extract<ConsumedRef, { entry: SlotKey }>]
        return `stranded: ${port} read ${slotId(ref.entry)}, whose slot is empty`
    }
    if (entry.kind === 'code' && key.node in planning.template.nodes && (planning.staleCodeNodes?.has(key.node) ?? true)) {
        const standingOf = codeEntryStanding(entry, {
            codeVersion: codeVersionOf(planning.template, key.node),
            configHash: configHash(configurationFor(planning.template, key.node, key.variant, planning.config)),
            holds: consumedHolds(planning.records, standing)(key.combination),
        })
        if (standingOf.status !== 'fresh') {
            return `${standingOf.status}: ${standingOf.reasons.join('; ')}`
        }
    }
    if (entry.kind === 'prompt' && planning.promptStanding?.get(slotId(key)) === 'stale') {
        return 'staleByRender: its render, model or temperature differs from what it was sent'
    }
    return undefined
}

/** Every entry that can't be used again, found until none is left: removing one can strand or stale what read it. */
const removalsIn = (entries: ReadonlyMap<string, Entry>, planning: Planning): Removal[] => {
    const standing = new Map(entries)
    const removed: Removal[] = []
    for (;;) {
        const found = [...standing.values()].flatMap((entry) => {
            const reason = removalReason(entry, standing, planning)
            return reason === undefined ? [] : [{ key: entry.key, observedAt: entry.observedAt, reason }]
        })
        if (found.length === 0) {
            return removed
        }
        found.forEach((removal) => standing.delete(slotId(removal.key)))
        removed.push(...found)
    }
}

const entryRef = (key: SlotKey, observedAt: string) => `${slotId(key)}#${observedAt}`

/** The arm's unkept measurements that name any of these entries (slot id and observation time), by id. */
const measurementsNaming = (measurements: readonly Measurement[], gone: ReadonlySet<string>): string[] =>
    measurements.flatMap((measurement) => (measurement.kind === 'run' && measurement.keep === undefined ? [measurement] : [])).filter(({ graded }) =>
        Object.values(graded).some((slots) => Object.entries(slots).some(([id, { observedAt }]) => gone.has(`${id}#${observedAt}`))))
        .map(({ id }) => id)

const templateOf = (templates: Readonly<Record<string, Template>>, id: string): Template | { refusals: string[] } =>
    templates[id] ?? { refusals: [`unknown template ${id}`] }

// --- Prune ---

export type PruneArgs = {
    study: ArmStudy
    arm: string
    /** The template the arm runs, for code nodes' current versions and configurations. */
    template: string
    /** A dry run's findings: prompt entries it found stale are removed; without them, prompt entries are kept, unchecked. */
    promptStanding?: ReadonlyMap<string, PromptStanding>
    /** Remove; otherwise only report. */
    write?: boolean
    /** Remove even where an unkept measurement names a removed entry. */
    force?: boolean
    templates?: Readonly<Record<string, Template>>
}

export type PruneReport =
    | { refusals: string[] }
    | {
        removed: Removal[]
        /** Prompt entries left in place because no dry run said whether they are fresh. */
        uncheckedPrompts: number
        /** Unkept measurements that name a removed entry. */
        naming: string[]
        written: boolean
        /** The arm's sample scratch files, by measurement id: deleted wherever the prune writes, refused or not for entries. */
        scratch: string[]
    }

export const prune = (args: PruneArgs): PruneReport => {
    const templates = args.templates ?? graphTemplates
    const template = templateOf(templates, args.template)
    if ('refusals' in template) {
        return template
    }
    const store = recordStore(args.study.root)
    const entries = store.workingSet(args.arm)
    const removed = removalsIn(entries, {
        config: store.readArmConfig(args.arm),
        templateNodes: studyTemplateNodes(args.study, templates),
        template,
        records: { corpus: args.study.corpus, pins: store.pinIndex() },
        ...(args.promptStanding === undefined ? {} : { promptStanding: args.promptStanding }),
    })
    const removedIds = new Set(removed.map(({ key }) => slotId(key)))
    const uncheckedPrompts = args.promptStanding === undefined ? [...entries.values()].filter(({ kind, key }) => kind === 'prompt' && !removedIds.has(slotId(key))).length : 0
    const naming = measurementsNaming(store.listMeasurements(args.arm), new Set(removed.map(({ key, observedAt }) => entryRef(key, observedAt))))
    const written = (args.write ?? false) && (naming.length === 0 || (args.force ?? false))
    if (written) {
        removed.forEach(({ key }) => store.deleteEntry(args.arm, key))
    }
    const scratch = store.listSampleScratch(args.arm)
    if (args.write ?? false) {
        scratch.forEach((id) => store.deleteSampleScratch(args.arm, id))
    }
    return { removed, uncheckedPrompts, naming, written, scratch }
}

// --- The merge ---

/** The template's nodes downstream of a node: every node that reads it, directly or through others, and the node itself. */
const downstreamOf = (template: Template, node: NodeId): Set<NodeId> => {
    const found = new Set<NodeId>([node])
    for (let grew = true; grew;) {
        grew = false
        Object.entries(template.nodes).forEach(([id, { inputs }]) => {
            if (!found.has(id) && Object.values(inputs).some((wire) => 'node' in wire && found.has(wire.node))) {
                found.add(id)
                grew = true
            }
        })
    }
    return found
}

const withoutVariant = ({ variant: _, ...key }: SlotKey): SlotKey => key

/**
 * Every entry the merge moves, with its new key, shape record and consumed references: the variant's own, unlabelled, and every entry
 * reading a moved one, its shape record relabelled and its shape id recomputed, found until none is left.
 */
const movesFor = (entries: ReadonlyMap<string, Entry>, node: NodeId, variant: string): Map<string, Entry> => {
    const moved = new Map<string, Entry>()
    // Each rename by the slot's node, variant and shape, any combination's: equal shape ids are one wiring tree, so a slot renamed in one
    // combination is renamed alike in every other. It names the rename of a slot with no entry of its own (refused or blocked, read on an
    // optional port), which an entry reading it still holds in its shape record.
    const byShape = new Map<string, Pick<SlotKey, 'node' | 'variant' | 'shape'>>()
    const shapeKey = ({ node: id, variant: label, shape }: Pick<SlotKey, 'node' | 'variant' | 'shape'>): string => `${id}|${label ?? ''}|${shape}`
    const move = (id: string, entry: Entry) => {
        moved.set(id, entry)
        const { combination: _, ...to } = entry.key
        byShape.set(shapeKey(entries.get(id)?.key ?? entry.key), to)
    }
    entries.forEach((entry, id) => {
        if (entry.key.node === node && entry.key.variant === variant) {
            const { variant: _, ...configuration } = entry.configuration
            move(id, { ...entry, key: withoutVariant(entry.key), configuration })
        }
    })
    const renamed = (key: SlotKey): SlotKey | undefined => {
        const own = moved.get(slotId(key))?.key
        if (own !== undefined) {
            return own
        }
        const alike = byShape.get(shapeKey(key))
        return alike === undefined ? undefined : { ...alike, combination: key.combination }
    }
    const own = new Set(moved.keys())
    // Each entry relabelled from its own record against the renames found so far, again until nothing changes: an entry reading two moved
    // entries (suitability reads `matched` and `readMatch`) is right only once both are renamed.
    for (let grew = true; grew;) {
        grew = false
        entries.forEach((entry, id) => {
            if (own.has(id)) {
                return
            }
            let changed = false
            const shapeRecord: ShapeRecord = Object.fromEntries(Object.entries(entry.shapeRecord).map(([port, source]) => {
                if (!('node' in source)) {
                    return [port, source]
                }
                const to = renamed({ node: source.node, ...(source.variant === undefined ? {} : { variant: source.variant }), combination: entry.key.combination, shape: source.shape })
                if (to === undefined) {
                    return [port, source]
                }
                changed = true
                return [port, { node: to.node, ...(to.variant === undefined ? {} : { variant: to.variant }), shape: to.shape }]
            }))
            const shape = shortHash(canonicalJson(shapeRecord))
            if (changed && moved.get(id)?.key.shape !== shape) {
                move(id, { ...entry, key: { ...entry.key, shape }, shapeRecord })
                grew = true
            }
        })
    }
    // What each moved entry consumed, through the same renames.
    const rewrite = (ref: ConsumedRef): ConsumedRef => {
        if ('entry' in ref) {
            const to = renamed(ref.entry)
            return to === undefined ? ref : { ...ref, entry: to }
        }
        if ('missing' in ref) {
            const to = renamed(ref.missing)
            return to === undefined ? ref : { missing: to }
        }
        return ref
    }
    return new Map([...moved].map(([id, entry]) => [id, { ...entry, consumed: Object.fromEntries(Object.entries(entry.consumed).map(([port, ref]) => [port, rewrite(ref)])) }]))
}

export type MergeArgs = {
    study: ArmStudy
    arm: string
    template: string
    node: NodeId
    variant: string
    /** Sibling variants to keep; the rest are dropped. */
    keep?: readonly string[]
    write?: boolean
    force?: boolean
    templates?: Readonly<Record<string, Template>>
}

export type MergeReport =
    | { refusals: string[] }
    | {
        /** The variants dropped beside the merged one. */
        dropped: string[]
        moved: number
        /** Base entries the moved ones replaced in their slots. */
        overwritten: number
        /** The sweep's removals, after the move. */
        removed: Removal[]
        naming: string[]
        written: boolean
    }

export const merge = (args: MergeArgs): MergeReport => {
    const templates = args.templates ?? graphTemplates
    const template = templateOf(templates, args.template)
    if ('refusals' in template) {
        return template
    }
    const store = recordStore(args.study.root)
    const config = store.readArmConfig(args.arm)
    const current = config[args.node]
    const refusals = [
        ...(args.node in template.nodes ? [] : [`${args.node} is not a node of ${args.template}`]),
        ...(current?.variants?.[args.variant] === undefined ? [`the arm's config for ${args.node} has no variant ${args.variant}`] : []),
        ...(args.keep ?? []).filter((kept) => kept === args.variant || current?.variants?.[kept] === undefined)
            .map((kept) => (kept === args.variant ? `--keep names ${kept}, the variant being merged` : `--keep: ${args.node} has no variant ${kept}`)),
    ]
    if (refusals.length > 0 || current?.variants === undefined) {
        return { refusals }
    }
    const kept = Object.fromEntries(Object.entries(current.variants).filter(([name]) => (args.keep ?? []).includes(name)))
    const merged: NodeConfigurations = { base: current.variants[args.variant], ...(Object.keys(kept).length === 0 ? {} : { variants: kept }) }
    const dropped = Object.keys(current.variants).filter((name) => name !== args.variant && !(name in kept))

    const entries = store.workingSet(args.arm)
    const moves = movesFor(entries, args.node, args.variant)
    const after = new Map(entries)
    moves.forEach((_, id) => after.delete(id))
    const overwritten = [...moves.values()].flatMap(({ key }) => {
        const there = after.get(slotId(key))
        return there === undefined ? [] : [there]
    })
    moves.forEach((entry) => after.set(slotId(entry.key), entry))
    const removed = removalsIn(after, {
        config: { ...config, [args.node]: merged },
        templateNodes: studyTemplateNodes(args.study, templates),
        template,
        records: { corpus: args.study.corpus, pins: store.pinIndex() },
        staleCodeNodes: downstreamOf(template, args.node),
    })
    const gone = new Set([
        ...[...moves.keys()].map((id) => `${id}#${entries.get(id)?.observedAt}`),
        ...overwritten.map(({ key, observedAt }) => entryRef(key, observedAt)),
        ...removed.map(({ key, observedAt }) => entryRef(key, observedAt)),
    ])
    const naming = measurementsNaming(store.listMeasurements(args.arm), gone)
    const written = (args.write ?? false) && (naming.length === 0 || (args.force ?? false))
    if (written) {
        store.writeArmConfig(args.arm, args.node, merged)
        moves.forEach((_, id) => store.deleteEntry(args.arm, (entries.get(id) as Entry).key))
        moves.forEach((entry) => store.writeEntry(args.arm, entry))
        removed.forEach(({ key }) => store.deleteEntry(args.arm, key))
    }
    return { dropped, moved: moves.size, overwritten: overwritten.length, removed, naming, written }
}
