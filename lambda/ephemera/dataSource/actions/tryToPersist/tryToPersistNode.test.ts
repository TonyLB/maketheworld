import type { ContentBlock } from '@aws-sdk/client-bedrock-runtime'

import { defineTemplate, type ConverseTools, type ConverseToolsCall } from '../../../llm/graph'
import { outcomeOf, runTemplate, type Candidate, type RunResult, type SlotOutcome } from '../../../llm/graph/run'
import { slotId } from '../../../llm/graph/slotsFor'
import { objectId } from '../../positions/ludicCache/sceneFixtures/worldBuilders'
import { sceneFixture } from '../../positions/ludicCache/sceneFixtures'
import type { SceneWorld } from '../../positions/ludicCache/sceneWorld'
import { planOf, type ActionPlan } from '../actionPlan/actionPlan'
import { tryToPersistNode, tryToPersistPrompt, persistPlanText, persistSceneOf, readPersist, readPersistResult, type PersistScene } from './tryToPersistNode'
import { explicitSceneText } from './sceneAfter'

type Roles = { scene: PersistScene; actorName: string; plan: ActionPlan }

/** A grounded plan as triage gives it: the step restated by handle, its intent the player's words, both unchecked. */
const grounded = (says: string, intent: string): ActionPlan =>
    planOf([{ step: { says, suppliedBy: 'player' }, standing: 'unchecked', items: [{ kind: 'intent', says: intent, standing: 'unchecked' }] }])

const CUP_ON_TABLE = grounded('put [cup1] on [table1]', 'Put the cup on the table.')

const template = defineTemplate<Roles>()({
    attempt: { node: tryToPersistNode, inputs: { scene: { root: 'scene' }, actorName: { root: 'actorName' }, plan: { root: 'plan' } } },
    read: { node: readPersist, inputs: { attempt: { node: 'attempt' } } },
})

const teaTableWorld = (): SceneWorld => {
    const { roomId, actorId, graphs, names, exits } = sceneFixture('teaTable')
    return { roomId, actorId, graphs, names, ...(exits !== undefined ? { exits } : {}) }
}

/** One scripted round: tool calls to make, or the turn's end. */
type Scripted = { calls: { name: string; input: Record<string, unknown> }[] } | 'end'

/** Fake rounds answering from a script, one entry a round; a round past the script ends the turn. */
const scripted = (script: readonly Scripted[]) => {
    const calls: ConverseToolsCall[] = []
    const converseTools: ConverseTools = async (call) => {
        calls.push(call)
        const step = script[calls.length - 1] ?? 'end'
        if (step === 'end') {
            return { content: [{ text: 'Done.' }], stopReason: 'end_turn' }
        }
        const content: ContentBlock[] = step.calls.map(({ name, input }, index) => ({ toolUse: { toolUseId: `t${calls.length}-${index}`, name, input: input as ContentBlock.ToolUseMember["toolUse"]["input"] } }) as ContentBlock)
        return { content: [{ text: '<thinking>working</thinking>' }, ...content], stopReason: 'tool_use' }
    }
    return { calls, converseTools }
}

const run = async (script: readonly Scripted[], { scene, plan = CUP_ON_TABLE, candidates }: { scene?: PersistScene; plan?: ActionPlan; candidates?: Record<string, Candidate> } = {}) => {
    const rounds = scripted(script)
    const result = await runTemplate(template, { terminals: ['read'], combinations: ['C-1'] }, {
        combinations: { 'C-1': { scene: scene ?? await persistSceneOf(teaTableWorld()), actorName: 'Robin', plan } },
        calibration: true,
        converseTools: rounds.converseTools,
        converse: async () => ({ error: 'no single calls in this template' }),
        now: () => 'now',
        ...(candidates === undefined ? {} : { candidates }),
    })
    return { rounds, result }
}

const outcome = (result: RunResult, node: string): SlotOutcome => outcomeOf(result as Extract<RunResult, { outcomes: unknown }>, 'C-1', node) as SlotOutcome

const move = (input: Record<string, unknown>) => ({ name: 'move', input })
const finish = (narration: string) => ({ name: 'finish', input: { narration } })

