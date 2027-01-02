import type { ActionPlan } from '../../../dataSource/actions/actionPlan/actionPlan'
import { PersistPlan } from '../../../dataSource/actions/tryToPersist/persistPlan'
import { persistSceneOf } from '../../../dataSource/actions/tryToPersist/tryToPersistNode'
import { sceneFixture } from '../../../dataSource/positions/ludicCache/sceneFixtures'
import { renderPrompt } from '../../../llm/graph'
import { MachineEnding, MachineNode, segmentsOfCall, type MachineReply } from '../../../llm/promptMachine'
import { tryToPersistEffects, tryToPersistPlans } from './corpusPlans'
import { planEntriesIn } from './planChecklist'
import { tryToPersistDraftConfig } from './graphDrafts'
import {
    instructionSegments, LastingSplitMachine, MACHINE_CAP, outcomeOf, studyMachineProblems, tryToPersistLastingSplitMachineNode,
    type CallOutcome, type LastingSplitMachineConfig, type MachineInitial, type MachineState, type StudyMachine,
} from './lastingSplitMachine'

/** Draft 45, as the harness reads it. */
const draft = tryToPersistDraftConfig('attempt', '45', undefined)
if (!('config' in draft)) {
    throw new Error(`draft 45 is refused: ${draft.problems.join('; ')}`)
}
const config = draft.config as LastingSplitMachineConfig
const machine = new LastingSplitMachine(config)

const persistScene = async (fixture: string) => {
    const { roomId, actorId, graphs, names, exits } = sceneFixture(fixture)
    return persistSceneOf({ roomId, actorId, graphs, names, ...(exits !== undefined ? { exits } : {}) })
}
const classified = (plan: string): ActionPlan => PersistPlan.classified(tryToPersistPlans[plan], tryToPersistEffects[plan])
const inputsOf = async (fixture: string, plan: string) => ({ scene: await persistScene(fixture), actorName: 'Robin', plan: classified(plan) })
const initialOf = async (fixture: string, plan: string): Promise<MachineInitial> => tryToPersistLastingSplitMachineNode.tools.initial(await inputsOf(fixture, plan), config)

type Node = MachineNode<MachineInitial, MachineState> | MachineEnding<MachineInitial, MachineState>

let uses = 0
/** A reply whose calls are these, each `[name, input]`. */
const reply = (...calls: [string, unknown][]): MachineReply => ({
    content: [], stopReason: 'tool_use', text: '', calls: calls.map(([name, input]) => ({ toolUseId: `t${++uses}`, name, input })),
})
const change = (thing: string, newPlace: string, placement: string, marksMet: string[]) => ({ thing, newPlace, placement, marksMet })
const changes = (...given: ReturnType<typeof change>[]): [string, unknown] => ['changePositions', { changes: given }]

const prompting = (node: Node): MachineNode<MachineInitial, MachineState> => {
    if (!(node instanceof MachineNode)) {
        throw new Error(`an ending: ${node.id}`)
    }
    return node
}
/** The node after a reply, and the reply's outcomes in the model's order. */
const step = async (node: Node, given: MachineReply): Promise<{ next: Node; outcomes: CallOutcome[] }> => {
    const replied = await prompting(node).withReply(given)
    return { next: replied.advance(), outcomes: replied.results.map(outcomeOf) }
}
const idOf = (node: Node): string => (node instanceof MachineNode ? node.blueprint.id : `ending:${node.id}`)
const coded = async (node: Node): Promise<string> => {
    const segments = segmentsOfCall(await prompting(node).render()) as string[]
    return segments[segments.length - 1]
}

