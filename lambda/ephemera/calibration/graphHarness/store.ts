//
// The graph harness's record store (calibration/graphHarness/AGENT.md): the layers tools write, one JSON file per record, under a study's
// root in the GH-7 layout. The hand-written layers (the corpus, matcher-and-rubric expectations) are TypeScript modules per study, not here.
//
//   expectations/goldens/<node>/<combination>/v<n>.json        committed; one current (the highest n), the rest history
//   expectations/named/<node>/<combination>/<name>.json        committed
//   arms/<arm>/config/<node>.json                              committed: the node's base and variants (`NodeConfigurations`)
//   arms/<arm>/workingSet/<node>[@variant]/<combination>/<shape id>.json     ignored (`workingSet/`): one entry per slot
//   arms/<arm>/workingSet/.build.json                          ignored: the build the working set was last recorded from
//   arms/<arm>/measurements/<id>.json                          committed
//   arms/<arm>/sampleScratch/<measurement id>.json             ignored (`sampleScratch/`): a sample's verdicts and outputs, while read (GH-12)
//
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'fs'
import { dirname, join } from 'path'
import { canonicalJson, configHash, slotId, type NodeConfigurations, type NodeId, type Pin, type SlotKey } from '../../llm/graph'
import type { Entry, Golden, Measurement, NamedInput, SampleScratch } from './records'

/** The build a working set was recorded from, and the code versions it reported. */
export type BuildMark = { build: string; codeVersions: Readonly<Record<string, number>> }

/** The current goldens and every named input, loaded: what a walk's context and the coverage report look pins up in. */
export type PinIndex = { goldens: readonly Golden[]; named: readonly NamedInput[] }

/** A pin's record in a combination, or undefined where it was never provided. */
export const pinRecord = (index: PinIndex, combination: string, pin: Pin): Golden | NamedInput | undefined => (
    'golden' in pin
        ? index.goldens.find((golden) => golden.node === pin.golden && golden.combination === combination)
        : index.named.find((named) => named.node === pin.named && named.combination === combination && named.name === pin.name)
)

/** A configuration's hash, as an entry records it (`ConfigRef`): the library's, so the lambda and the local side hash alike. */
export { configHash }

const readJson = <T>(path: string): T => JSON.parse(readFileSync(path, 'utf8')) as T

const writeJson = (path: string, value: unknown): void => {
    mkdirSync(dirname(path), { recursive: true })
    writeFileSync(path, `${JSON.stringify(value, null, 2)}\n`)
}

/** The directories under a directory, or none where it does not exist. */
const subdirectories = (path: string): string[] => (existsSync(path) ? readdirSync(path, { withFileTypes: true }).filter((entry) => entry.isDirectory()).map(({ name }) => name) : [])

const jsonFiles = (path: string): string[] => (existsSync(path) ? readdirSync(path).filter((name) => name.endsWith('.json')) : [])

const goldenVersion = (file: string): number => Number(/^v(\d+)\.json$/.exec(file)?.[1] ?? Number.NaN)

