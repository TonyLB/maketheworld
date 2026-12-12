//
// Promotion (calibration/graphHarness/AGENT.md, "Promotion"; GH-5): a reviewed result becomes a golden only by the user's deliberate act.
// The entry in the slot a request plans for the node is written as the node's next golden version for the combination, with where it
// came from; or, kept on purpose with no claim that it is right, as a named input. A code node's record carries the code version it was
// written under (the contract, GH-3), a list node's the list it was written over (`over`, the pairing check).
//
import { overFor, slotId, slotsFor, type RunRequest, type Template } from '../../llm/graph'
import { graphTemplates } from '../graphRun/templates'
import { slotsContext } from './context'
import type { Corpus, Golden, NamedInput } from './records'
import { recordStore } from './store'

export type PromoteArgs = {
    study: { root: string; corpus: Corpus }
    arm: string
    template: string
    /** Its pins and variants pick the slot; its terminals are replaced by the node. */
    request: RunRequest
    node: string
    /** Kept as a named input of this name, in place of a golden. */
    named?: string
    note?: string
    templates?: Readonly<Record<string, Template>>
}

export type Promoted = { combination: string; written: Golden | NamedInput }

/** Each of the request's combinations' entries for the node promoted to a golden, or a named input; refused where any has none, or refused. */
export const promote = (args: PromoteArgs): { promoted: Promoted[] } | { refusals: string[] } => {
    const templates = args.templates ?? graphTemplates
    const template = templates[args.template]
    if (template === undefined) {
        return { refusals: [`template ${args.template} is not registered; one of: ${Object.keys(templates).join(', ')}`] }
    }
    if (template.nodes[args.node] === undefined) {
        return { refusals: [`${args.template} has no node ${args.node}`] }
    }
    const store = recordStore(args.study.root)
    const context = slotsContext({ corpus: args.study.corpus, pins: store.pinIndex(), config: store.readArmConfig(args.arm) })
    const request: RunRequest = { ...args.request, terminals: [args.node] }
    const planned = slotsFor(template, request, context)
    if ('refusals' in planned) {
        return planned
    }
    const workingSet = store.workingSet(args.arm)
    const found = request.combinations.map((combination) => {
        const slot = planned.slots.find(({ key }) => key.node === args.node && key.combination === combination)
        return { combination, slot, entry: slot === undefined ? undefined : workingSet.get(slotId(slot.key)) }
    })
    const refusals = found.flatMap(({ combination, slot, entry }) => {
        if (slot === undefined) {
            return [`${args.node} in ${combination} is pinned by the request, so it has no entry to promote`]
        }
        if (entry === undefined) {
            return [`${args.node} in ${combination} has no entry: run it first`]
        }
        return 'problems' in entry.output ? [`${args.node} in ${combination} refused (${entry.output.problems.join('; ')}): a refusal is not promoted`] : []
    })
    if (refusals.length > 0) {
        return { refusals }
    }
    return {
        promoted: found.map(({ combination, slot, entry }) => {
            if (slot === undefined || entry === undefined || !('value' in entry.output)) {
                throw new Error('unreachable: refused above')
            }
            const over = overFor(template, request, context, args.node, combination)
            const record = {
                node: args.node,
                combination,
                output: entry.output.value,
                ...(entry.codeVersion === undefined ? {} : { contract: { codeVersion: entry.codeVersion } }),
                ...(over === undefined ? {} : { over }),
                ...(args.note === undefined ? {} : { note: args.note }),
            }
            if (args.named !== undefined) {
                const named: NamedInput = { ...record, name: args.named }
                store.writeNamed(named)
                return { combination, written: named }
            }
            return { combination, written: store.writeGolden({ ...record, from: { slot: slot.key, observedAt: entry.observedAt } }) }
        }),
    }
}
