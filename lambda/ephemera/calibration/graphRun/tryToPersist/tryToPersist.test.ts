import type { ContentBlock } from '@aws-sdk/client-bedrock-runtime'
import { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'fs'
import { tmpdir } from 'os'
import { join } from 'path'
import { tryToPersistNode, tryToPersistPrompt, persistSceneOf } from '../../../dataSource/actions/tryToPersist/tryToPersistNode'
import { DEFAULT_PERSIST_WORDING } from '../../../dataSource/actions/tryToPersist/persistWording'
import { explicitSceneText } from '../../../dataSource/actions/tryToPersist/sceneAfter'
import { sceneFixture } from '../../../dataSource/positions/ludicCache/sceneFixtures'
import { configHash, renderPrompt, type ConverseTools, type ConverseToolsCall } from '../../../llm/graph'
import { runGraph, type GraphRunSend } from '../../graphHarness/runGraph'
import { recordStore } from '../../graphHarness/store'
import { handleGraphRun } from '../handleGraphRun'
import { grade } from '../../graphHarness/grade'
import { studies } from '../../graphHarness/studies'
import { type ActionPlan } from '../../../dataSource/actions/actionPlan/actionPlan'
import { PersistPlan, isClassifiedPlan } from '../../../dataSource/actions/tryToPersist/persistPlan'
import { tryToPersistCases, tryToPersistCorpus } from './corpus'
import { TRY_TO_PERSIST_VARIANTS, tryToPersistEffects, tryToPersistPlans } from './corpusPlans'
import { tryToPersistRows } from './expectations'
import { tryToPersistDraftConfig } from './graphDrafts'
import { tryToPersistStudyNode } from './studyNode'
import { persistCriteriaNode } from './persistCriteria'

// The try-to-persist study end to end, with fake rounds: the local side runs the template through `GraphRun`, records what returns, and
// the trace rides in the response, never in the records.

/** A fake Micro for TP-10: moves the hammer onto the table, then finishes. */
const fakeMicro = () => {
    const calls: ConverseToolsCall[] = []
    const script: { name: string; input: Record<string, string> }[] = [
        { name: 'move', input: { thing: '[hammer1]', to: '[table1]', how: 'on' } },
        { name: 'finish', input: { narration: 'Robin puts the hammer on the table.' } },
    ]
    const converseTools: ConverseTools = async (call) => {
        calls.push(call)
        const step = script[calls.length - 1]
        if (step === undefined) {
            return { content: [{ text: 'Done.' }], stopReason: 'end_turn' }
        }
        return { content: [{ toolUse: { toolUseId: `t${calls.length}`, name: step.name, input: step.input } } as ContentBlock.ToolUseMember], stopReason: 'tool_use' }
    }
    return { calls, converseTools }
}

const filesUnder = (dir: string): string[] => readdirSync(dir, { withFileTypes: true })
    .flatMap((entry) => (entry.isDirectory() ? filesUnder(join(dir, entry.name)) : [join(dir, entry.name)]))

describe('the try-to-persist study', () => {
    let root: string
    beforeEach(() => { root = mkdtempSync(join(tmpdir(), 'tryToPersist-')) })
    afterEach(() => rmSync(root, { recursive: true, force: true }))

    const send = (converseTools: ConverseTools): GraphRunSend => async (payload) =>
        handleGraphRun(JSON.parse(JSON.stringify(payload)) as Record<string, unknown>, { converseTools, build: 'b1' })
    const run = (converseTools: ConverseTools) => runGraph({
        study: { root, corpus: tryToPersistCorpus }, arm: 'base', template: 'tryToPersist',
        request: { terminals: ['read'], combinations: ['TP-10'] }, send: send(converseTools),
    })

    it('has an expectation row for every case and variant, and a combination per case on its fixture', () => {
        expect(Object.entries(tryToPersistRows).filter(([, { expect: { placed } }]) => placed !== undefined).map(([id]) => id).sort()).toEqual([...Object.keys(tryToPersistCases), ...Object.keys(TRY_TO_PERSIST_VARIANTS)].sort())
        expect(tryToPersistCorpus.combinations['TP-10'].roles).toEqual({ fixture: 'teaTableHammerHeld', actorName: 'actor', plan: 'TP-10' })
    })

    it('gives every case and variant a plan element, a variant on its base case\'s fixture (persistPlanInput, PI-5)', () => {
        expect(Object.keys(tryToPersistPlans).sort()).toEqual([...Object.keys(tryToPersistCases), ...Object.keys(TRY_TO_PERSIST_VARIANTS)].sort())
        Object.entries(tryToPersistCorpus.combinations).filter(([id]) => id in tryToPersistPlans).forEach(([id, { roles }]) => {
            expect(tryToPersistCorpus.elements[roles.plan]).toMatchObject({ kind: 'plan', content: tryToPersistPlans[id] })
        })
        expect(tryToPersistCorpus.combinations['TP-2.expanded'].roles).toEqual({ fixture: 'teaTable', actorName: 'actor', plan: 'TP-2.expanded', effects: 'TP-2.expanded.effects' })
    })

    it('classifies the lasting split\'s seven cases by hand, every step durable since Slice 3c, and gives no other combination effects (LS-1)', () => {
        expect(Object.keys(tryToPersistEffects).sort()).toEqual(['TP-1', 'TP-19.pbp', 'TP-2.expanded', 'TP-3', 'TP-4', 'TP-5', 'TP-8'])
        Object.entries(tryToPersistEffects).forEach(([id, effects]) => {
            expect(isClassifiedPlan(PersistPlan.classified(tryToPersistPlans[id], effects))).toBe(true)
            expect(tryToPersistCorpus.combinations[id].roles.effects).toBe(`${id}.effects`)
            expect(tryToPersistCorpus.elements[`${id}.effects`]).toMatchObject({ kind: 'effects', content: effects })
        })
        // TP-19.pbp's tilt and turn upright, placement in space, durable since Slice 3c (LS-11 (6)): answered by outsideTheRecord.
        expect(Object.entries(tryToPersistEffects).filter(([, effects]) => Object.values(effects).includes('transient')).map(([id]) => id)).toEqual([])
        Object.entries(tryToPersistCorpus.combinations).filter(([id]) => !(id in tryToPersistEffects)).forEach(([, { roles }]) => {
            expect(roles.effects).toBeUndefined()
        })
    })

    it('names only things its fixture\'s scene has, or its plan improvises', async () => {
        const handlesIn = (text: string): string[] => [...text.matchAll(/\[([^\]]+)\]/g)].flatMap(([, inner]) => inner.split('|').map((handle) => handle.trim()))
        const textsOf = (items: readonly unknown[]): string[] => items.flatMap((item) => {
            const { says, items: inner, rules } = item as { says?: string; items?: unknown[]; rules?: { rule: string }[] }
            return [...(says === undefined ? [] : [says]), ...(rules ?? []).map(({ rule }) => `[${rule}]`), ...textsOf(inner ?? [])]
        })
        for (const [id, { roles }] of Object.entries(tryToPersistCorpus.combinations).filter(([, { roles: given }]) => given.fixture !== undefined)) {
            const plan = tryToPersistCorpus.elements[roles.plan].content as ActionPlan
            const { roomId, actorId, graphs, names, exits } = sceneFixture(roles.fixture)
            const { handles } = await persistSceneOf({ roomId, actorId, graphs, names, ...(exits !== undefined ? { exits } : {}) })
            const known = new Set([...handles.map(({ handle }) => handle), ...(plan.improvised ?? []).map(({ handle }) => handle)])
            const named = textsOf(plan.steps).flatMap(handlesIn)
            expect([id, named.filter((handle) => !known.has(handle))]).toEqual([id, []])
        }
    })

    it('builds TP-2.expanded as playByPlay\'s expansion: the player\'s step, then the cup to the table and the saucer onto it (PI-7)', () => {
        const [step] = tryToPersistPlans['TP-2.expanded'].steps
        expect(step).toMatchObject({ says: 'put [saucer1] on [cup1]', suppliedBy: 'player' })
        expect(step.items.filter(({ kind }) => kind === 'step').map((item) => (item as { says: string }).says)).toEqual([
            'take [cup1] off [saucer1] and put it on [table1]', 'put [saucer1] on top of [cup1]',
        ])
    })

    it('runs the case through the try-to-persist node and its reader, returning the trace but recording none', async () => {
        const micro = fakeMicro()
        const report = await run(micro.converseTools)
        if ('refusals' in report) {
            throw new Error(report.refusals.join('; '))
        }
        const [response] = report.responses
        expect(response.calls).toBe(3)
        expect(micro.calls[0]).toMatchObject({ model: 'NovaMicro', temperature: 0, topK: 1, tools: [{ name: 'move' }, { name: 'finish' }, { name: 'cannotRecord' }] })

        const attempt = response.outcomes['TP-10'].find(({ key }) => key.node === 'attempt') as { traces?: { trace: unknown[] }[] }
        expect(attempt.traces?.[0].trace).toHaveLength(3)
        expect(response.outcomes['TP-10'].find(({ key }) => key.node === 'read')).toMatchObject({
            output: { kind: 'act', moves: [{ moved: 'OBJECT#Hammer', from: 'CHARACTER#Actor', to: 'OBJECT#Table', hostingKind: 'On' }], narration: 'Robin puts the hammer on the table.' },
        })

        const recorded = [...recordStore(root).workingSet('base').values()]
        expect(recorded.map(({ key }) => key.node).sort()).toEqual(['attempt', 'read', 'scene'])
        const written = filesUnder(root).map((file) => readFileSync(file, 'utf8'))
        expect(written.some((text) => text.includes('"traces"') || text.includes('"trace"') || text.includes('toolUseId'))).toBe(false)
    })

    it('prompts with the fixture\'s scene, the actor\'s name and the case\'s plan', async () => {
        const micro = fakeMicro()
        await run(micro.converseTools)
        const { roomId, actorId, graphs, names } = sceneFixture('teaTableHammerHeld')
        const { scene } = await persistSceneOf({ roomId, actorId, graphs, names })
        expect(micro.calls[0].messages[0].content).toEqual([{ text: tryToPersistPrompt(explicitSceneText(scene), 'Robin', tryToPersistPlans['TP-10']) }])
        expect(micro.calls[0].messages[0].content?.[0]).toMatchObject({ text: expect.stringContaining('The plan:\nStep: put [hammer1] on [table1]\n  - intent: Put the hammer on the table.') })
    })

    it('reuses the recorded attempt on a second run, with no round and no trace', async () => {
        await run(fakeMicro().converseTools)
        const again = fakeMicro()
        const report = await run(again.converseTools)
        if ('refusals' in report) {
            throw new Error(report.refusals.join('; '))
        }
        expect(again.calls).toHaveLength(0)
        const attempt = report.responses[0].outcomes['TP-10'].find(({ key }) => key.node === 'attempt')
        expect(attempt).toMatchObject({ origin: 'reused' })
        expect(attempt).not.toHaveProperty('traces')
    })

    it('grades the run on where it left things: TP-10\'s hammer on the table is right', async () => {
        const request = { terminals: ['placed'], combinations: ['TP-10'] }
        const report = await runGraph({ study: { root, corpus: tryToPersistCorpus }, arm: 'base', template: 'tryToPersist', request, send: send(fakeMicro().converseTools) })
        if ('refusals' in report) {
            throw new Error(report.refusals.join('; '))
        }
        const graded = grade({ study: { ...studies.tryToPersist, root }, arm: 'base', template: 'tryToPersist', request })
        if ('refusals' in graded) {
            throw new Error(graded.refusals.join('; '))
        }
        expect(graded.unreached).toEqual([])
        expect(graded.verdicts.map(({ expectation, outcome }) => [expectation, outcome])).toEqual([['TP-10:placed', 'right'], ['TP-10:byHand', 'ungraded']])
    })
})