/** The store for one study's root. */
export const recordStore = (root: string) => {
    const goldenDirectory = (node: NodeId, combination: string) => join(root, 'expectations', 'goldens', node, combination)
    const namedDirectory = (node: NodeId, combination: string) => join(root, 'expectations', 'named', node, combination)
    const arm = (name: string) => join(root, 'arms', name)
    const entryPath = (armName: string, key: SlotKey) => join(
        arm(armName), 'workingSet', `${key.node}${key.variant === undefined ? '' : `@${key.variant}`}`, key.combination, `${key.shape}.json`,
    )

    const goldenHistory = (node: NodeId, combination: string): Golden[] =>
        jsonFiles(goldenDirectory(node, combination))
            .filter((file) => !Number.isNaN(goldenVersion(file)))
            .sort((a, b) => goldenVersion(a) - goldenVersion(b))
            .map((file) => readJson<Golden>(join(goldenDirectory(node, combination), file)))

    const currentGolden = (node: NodeId, combination: string): Golden | undefined => {
        const history = goldenHistory(node, combination)
        return history[history.length - 1]
    }

    return {
        root,

        goldenHistory,
        currentGolden,

        /** A golden written as the next version of its node and combination's; the earlier ones stay, as history (GH-3). */
        writeGolden: (golden: Omit<Golden, 'version'>): Golden => {
            const written = { ...golden, version: (currentGolden(golden.node, golden.combination)?.version ?? 0) + 1 }
            writeJson(join(goldenDirectory(golden.node, golden.combination), `v${written.version}.json`), written)
            return written
        },

        readNamed: (node: NodeId, combination: string, name: string): NamedInput | undefined => {
            const path = join(namedDirectory(node, combination), `${name}.json`)
            return existsSync(path) ? readJson<NamedInput>(path) : undefined
        },

        writeNamed: (named: NamedInput): void => writeJson(join(namedDirectory(named.node, named.combination), `${named.name}.json`), named),

        /** Every current golden and every named input. */
        pinIndex: (): PinIndex => ({
            goldens: subdirectories(join(root, 'expectations', 'goldens')).flatMap((node) =>
                subdirectories(join(root, 'expectations', 'goldens', node)).flatMap((combination) => currentGolden(node, combination) ?? [])),
            named: subdirectories(join(root, 'expectations', 'named')).flatMap((node) =>
                subdirectories(join(root, 'expectations', 'named', node)).flatMap((combination) =>
                    jsonFiles(namedDirectory(node, combination)).map((file) => readJson<NamedInput>(join(namedDirectory(node, combination), file))))),
        }),

        /** An arm's configurations, by node: what `runTemplate` and the walk's variants read. */
        readArmConfig: (armName: string): Record<NodeId, NodeConfigurations> =>
            Object.fromEntries(jsonFiles(join(arm(armName), 'config')).map((file) =>
                [file.replace(/\.json$/, ''), readJson<NodeConfigurations>(join(arm(armName), 'config', file))])),

        writeArmConfig: (armName: string, node: NodeId, configurations: NodeConfigurations): void =>
            writeJson(join(arm(armName), 'config', `${node}.json`), configurations),

        /** A slot's entry, or undefined where it has none. */
        readEntry: (armName: string, key: SlotKey): Entry | undefined => {
            const path = entryPath(armName, key)
            if (!existsSync(path)) {
                return undefined
            }
            const entry = readJson<Entry>(path)
            return canonicalJson(entry.key) === canonicalJson(key) ? entry : undefined
        },

        /** An entry written into its slot, replacing the one there: a slot holds one entry (GH-4). */
        writeEntry: (armName: string, entry: Entry): void => writeJson(entryPath(armName, entry.key), entry),

        /** A slot emptied: its entry deleted, where it has one (a prune, a merge's move). */
        deleteEntry: (armName: string, key: SlotKey): void => rmSync(entryPath(armName, key), { force: true }),

        /** Every entry in an arm's working set, by slot id. */
        workingSet: (armName: string): Map<string, Entry> => {
            const base = join(arm(armName), 'workingSet')
            const entries = subdirectories(base).flatMap((node) =>
                subdirectories(join(base, node)).flatMap((combination) =>
                    jsonFiles(join(base, node, combination)).map((file) => readJson<Entry>(join(base, node, combination, file)))))
            return new Map(entries.map((entry) => [slotId(entry.key), entry]))
        },

        /** The build the arm's working set was last recorded from, with its code versions: GH-9's sensor for a missed version bump. */
        readBuildMark: (armName: string): BuildMark | undefined => {
            const path = join(arm(armName), 'workingSet', '.build.json')
            return existsSync(path) ? readJson<BuildMark>(path) : undefined
        },

        writeBuildMark: (armName: string, mark: BuildMark): void => writeJson(join(arm(armName), 'workingSet', '.build.json'), mark),

        writeMeasurement: (measurement: Measurement): void => writeJson(join(arm(measurement.arm), 'measurements', `${measurement.id}.json`), measurement),

        listMeasurements: (armName: string): Measurement[] =>
            jsonFiles(join(arm(armName), 'measurements')).map((file) => readJson<Measurement>(join(arm(armName), 'measurements', file))),

        /** A sample's scratch, written beside the arm's measurements in its ignored `sampleScratch/`; the path written. */
        writeSampleScratch: (scratch: SampleScratch): string => {
            const path = join(arm(scratch.arm), 'sampleScratch', `${scratch.measurement}.json`)
            writeJson(path, scratch)
            return path
        },

        /** An arm's sample scratch files, by measurement id. */
        listSampleScratch: (armName: string): string[] => jsonFiles(join(arm(armName), 'sampleScratch')).map((file) => file.replace(/\.json$/, '')),

        readSampleScratch: (armName: string, measurementId: string): SampleScratch | undefined => {
            const path = join(arm(armName), 'sampleScratch', `${measurementId}.json`)
            return existsSync(path) ? readJson<SampleScratch>(path) : undefined
        },

        deleteSampleScratch: (armName: string, measurementId: string): void => rmSync(join(arm(armName), 'sampleScratch', `${measurementId}.json`), { force: true }),
    }
}

export type RecordStore = ReturnType<typeof recordStore>
