//
// The records' size (calibration/graphHarness/AGENT.md, "Size"; the harness plan's step 6): a sensor over a study's working sets, its
// measurements, its archive and its expectations, so that retention's working (GH-8) can be watched. Retention is by deliberate acts
// (keeping and releasing, pruning measurements, deleting an arm's set when it graduates, merging variants), and each figure here points at
// one of them:
//
//   unreachable entries          entries under a variant the arm's config no longer has, or a node no template has: delete them
//   unkept measurements          drafts' grades, pruned deliberately: "keep b, c and f, drop the others"
//   open-question keeps          oldest first: release one whose question has closed
//   bytes duplicated in keeps    the same entry copied into several keeps: whether the archive should share entries
//   copies in the working set    a part of an entry's output equal to a part of an upstream entry's it read: carry it on a port instead
//   sample scratch               a sample's verdicts and outputs, kept while read (GH-12): any not being worked with, delete (prune)
//
// Bytes are files' sizes on disk (pretty-printed JSON), not git's packed sizes. Beside them, committed records carry an estimate of what git
// would keep: each file's gzip size at level 9, summed. It is close for a keep alone (r1's: 87 KiB estimated, 95 KiB packed) and an upper
// bound for related ones, since gzip reads file by file and packing shares across keeps (r2's: 87 KiB estimated, +32 KiB packed after r1).
// Two setpoints are set on it (SIZE_SETPOINTS), each with the act its crossing calls for; crossing one warns, it refuses nothing. Committed and ignored are told apart (GH-7): working sets
// are local and replaced, everything else stays in git's history. Copies are counted in compact JSON's bytes, the part as its own value.
//
import { existsSync, readdirSync, readFileSync, statSync } from 'fs'
import { join } from 'path'
import { gzipSync } from 'zlib'
import { canonicalJson, slotId, type NodeConfigurations, type Template } from '../../llm/graph'
import { graphTemplates } from '../graphRun/templates'
import { listKeeps, readLineage } from './archive'
import type { Entry, KeepKind } from './records'
import { recordStore } from './store'
import type { Study } from './studies'

export type FileTally = { files: number; bytes: number }

export type UnreachableEntries = FileTally & { directory: string; reason: string }

/**
 * Parts of entries' outputs equal to a part of an upstream entry's output they read (by `consumed`), by node and path: a value carried
 * forward rather than computed, which a port would deliver without storing it again. `bytes` are compact JSON's, summed over `count` parts.
 */
export type CopiedPart = { node: string; path: string; from: string; count: number; bytes: number }

/** The smallest part counted as a copy, in compact JSON's bytes: below it, short words and small numbers would match by chance. */
export const COPY_THRESHOLD = 64

export type ArmSize = {
    arm: string
    /** Ignored. The build mark counts in the total, not in any node's. */
    workingSet: FileTally & {
        byNode: Readonly<Record<string, FileTally>>
        unreachable: readonly UnreachableEntries[]
        /** `<node>[@variant]/<combination>` directories holding more than one entry: often legitimate (a pinned upstream beside a live one). */
        severalShapes: readonly { directory: string; files: number }[]
        copies: readonly CopiedPart[]
    }
    /** Committed. */
    measurements: FileTally & { kept: number; unkept: number; oldestUnkept?: { id: string; takenAt: string } }
    /** Ignored: samples' scratch (GH-12), always eligible for deletion; the oldest by when its sample was taken. */
    sampleScratch: FileTally & { oldest?: { id: string; takenAt: string } }
}

export type KeepSize = FileTally & { id: string; arm: string; kind: KeepKind; reason: string; keptAt: string; entries: number; estimate: number }

/**
 * The setpoints, in estimated packed bytes (the user approved the values, 2026-12-12, from triage's first three keeps: 87, 87 and 58 KiB
 * estimated; the study 287 KiB).
 */
export type SizeSetpoints = { keep: number; study: number }

export const SIZE_SETPOINTS: SizeSetpoints = { keep: 150 * 1024, study: 1024 * 1024 }

/** A setpoint crossed: what crossed it, by how much, and the act it calls for. */
export type OverSetpoint = { what: string; estimate: number; setpoint: number; act: string }

const KEEP_ACT = 'before committing it, find why it is large (copies, a wider lineage than meant, a node storing bulk): compact, or keep less'
const STUDY_ACT = 'release keeps whose question has closed, and prune unkept measurements'