const cupOntoTable = { moved: 'OBJECT#Cup', from: 'OBJECT#Saucer', to: 'OBJECT#Table', hostingKind: 'On' }

describe('the try-to-persist node', () => {
    it('shows the scene in the explicit render, who "you" is, the plan and the instruction, with the three tools', async () => {
        const scene = await persistSceneOf(teaTableWorld())
        const { rounds } = await run(['end'], { scene })
        const prompt = tryToPersistPrompt(explicitSceneText(scene.scene), 'Robin', CUP_ON_TABLE)
        expect(rounds.calls[0].messages).toEqual([{ role: 'user', content: [{ text: prompt }] }])
        expect(prompt).toMatch(/End of scene\.\n\nIn the scene, "you" is Robin, the player's character\.\n\nThe plan:\nStep: put \[cup1\] on \[table1\]\n  - intent: Put the cup on the table\.\n\nCarry out the player's command with the tools\./)
        expect(rounds.calls[0]).toMatchObject({ model: 'NovaMicro', temperature: 0, topK: 1, maxTokens: 1024, tools: [{ name: 'move' }, { name: 'finish' }, { name: 'cannotRecord' }] })
    })

    it('starts its tools from the scene\'s world and handles, with no moves', async () => {
        const scene = await persistSceneOf(teaTableWorld())
        expect(tryToPersistNode.tools.initial({ scene, actorName: 'Robin', plan: CUP_ON_TABLE }, tryToPersistNode.config)).toEqual({ world: scene.world, handles: scene.handles, moves: [] })
    })

    it('reads an act: the moves made and the line, and records the result with no world in it', async () => {
        const { result } = await run([{ calls: [move({ thing: 'cup1', to: 'table1', how: 'on' })] }, { calls: [finish('Robin puts the cup on the table.')] }])
        expect(outcome(result, 'read')).toMatchObject({ status: 'done', output: { kind: 'act', moves: [cupOntoTable], narration: 'Robin puts the cup on the table.' } })
        const attempt = outcome(result, 'attempt') as Extract<SlotOutcome, { status: 'done' }>
        expect(attempt.output).toMatchObject({ result: { moves: [cupOntoTable], end: { narration: 'Robin puts the cup on the table.' } }, stop: 'endTurn', rounds: 3 })
        expect(attempt.output).not.toHaveProperty('endState')
    })

    it('reads a cannotRecord, dropping any moves made', async () => {
        const { result } = await run([{ calls: [move({ thing: 'cup1', to: 'you' })] }, { calls: [{ name: 'cannotRecord', input: { reason: 'Pouring is not a move.' } }] }], { plan: grounded('pour [tea2] into [cup1]', 'Pour the tea into the cup.') })
        expect(outcome(result, 'read')).toMatchObject({ output: { kind: 'cannotRecord', reason: 'Pouring is not a move.' } })
    })

    it('reads a loop that ended without finishing as unfinished, with how it stopped', async () => {
        const { result } = await run([{ calls: [move({ thing: 'cup1', to: 'table1', how: 'on' })] }, 'end'])
        expect(outcome(result, 'read')).toMatchObject({ output: { kind: 'unfinished', stop: 'endTurn' } })
    })

    it('goes on past a refused move: the refusal is answered, and only the good move is in the act', async () => {
        const { result } = await run([
            { calls: [move({ thing: 'cup1', to: 'table1' })] },
            { calls: [move({ thing: 'cup1', to: 'table1', how: 'on' })] },
            { calls: [finish('Robin puts the cup on the table.')] },
        ])
        const attempt = outcome(result, 'attempt') as Extract<SlotOutcome, { status: 'done' }>
        expect(attempt.traces?.[0].trace[0]).toMatchObject({ results: [{ answer: { error: 'Say whether [cup1] goes on or in [table1], with how.' } }] })
        expect(outcome(result, 'read')).toMatchObject({ output: { kind: 'act', moves: [cupOntoTable] } })
    })

    it('reuses a recorded loop on an unchanged scene, and runs again on a graph change the text does not show', async () => {
        const first = await run([{ calls: [move({ thing: 'cup1', to: 'table1', how: 'on' })] }, { calls: [finish('Robin puts the cup on the table.')] }])
        const done = outcome(first.result, 'attempt') as Extract<SlotOutcome, { status: 'done' }>
        const candidates = { [slotId(done.key)]: { observedAt: 'then', output: done.output } }

        const again = await run([], { candidates })
        expect(outcome(again.result, 'attempt')).toMatchObject({ origin: 'reused' })
        expect(again.rounds.calls).toHaveLength(0)

        // A host the fold never reaches: the scene and its text are unchanged, the world the tools start from is not.
        const world = teaTableWorld()
        const stray = objectId('Stray')
        const changed = await persistSceneOf({ ...world, graphs: [...world.graphs, [stray, { rootId: stray, nodes: [{ tag: 'Object', universalKey: stray }], ports: [] }]] })
        expect(explicitSceneText(changed.scene)).toBe(explicitSceneText((await persistSceneOf(world)).scene))
        const rerun = await run([], { scene: changed, candidates })
        expect(outcome(rerun.result, 'attempt')).toMatchObject({ origin: 'new' })
    })
})

