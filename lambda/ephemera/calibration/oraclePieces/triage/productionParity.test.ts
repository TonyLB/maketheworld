//
// The parity sensor for steelThreadPipeline Slice 1 (taskPlanning/lambda/ephemera/dataSource/actions/AGENT.steelThreadPipeline.planning.md):
// triage's G41 path moved to production code, and Micro must still be shown what it was shown before the move. For every corpus row, this
// test takes:
// - the render hash of each of the three prompts (branch, reach, grounding): what the model is shown, instructions included;
// - the parsed outputs of `readBranch` and `buildGrounding`, read from the g41 keep's archived replies on today's renders.
// It compares them with fixtures/productionParity.g41.json, written from the calibration nodes before the move (2026-12-18), along two
// paths:
// - the study's: `triageGroundingTemplate`'s nodes under g41's configuration (records/arms/g41/config/), the scene its `sceneModel` node
//   builds from the row's fixture;
// - production's: the production nodes (dataSource/actions/triage/nodes.ts) on their built-in configuration, G41's, over the fixture's scene
//   model.
// Reach's reader is not held here: it changed by design (STP-9, read on the live grounding).
//
// To rewrite the fixture, run this file with TRIAGE_PARITY_WRITE=1, on the study's path. Do that only for a change meant to move what Micro
// is shown, never to pass a move.
//
import { existsSync, readFileSync, writeFileSync } from 'fs'
import { resolve } from 'path'
import { type PromptOutput, renderPrompt } from '../../../llm/graph'
import {
    branchNode, buildGroundingNode, groundingNode, reachNode, readBranchNode,
    TRIAGE_BRANCH_CONFIG, TRIAGE_GROUNDING_CONFIG, TRIAGE_REACH_CONFIG,
    type TriageBranchConfig, type TriagePromptConfig, type TriageReachConfig,
} from '../../../dataSource/actions/triage/nodes'
import type { SceneModel } from '../../../dataSource/positions/ludicCache/sceneModel'
import { fixtureScene } from '../../pieceProbe/viewedRender'
import { triageCorpus } from './corpus'
import { triageGroundingTemplate } from './graphTemplates'

const RECORDS = resolve(__dirname, 'records')
const FIXTURE = resolve(__dirname, 'fixtures', 'productionParity.g41.json')
const KEEP = '20261213T134910Z-g41'

type Configs = { branch: TriageBranchConfig; reach: TriageReachConfig; grounding: TriagePromptConfig }

const configOf = <C>(node: string): C => (JSON.parse(readFileSync(resolve(RECORDS, 'arms', 'g41', 'config', `${node}.json`), 'utf8')) as { base: C }).base

const G41_ARM: Configs = { branch: configOf('branch'), reach: configOf('reach'), grounding: configOf('grounding') }
const BUILT_IN: Configs = { branch: TRIAGE_BRANCH_CONFIG, reach: TRIAGE_REACH_CONFIG, grounding: TRIAGE_GROUNDING_CONFIG }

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

/** The study's scene for a row: its template's `sceneModel` node run on the row's fixture role. */
const studyScene = async (fixture: string): Promise<SceneModel> => {
    const built = await triageGroundingTemplate.nodes.sceneModel.node.run({ scene: { fixture } }, undefined)
    if (!('value' in built)) {
        throw new Error(`sceneModel refused ${fixture}`)
    }
    return built.value
}

const studyNodes = triageGroundingTemplate.nodes

/** A row's parity along one path: the scene it builds and the configurations it runs. */
const rowParity = async (row: string, scene: SceneModel, configs: Configs): Promise<RowParity> => {
    const { command } = triageCorpus[row]
    const roots = { scene, command }
    const shown = {
        branch: await renderPrompt(studyNodes.branch.node, roots, configs.branch),
        reach: await renderPrompt(studyNodes.reach.node, roots, configs.reach),
        grounding: await renderPrompt(studyNodes.grounding.node, roots, configs.grounding),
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
        ...(branchPayload === undefined ? {} : { readBranch: await studyNodes.readBranch.node.run({ payload: branchPayload, command }, undefined) }),
        ...(groundingPayload === undefined ? {} : { buildGrounding: await studyNodes.buildGrounding.node.run({ payload: groundingPayload, ...roots }, undefined) }),
    }
}

const studyParity = async (row: string) => rowParity(row, await studyScene(triageCorpus[row].fixture), G41_ARM)
const productionParity = async (row: string) => rowParity(row, await fixtureScene(triageCorpus[row].fixture), BUILT_IN)

const rows = Object.keys(triageCorpus)

describe('triage G41 parity across the move to production (steelThreadPipeline Slice 1)', () => {
    if (process.env.TRIAGE_PARITY_WRITE === '1') {
        it('writes the fixture', async () => {
            const parity = Object.fromEntries(await Promise.all(rows.map(async (row) => [row, await studyParity(row)] as const)))
            writeFileSync(FIXTURE, `${JSON.stringify(parity, null, 4)}\n`)
        })
        return
    }

    const expected = existsSync(FIXTURE) ? JSON.parse(readFileSync(FIXTURE, 'utf8')) as Record<string, RowParity> : {}

    it('holds every corpus row', () => {
        expect(Object.keys(expected).sort()).toEqual([...rows].sort())
    })

    it('runs the production nodes in the study', () => {
        expect([studyNodes.branch.node, studyNodes.readBranch.node, studyNodes.reach.node, studyNodes.grounding.node, studyNodes.buildGrounding.node])
            .toEqual([branchNode, readBranchNode, reachNode, groundingNode, buildGroundingNode])
    })

    it.each(rows)('%s: the study, under g41\'s arm, the same renders and readings of the keep\'s replies', async (row) => {
        expect(await studyParity(row)).toEqual(expected[row])
    })

    it.each(rows)('%s: production, on its built-in configuration, the same', async (row) => {
        expect(await productionParity(row)).toEqual(expected[row])
    })
})