export type StudySize = {
    study: string
    arms: readonly ArmSize[]
    /** Committed. Keeps are ordered open questions first, oldest first, then the rest, oldest first. */
    archive: FileTally & { keeps: readonly KeepSize[]; duplicated: FileTally }
    /** Committed. */
    expectations: {
        goldens: FileTally & { current: number; history: FileTally }
        named: FileTally & { names: readonly string[] }
    }
    /** Committed, with `estimate`: what git would keep, by gzip (an upper bound where keeps are related). */
    committed: FileTally & { estimate: number }
    ignored: FileTally
    overSetpoint: readonly OverSetpoint[]
}

const NONE: FileTally = { files: 0, bytes: 0 }

const add = (a: FileTally, b: FileTally): FileTally => ({ files: a.files + b.files, bytes: a.bytes + b.bytes })

const subdirectories = (path: string): string[] => (existsSync(path) ? readdirSync(path, { withFileTypes: true }).filter((entry) => entry.isDirectory()).map(({ name }) => name) : [])

/** Every file under a path, counted and sized; none where it does not exist. */
const tallyOf = (path: string): FileTally => {
    if (!existsSync(path)) {
        return NONE
    }
    if (!statSync(path).isDirectory()) {
        return { files: 1, bytes: statSync(path).size }
    }
    return readdirSync(path).reduce((sum, name) => add(sum, tallyOf(join(path, name))), NONE)
}

/** The ignored directories: an arm's working set and its sample scratch (the root `.gitignore`). */
const IGNORED = new Set(['workingSet', 'sampleScratch'])

/** The gzip sizes of the files under a path, summed, the ignored directories left out: an estimate of what git would keep of them. */
export const packedEstimate = (path: string): number => {
    if (!existsSync(path)) {
        return 0
    }
    if (!statSync(path).isDirectory()) {
        return gzipSync(readFileSync(path), { level: 9 }).length
    }
    return readdirSync(path).filter((name) => !IGNORED.has(name)).reduce((sum, name) => sum + packedEstimate(join(path, name)), 0)
}

const filesIn = (path: string): string[] => (existsSync(path) ? readdirSync(path).filter((name) => name.endsWith('.json')) : [])

/** Every part of a value at or above the threshold, as canonical JSON, each named by the node it came from (the first, where several). */
const partsOf = (value: unknown, from: string, into: Map<string, string>): void => {
    const text = canonicalJson(value)
    if (text === undefined || text.length < COPY_THRESHOLD) {
        return
    }
    if (!into.has(text)) {
        into.set(text, from)
    }
    if (Array.isArray(value)) {
        value.forEach((item) => partsOf(item, from, into))
    } else if (value !== null && typeof value === 'object') {
        Object.values(value).forEach((item) => partsOf(item, from, into))
    }
}

/** The parts of a value found among the sources, outermost first: a part found is counted whole and not looked into. */
const copiesIn = (value: unknown, path: string, sources: ReadonlyMap<string, string>): { path: string; from: string; bytes: number }[] => {
    const text = canonicalJson(value)
    if (text === undefined || text.length < COPY_THRESHOLD) {
        return []
    }
    const from = sources.get(text)
    if (from !== undefined) {
        return [{ path: path === '' ? '(the whole output)' : path, from, bytes: text.length }]
    }
    if (Array.isArray(value)) {
        return value.flatMap((item) => copiesIn(item, `${path}[]`, sources))
    }
    if (value !== null && typeof value === 'object') {
        return Object.entries(value).flatMap(([key, item]) => copiesIn(item, `${path}.${key}`, sources))
    }
    return []
}

/** Whether a value is a list as the library carries it: elements each with an `of`, and a value or `absent`. */
const isListed = (value: unknown): value is { of: unknown; value?: unknown }[] => Array.isArray(value) && value.length > 0 && value.every((element) => (
    element !== null && typeof element === 'object' && 'of' in element && ('value' in element || 'absent' in element)
))

/**
 * An entry's output value, any list in it (a list node's, or a code node's that reads or starts one) without its elements' `of`, the
 * library's identity, carried on purpose; undefined for a refusal.
 */
