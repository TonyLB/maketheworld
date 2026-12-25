import { mkdtempSync, rmSync } from 'fs'
import { tmpdir } from 'os'
import { join, resolve } from 'path'
import { renderPrompt, type Converse, type PromptOutput } from '../../llm/graph'
import { grade, sample } from '../graphHarness/grade'
import { runGraph } from '../graphHarness/runGraph'
import { recordStore } from '../graphHarness/store'
import { studies } from '../graphHarness/studies'
import { handleGraphRun } from '../graphRun/handleGraphRun'
import { renderPlanForGenerator, type ActionPlan } from '../../dataSource/actions/actionPlan/actionPlan'
import { PLAY_BY_PLAY_OPTIONS, PLAY_BY_PLAY_BINDER, playByPlayCells, playByPlayContract, playByPlayPlans, renderPlayByPlay } from '../imaginationPieces/playByPlay'
import { assembleDraft } from '../pieceProbe/assembleDraft'
import { promptFor } from '../pieceProbe/oraclePiece'
import type { PieceRequest, PieceState } from '../pieceProbe/piecePart'
import { readFileSync } from 'fs'
import { PLAY_BY_PLAY_CONFIG, playByPlayPrompt, READ_PLAY_BY_PLAY_CONFIG, readPlayByPlay, type PlayByPlayConfig } from './graphHop'
import { combinationOfCell, ORACLE_DRAFTS, oracleDraftConfig, PLAY_BY_PLAY_PROMPT_CELLS } from './graphStudy'
import { playByPlayClaims } from './playByPlayClaims'
import { planRubrics } from './planRubrics'

const study = studies.oracle
const DRAFTS = resolve(__dirname, '..', '..', ORACLE_DRAFTS)
const cellIds = Object.keys(playByPlayCells)

/** A combination's roots as the lambda receives them: the corpus elements' content, through JSON. */
const rootsOf = (cell: string): { state: PieceState; request: PieceRequest } => {
    const { roles } = study.corpus.combinations[combinationOfCell(cell)]
    const content = (role: string) => JSON.parse(JSON.stringify(study.corpus.elements[roles[role]].content))
    return { state: content('state'), request: content('request') }
}

const draft32 = (): PlayByPlayConfig => {
    const made = oracleDraftConfig('playByPlay', '32', undefined, DRAFTS)
    if ('problems' in made) {
        throw new Error(made.problems.join('; '))
    }
    return made.config as PlayByPlayConfig
}