describe('the try-to-persist wording as configuration', () => {
    /** `persist1`'s recorded attempts (the keep's entries, committed), with the render hash each was called under. */
    const kept = JSON.parse(readFileSync(join(__dirname, 'records', 'archive', '20261218T160047Z-persist1', 'entries.json'), 'utf8')) as {
        key: { node: string; combination: string }; output: { value: { renderHash: string } }
    }[]
    const attempts = kept.filter(({ key }) => key.node === 'attempt')

    const inputsOf = async (combination: string) => {
        const { roles } = tryToPersistCorpus.combinations[combination]
        const { roomId, actorId, graphs, names, exits } = sceneFixture(roles.fixture)
        return {
            scene: await persistSceneOf({ roomId, actorId, graphs, names, ...(exits !== undefined ? { exits } : {}) }),
            actorName: tryToPersistCorpus.elements[roles.actorName].content as string,
            plan: tryToPersistCorpus.elements[roles.plan].content as ActionPlan,
        }
    }

    // The keeps' render hashes were pinned here until persistPlanInput (2026-12-22): the plan replaced the command, so every case renders
    // anew and no keep's prompt is reproduced. What still holds is pinned without them.
    it('renders every case alike under the built-in configuration and under the built-in wording given explicitly, and as production in the study node', async () => {
        for (const combination of Object.keys(tryToPersistPlans)) {
            const inputs = await inputsOf(combination)
            const builtIn = (await renderPrompt(tryToPersistNode, inputs, tryToPersistNode.config)).renderHash
            expect((await renderPrompt(tryToPersistNode, inputs, { ...tryToPersistNode.config, wording: DEFAULT_PERSIST_WORDING })).renderHash).toBe(builtIn)
            // The study's node, with no study tools asked for, is production's.
            expect((await renderPrompt(tryToPersistStudyNode, inputs, tryToPersistStudyNode.config)).renderHash).toBe(builtIn)
        }
    })

    it('renders persist2\'s draft (4) alike in production\'s node and the study\'s', async () => {
        const config = JSON.parse(readFileSync(join(__dirname, 'records', 'archive', '20261219T160739Z-draft-4-record-framing', 'config.json'), 'utf8')) as { attempt: { variants: Record<string, typeof tryToPersistNode.config> } }
        for (const combination of Object.keys(tryToPersistCases)) {
            const inputs = await inputsOf(combination)
            expect((await renderPrompt(tryToPersistStudyNode, inputs, config.attempt.variants.d4)).renderHash).toBe((await renderPrompt(tryToPersistNode, inputs, config.attempt.variants.d4)).renderHash)
        }
    })

    it('renders no case as persist1 was called: the plan replaced the command', async () => {
        expect(attempts).toHaveLength(11)
        for (const { key, output } of attempts) {
            expect((await renderPrompt(tryToPersistNode, await inputsOf(key.combination), tryToPersistNode.config)).renderHash).not.toBe(output.value.renderHash)
        }
    })

    it('sends a configured wording\'s instruction and tool descriptions, and hashes it as a new prompt', async () => {
        const wording = { ...DEFAULT_PERSIST_WORDING, instruction: 'Do the command.', move: { ...DEFAULT_PERSIST_WORDING.move, to: 'Where the thing goes.' } }
        const inputs = await inputsOf('TP-1')
        const rendered = await renderPrompt(tryToPersistNode, inputs, { ...tryToPersistNode.config, wording })
        expect(rendered.prompt.endsWith('\n\nDo the command.')).toBe(true)
        expect(rendered.renderHash).not.toBe(attempts.find(({ key }) => key.combination === 'TP-1')?.output.value.renderHash)
        const tools = tryToPersistNode.tools.tools as (config: typeof tryToPersistNode.config) => { spec: { name: string; inputSchema: { properties: Record<string, { description: string }> } } }[]
        expect(tools({ ...tryToPersistNode.config, wording })[0].spec.inputSchema.properties.to.description).toBe('Where the thing goes.')
    })

    it('sends the study\'s required-how move where the configuration asks for it, as a new prompt', async () => {
        const inputs = await inputsOf('TP-1')
        const plain = await renderPrompt(tryToPersistStudyNode, inputs, tryToPersistStudyNode.config)
        const study = await renderPrompt(tryToPersistStudyNode, inputs, { ...tryToPersistStudyNode.config, studyTools: 'requiredHow' })
        expect(study.prompt).toBe(plain.prompt)
        expect(study.renderHash).not.toBe(plain.renderHash)
        const tools = tryToPersistStudyNode.tools.tools as (config: typeof tryToPersistStudyNode.config) => { spec: { inputSchema: { required?: string[] } } }[]
        expect(tools({ ...tryToPersistStudyNode.config, studyTools: 'requiredHow' })[0].spec.inputSchema.required).toEqual(['thing', 'to', 'how'])
    })
})