const outputValue = (entry: Entry): unknown => {
    if (!('value' in entry.output)) {
        return undefined
    }
    const { value } = entry.output
    return isListed(value) ? value.map((element) => ('value' in element ? { value: element.value } : null)) : value
}

/** The working set's copies: each entry's output against the outputs of the upstream entries it consumed. */
const copiesOf = (entries: ReadonlyMap<string, Entry>): CopiedPart[] => {
    const tallies = [...entries.values()].flatMap((entry) => {
        const value = outputValue(entry)
        if (value === undefined) {
            return []
        }
        const sources = new Map<string, string>()
        Object.values(entry.consumed).forEach((ref) => {
            const upstream = 'entry' in ref ? entries.get(slotId(ref.entry)) : undefined
            const upstreamValue = upstream === undefined ? undefined : outputValue(upstream)
            if (upstream !== undefined && upstreamValue !== undefined) {
                partsOf(upstreamValue, upstream.key.variant === undefined ? upstream.key.node : `${upstream.key.node}@${upstream.key.variant}`, sources)
            }
        })
        const node = entry.key.variant === undefined ? entry.key.node : `${entry.key.node}@${entry.key.variant}`
        return copiesIn(value, '', sources).map((copy) => ({ node, ...copy }))
    })
    const byPart = tallies.reduce<Map<string, CopiedPart>>((sum, { node, path, from, bytes }) => {
        const key = `${node} ${path} ${from}`
        const found = sum.get(key)
        return new Map(sum).set(key, { node, path, from, count: (found?.count ?? 0) + 1, bytes: (found?.bytes ?? 0) + bytes })
    }, new Map())
    return [...byPart.values()].sort((a, b) => b.bytes - a.bytes)
}

/**
 * Why a node's entries under a variant can never be reached again, or undefined where they can: the node is in none of the study's
 * templates, or the variant is not in the arm's config for it. Shared by the sensor (here) and the actuator (`prune`), so they can't drift.
 */
export const unreachableReason = (
    node: string, variant: string | undefined, config: Readonly<Record<string, NodeConfigurations>>, templateNodes: ReadonlySet<string>,
): string | undefined => {
    if (!templateNodes.has(node)) {
        return `${node} is in none of the study's templates`
    }
    if (variant !== undefined && config[node]?.variants?.[variant] === undefined) {
        return `variant ${variant} is not in the arm's config for ${node}`
    }
    return undefined
}

/** Every node of a study's templates. */
export const studyTemplateNodes = (study: Pick<Study, 'templates'>, templates: Readonly<Record<string, Template>> = graphTemplates): Set<string> =>
    new Set(study.templates.flatMap((id) => Object.keys(templates[id]?.nodes ?? {})))

const armSize = (root: string, arm: string, templateNodes: ReadonlySet<string>): ArmSize => {
    const store = recordStore(root)
    const base = join(root, 'arms', arm, 'workingSet')
    const config = store.readArmConfig(arm)
    const directories = subdirectories(base).map((name) => {
        const [node, variant] = name.split('@')
        return { name, node, variant, tally: tallyOf(join(base, name)) }
    })
    const unreachable = directories.flatMap(({ name, node, variant, tally }): UnreachableEntries[] => {
        const reason = unreachableReason(node, variant, config, templateNodes)
        return reason === undefined ? [] : [{ directory: name, reason, ...tally }]
    })
    const severalShapes = directories.flatMap(({ name }) => subdirectories(join(base, name)).flatMap((combination) => {
        const files = filesIn(join(base, name, combination)).length
        return files > 1 ? [{ directory: `${name}/${combination}`, files }] : []
    }))
    const byNode = directories.reduce<Record<string, FileTally>>((sum, { node, tally }) => ({ ...sum, [node]: add(sum[node] ?? NONE, tally) }), {})
    const measurements = store.listMeasurements(arm)
    const unkept = measurements.filter(({ keep }) => keep === undefined).sort((a, b) => a.takenAt.localeCompare(b.takenAt))
    const scratch = store.listSampleScratch(arm)
        .flatMap((id) => { const found = store.readSampleScratch(arm, id); return found === undefined ? [] : [{ id, takenAt: found.takenAt }] })
        .sort((a, b) => a.takenAt.localeCompare(b.takenAt))
    return {
        arm,
        workingSet: { ...tallyOf(base), byNode, unreachable, severalShapes, copies: copiesOf(store.workingSet(arm)) },
        measurements: {
            ...tallyOf(join(root, 'arms', arm, 'measurements')),
            kept: measurements.length - unkept.length,
            unkept: unkept.length,
            ...(unkept.length === 0 ? {} : { oldestUnkept: { id: unkept[0].id, takenAt: unkept[0].takenAt } }),
        },
        sampleScratch: { ...tallyOf(join(root, 'arms', arm, 'sampleScratch')), ...(scratch.length === 0 ? {} : { oldest: scratch[0] }) },
    }
}

