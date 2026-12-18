//
// The parity sensor for steelThreadPipeline Slice 1 (taskPlanning/lambda/ephemera/dataSource/actions/AGENT.steelThreadPipeline.planning.md):
// triage's G41 path moves to production code, and the study must still show Micro what it showed before the move. So for every corpus
// row this test takes, under g41's configuration (records/arms/g41/config/):
// - the render hash of each of the three prompts (branch, reach, grounding): what the model is shown, instructions included;
// - the parsed outputs of `readBranch` and `buildGrounding`, read from the g41 keep's archived replies on today's renders.
// It compares them with fixtures/productionParity.g41.json, which was written from the calibration nodes before the move (2026-12-18).
// Reach's reader is not held here: it changes by design (STP-9, read on the live grounding).
//
// To rewrite the fixture, run this file with TRIAGE_PARITY_WRITE=1. Do that only for a change meant to move what Micro is shown, never to
// pass the move.
//
import { existsSync, readFileSync, writeFileSync } from 'fs'
import { resolve } from 'path'
import { type PromptOutput, renderPrompt } from '../../../llm/graph'
import { triageCorpus } from './corpus'
import { branch, type BranchConfig, buildGroundingAlone, type DraftConfig, grounding, reach, type ReachConfig, readBranch } from './graphNodes'

const RECORDS = resolve(__dirname, 'records')
const FIXTURE = resolve(__dirname, 'fixtures', 'productionParity.g41.json')
const KEEP = '20261213T134910Z-g41'

const configOf = <C>(node: string): C => (JSON.parse(readFileSync(resolve(RECORDS, 'arms', 'g41', 'config', `${node}.json`), 'utf8')) as { base: C }).base

const config = {
    branch: configOf<BranchConfig>('branch'),
    reach: configOf<ReachConfig>('reach'),
    grounding: configOf<DraftConfig>('grounding'),
}

type ArchivedEntry = { key: { node: string; combination: string }; kind: string; output: { value?: PromptOutput } }

/** The g41 keep's recorded reply for a prompt node and row, where the keep has one. */
const archived = (() => {
    const entries = JSON.parse(readFileSync(resolve(RECORDS, 'archive', KEEP, 'entries.json'), 'utf8')) as ArchivedEntry[]
    const replies = new Map(entries.filter(({ kind }) => kind === 'prompt').map(({ key, output }) => [`${key.node} ${key.combination}`, output.value]))
    return (node: string, row: string) => replies.get(`${node} ${row}`)
})()

type RowParity = {
    renderHash: { branch: string; reach: string; grounding: string }
    readBranch?: unknown
    buildGrounding?: unknown
}

const rowParity = async (row: string): Promise<RowParity> => {
    const { fixture, command } = triageCorpus[row]
    const roots = { scene: { fixture }, command }
    const shown = {
        branch: await renderPrompt(branch, roots, config.branch),
        reach: await renderPrompt(reach, roots, config.reach),
        grounding: await renderPrompt(grounding, roots, config.grounding),
    }
    /** A recorded reply as the reader's payload, beside today's render of its prompt. */
    const payloadOf = (node: 'branch' | 'grounding') => {
        const recorded = archived(node, row)
        return recorded === undefined ? undefined : { ...recorded, render: shown[node].render, ...(shown[node].body === undefined ? {} : { body: shown[node].body }) }
    }
    const branchPayload = payloadOf('branch')
    const groundingPayload = payloadOf('grounding')
    return {
        renderHash: { branch: shown.branch.renderHash, reach: shown.reach.renderHash, grounding: shown.grounding.renderHash },
        ...(branchPayload === undefined ? {} : { readBranch: await readBranch.run({ payload: branchPayload, ...roots }, undefined) }),
        ...(groundingPayload === undefined ? {} : { buildGrounding: await buildGroundingAlone.run({ payload: groundingPayload, ...roots }, undefined) }),
    }
}

const rows = Object.keys(triageCorpus)

describe('triage G41 parity across the move to production (steelThreadPipeline Slice 1)', () => {
    if (process.env.TRIAGE_PARITY_WRITE === '1') {
        it('writes the fixture', async () => {
            const parity = Object.fromEntries(await Promise.all(rows.map(async (row) => [row, await rowParity(row)] as const)))
            writeFileSync(FIXTURE, `${JSON.stringify(parity, null, 4)}\n`)
        })
        return
    }

    const expected = existsSync(FIXTURE) ? JSON.parse(readFileSync(FIXTURE, 'utf8')) as Record<string, RowParity> : {}

    it('holds every corpus row', () => {
        expect(Object.keys(expected).sort()).toEqual([...rows].sort())
    })

    it.each(rows)('%s: the same renders, and the same readings of the keep\'s replies', async (row) => {
        expect(await rowParity(row)).toEqual(expected[row])
    })
})
