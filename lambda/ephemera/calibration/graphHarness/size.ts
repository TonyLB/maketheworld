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
//
// Bytes are files' sizes on disk (pretty-printed JSON), not git's packed sizes. Committed and ignored are told apart (GH-7): working sets
// are local and replaced, everything else stays in git's history.
//
import { existsSync, readdirSync, statSync } from 'fs'
import { join } from 'path'
import { slotId, type Template } from '../../llm/graph'
import { graphTemplates } from '../graphRun/templates'
import { listKeeps, readLineage } from './archive'
import type { KeepKind } from './records'
import { recordStore } from './store'
import type { Study } from './studies'

export type FileTally = { files: number; bytes: number }

export type UnreachableEntries = FileTally & { directory: string; reason: string }

export type ArmSize = {
    arm: string
    /** Ignored. The build mark counts in the total, not in any node's. */
    workingSet: FileTally & {
        byNode: Readonly<Record<string, FileTally>>
        unreachable: readonly UnreachableEntries[]
        /** `<node>[@variant]/<combination>` directories holding more than one entry: often legitimate (a pinned upstream beside a live one). */
        severalShapes: readonly { directory: string; files: number }[]
    }
    /** Committed. */
    measurements: FileTally & { kept: number; unkept: number; oldestUnkept?: { id: string; takenAt: string } }
}

export type KeepSize = FileTally & { id: string; arm: string; kind: KeepKind; reason: string; keptAt: string; entries: number }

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
    committed: FileTally
    ignored: FileTally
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

const filesIn = (path: string): string[] => (existsSync(path) ? readdirSync(path).filter((name) => name.endsWith('.json')) : [])

