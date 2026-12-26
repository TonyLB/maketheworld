import { runTemplate, type Converse } from '../../../llm/graph'
import { buildSceneFixture, sceneFixture } from '../../positions/ludicCache/sceneFixtures'
import { TRIAGE_G41_BRANCH_INSTRUCTIONS, TRIAGE_G41_GROUNDING_INSTRUCTIONS, TRIAGE_G41_REACH_INSTRUCTIONS } from './instructions'
import { buildGroundingNode } from './nodes'
import { TRIAGE_GROUNDING_BINDER } from './grounding'
import { triageTemplate } from './template'

/** G41's replies to "put the cup on the table" in teaTable (the g41 keep's, row T-4). */
const REPLIES = {
    branch: '```json\n{\n  "outcomes": [\n    "The player puts the cup on the table (done, a natural outcome)."\n  ]\n}\n```',
    grounding: 'Mentions: put {named(target): the cup} on {named(place): the table}.\n\nIn full: put {named(target): the cup} on {named(place): the table}.\n\nConsidered:\n"named(target): the cup":\n- [cup1] yes, it is the cup.\n"named(place): the table":\n- [table1] yes, it is the table.',
    reach: 'Affected:\n- Inherent: [cup1] is placed on [table1].\n\n```json\n{\n  "affects": {\n    "[cup1]": "inherent",\n    "[saucer1]": "stable"\n  }\n}\n```',
}

/** A model that answers each prompt by its instructions, with the grounding's reply given. */
const fakeModel = (grounding: string): Converse => async ({ prompt }) => ({
    reply: prompt.startsWith(TRIAGE_G41_BRANCH_INSTRUCTIONS) ? REPLIES.branch
        : prompt.startsWith(TRIAGE_G41_REACH_INSTRUCTIONS) ? REPLIES.reach
        : prompt.startsWith(TRIAGE_G41_GROUNDING_INSTRUCTIONS) ? grounding
        : 'unexpected prompt',
    cost: { ms: 0 },
})

const run = async (grounding: string) => {
    const fixture = sceneFixture('teaTable')
    const scene = (await buildSceneFixture(fixture)).scene({ exits: fixture.exits }).scene
    const result = await runTemplate(triageTemplate, { terminals: ['join', 'readReach'], combinations: ['T-4'] }, {
        combinations: { 'T-4': { scene, command: 'put the cup on the table' } },
        converse: fakeModel(grounding),
        calibration: true,
    })
    if ('refusals' in result) {
        throw new Error(result.refusals.join('; '))
    }
    return Object.fromEntries(result.outcomes['T-4'].map((outcome) => [outcome.key.node, outcome]))
}

describe('triageTemplate', () => {
    it('runs the three calls on G41\'s built-in configuration, reads them, and joins them', async () => {
        const outcomes = await run(REPLIES.grounding)
        expect(outcomes.readReach).toMatchObject({ status: 'done', output: { answer: 'nothing', affects: 'cup1' } })
        expect(outcomes.join).toMatchObject({ status: 'done', output: { kind: 'Yes', missing: [] } })
    })

    it('refuses reach with no grounding, and the join leaves both out', async () => {
        const outcomes = await run('no grounding here')
        expect(outcomes.buildGrounding).toMatchObject({ status: 'refused' })
        expect(outcomes.readReach).toMatchObject({ status: 'refused', problems: ['no grounding: reach is read on the grounding'] })
        expect(outcomes.join).toMatchObject({ status: 'done', output: { missing: ['grounding', 'reach'] } })
    })

    it('names the grounding\'s member in buildGrounding\'s built-in configuration, by name and version, and throws on a configuration naming none', async () => {
        expect(buildGroundingNode.config).toEqual({ binder: { name: 'triageGrounding', version: TRIAGE_GROUNDING_BINDER.version } })
        const fixture = sceneFixture('teaTable')
        const scene = (await buildSceneFixture(fixture)).scene({ exits: fixture.exits }).scene
        const payload = { reply: REPLIES.grounding, delivery: 'user', renderHash: '', form: undefined, model: 'NovaMicro', temperature: 0.1, render: '', body: '' } as const
        expect(() => buildGroundingNode.run({ payload, scene, command: 'put the cup on the table' }, { binder: { name: 'other', version: 1 } })).toThrow('No binder is named "other"')
    })
})