describe('persist\'s plan render (persistPlanInput, PI-1)', () => {
    it('leaves out an intent that restates its step, and every path and standing tag', () => {
        expect(persistPlanText(grounded('pick up [cup1]', 'pick up [cup1]'))).toBe('Step: pick up [cup1]')
    })

    it('shows sub-steps, consequences and improvised things, and no rule, path or already-answered detail', () => {
        const plan: ActionPlan = {
            improvised: [{ handle: 'pieces1', gloss: 'the pieces of the cup', standing: 'unchecked' }],
            steps: [{
                path: 'put-saucer1-on', says: 'put [saucer1] on [cup1]', suppliedBy: 'player', standing: 'unchecked', alreadyAnswers: ['where the cup goes'],
                items: [
                    { kind: 'intent', path: 'put-saucer1-on.intent', standing: 'unchecked', says: 'Put the saucer on top of the cup.' },
                    {
                        kind: 'consequence', path: 'put-saucer1-on.cup1-moves', standing: 'confirmed', says: '[cup1] moves',
                        rules: [{ kind: 'rule', path: 'glue1', standing: 'confirmed', rule: 'glue1', stance: 'violation' }],
                    },
                    {
                        kind: 'step', path: 'take-cup1-saucer1', standing: 'confirmed', says: 'take [cup1] off [saucer1] and put it on [table1]', suppliedBy: 'system',
                        items: [
                            { kind: 'intent', path: 'take-cup1-saucer1.intent', standing: 'confirmed', says: '[cup1] is clear of [saucer1]' },
                            { kind: 'consequence', path: 'take-cup1-saucer1.tea1-stays-in', standing: 'unchecked', says: '[tea1] stays in [cup1]' },
                        ],
                    },
                ],
            }],
        }
        expect(persistPlanText(plan)).toBe([
            'Improvise [pieces1]: the pieces of the cup',
            'Step: put [saucer1] on [cup1]',
            '  - intent: Put the saucer on top of the cup.',
            '  - consequence: [cup1] moves',
            '  - step: take [cup1] off [saucer1] and put it on [table1]',
            '    - intent: [cup1] is clear of [saucer1]',
            '    - consequence: [tea1] stays in [cup1]',
        ].join('\n'))
    })
})

describe('reading a command result', () => {
    it('reads a line with no moves as an act with none', () => {
        expect(readPersistResult({ moves: [], end: { narration: 'Robin checks the cup is on the saucer.' } }, 'endTurn')).toEqual({ kind: 'act', moves: [], narration: 'Robin checks the cup is on the saucer.' })
    })

    it('reads a loop cut off at the round cap as unfinished, and an end reached at the cap as that end', () => {
        expect(readPersistResult({ moves: [] }, 'roundCap')).toEqual({ kind: 'unfinished', stop: 'roundCap' })
        expect(readPersistResult({ moves: [], end: { cannotRecord: 'No move does it.' } }, 'roundCap')).toEqual({ kind: 'cannotRecord', reason: 'No move does it.' })
    })
})
