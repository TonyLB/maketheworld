//
// Production triage's built-in configuration is G41's (steelThreadPipeline Slice 1): each prompt node's, instructions included, equals the
// g41 arm's `base` (records/arms/g41/config/*.json), so a production run sends what the g41 keep measured. A draft kept in the study is
// copied to dataSource/actions/triage/instructions.ts and nodes.ts, and this test says where the two part.
//
import { readFileSync } from 'fs'
import { resolve } from 'path'
import { TRIAGE_BRANCH_CONFIG, TRIAGE_GROUNDING_CONFIG, TRIAGE_REACH_CONFIG } from '../../../dataSource/actions/triage/nodes'

const g41 = (node: string): unknown => (JSON.parse(readFileSync(resolve(__dirname, 'records', 'arms', 'g41', 'config', `${node}.json`), 'utf8')) as { base: unknown }).base

describe('production triage\'s configuration is G41\'s', () => {
    it.each([
        ['branch', TRIAGE_BRANCH_CONFIG],
        ['reach', TRIAGE_REACH_CONFIG],
        ['grounding', TRIAGE_GROUNDING_CONFIG],
    ])('%s', (node, config) => {
        expect(config).toEqual(g41(node))
    })
})