describe('the play-by-play hop', () => {
    it('holds every cell as a combination, its id with / made ., its cell named in the lineage', () => {
        expect(Object.keys(study.corpus.combinations).sort()).toEqual(cellIds.map(combinationOfCell).sort())
        cellIds.forEach((cell) => {
            const combination = combinationOfCell(cell)
            const own = study.expectations.filter((expectation) => expectation.combination === combination)
            const { claims, byHand } = playByPlayClaims[cell]
            expect(own.map(({ id }) => id)).toEqual([...claims.map(({ suffix }) => `${combination}:readPlayByPlay:${suffix}`), `${combination}:readPlayByPlay:byHand`])
            own.forEach((expectation) => expect(expectation).toMatchObject({ node: 'readPlayByPlay', from: `playByPlay cell ${cell} (${playByPlayCells[cell].source})` }))
            expect(own[own.length - 1]).toMatchObject({ rubric: { name: 'byHand' }, note: byHand })
            claims.forEach(({ rubric }) => expect(Object.keys(study.rubrics ?? {})).toContain(rubric.name))
        })
        expect(study.expectations).toHaveLength(cellIds.reduce((sum, cell) => sum + playByPlayClaims[cell].claims.length + 1, 0))
        expect(playByPlayClaims['OC-20/concession'].claims.map(({ suffix }) => suffix)).toEqual(['expanded', 'chainOutOfPlacement', 'wall1Unmoved', 'proposalKept'])
        expect(PLAY_BY_PLAY_PROMPT_CELLS.every((id) => id in study.corpus.combinations)).toBe(true)
    })

    it.each(['OC-20/concession', 'OC-20/proposed'] as const)('%s: its proposalKept claim, made from its plan, passes on the plan unrevised', (cell) => {
        const { rubric } = playByPlayClaims[cell].claims.find(({ suffix }) => suffix === 'proposalKept')!
        expect(planRubrics.proposalKept(rubric.params, playByPlayPlans[cell])).toEqual({ outcome: 'right', note: 'not revised, the proposal not stale' })
    })

    it('keeps each state and request whole through JSON, as the lambda receives them', () => {
        cellIds.forEach((cell) => {
            const { inputs: { fixture, plan, target, missing, alsoShown } } = playByPlayCells[cell]
            const { state, request } = rootsOf(cell)
            expect(JSON.stringify(state)).toBe(JSON.stringify({ fixture, plan, things: [], alsoShown }))
            expect(request).toEqual({ kind: 'action', target, missing })
        })
    })

    it.each(cellIds)('%s: sends the prompt the piece probe sent, byte for byte (the instructions, a blank line, the render)', async (cell) => {
        const config = draft32()
        const probeRender = await renderPlayByPlay(playByPlayCells[cell], PLAY_BY_PLAY_OPTIONS)
        const rendered = await renderPrompt(playByPlayPrompt, rootsOf(cell), config)
        expect(rendered.delivery).toBe('user')
        expect(rendered.prompt).toBe(promptFor(config.instructions, { rendered: probeRender }).prompt)
        expect(rendered.body).toBe(probeRender)
    })

    it('builds draft 32 as assemble-draft does, on the built-in base: Micro at 0.1, the piece\'s cap and default wording', () => {
        const ask = readFileSync(resolve(DRAFTS, '32.ask.txt'), 'utf8')
        const assembled = assembleDraft(ask, undefined)
        expect(typeof assembled).not.toBe('string')
        expect(draft32()).toEqual({ ...PLAY_BY_PLAY_CONFIG, instructions: (assembled as { instructions: string }).instructions })
        expect(PLAY_BY_PLAY_CONFIG).toMatchObject({ model: 'NovaMicro', temperature: 0.1, maxTokens: 1024, scene: 'explicit' })
    })

    it('puts a core in an ask\'s slot (<ask>+<core>), and keeps the arm\'s base where it has one', () => {
        const core = readFileSync(resolve(DRAFTS, '..', 'imaginationCore', '2.txt'), 'utf8')
        const assembled = assembleDraft(readFileSync(resolve(DRAFTS, '11.ask.txt'), 'utf8'), core) as { instructions: string }
        const current = { ...PLAY_BY_PLAY_CONFIG, scene: 'judge', instructions: 'old' }
        expect(oracleDraftConfig('playByPlay', '11+2', current, DRAFTS)).toEqual({ config: { ...current, instructions: assembled.instructions } })
    })

    it.each([
        ['a node that takes no draft', 'readPlayByPlay', '32', /readPlayByPlay takes no draft/],
        ['a misnamed draft', 'playByPlay', '32+', /name it <ask> or <ask>\+<core>/],
        ['a missing ask', 'playByPlay', 'nope', /nope\.ask\.txt is not there/],
        ['an ask with a slot and no core', 'playByPlay', '11', /must have no \{\{core\}\} line/],
    ])('refuses %s', (_, node, name, problem) => {
        const made = oracleDraftConfig(node, name, undefined, DRAFTS)
        expect('problems' in made && made.problems.join('\n')).toMatch(problem)
    })

    describe('its reader', () => {
        const reply = '```json\n{"says": "pick up [table1]", "intent": "pick up [table1]", "steps": [{"says": "grip [table1] by its edges"}, {"says": "lift [table1] straight up"}]}\n```'

        it.each(['OC-20', 'OC-20/concession', 'OC-20/proposed'])('%s: merges a reply as the probe\'s contract does, on the render alone', async (cell) => {
            const config = draft32()
            const roots = rootsOf(cell)
            const rendered = await renderPrompt(playByPlayPrompt, roots, config)
            const payload: PromptOutput = { reply, delivery: 'user', renderHash: rendered.renderHash, form: undefined, model: 'NovaMicro', temperature: 0.1, render: rendered.render, body: rendered.body }
            const read = await readPlayByPlay.run({ payload, ...roots }, READ_PLAY_BY_PLAY_CONFIG)
            const probe = playByPlayContract.parse(reply, { input: playByPlayCells[cell].inputs, rendered: await renderPlayByPlay(playByPlayCells[cell], PLAY_BY_PLAY_OPTIONS) })
            expect('value' in read).toBe(true)
            expect(JSON.stringify(read)).toBe(JSON.stringify(probe))
        })

        it('refuses a reply the contract refuses', async () => {
            const roots = rootsOf('OC-1')
            const payload: PromptOutput = { reply: 'no block here', delivery: 'user', renderHash: '', form: undefined, model: 'NovaMicro', temperature: 0.1, render: '', body: '' }
            expect(await readPlayByPlay.run({ payload, ...roots }, READ_PLAY_BY_PLAY_CONFIG)).toHaveProperty('problems')
        })

        it('names production\'s member in its built-in configuration, by name and version, and throws on a configuration naming none', () => {
            expect(readPlayByPlay.config).toEqual({ binder: { name: 'playByPlay', version: PLAY_BY_PLAY_BINDER.version } })
            const roots = rootsOf('OC-1')
            const payload: PromptOutput = { reply: 'no block here', delivery: 'user', renderHash: '', form: undefined, model: 'NovaMicro', temperature: 0.1, render: '', body: '' }
            expect(() => readPlayByPlay.run({ payload, ...roots }, { binder: { name: 'other', version: 1 } })).toThrow('No binder is named "other"')
        })
    })

    describe('end to end through the lambda\'s handler, with no model call', () => {
        let root: string
        beforeEach(() => { root = mkdtempSync(join(tmpdir(), 'oracleHop-')) })
        afterEach(() => rmSync(root, { recursive: true, force: true }))

        /** A model that answers each ask with its step restated as the answer, as OC-1b's answered cell wants. */
        const converse: Converse = async ({ prompt }) => {
            const target = /The step asked about: (\S+)/.exec(prompt)?.[1]
            const cell = cellIds.find((id) => playByPlayCells[id].inputs.target === target)
            const step = cell === undefined ? undefined : playByPlayCells[cell].inputs.plan.allSteps().find(({ path }) => path === target)
            return { reply: step === undefined ? 'no step' : `\`\`\`json\n${JSON.stringify({ says: step.says, intent: step.says })}\n\`\`\`` }
        }

        it('runs the six prompt cells, grades each merged plan on its cell\'s claims, and leaves the rest of the look-for to the reading', async () => {
            const local = { ...study, root }
            recordStore(root).writeArmConfig('pbp32', 'playByPlay', { base: draft32() })
            const request = { terminals: ['readPlayByPlay'], combinations: [...PLAY_BY_PLAY_PROMPT_CELLS] }
            const run = await runGraph({
                study: local, arm: 'pbp32', template: 'playByPlay', request,
                send: async (payload) => handleGraphRun(JSON.parse(JSON.stringify(payload)) as Record<string, unknown>, { converse, build: 'b1' }),
            })
            if ('refusals' in run) {
                throw new Error(run.refusals.join('; '))
            }
            expect(run.batches.every(({ status }) => status !== 'failed')).toBe(true)
            const graded = grade({ study: local, arm: 'pbp32', template: 'playByPlay', request, label: 'draft 32' })
            if ('refusals' in graded) {
                throw new Error(graded.refusals.join('; '))
            }
            // The fake model gives each step as the answer, with no sub-steps: expanded fails, the answered cell passes.
            expect(graded.measurement.verdicts.filter(({ outcome }) => outcome !== 'ungraded').map(({ expectation, outcome }) => `${expectation.replace(':readPlayByPlay', '')} ${outcome}`)).toEqual([
                'OC-1:expanded wrong', 'OC-1:gripEmpty wrong',
                'OC-1b:answer right', 'OC-1b:answered right',
                'OC-6:expanded wrong', 'OC-6:gripEmpty wrong', 'OC-6:table1Unmoved right',
                'OC-6.command:revisedInSays wrong', 'OC-6.command:saysNamesThem wrong', 'OC-6.command:saysNamesTea wrong', 'OC-6.command:intentNamesThem wrong', 'OC-6.command:table1Unmoved right',
                'OC-19:expanded wrong', 'OC-19:table1Unmoved right',
                'OC-20:expanded wrong', 'OC-20:chainOutOfPlacement right', 'OC-20:wall1Unmoved right',
            ])
            expect(graded.measurement.totals['node:readPlayByPlay']).toEqual({ right: 7, wrong: 10, ungraded: 6, refused: 0, of: 23 })
            const oc20 = graded.verdicts.find(({ expectation }) => expectation === 'OC-20:readPlayByPlay:byHand')
            expect(oc20).toMatchObject({ outcome: 'ungraded', note: playByPlayClaims['OC-20'].byHand })
            expect(renderPlanForGenerator(oc20?.given as ActionPlan).split('\n')).toEqual(expect.arrayContaining([
                'Step pick-up-table1: pick up [table1]', '  - already answers: how [table1] is held and lifted',
            ]))
        })

        it('samples the six prompt cells into a summary, and keeps what the hand reading needs in the scratch: replies and merged plans', async () => {
            const local = { ...study, root }
            recordStore(root).writeArmConfig('pbp32', 'playByPlay', { base: draft32() })
            const send = async (payload: unknown) => handleGraphRun(JSON.parse(JSON.stringify(payload)) as Record<string, unknown>, { converse, build: 'b1' })
            const combinations = [...PLAY_BY_PLAY_PROMPT_CELLS]
            const run = await runGraph({ study: local, arm: 'pbp32', template: 'playByPlay', request: { terminals: ['readPlayByPlay'], combinations }, send })
            if ('refusals' in run) {
                throw new Error(run.refusals.join('; '))
            }
            const sampled = await sample({
                study: local, arm: 'pbp32', template: 'playByPlay', request: { terminals: ['playByPlay', 'readPlayByPlay'], combinations }, send, times: 2, extent: 'node', label: 'draft 32',
            })
            if ('refusals' in sampled) {
                throw new Error(sampled.refusals.join('; '))
            }
            expect(sampled.measurement).not.toHaveProperty('verdicts')
            expect(sampled.measurement.perSample).toEqual([
                { 'node:readPlayByPlay': { right: 7, wrong: 10, ungraded: 6, refused: 0, of: 23 } },
                { 'node:readPlayByPlay': { right: 7, wrong: 10, ungraded: 6, refused: 0, of: 23 } },
            ])
            expect(sampled.measurement.cells.find(({ expectation }) => expectation === 'OC-20:readPlayByPlay:expanded')).toMatchObject({ outcomes: { wrong: 2 }, of: 2 })
            expect(sampled.measurement.cells.filter(({ expectation }) => expectation.endsWith(':byHand')).map(({ outcomes, of }) => `${outcomes.ungraded}/${of}`)).toEqual(combinations.map(() => '2/2'))
            const store = recordStore(root)
            store.writeSampleScratch(sampled.scratch)
            const scratch = store.readSampleScratch('pbp32', sampled.measurement.id)
            expect(store.listSampleScratch('pbp32')).toEqual([sampled.measurement.id])
            scratch?.samples.forEach(({ verdicts, outputs }) => {
                expect(outputs.filter(({ slot }) => slot.startsWith('playByPlay|')).map((output) => 'output' in output && (output.output as PromptOutput).reply))
                    .toEqual(combinations.map(() => expect.stringContaining('```json')))
                expect(outputs.filter(({ slot }) => slot.startsWith('readPlayByPlay|'))).toHaveLength(combinations.length)
                const oc20 = verdicts.find(({ expectation }) => expectation === 'OC-20:readPlayByPlay:byHand')
                expect(renderPlanForGenerator(oc20?.given as ActionPlan)).toContain('Step pick-up-table1: pick up [table1]')
            })
        })
    })
})