const keepOrder = (a: KeepSize, b: KeepSize): number => (
    Number(b.kind === 'openQuestion') - Number(a.kind === 'openQuestion') || a.keptAt.localeCompare(b.keptAt)
)

const archiveSize = (root: string): StudySize['archive'] => {
    const keeps = listKeeps(root)
    const seen = new Set<string>()
    const sized = keeps.map((kept): KeepSize & { duplicated: FileTally } => {
        const { entries } = readLineage(root, kept.id)
        const duplicated = entries.reduce((sum, entry) => {
            const key = `${slotId(entry.key)} ${entry.observedAt}`
            if (seen.has(key)) {
                return add(sum, { files: 1, bytes: Buffer.byteLength(JSON.stringify(entry, null, 2)) })
            }
            seen.add(key)
            return sum
        }, NONE)
        return { ...kept, entries: entries.length, ...tallyOf(join(root, 'archive', kept.id)), estimate: packedEstimate(join(root, 'archive', kept.id)), duplicated }
    })
    return {
        ...tallyOf(join(root, 'archive')),
        keeps: sized.map(({ duplicated: _, ...keep }) => keep).sort(keepOrder),
        duplicated: sized.reduce((sum, { duplicated }) => add(sum, duplicated), NONE),
    }
}

const expectationsSize = (root: string): StudySize['expectations'] => {
    const goldens = join(root, 'expectations', 'goldens')
    const histories = subdirectories(goldens).flatMap((node) => subdirectories(join(goldens, node)).map((combination) => join(goldens, node, combination)))
    const history = histories.reduce((sum, directory) => {
        const versions = filesIn(directory)
            .map((file) => ({ file, version: Number(/^v(\d+)\.json$/.exec(file)?.[1] ?? Number.NaN) }))
            .filter(({ version }) => !Number.isNaN(version))
            .sort((a, b) => a.version - b.version)
        return versions.slice(0, -1).reduce((inner, { file }) => add(inner, tallyOf(join(directory, file))), sum)
    }, NONE)
    const named = join(root, 'expectations', 'named')
    const names = subdirectories(named).flatMap((node) => subdirectories(join(named, node)).flatMap((combination) =>
        filesIn(join(named, node, combination)).map((file) => `${node} ${combination} ${file.replace(/\.json$/, '')}`)))
    return {
        goldens: { ...tallyOf(goldens), current: histories.length, history },
        named: { ...tallyOf(named), names },
    }
}

/** A study's records, sized. Its templates (by id, from `templates`) say which nodes an entry may belong to. */
export const recordSizes = (
    studyId: string, study: Pick<Study, 'root' | 'templates'>, templates: Readonly<Record<string, Template>> = graphTemplates, setpoints: SizeSetpoints = SIZE_SETPOINTS,
): StudySize => {
    const templateNodes = studyTemplateNodes(study, templates)
    const arms = subdirectories(join(study.root, 'arms')).sort().map((arm) => armSize(study.root, arm, templateNodes))
    const ignored = arms.reduce((sum, { workingSet, sampleScratch }) => add(add(sum, workingSet), sampleScratch), NONE)
    const whole = tallyOf(study.root)
    const archive = archiveSize(study.root)
    const committed = { files: whole.files - ignored.files, bytes: whole.bytes - ignored.bytes, estimate: packedEstimate(study.root) }
    const overSetpoint: OverSetpoint[] = [
        ...archive.keeps.filter(({ estimate }) => estimate > setpoints.keep).map(({ id, estimate }) => ({ what: `keep ${id}`, estimate, setpoint: setpoints.keep, act: KEEP_ACT })),
        ...(committed.estimate > setpoints.study ? [{ what: `study ${studyId}`, estimate: committed.estimate, setpoint: setpoints.study, act: STUDY_ACT }] : []),
    ]
    return { study: studyId, arms, archive, expectations: expectationsSize(study.root), committed, ignored, overSetpoint }
}