describe('the try-to-persist study\'s drafts', () => {
    let dir: string
    beforeEach(() => { dir = mkdtempSync(join(tmpdir(), 'tryToPersistDrafts-')) })
    afterEach(() => rmSync(dir, { recursive: true, force: true }))
    const changed = { ...DEFAULT_PERSIST_WORDING, instruction: 'Move the thing the command names.' }
    const write = (draft: string, text: string) => writeFileSync(join(dir, `${draft}.wording.json`), text)

    it('make the built-in configuration from persist1\'s wording, the drafts folder\'s starting file', () => {
        const made = tryToPersistDraftConfig('attempt', 'persist1', undefined)
        expect('config' in made && configHash(made.config)).toBe(configHash(tryToPersistNode.config))
    })

    it('put a changed wording on the built-in settings where the arm has no base, and on the arm\'s base where it has one', () => {
        write('d1', JSON.stringify(changed))
        expect(tryToPersistDraftConfig('attempt', 'd1', undefined, dir)).toEqual({ config: { ...tryToPersistNode.config, wording: changed } })
        const base = { ...tryToPersistNode.config, maxRounds: 8, wording: DEFAULT_PERSIST_WORDING }
        expect(tryToPersistDraftConfig('attempt', 'd1', base, dir)).toEqual({ config: { ...base, wording: changed } })
    })

    it('carry a draft\'s study tools in the configuration, and drop a base\'s where the draft names none', () => {
        write('study', JSON.stringify({ ...changed, studyTools: 'requiredHow' }))
        write('builtInStudy', JSON.stringify({ ...DEFAULT_PERSIST_WORDING, studyTools: 'requiredHow' }))
        write('d1', JSON.stringify(changed))
        expect(tryToPersistDraftConfig('attempt', 'study', undefined, dir)).toEqual({ config: { ...tryToPersistNode.config, wording: changed, studyTools: 'requiredHow' } })
        expect(tryToPersistDraftConfig('attempt', 'builtInStudy', undefined, dir)).toEqual({ config: { ...tryToPersistNode.config, studyTools: 'requiredHow' } })
        expect(tryToPersistDraftConfig('attempt', 'd1', { ...tryToPersistNode.config, studyTools: 'requiredHow', studyScene: 'fiction' }, dir)).toEqual({ config: { ...tryToPersistNode.config, wording: changed } })
        write('fiction', JSON.stringify({ ...changed, studyTools: 'requiredHowFloorOn', studyScene: 'fiction' }))
        expect(tryToPersistDraftConfig('attempt', 'fiction', undefined, dir)).toEqual({ config: { ...tryToPersistNode.config, wording: changed, studyTools: 'requiredHowFloorOn', studyScene: 'fiction' } })
        const studyWording = { changePositions: { description: 'd', changes: 'c', thing: 't', newPlace: 'n', placement: 'p', names: { 'changes.thing': 'item' } } }
        write('positions', JSON.stringify({ ...changed, studyTools: 'changePositions', studyWording }))
        expect(tryToPersistDraftConfig('attempt', 'positions', undefined, dir)).toEqual({ config: { ...tryToPersistNode.config, wording: changed, studyTools: 'changePositions', studyWording } })
    })

    it('carry a draft\'s actor handle under the executor scene and changePositions, and refuse it otherwise', () => {
        const studyWording = { changePositions: { description: 'd', changes: 'c', thing: 't', newPlace: 'n', placement: 'p' } }
        const positions = { ...changed, studyTools: 'changePositions', studyWording }
        write('actor', JSON.stringify({ ...positions, studyScene: 'executor', studyActor: 'handle' }))
        expect(tryToPersistDraftConfig('attempt', 'actor', undefined, dir)).toEqual({ config: { ...tryToPersistNode.config, wording: changed, studyTools: 'changePositions', studyWording, studyScene: 'executor', studyActor: 'handle' } })
        write('fictionActor', JSON.stringify({ ...positions, studyScene: 'fiction', studyActor: 'handle' }))
        expect(tryToPersistDraftConfig('attempt', 'fictionActor', undefined, dir)).toEqual({ problems: ['fictionActor.wording.json has studyActor without "studyScene": "executor" and "studyTools": "changePositions", "criteriaState", "planChecklist", "pairedMoves" or "lastingSplit"'] })
        write('oddActor', JSON.stringify({ ...positions, studyScene: 'executor', studyActor: 'name' }))
        expect(tryToPersistDraftConfig('attempt', 'oddActor', undefined, dir)).toEqual({ problems: ['oddActor.wording.json names study actor "name": one of handle'] })
        write('d1', JSON.stringify(changed))
        expect(tryToPersistDraftConfig('attempt', 'd1', { ...tryToPersistNode.config, studyActor: 'handle' }, dir)).toEqual({ config: { ...tryToPersistNode.config, wording: changed } })
    })

    it('carry a criteriaState draft whole, and refuse one missing its tools\' words, the change\'s id, or the executor scene', () => {
        const studyWording = {
            changePositions: { description: 'd', changes: 'c', id: 'i', thing: 't', newPlace: 'n', placement: 'p' },
            criteriaMet: { description: 'd', met: 'm', criterion: 'c', dependsUpon: 'u' },
            cannotMeet: { description: 'd', criteria: 'c', criterion: 'n', reason: 'r' },
            narrate: { description: 'd' },
        }
        const draft = { ...changed, studyTools: 'criteriaState', studyWording, studyScene: 'executor', studyActor: 'handle' }
        write('checklist', JSON.stringify(draft))
        expect(tryToPersistDraftConfig('attempt', 'checklist', undefined, dir)).toEqual({ config: { ...tryToPersistNode.config, wording: changed, studyTools: 'criteriaState', studyWording, studyScene: 'executor', studyActor: 'handle' } })
        const { narrate: _n, ...noNarrate } = studyWording
        write('noNarrate', JSON.stringify({ ...draft, studyWording: noNarrate }))
        expect(tryToPersistDraftConfig('attempt', 'noNarrate', undefined, dir)).toEqual({ problems: ['noNarrate.wording.json asks for criteriaState with no studyWording for narrate'] })
        const { id: _i, ...noId } = studyWording.changePositions
        write('noId', JSON.stringify({ ...draft, studyWording: { ...studyWording, changePositions: noId } }))
        expect(tryToPersistDraftConfig('attempt', 'noId', undefined, dir)).toEqual({ problems: ['noId.wording.json asks for criteriaState with no studyWording for changePositions.id'] })
        const { studyActor: _a, ...fictionDraft } = draft
        write('fictionChecklist', JSON.stringify({ ...fictionDraft, studyScene: 'fiction' }))
        expect(tryToPersistDraftConfig('attempt', 'fictionChecklist', undefined, dir)).toEqual({ problems: ['fictionChecklist.wording.json asks for criteriaState without "studyScene": "executor"'] })
        write('oddWords', JSON.stringify({ ...draft, studyWording: { ...studyWording, narrate: { description: 'd', narration: 'x' } } }))
        expect(tryToPersistDraftConfig('attempt', 'oddWords', undefined, dir)).toMatchObject({ problems: [expect.stringMatching(/studyWording that isn't whole/)] })
    })

    it('carry a planChecklist draft whole, and refuse one missing its tools\' words, with cannotMeet over criteria, or without the executor scene', () => {
        const studyWording = {
            changePositions: { description: 'd', changes: 'c', id: 'i', thing: 't', newPlace: 'n', placement: 'p' },
            markMet: { description: 'd', met: 'm', entry: 'e', dependsUpon: 'u' },
            markMethod: { description: 'd', steps: 's', entry: 'e', why: 'w' },
            cannotMeet: { description: 'd', entries: 'e', entry: 'n', reason: 'r' },
            narrate: { description: 'd' },
        }
        const draft = { ...changed, studyTools: 'planChecklist', studyWording, studyScene: 'executor', studyActor: 'handle' }
        write('plan', JSON.stringify(draft))
        expect(tryToPersistDraftConfig('attempt', 'plan', undefined, dir)).toEqual({ config: { ...tryToPersistNode.config, wording: changed, studyTools: 'planChecklist', studyWording, studyScene: 'executor', studyActor: 'handle' } })
        const { markMethod: _m, ...noMethod } = studyWording
        write('noMethod', JSON.stringify({ ...draft, studyWording: noMethod }))
        expect(tryToPersistDraftConfig('attempt', 'noMethod', undefined, dir)).toEqual({ problems: ['noMethod.wording.json asks for planChecklist with no studyWording for markMethod'] })
        write('criteriaShape', JSON.stringify({ ...draft, studyWording: { ...studyWording, cannotMeet: { description: 'd', criteria: 'c', criterion: 'n', reason: 'r' } } }))
        expect(tryToPersistDraftConfig('attempt', 'criteriaShape', undefined, dir)).toEqual({ problems: ['criteriaShape.wording.json asks for planChecklist with cannotMeet\'s words over criteria (entries and entry wanted)'] })
        const { studyActor: _a, ...fictionDraft } = draft
        write('fictionPlan', JSON.stringify({ ...fictionDraft, studyScene: 'fiction' }))
        expect(tryToPersistDraftConfig('attempt', 'fictionPlan', undefined, dir)).toEqual({ problems: ['fictionPlan.wording.json asks for planChecklist without "studyScene": "executor"'] })
    })

    it('carry a pairedMoves draft whole, and refuse one without marksMet, with an id, missing alreadyHolds, or with cannotMeet over criteria', () => {
        const changePositions = { description: 'd', changes: 'c', marksMet: 'k', thing: 't', newPlace: 'n', placement: 'p' }
        const studyWording = {
            changePositions,
            alreadyHolds: { description: 'd', entries: 'e', entry: 'n', why: 'w' },
            markMethod: { description: 'd', steps: 's', entry: 'e', why: 'w' },
            cannotMeet: { description: 'd', entries: 'e', entry: 'n', reason: 'r' },
            narrate: { description: 'd' },
        }
        const draft = { ...changed, studyTools: 'pairedMoves', studyWording, studyScene: 'executor', studyActor: 'handle' }
        write('paired', JSON.stringify(draft))
        expect(tryToPersistDraftConfig('attempt', 'paired', undefined, dir)).toEqual({ config: { ...tryToPersistNode.config, wording: changed, studyTools: 'pairedMoves', studyWording, studyScene: 'executor', studyActor: 'handle' } })
        const { marksMet: _k, ...noMarks } = changePositions
        write('noMarks', JSON.stringify({ ...draft, studyWording: { ...studyWording, changePositions: { ...noMarks, id: 'i' } } }))
        expect(tryToPersistDraftConfig('attempt', 'noMarks', undefined, dir)).toEqual({ problems: ['noMarks.wording.json asks for pairedMoves with no studyWording for changePositions.marksMet'] })
        write('withId', JSON.stringify({ ...draft, studyWording: { ...studyWording, changePositions: { ...changePositions, id: 'i' } } }))
        expect(tryToPersistDraftConfig('attempt', 'withId', undefined, dir)).toEqual({ problems: ['withId.wording.json asks for pairedMoves with changePositions.id: its changes name the entries they carry out, not an id'] })
        const { alreadyHolds: _h, ...noHolds } = studyWording
        write('noHolds', JSON.stringify({ ...draft, studyWording: noHolds }))
        expect(tryToPersistDraftConfig('attempt', 'noHolds', undefined, dir)).toEqual({ problems: ['noHolds.wording.json asks for pairedMoves with no studyWording for alreadyHolds'] })
        write('pairedCriteria', JSON.stringify({ ...draft, studyWording: { ...studyWording, cannotMeet: { description: 'd', criteria: 'c', criterion: 'n', reason: 'r' } } }))
        expect(tryToPersistDraftConfig('attempt', 'pairedCriteria', undefined, dir)).toEqual({ problems: ['pairedCriteria.wording.json asks for pairedMoves with cannotMeet\'s words over criteria (entries and entry wanted)'] })
    })

    it('carry a lastingSplit draft whole, and refuse one with alreadyHolds or markMethod, without assertPositions or outsideTheRecord, or with an id', () => {
        const changePositions = { description: 'd', changes: 'c', marksMet: 'k', thing: 't', newPlace: 'n', placement: 'p' }
        const studyWording = {
            changePositions,
            assertPositions: { description: 'd', assertions: 'a', thing: 't', place: 'p', placement: 'h', marksMet: 'k' },
            outsideTheRecord: { description: 'd', entries: 'e', kind: 'k' },
            cannotMeet: { description: 'd', entries: 'e', entry: 'n', reason: 'r' },
            narrate: { description: 'd' },
        }
        const draft = { ...changed, studyTools: 'lastingSplit', studyWording, studyScene: 'executor', studyActor: 'handle' }
        write('lasting', JSON.stringify(draft))
        expect(tryToPersistDraftConfig('attempt', 'lasting', undefined, dir)).toEqual({ config: { ...tryToPersistNode.config, wording: changed, studyTools: 'lastingSplit', studyWording, studyScene: 'executor', studyActor: 'handle' } })
        write('withMethod', JSON.stringify({ ...draft, studyWording: { ...studyWording, markMethod: { description: 'd', steps: 's', entry: 'e', why: 'w' }, alreadyHolds: { description: 'd', entries: 'e', entry: 'n', why: 'w' } } }))
        expect(tryToPersistDraftConfig('attempt', 'withMethod', undefined, dir)).toEqual({ problems: ['withMethod.wording.json asks for lastingSplit with studyWording for alreadyHolds, markMethod, which it has not'] })
        const { assertPositions: _a, ...noAssert } = studyWording
        write('noAssert', JSON.stringify({ ...draft, studyWording: noAssert }))
        expect(tryToPersistDraftConfig('attempt', 'noAssert', undefined, dir)).toEqual({ problems: ['noAssert.wording.json asks for lastingSplit with no studyWording for assertPositions'] })
        const { outsideTheRecord: _o, ...noOutside } = studyWording
        write('noOutside', JSON.stringify({ ...draft, studyWording: noOutside }))
        expect(tryToPersistDraftConfig('attempt', 'noOutside', undefined, dir)).toEqual({ problems: ['noOutside.wording.json asks for lastingSplit with no studyWording for outsideTheRecord'] })
        write('lastingId', JSON.stringify({ ...draft, studyWording: { ...studyWording, changePositions: { ...changePositions, id: 'i' } } }))
        expect(tryToPersistDraftConfig('attempt', 'lastingId', undefined, dir)).toEqual({ problems: ['lastingId.wording.json asks for lastingSplit with changePositions.id: its changes name the entries they carry out, not an id'] })
    })

    it('read persistCriteria\'s drafts on the arm\'s base for it, and refuse one not whole or missing', () => {
        writeFileSync(join(dir, 'c1.criteria.json'), JSON.stringify({ instruction: 'List the claims.' }))
        expect(tryToPersistDraftConfig('criteria', 'c1', { ...persistCriteriaNode.config, maxTokens: 512, wording: { instruction: 'old' } }, dir))
            .toEqual({ config: { ...persistCriteriaNode.config, maxTokens: 512, wording: { instruction: 'List the claims.' } } })
        writeFileSync(join(dir, 'extra.criteria.json'), JSON.stringify({ instruction: 'x', form: 'y' }))
        expect(tryToPersistDraftConfig('criteria', 'extra', undefined, dir)).toEqual({ problems: ['extra.criteria.json is not a whole wording: an instruction, a string, and nothing else'] })
        expect(tryToPersistDraftConfig('criteria', 'none', undefined, dir)).toEqual({ problems: [`none.criteria.json is not in ${dir}`] })
    })

    it('carry a draft\'s executor render templates under the executor scene, and drop a base\'s where the draft names none', () => {
        const studyRenderTemplates = { heading: 'Rules:', hostedChild: '{subject} is {words} {host}.' }
        write('executor', JSON.stringify({ ...changed, studyScene: 'executor', studyRenderTemplates }))
        expect(tryToPersistDraftConfig('attempt', 'executor', undefined, dir)).toEqual({ config: { ...tryToPersistNode.config, wording: changed, studyScene: 'executor', studyRenderTemplates } })
        write('d1', JSON.stringify(changed))
        expect(tryToPersistDraftConfig('attempt', 'd1', { ...tryToPersistNode.config, studyScene: 'executor', studyRenderTemplates }, dir)).toEqual({ config: { ...tryToPersistNode.config, wording: changed } })
    })

    it('are refused for another node, a missing file, and a file that is not a whole wording', () => {
        write('bad', '{ "instruction": "x" }')
        write('broken', '{')
        write('unknownTools', JSON.stringify({ ...changed, studyTools: 'nope' }))
        write('unknownScene', JSON.stringify({ ...changed, studyScene: 'nope' }))
        write('noWords', JSON.stringify({ ...changed, studyTools: 'changePositions' }))
        write('loneTemplates', JSON.stringify({ ...changed, studyScene: 'fiction', studyRenderTemplates: { heading: 'Rules:' } }))
        write('badTemplates', JSON.stringify({ ...changed, studyScene: 'executor', studyRenderTemplates: { pair: '{thing} is tied.', carry: 'x' } }))
        write('badWords', JSON.stringify({ ...changed, studyWording: { changePositions: { description: 'x' } } }))
        expect(tryToPersistDraftConfig('read', 'd1', undefined, dir)).toEqual({ problems: ['read takes no draft: the study\'s drafts are for attempt, criteria and judge'] })
        expect(tryToPersistDraftConfig('attempt', 'none', undefined, dir)).toEqual({ problems: [expect.stringContaining('none.wording.json is not in')] })
        expect(tryToPersistDraftConfig('attempt', 'bad', undefined, dir)).toEqual({ problems: [expect.stringContaining('bad.wording.json is not a whole wording')] })
        expect(tryToPersistDraftConfig('attempt', 'broken', undefined, dir)).toEqual({ problems: [expect.stringContaining('broken.wording.json is not JSON')] })
        expect(tryToPersistDraftConfig('attempt', 'unknownTools', undefined, dir)).toEqual({ problems: ['unknownTools.wording.json names study tools "nope": one of requiredHow, requiredHowFloorOn, changePositions, criteriaState, planChecklist, pairedMoves, lastingSplit'] })
        expect(tryToPersistDraftConfig('attempt', 'unknownScene', undefined, dir)).toEqual({ problems: ['unknownScene.wording.json names study scene "nope": one of fiction, executor'] })
        expect(tryToPersistDraftConfig('attempt', 'loneTemplates', undefined, dir)).toEqual({ problems: ['loneTemplates.wording.json has studyRenderTemplates without "studyScene": "executor"'] })
        expect(tryToPersistDraftConfig('attempt', 'badTemplates', undefined, dir)).toEqual({ problems: [
            'badTemplates.wording.json studyRenderTemplates: pair: no slot {thing} (has subject, words, other)',
            'badTemplates.wording.json studyRenderTemplates: no template key carry (has heading, held, hostedChild, hostedHost, pair, untargeted)',
        ] })
        expect(tryToPersistDraftConfig('attempt', 'noWords', undefined, dir)).toEqual({ problems: ['noWords.wording.json asks for changePositions with no studyWording.changePositions'] })
        expect(tryToPersistDraftConfig('attempt', 'badWords', undefined, dir)).toEqual({ problems: [expect.stringContaining('badWords.wording.json has a studyWording that isn\'t whole')] })
    })
})