const armSize = (root: string, arm: string, templateNodes: ReadonlySet<string>): ArmSize => {
    const store = recordStore(root)
    const base = join(root, 'arms', arm, 'workingSet')
    const config = store.readArmConfig(arm)
    const directories = subdirectories(base).map((name) => {
        const [node, variant] = name.split('@')
        return { name, node, variant, tally: tallyOf(join(base, name)) }
    })
    const unreachable = directories.flatMap(({ name, node, variant, tally }): UnreachableEntries[] => {
        if (!templateNodes.has(node)) {
            return [{ directory: name, reason: `${node} is in none of the study's templates`, ...tally }]
        }
        if (variant !== undefined && config[node]?.variants?.[variant] === undefined) {
            return [{ directory: name, reason: `variant ${variant} is not in the arm's config for ${node}`, ...tally }]
        }
        return []
    })
    const severalShapes = directories.flatMap(({ name }) => subdirectories(join(base, name)).flatMap((combination) => {
        const files = filesIn(join(base, name, combination)).length
        return files > 1 ? [{ directory: `${name}/${combination}`, files }] : []
    }))
    const byNode = directories.reduce<Record<string, FileTally>>((sum, { node, tally }) => ({ ...sum, [node]: add(sum[node] ?? NONE, tally) }), {})
    const measurements = store.listMeasurements(arm)
    const unkept = measurements.filter(({ keep }) => keep === undefined).sort((a, b) => a.takenAt.localeCompare(b.takenAt))
    return {
        arm,
        workingSet: { ...tallyOf(base), byNode, unreachable, severalShapes },
        measurements: {
            ...tallyOf(join(root, 'arms', arm, 'measurements')),
            kept: measurements.length - unkept.length,
            unkept: unkept.length,
            ...(unkept.length === 0 ? {} : { oldestUnkept: { id: unkept[0].id, takenAt: unkept[0].takenAt } }),
        },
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
        return { ...kept, entries: entries.length, ...tallyOf(join(root, 'archive', kept.id)), duplicated }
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
export const recordSizes = (studyId: string, study: Pick<Study, 'root' | 'templates'>, templates: Readonly<Record<string, Template>> = graphTemplates): StudySize => {
    const templateNodes = new Set(study.templates.flatMap((id) => Object.keys(templates[id]?.nodes ?? {})))
    const arms = subdirectories(join(study.root, 'arms')).sort().map((arm) => armSize(study.root, arm, templateNodes))
    const ignored = arms.reduce((sum, { workingSet }) => add(sum, workingSet), NONE)
    const whole = tallyOf(study.root)
    return {
        study: studyId,
        arms,
        archive: archiveSize(study.root),
        expectations: expectationsSize(study.root),
        committed: { files: whole.files - ignored.files, bytes: whole.bytes - ignored.bytes },
        ignored,
    }
}

/** Bytes for reading: B, KB, MB, with one decimal past bytes. */
export const readableBytes = (bytes: number): string => (
    bytes < 1024 ? `${bytes} B` : bytes < 1024 * 1024 ? `${(bytes / 1024).toFixed(1)} KB` : `${(bytes / (1024 * 1024)).toFixed(1)} MB`
)

const plural = (n: number, one: string, many = `${one}s`): string => `${n} ${n === 1 ? one : many}`

/** One line: what a CLI that wrote records prints after, so growth is seen at the moment it happens. */
export const sizeLine = (size: StudySize): string => {
    const unreachable = size.arms.reduce((sum, { workingSet }) => sum + workingSet.unreachable.reduce((inner, { files }) => inner + files, 0), 0)
    const measurements = size.arms.reduce((sum, { measurements: { kept, unkept } }) => ({ kept: sum.kept + kept, unkept: sum.unkept + unkept }), { kept: 0, unkept: 0 })
    const openQuestions = size.archive.keeps.filter(({ kind }) => kind === 'openQuestion').length
    return [
        `records (${size.study}): working sets ${readableBytes(size.ignored.bytes)} in ${plural(size.arms.length, 'arm')}${unreachable === 0 ? '' : `, ${plural(unreachable, 'unreachable entry', 'unreachable entries')}`}`,
        `${plural(measurements.kept + measurements.unkept, 'measurement')} (${measurements.unkept} unkept)`,
        `archive ${readableBytes(size.archive.bytes)} in ${plural(size.archive.keeps.length, 'keep')}${openQuestions === 0 ? '' : ` (${openQuestions} open)`}`,
        `committed ${readableBytes(size.committed.bytes)}`,
    ].join('; ')
}

const tallyCell = ({ files, bytes }: FileTally): string => `${files} / ${readableBytes(bytes)}`

/** The whole report, as markdown, for one study or several. */
export const sizeMarkdown = (sizes: readonly StudySize[]): string => {
    const sections = sizes.map((size) => {
        const lines = [
            `## ${size.study}`,
            '',
            `Committed ${tallyCell(size.committed)}; ignored (working sets) ${tallyCell(size.ignored)}. Files / raw bytes on disk, not git's packed size.`,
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
        })
        lines.push('', `**Archive:** ${tallyCell(size.archive)} in ${plural(size.archive.keeps.length, 'keep')}; duplicated across keeps ${tallyCell(size.archive.duplicated)}.`)
        if (size.archive.keeps.length > 0) {
            lines.push(
                '',
                '| Keep | Kind | Kept at | Arm | Entries | Size | Reason |',
                '| --- | --- | --- | --- | --- | --- | --- |',
                ...size.archive.keeps.map(({ id, kind, keptAt, arm, entries, files, bytes, reason }) => `| ${id} | ${kind} | ${keptAt} | ${arm} | ${entries} | ${tallyCell({ files, bytes })} | ${reason} |`),
            )
        }
        const { goldens, named } = size.expectations
        lines.push('', `**Expectations:** goldens ${tallyCell(goldens)} (${goldens.current} current; older versions ${tallyCell(goldens.history)}); named inputs ${tallyCell(named)}${named.names.length === 0 ? '' : `: ${named.names.join(', ')}`}.`)
        return lines.join('\n')
    })
    if (sizes.length > 1) {
        const total = sizes.reduce((sum, { committed, ignored }) => ({ committed: add(sum.committed, committed), ignored: add(sum.ignored, ignored) }), { committed: NONE, ignored: NONE })
        sections.push(`## All studies\n\nCommitted ${tallyCell(total.committed)}; ignored ${tallyCell(total.ignored)}.`)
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