/** Bytes for reading: B, KB, MB, with one decimal past bytes. */
export const readableBytes = (bytes: number): string => (
    bytes < 1024 ? `${bytes} B` : bytes < 1024 * 1024 ? `${(bytes / 1024).toFixed(1)} KB` : `${(bytes / (1024 * 1024)).toFixed(1)} MB`
)

const plural = (n: number, one: string, many = `${one}s`): string => `${n} ${n === 1 ? one : many}`

/** The bytes of copies across a study's working sets. */
export const copiedBytes = (size: StudySize): number =>
    size.arms.reduce((sum, { workingSet }) => sum + workingSet.copies.reduce((inner, { bytes }) => inner + bytes, 0), 0)

/** One line: what a CLI that wrote records prints after, so growth is seen at the moment it happens. */
export const sizeLine = (size: StudySize): string => {
    const unreachable = size.arms.reduce((sum, { workingSet }) => sum + workingSet.unreachable.reduce((inner, { files }) => inner + files, 0), 0)
    const measurements = size.arms.reduce((sum, { measurements: { kept, unkept } }) => ({ kept: sum.kept + kept, unkept: sum.unkept + unkept }), { kept: 0, unkept: 0 })
    const openQuestions = size.archive.keeps.filter(({ kind }) => kind === 'openQuestion').length
    const copied = copiedBytes(size)
    const scratch = size.arms.reduce((sum, { sampleScratch }) => add(sum, sampleScratch), NONE)
    return [
        `records (${size.study}): working sets ${readableBytes(size.ignored.bytes - scratch.bytes)} in ${plural(size.arms.length, 'arm')}${unreachable === 0 ? '' : `, ${plural(unreachable, 'unreachable entry', 'unreachable entries')}`}${copied === 0 ? '' : `, copies ${readableBytes(copied)}`}`,
        `${plural(measurements.kept + measurements.unkept, 'measurement')} (${measurements.unkept} unkept)`,
        ...(scratch.files === 0 ? [] : [`sample scratch ${plural(scratch.files, 'file')}, ${readableBytes(scratch.bytes)}: delete once read (prune)`]),
        `archive ${readableBytes(size.archive.bytes)} in ${plural(size.archive.keeps.length, 'keep')}${openQuestions === 0 ? '' : ` (${openQuestions} open)`}`,
        `committed ${readableBytes(size.committed.bytes)} (≈${readableBytes(size.committed.estimate)} packed)`,
        ...(size.overSetpoint.length === 0 ? [] : [`over setpoint: ${size.overSetpoint.map(({ what }) => what).join(', ')}`]),
    ].join('; ')
}

const tallyCell = ({ files, bytes }: FileTally): string => `${files} / ${readableBytes(bytes)}`

