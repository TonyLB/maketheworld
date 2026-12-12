//
// Importing recorded replies into an arm (calibration/graphHarness/AGENT.md, "Importing"; the graph harness plan's step 7): a run whose
// model is the record. No model is called. The replies a study already has (a probe batch's) are brought into the working set's form by a
// refresh run (`runGraph`, in process, through `handleGraphRun`, one combination an invocation) whose model call is a lookup: the exact
// text a call of that row would send, to the reply the batch recorded for it. So every entry's provenance (its render hash, what it consumed, its configuration, its code version) is the
// library's, as a live run's would be, and every code node reads the replies as it reads a live run's.
//
// Three kinds of lookup:
// - **Recorded:** the batch sent this text and got this reply (or this error).
// - **Not asked:** the batch never made this call (a row its run left out); the call is refused, as the old tools saw a missing call.
// - **A miss:** the graph would send a text the batch never sent, though it made calls for that row, or sent one text with two replies. The
//   graph would pair a reply with a prompt it never answered, so the import fails whole, and nothing is recorded.
// A recorded reply the graph never asks for is a miss too: the graph makes calls the batch didn't, or doesn't make one it did.
//
import { canonicalJson, type Converse, type NodeConfigurations, type NodeId, type RunRequest, type Template } from '../../llm/graph'
import { handleGraphRun } from '../graphRun/handleGraphRun'
import { runGraph, type RunGraphReport, type StudyRecordsRoot } from './runGraph'
import { recordStore } from './store'

/** Where a recorded reply came from, to name it in a report. */
export type ReplySource = { file: string; cell: string; node: NodeId; key?: string }

/** One lookup: the text a call sends, and what the record holds for it. */
export type ReplayEntry = ReplySource & { system?: string; prompt: string } & ({ reply: string } | { error: string } | { notAsked: true })

export const REPLAY_MISS = 'replay: the record holds no reply to this text'
export const REPLAY_CONFLICT = 'replay: the record holds two different replies to this text'
export const NOT_ASKED = 'not asked in the recorded batch'

const textKey = ({ system, prompt }: { system?: string; prompt: string }): string => canonicalJson({ system: system ?? null, prompt })

type Looked = { entry: ReplayEntry; conflict?: ReplayEntry; used: boolean }

/** A model call that answers from the record, and what it was asked. */
export const replayConverse = (entries: readonly ReplayEntry[]) => {
    const table = new Map<string, Looked>()
    entries.forEach((entry) => {
        const key = textKey(entry)
        const found = table.get(key)
        const same = (a: ReplayEntry, b: ReplayEntry) => canonicalJson([('reply' in a ? a.reply : null), ('error' in a ? a.error : null), 'notAsked' in a])
            === canonicalJson([('reply' in b ? b.reply : null), ('error' in b ? b.error : null), 'notAsked' in b])
        if (found === undefined) {
            table.set(key, { entry, used: false })
        } else if (!same(found.entry, entry) && 'notAsked' in found.entry) {
            table.set(key, { entry, used: false })
        } else if (!same(found.entry, entry) && !('notAsked' in entry)) {
            found.conflict = entry
        }
    })
    const converse: Converse = async (call) => {
        const found = table.get(textKey(call))
        if (found === undefined) {
            return { error: REPLAY_MISS }
        }
        found.used = true
        if (found.conflict !== undefined) {
            return { error: REPLAY_CONFLICT }
        }
        const { entry } = found
        return 'reply' in entry ? { reply: entry.reply } : 'error' in entry ? { error: entry.error } : { error: NOT_ASKED }
    }
    /** The recorded replies (not the not-asked) the graph never asked for. */
    const unused = (): ReplySource[] => [...table.values()].filter(({ used, entry }) => !used && !('notAsked' in entry))
        .map(({ entry: { file, cell, node, key } }) => ({ file, cell, node, ...(key === undefined ? {} : { key }) }))
    return { converse, unused }
}

export type ImportArgs = {
    study: StudyRecordsRoot
    arm: string
    template: string
    request: RunRequest
    /** The arm's configurations, written to its `config/` once the import is known to reproduce. */
    configurations: Readonly<Record<NodeId, NodeConfigurations>>
    entries: readonly ReplayEntry[]
    /** The build entries record: `import`, by default, since no deployed build ran them. */
    build?: string
    templates?: Readonly<Record<string, Template>>
}

/** A miss: a prompt slot the record could not answer, or a reply the graph never asked for. */
export type ImportMiss = { combination?: string; node: NodeId; problems: string[] }

export type ImportReport =
    | { refusals: string[] }
    | { misses: ImportMiss[] }
    | { recorded: Extract<RunGraphReport, { batches: unknown }> }

/**
 * The record imported into an arm: a first run that records nothing (a probe under the import's configurations) finds every miss; with
 * none, the configurations are written and a refresh run records every slot. With any, nothing is written.
 */
export const importByReplay = async (args: ImportArgs): Promise<ImportReport> => {
    // One combination an invocation, each answered from its own row's entries alone: two rows may send the same text (a parse shown no
    // scene, a brace's call on the same phrase in the same scene) and have had different replies.
    const run = async (record: boolean) => {
        const replays = new Map(args.request.combinations.map((combination) => [combination, replayConverse(args.entries.filter(({ cell }) => cell === combination))]))
        const report = await runGraph({
            study: args.study,
            arm: args.arm,
            template: args.template,
            request: args.request,
            refresh: true,
            perCall: 1,
            ...(record ? {} : { probe: args.configurations }),
            ...(args.templates === undefined ? {} : { templates: args.templates }),
            send: async (payload) => {
                const [combination] = payload.request.combinations
                const replay = replays.get(combination)
                if (replay === undefined) {
                    throw new Error(`no replay for ${combination}`)
                }
                return handleGraphRun(JSON.parse(JSON.stringify(payload)) as Record<string, unknown>, {
                    converse: replay.converse, build: args.build ?? 'import', ...(args.templates === undefined ? {} : { templates: args.templates }),
                })
            },
        })
        // A row the request leaves out is not imported, so its replies are not asked for, and are no miss.
        return { report, unused: [...replays.values()].flatMap((replay) => replay.unused()) }
    }
    const first = await run(false)
    if ('refusals' in first.report) {
        return first.report
    }
    const misses: ImportMiss[] = [
        ...first.report.batches.filter(({ status }) => status === 'failed').map(({ combinations, problems }) => ({ node: '(batch)', problems: [`${combinations.join(', ')}: ${(problems ?? []).join('; ')}`] })),
        ...first.report.responses.flatMap((response) => Object.entries(response.outcomes).flatMap(([combination, outcomes]) => outcomes.flatMap((outcome) => (
            outcome.status === 'refused' && outcome.problems.some((problem) => problem.includes('replay: '))
                ? [{ combination, node: outcome.key.node, problems: outcome.problems.filter((problem) => problem.includes('replay: ')) }]
                : []
        )))),
        ...first.unused.map(({ file, cell, node, key }) => ({ combination: cell, node, problems: [`${file}: a reply${key === undefined ? '' : ` for ${key}`} the graph never asked for`] })),
    ]
    if (misses.length > 0) {
        return { misses }
    }
    const store = recordStore(args.study.root)
    Object.entries(args.configurations).forEach(([node, configurations]) => store.writeArmConfig(args.arm, node, configurations))
    const second = await run(true)
    if ('refusals' in second.report) {
        return second.report
    }
    return { recorded: second.report }
}