describe('the lasting split as a prompt machine', () => {
    it('reads draft 45 as a machine draft: the node\'s configuration with no maxRounds, and every blueprint\'s tools forced with any', async () => {
        expect(config).not.toHaveProperty('maxRounds')
        expect(config).toMatchObject({ model: 'NovaMicro', studyTools: 'lastingSplitMachine', studyScene: 'executor', studyActor: 'handle' })
        expect(machine.specs().map(({ blueprint, tools, toolChoice }) => ({ blueprint, tools: tools.map(({ name }) => name), toolChoice }))).toEqual([
            { blueprint: 'start', tools: ['changePositions', 'assertPositions', 'outsideTheRecord', 'changeThing', 'setState', 'relate', 'unrelate'], toolChoice: { any: {} } },
            { blueprint: 'refused', tools: ['changePositions', 'assertPositions', 'outsideTheRecord', 'changeThing', 'setState', 'relate', 'unrelate', 'cannotMeet'], toolChoice: { any: {} } },
            { blueprint: 'narrate', tools: ['narrate'], toolChoice: { any: {} } },
        ])
        expect(machine.settingsProblems()).toEqual([])
    })

    it('renders the instruction, a cache point, then code\'s part: the scene, who you are and the plan; no refusals or note before a reply', async () => {
        const node = machine.start(await initialOf('teaTable', 'TP-1'))
        expect(idOf(node)).toBe('start')
        const segments = segmentsOfCall(await prompting(node).render()) as string[]
        expect(segments).toHaveLength(2)
        expect(segments[0]).toMatch(/^The scene's record is under `Fiction:`/)
        expect(segments[0]).toMatch(/so each ends the command\.$/)
        expect(segments[0]).not.toContain('cannotMeet')
        expect(segments[1]).toContain('In the scene, "you" is Robin, the player\'s character.')
        expect(segments[0]).toContain('The plan shows only the steps and consequences still to answer.')
        expect(segments[1]).toMatch(/The plan:\nStep s1: put \[cup1\] on \[table1\]\n  - intent: Put the cup on the table\.$/)
        const { prompt } = await renderPrompt(tryToPersistLastingSplitMachineNode, await inputsOf('teaTable', 'TP-1'), config)
        // The graph's reading of the render: the first node's segments, run together (the dry run shows it; replay needs only the hash).
        expect(prompt).toBe(segments.join(''))
    })

    it('walks MA-7\'s example: a change done, then narrate alone, then the end with no call', async () => {
        const first = await step(machine.start(await initialOf('teaTable', 'TP-1')), reply(changes(change('cup1', 'table1', 'on', ['s1']))))
        expect(first.outcomes).toEqual([{ status: 'done', lines: ['Moved: [cup1] from [saucer1] onto [table1]. Carries out: s1.'], met: ['s1'], refused: [] }])
        expect(idOf(first.next)).toBe('narrate')
        // narrate shows the whole plan, under draft 44's words.
        expect(await coded(first.next)).toContain('The plan:\nStep s1: put [cup1] on [table1]')
        const last = await step(first.next, reply(['narrate', { narration: 'Robin puts the cup on the table.' }]))
        expect(idOf(last.next)).toBe('ending:end')
        expect((last.next as MachineEnding<MachineInitial, MachineState>).stop).toEqual({ kind: 'ended', ending: 'end' })
        expect(last.next.state.end).toEqual({ narration: 'Robin puts the cup on the table.' })
    })

    it('opens refused only on a refusal, for the entries it named, and cannotMeet ends with the record\'s reason', async () => {
        const glued = await step(machine.start(await initialOf('teaTable', 'TP-4')), reply(changes(change('teapot1', 'saucer1', 'on', ['s1']))))
        expect(glued.outcomes[0]).toMatchObject({ status: 'failed', failure: 'refused', refused: [{ entry: 's1' }] })
        expect(idOf(glued.next)).toBe('refused')
        expect(await coded(glued.next)).toMatch(/The record refused a change for:\n- s1: \S/)
        const ended = await step(glued.next, reply(['cannotMeet', { entries: ['s1'] }]))
        expect(idOf(ended.next)).toBe('ending:end')
        expect(ended.next.state.end).toMatchObject({ cannotRecord: expect.stringMatching(/^s1: /) })
        expect(planEntriesIn(ended.next.state)[0]).toMatchObject({ status: 'cannotMeet' })
    })

    it('keeps a malformed call in start (TP-5\'s invented spoon: no cannotMeet offered), and stops on a failed call sent a third time', async () => {
        const spoon = changes(change('spoon1', 'saucer1', 'on', ['s1']))
        const once = await step(machine.start(await initialOf('teaTable', 'TP-5')), reply(spoon))
        expect(once.outcomes[0]).toMatchObject({ status: 'failed', failure: 'malformed', refused: [], lines: ['Not recorded: There is no [spoon1] in the scene.'] })
        expect(idOf(once.next)).toBe('start')
        const gated = await step(once.next, reply(['cannotMeet', { entries: ['s1'] }]))
        expect(gated.outcomes[0].lines).toEqual(['Not recorded: cannotMeet is not one of the tools you were given.'])
        const twice = await step(gated.next, reply(spoon))
        expect(idOf(twice.next)).toBe('start')
        expect(await coded(twice.next)).toContain(`- Last turn you called changePositions ${JSON.stringify({ changes: [change('spoon1', 'saucer1', 'on', ['s1'])] })} (failed twice). Not recorded: There is no [spoon1] in the scene.`)
        const thrice = await step(twice.next, reply(spoon))
        expect(idOf(thrice.next)).toBe('ending:unfinished')
    })

    it('classes an empty marksMet, an assertion that doesn\'t hold and a misused placement as malformed', async () => {
        const start = machine.start(await initialOf('teaTable', 'TP-1'))
        const empty = await step(start, reply(changes(change('cup1', 'table1', 'on', []))))
        expect(empty.outcomes[0]).toMatchObject({ status: 'failed', failure: 'malformed' })
        const wrong = await step(start, reply(['assertPositions', { assertions: [{ thing: 'cup1', place: 'table1', placement: 'on', marksMet: ['s1'] }] }]))
        expect(wrong.outcomes[0]).toMatchObject({ status: 'failed', failure: 'malformed', lines: ['Does not hold: [cup1] is on [saucer1].'] })
        const held = await step(start, reply(changes(change('cup1', 'held', 'held', ['s1']))))
        expect(held.outcomes[0]).toMatchObject({ status: 'failed', failure: 'malformed', refused: [] })
        expect([empty, wrong, held].map(({ next }) => idOf(next))).toEqual(['start', 'start', 'start'])
    })

    it('takes a reply in by MA-5\'s rules: an end beside a failed call not taken, and a change beating cannotMeet on its entry', async () => {
        const broken = await step(machine.start(await initialOf('teaTable', 'TP-8')), reply(
            ['changeThing', { thing: 'cup1', change: 'breaks into pieces', marksMet: ['s1'] }],
            changes(change('shard1', 'table1', 'on', ['s1'])),
        ))
        expect(broken.outcomes.map(({ status }) => status)).toEqual(['notTaken', 'failed'])
        expect(broken.outcomes[0].lines).toEqual(['Not taken: a call beside it was not recorded, so the command does not end in the same reply.'])
        expect(broken.next.state.end).toBeUndefined()
        const cycle = await step(machine.start(await initialOf('teaTable', 'TP-1')), reply(changes(change('cup1', 'tea1', 'in', ['s1']))))
        expect(cycle.outcomes[0]).toMatchObject({ status: 'failed', failure: 'refused' })
        expect(idOf(cycle.next)).toBe('refused')
        const both = await step(cycle.next, reply(['cannotMeet', { entries: ['s1'] }], changes(change('cup1', 'table1', 'on', ['s1']))))
        expect(both.outcomes.map(({ status }) => status)).toEqual(['notTaken', 'done'])
        expect(both.outcomes[0].lines).toEqual(['Not taken: a change in the same reply carried out s1.'])
        expect(idOf(both.next)).toBe('narrate')
    })

    it('notes last turn\'s calls and every earlier failure, grouped by the first thing a call names', async () => {
        const cycle = await step(machine.start(await initialOf('teaTable', 'TP-2.expanded')), reply(changes(change('saucer1', 'cup1', 'on', ['s1']))))
        const then = await step(cycle.next, reply(changes(change('cup1', 'table1', 'on', ['s1']))))
        const after = await step(then.next, reply(['outsideTheRecord', { entries: ['s9'], kind: 'in space' }]))
        const note = (await coded(after.next)).split('\n\nWhat you called last turn')[1]
        expect(note).toBeDefined()
        const groups = note.split('\n\n').slice(1)
        expect(groups[0]).toMatch(/^\[saucer1\]:\n- Earlier you called changePositions .*saucer1.*\. Not recorded: /)
        expect(groups[groups.length - 1]).toMatch(/^Calls that name no thing:\n- Last turn you called outsideTheRecord \{"entries":\["s9"\],"kind":"in space"\}\. Not answered: /)
        // An earlier success is not shown: only last turn's calls and earlier failures.
        expect(note).not.toContain('Moved: [cup1]')
    })

    it('shows last turn\'s successful calls in the note again (v3, as v1), and says so where last turn called no tool', async () => {
        const moved = await step(machine.start(await initialOf('teaTable', 'TP-2.expanded')), reply(changes(change('cup1', 'table1', 'on', ['s1']))))
        const note = await coded(moved.next)
        expect(note).toContain('What you called last turn, and every earlier call that failed')
        expect(note).toContain('[cup1]:\n- Last turn you called changePositions')
    })

    it('shows start and refused only what is still to answer: an answered step a heading with no id while a consequence under it is open, ids as first minted', async () => {
        const start = machine.start(await initialOf('teaTable', 'TP-2.expanded'))
        expect(await coded(start)).toContain([
            'To put [saucer1] on [cup1]:',
            '  - intent: Put the saucer on top of the cup.',
            '  - step s1: take [cup1] off [saucer1] and put it on [table1]',
            '    - intent: [cup1] is clear of [saucer1]',
            '    - consequence c1: [tea1] stays in [cup1]',
            '  - step s2: put [saucer1] on top of [cup1]',
        ].join('\n'))
        const moved = await step(start, reply(changes(change('cup1', 'table1', 'on', ['s1']))))
        const after = await coded(moved.next)
        expect(after).toContain([
            'To put [saucer1] on [cup1]:',
            '  - intent: Put the saucer on top of the cup.',
            '  - done, take [cup1] off [saucer1] and put it on [table1]',
            '    - intent: [cup1] is clear of [saucer1]',
            '    - consequence c1: [tea1] stays in [cup1]',
            '  - step s2: put [saucer1] on top of [cup1]',
        ].join('\n'))
        expect(after.split('The plan:\n')[1].split('\n\n')[0]).not.toContain('s1')
        const asserted = await step(moved.next, reply(['assertPositions', { assertions: [{ thing: 'tea1', place: 'cup1', placement: 'in', marksMet: ['c1'] }] }]))
        const plan = (await coded(asserted.next)).split('The plan:\n')[1].split('\n\n')[0]
        expect(plan).toBe([
            'To put [saucer1] on [cup1]:', '  - intent: Put the saucer on top of the cup.', '  - step s2: put [saucer1] on top of [cup1]', '    - intent: [saucer1] rests on [cup1]',
        ].join('\n'))
    })

    it('ends unfinished at the cap of 8 replies, and at once on a reply with no call', async () => {
        let node: Node = machine.start(await initialOf('teaTable', 'TP-5'))
        for (let index = 0; index < MACHINE_CAP; index += 1) {
            expect(idOf(node)).toBe('start')
            node = (await step(node, reply(changes(change(`spoon${index + 1}`, 'saucer1', 'on', ['s1']))))).next
        }
        expect(idOf(node)).toBe('ending:unfinished')
        const silent = await step(machine.start(await initialOf('teaTable', 'TP-1')), { content: [], stopReason: 'max_tokens', text: 'I will', calls: [] })
        expect(silent.outcomes).toEqual([])
        expect(idOf(silent.next)).toBe('ending:unfinished')
    })

    it('rebuilds a node from the initial input and the replies to the same state', async () => {
        const initial = await initialOf('teaTable', 'TP-1')
        const replies = [reply(changes(change('cup1', 'tea1', 'in', ['s1']))), reply(changes(change('cup1', 'table1', 'on', ['s1'])))]
        let node: Node = machine.start(initial)
        for (const given of replies) {
            node = (await step(node, given)).next
        }
        const rebuilt = await machine.rebuild(initial, replies)
        expect(idOf(rebuilt)).toBe(idOf(node))
        expect(planEntriesIn(rebuilt.state)).toEqual(planEntriesIn(node.state))
        expect(rebuilt.state.moves).toEqual(node.state.moves)
    })
})

describe('a machine draft\'s form (MA-9)', () => {
    const whole = (config.studyMachine as StudyMachine)
    const with_ = (change: (machine: StudyMachine) => void): StudyMachine => {
        const copy = JSON.parse(JSON.stringify(whole)) as StudyMachine
        change(copy)
        return copy
    }

    it('joins consecutive text into a segment and closes one at each cache point', () => {
        expect(instructionSegments([{ text: 'a' }, { shared: 'x' }, { cachePoint: true }, { text: 'b' }], { x: 'X' })).toEqual(['a\n\nX', 'b'])
        expect(instructionSegments([{ text: 'a' }, { cachePoint: true }])).toEqual(['a', ''])
    })

    it('refuses a draft whose machine isn\'t whole', () => {
        expect(studyMachineProblems(whole)).toEqual([])
        expect(studyMachineProblems(with_((m) => { m.shared = { ...m.shared, spare: 'unused' } }))).toEqual(['studyMachine.shared.spare is used by no blueprint'])
        expect(studyMachineProblems(with_((m) => { m.blueprints.start.instruction.unshift({ cachePoint: true }) }))).toEqual(['studyMachine.blueprints.start.instruction[0]: a cache point neither starts the list nor follows another'])
        expect(studyMachineProblems(with_((m) => { m.blueprints.narrate.tools = [] }))).toEqual([
            'studyMachine.tools.narrate is offered by no blueprint', 'studyMachine.blueprints.narrate offers narrate: without it no run ends with a narration',
        ])
        expect(studyMachineProblems(with_((m) => { m.blueprints.start.tools.push('move' as never) }))).toEqual(['studyMachine.blueprints.start.tools names "move", which studyMachine.tools hasn\'t'])
        expect(studyMachineProblems(with_((m) => { (m.blueprints as Record<string, unknown>).end = { instruction: [{ text: 'x' }], tools: [] } })))
            .toContain('studyMachine.blueprints has exactly start, refused, narrate (the endings, end and unfinished, have none)')
        expect(studyMachineProblems(with_((m) => { m.blueprints.refused.instruction.push({ shared: 'nothing' }) })))
            .toEqual(['studyMachine.blueprints.refused.instruction[4] names shared nothing, which studyMachine.shared hasn\'t'])
        expect(studyMachineProblems(with_((m) => { (m.tools.changePositions as Record<string, unknown>).id = 'An id.' }))).toContain('studyMachine.tools.changePositions has marksMet, and no id or names')
    })
})