/** The whole report, as markdown, for one study or several. */
export const sizeMarkdown = (sizes: readonly StudySize[]): string => {
    const sections = sizes.map((size) => {
        const lines = [
            `## ${size.study}`,
            '',
            `Committed ${tallyCell(size.committed)}, ≈${readableBytes(size.committed.estimate)} packed; ignored (working sets and sample scratch) ${tallyCell(size.ignored)}. Files / raw bytes on disk; "packed" is the gzip estimate of what git keeps, an upper bound where keeps are related.`,
            '',
            '| Arm | Working set | Unreachable | Several shapes | Measurements | Kept | Unkept | Oldest unkept |',
            '| --- | --- | --- | --- | --- | --- | --- | --- |',
            ...size.arms.map(({ arm, workingSet, measurements }) => `| ${arm} | ${tallyCell(workingSet)} | ${workingSet.unreachable.reduce((sum, { files }) => sum + files, 0)} | ${workingSet.severalShapes.length} | ${tallyCell(measurements)} | ${measurements.kept} | ${measurements.unkept} | ${measurements.oldestUnkept === undefined ? '' : `${measurements.oldestUnkept.id} (${measurements.oldestUnkept.takenAt})`} |`),
        ]
        size.arms.forEach(({ arm, workingSet }) => {
            if (Object.keys(workingSet.byNode).length > 0) {
                lines.push('', `**${arm}, by node:** ${Object.entries(workingSet.byNode).map(([node, tally]) => `${node} ${tallyCell(tally)}`).join('; ')}`)
            }
            workingSet.unreachable.forEach(({ directory, reason, files, bytes }) => lines.push(`- unreachable: ${arm}/workingSet/${directory}, ${tallyCell({ files, bytes })}: ${reason}`))
            workingSet.severalShapes.forEach(({ directory, files }) => lines.push(`- several shapes: ${arm}/workingSet/${directory} holds ${files} entries`))
            workingSet.copies.forEach(({ node, path, from, count, bytes }) => lines.push(`- copy: ${arm} ${node} ${path}, from ${from}: ${plural(count, 'part')}, ${readableBytes(bytes)} (compact)`))
        })
        size.arms.forEach(({ arm, sampleScratch }) => {
            if (sampleScratch.files > 0) {
                lines.push(`- sample scratch: ${arm}/sampleScratch, ${tallyCell(sampleScratch)}${sampleScratch.oldest === undefined ? '' : `, oldest ${sampleScratch.oldest.id} (${sampleScratch.oldest.takenAt})`}: delete once read (prune)`)
            }
        })
        lines.push('', `**Archive:** ${tallyCell(size.archive)} in ${plural(size.archive.keeps.length, 'keep')}; duplicated across keeps ${tallyCell(size.archive.duplicated)}.`)
        if (size.archive.keeps.length > 0) {
            lines.push(
                '',
                '| Keep | Kind | Kept at | Arm | Entries | Size | Estimated packed | Reason |',
                '| --- | --- | --- | --- | --- | --- | --- | --- |',
                ...size.archive.keeps.map(({ id, kind, keptAt, arm, entries, files, bytes, estimate, reason }) => `| ${id} | ${kind} | ${keptAt} | ${arm} | ${entries} | ${tallyCell({ files, bytes })} | ${readableBytes(estimate)} | ${reason} |`),
            )
        }
        const { goldens, named } = size.expectations
        if (size.overSetpoint.length > 0) {
            lines.push('', '**Over setpoint:**', ...size.overSetpoint.map(({ what, estimate, setpoint, act }) => `- ${what}: ≈${readableBytes(estimate)} packed, over ${readableBytes(setpoint)}: ${act}`))
        }
        lines.push('', `**Expectations:** goldens ${tallyCell(goldens)} (${goldens.current} current; older versions ${tallyCell(goldens.history)}); named inputs ${tallyCell(named)}${named.names.length === 0 ? '' : `: ${named.names.join(', ')}`}.`)
        return lines.join('\n')
    })
    if (sizes.length > 1) {
        const total = sizes.reduce((sum, { committed, ignored }) => ({
            committed: add(sum.committed, committed), estimate: sum.estimate + committed.estimate, ignored: add(sum.ignored, ignored),
        }), { committed: NONE, estimate: 0, ignored: NONE })
        sections.push(`## All studies\n\nCommitted ${tallyCell(total.committed)}, ≈${readableBytes(total.estimate)} packed; ignored ${tallyCell(total.ignored)}.`)
    }
    return sections.join('\n\n')
}

/** `graph-size`'s arguments: every study, one study, or one study's one arm. */
export const parseSizeArgs = (
    argv: readonly string[], studies: Readonly<Record<string, Study>>,
): { studyIds: string[]; arm?: string } | { problems: string[] } => {
    const [studyId, arm, ...rest] = argv
    if (rest.length > 0) {
        return { problems: [`unexpected arguments ${rest.join(' ')}`] }
    }
    if (studyId === undefined) {
        return { studyIds: Object.keys(studies) }
    }
    if (studies[studyId] === undefined) {
        return { problems: [`the study must be one of: ${Object.keys(studies).join(', ')}`] }
    }
    return { studyIds: [studyId], ...(arm === undefined ? {} : { arm }) }
}

/** A size narrowed to one arm, where the CLI names one. */
export const onlyArm = (size: StudySize, arm: string): StudySize => ({ ...size, arms: size.arms.filter((found) => found.arm === arm) })

/** For a CLI's footer: the study's size line, read from disk now. */
export const footerFor = (studyId: string, study: Pick<Study, 'root' | 'templates'>): string => sizeLine(recordSizes(studyId, study))
