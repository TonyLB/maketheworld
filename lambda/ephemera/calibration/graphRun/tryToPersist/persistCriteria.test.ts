import { persistSceneOf, type PersistScene } from '../../../dataSource/actions/tryToPersist/tryToPersistNode'
import { DEFAULT_PERSIST_WORDING } from '../../../dataSource/actions/tryToPersist/persistWording'
import type { PersistToolsState } from '../../../dataSource/actions/tryToPersist/persistTools'
import type { ProposedMove } from '../../../dataSource/positions/manipulation/proposedMoves'
import { sceneFixture } from '../../../dataSource/positions/ludicCache/sceneFixtures'
import { renderPrompt, type OutputOf } from '../../../llm/graph'
import type { LoopTool, ToolStep } from '../../../llm/toolLoop'
import {
    DEFAULT_PERSIST_CRITERIA_WORDING, persistCriteriaNode, persistCriteriaRender, readPersistCriteriaReply, tryToPersistCriteriaNode,
} from './persistCriteria'
import {
    DEFAULT_PERSIST_CRITERIA_EVALUATE_WORDING, persistCriteriaEvaluateNode, persistCriteriaEvaluateRender, readPersistCriteriaEvaluatedResult,
} from './persistEvaluate'
import { placementOf, tryToPersistCriteriaTemplate } from './template'
import { changePositionsToolsFor, tryToPersistStudyNode, type ChangePositionsState, type ChangePositionsWording } from './studyNode'
import { tryToPersistDraftConfig } from './graphDrafts'
import { mkdtempSync, rmSync, writeFileSync } from 'fs'
import { tmpdir } from 'os'
import { join } from 'path'

const teaTable = async (): Promise<PersistScene> => {
    const { roomId, actorId, graphs, names, exits } = sceneFixture('teaTable')
    return persistSceneOf({ roomId, actorId, graphs, names, ...(exits !== undefined ? { exits } : {}) })
}
const block = (object: unknown) => `Thinking it over.\n\n\`\`\`json\n${JSON.stringify(object)}\n\`\`\``
const words: ChangePositionsWording = { description: 'Records.', changes: 'The changes.', thing: 'The thing.', newPlace: 'Where.', placement: 'How.' }
const loopConfig = { ...tryToPersistStudyNode.config, wording: DEFAULT_PERSIST_WORDING, studyTools: 'changePositions' as const, studyWording: { changePositions: words }, studyScene: 'executor' as const, studyActor: 'handle' as const, studyEnd: 'evaluate' as const }
type Attempt = OutputOf<typeof tryToPersistStudyNode>
const attemptOf = (fields: Partial<Attempt>): Attempt => ({ reply: '', stop: 'endTurn', rounds: 1, result: { moves: [], log: [] }, ...fields }) as Attempt

describe('persistCriteria (CR-1)', () => {
    it('shows the scene before with the actor\'s handle, who you are, the command and the instruction', async () => {
        const scene = await teaTable()
        const text = persistCriteriaRender({ scene, actorName: 'Robin', command: 'Pick up the cup.' }, persistCriteriaNode.config)
        expect(text.startsWith('The scene before the action:\n\nScene: The Parlour')).toBe(true)
        expect(text).toContain('You, [robin1] Robin, are holding nothing.')
        expect(text).toContain('In the scene, "you" is Robin, the player\'s character, [robin1].\n\nThe player\'s command: Pick up the cup.')
        expect(text.endsWith(DEFAULT_PERSIST_CRITERIA_WORDING.instruction)).toBe(true)
    })

    it('reads the claims and the handles they name, the actor\'s included, an empty list as nothing changing, an unknown handle as a thing in words, and refuses a misread', async () => {
        const scene = await teaTable()
        expect(readPersistCriteriaReply(block({ criteria: ['[cup1] is held by [robin1].', 'A spoon is on [saucer1].'] }), scene, 'Robin'))
            .toEqual({ value: { claims: ['[cup1] is held by [robin1].', 'A spoon is on [saucer1].'], handles: ['cup1', 'robin1', 'saucer1'] } })
        expect(readPersistCriteriaReply(block({ criteria: ['[spoon1] is on [saucer1].'] }), scene, 'Robin')).toEqual({ value: { claims: ['[spoon1] is on [saucer1].'], handles: ['saucer1'] } })
        expect(readPersistCriteriaReply(block({ criteria: [] }), scene, 'Robin')).toEqual({ value: { claims: [], handles: [] } })
        expect(readPersistCriteriaReply(block({ criteria: ['[cup1] is held.', ''] }), scene, 'Robin')).toEqual({ problems: ['criteria: not a list of claims'] })
        expect(readPersistCriteriaReply('No block.', scene, 'Robin')).toEqual({ problems: ['criteria: no JSON block'] })
    })
})

describe('the moves guard (CR-3)', () => {
    const [change] = changePositionsToolsFor(DEFAULT_PERSIST_WORDING, words, true)
    const textOf = (step: ToolStep<PersistToolsState>): string => ('text' in step ? step.text : JSON.stringify(step))

    it('refuses a change to a thing no criterion names and records the rest; refuses a call of only such changes, changing nothing', async () => {
        const scene = await teaTable()
        const start = { ...tryToPersistStudyNode.tools.initial({ scene, actorName: 'Robin', command: 'x' }, loopConfig), criteriaHandles: ['cup1', 'table1'] } as ChangePositionsState
        const step = await change.handle(start, { changes: [{ thing: 'saucer1', newPlace: 'floor', placement: 'floor' }, { thing: 'cup1', newPlace: 'table1', placement: 'on' }] })
        expect(textOf(step).split('\n').slice(0, 2)).toEqual(['Not recorded: [saucer1] is named by no criterion.', 'Moved: [cup1] from [saucer1] onto [table1].'])
        const absent = await change.handle(start, { changes: [{ thing: 'spoon', newPlace: 'table1', placement: 'on' }] })
        expect(textOf(absent)).not.toContain('named by no criterion')
        expect(textOf(absent)).toContain('[spoon]')
        expect(('state' in step ? step.state : start).moves).toHaveLength(1)
        const none = await change.handle(start, { changes: [{ thing: '[saucer1]', newPlace: 'floor', placement: 'floor' }] })
        expect(none).toEqual({ text: 'Not recorded: [saucer1] is named by no criterion.\nNothing was changed.', state: start })
    })
})

describe('the loop under the criteria (CR-2)', () => {
    it('shows the claims before the instruction, and starts with their handles, the log and the actor', async () => {
        const scene = await teaTable()
        const criteria = { claims: ['[cup1] is held by [robin1].'], handles: ['cup1', 'robin1'] }
        const rendered = await renderPrompt(tryToPersistCriteriaNode, { scene, actorName: 'Robin', command: 'Pick up the cup.', criteria }, loopConfig)
        expect(rendered.prompt).toContain(`What the action leaves true:\n- [cup1] is held by [robin1].\n\n${DEFAULT_PERSIST_WORDING.instruction}`)
        const start = tryToPersistCriteriaNode.tools.initial({ scene, actorName: 'Robin', command: 'x', criteria }, loopConfig) as ChangePositionsState
        expect([start.criteriaHandles, start.log, start.actor?.handle]).toEqual([['cup1', 'robin1'], [], 'robin1'])
        const tools = (tryToPersistCriteriaNode.tools.tools as (c: typeof loopConfig) => LoopTool<PersistToolsState>[])(loopConfig)
        expect(tools.map(({ spec }) => spec.name)).toEqual(['changePositions'])
    })

    it('shows no claims as nothing changing, and starts with no handles, so every change is refused', async () => {
        const scene = await teaTable()
        const criteria = { claims: [], handles: [] }
        const rendered = await renderPrompt(tryToPersistCriteriaNode, { scene, actorName: 'Robin', command: 'Put the cup on the saucer.', criteria }, loopConfig)
        expect(rendered.prompt).toContain(`What the action leaves true: nothing changes.\n\n${DEFAULT_PERSIST_WORDING.instruction}`)
        const start = tryToPersistCriteriaNode.tools.initial({ scene, actorName: 'Robin', command: 'x', criteria }, loopConfig) as ChangePositionsState
        expect(start.criteriaHandles).toEqual([])
    })
})

describe('the evaluation against the criteria (CR-4, CR-5)', () => {
    const claims = ['[cup1] is on [table1].', '[cup1] is broken.']
    const moves = [{ moved: 'OBJECT#Cup', from: 'OBJECT#Saucer', to: 'OBJECT#Table' }] as ProposedMove[]
    const statuses = (...given: string[]) => ({ statuses: Object.fromEntries(given.map((status, index) => [String(index + 1), status])) })
    const read = (reply: string, stop: 'endTurn' | 'roundCap' = 'endTurn') => readPersistCriteriaEvaluatedResult(attemptOf({ result: { moves }, stop }), { reply }, claims)

    it('shows the command, who you are, the claims numbered, the scene after and the refused changes alone, then the instruction', async () => {
        const scene = await teaTable()
        const text = await persistCriteriaEvaluateRender(
            { scene, attempt: attemptOf({ result: { moves: [], log: ['Already so: [cup1] on [saucer1].', 'Not recorded: [saucer1] is named by no criterion.'] } }), actorName: 'Robin', command: 'Break the cup.', criteria: { claims } },
            persistCriteriaEvaluateNode.config,
        )
        expect(text).toContain(`What the action leaves true:\n1. ${claims[0]}\n2. ${claims[1]}`)
        expect(text).toContain('The scene after the changes:\n\nScene: The Parlour')
        expect(text).toContain(`\n\nChanges the record refused:\nNot recorded: [saucer1] is named by no criterion.\n\n${DEFAULT_PERSIST_CRITERIA_EVALUATE_WORDING.instruction}`)
        expect(text).not.toContain('Already so')
        expect(text.indexOf('Scene: The Parlour')).toBeLessThan(text.indexOf('Changes the record refused'))
        expect(text.endsWith(DEFAULT_PERSIST_CRITERIA_EVALUATE_WORDING.instruction)).toBe(true)
    })

    it('derives the outcome: all met an act, noPosition or refused cannotRecord with those claims, missed the third outcome', () => {
        expect(read(block({ ...statuses('met', 'met'), narration: 'Robin breaks the cup.' }))).toEqual({ kind: 'act', moves, narration: 'Robin breaks the cup.' })
        expect(read(block(statuses('met', 'noPosition')))).toEqual({ kind: 'cannotRecord', reason: '[cup1] is broken. (noPosition)' })
        expect(read(block(statuses('refused', 'noPosition')))).toEqual({ kind: 'cannotRecord', reason: '[cup1] is on [table1]. (refused) [cup1] is broken. (noPosition)' })
        expect(read(block(statuses('missed', 'noPosition')))).toEqual({ kind: 'missed', claims: ['[cup1] is on [table1].'] })
    })

    it('reads all met with no narration, statuses not one for each number, an unknown status, or a round cap, as unfinished', () => {
        expect(read(block(statuses('met', 'met')))).toEqual({ kind: 'unfinished', stop: 'endTurn' })
        expect(read(block(statuses('met')))).toEqual({ kind: 'unfinished', stop: 'endTurn' })
        expect(read(block({ statuses: { 1: 'met', 2: 'met', 3: 'met' }, narration: 'x' }))).toEqual({ kind: 'unfinished', stop: 'endTurn' })
        expect(read(block({ statuses: { 1: 'met', 3: 'met' }, narration: 'x' }))).toEqual({ kind: 'unfinished', stop: 'endTurn' })
        expect(read(block({ statuses: ['met', 'met'], narration: 'x' }))).toEqual({ kind: 'unfinished', stop: 'endTurn' })
        expect(read(block(statuses('met', 'maybe')))).toEqual({ kind: 'unfinished', stop: 'endTurn' })
        expect(read(block({ ...statuses('met', 'met'), narration: 'x' }), 'roundCap')).toEqual({ kind: 'unfinished', stop: 'roundCap' })
    })

    it('reads no claims, with a narration and no statuses or empty ones, as an act; the evaluation shown that nothing changes', async () => {
        const none = (reply: string) => readPersistCriteriaEvaluatedResult(attemptOf({}), { reply }, [])
        expect(none(block({ narration: 'Robin leaves the cup on the saucer.' }))).toEqual({ kind: 'act', moves: [], narration: 'Robin leaves the cup on the saucer.' })
        expect(none(block({ statuses: {}, narration: 'Robin leaves the cup.' }))).toEqual({ kind: 'act', moves: [], narration: 'Robin leaves the cup.' })
        expect(none(block({ statuses: { 1: 'met' }, narration: 'x' }))).toEqual({ kind: 'unfinished', stop: 'endTurn' })
        const scene = await teaTable()
        const text = await persistCriteriaEvaluateRender({ scene, attempt: attemptOf({}), actorName: 'Robin', command: 'Put the cup on the saucer.', criteria: { claims: [] } }, persistCriteriaEvaluateNode.config)
        expect(text).toContain('What the action leaves true: nothing changes.')
        expect(text).toContain('Changes the record refused: none.')
    })

    it('grades the third outcome by its kind alone', async () => {
        expect(placementOf(await teaTable(), { kind: 'missed', claims })).toEqual({ kind: 'missed' })
    })
})

describe('the criteria template and its drafts (CR-6)', () => {
    it('plans the criteria and their reader before the loop, which the evaluation and the outcome read too', () => {
        expect(Object.keys(tryToPersistCriteriaTemplate.nodes)).toEqual(['scene', 'criteria', 'readCriteria', 'attempt', 'evaluate', 'read', 'placed'])
        expect(tryToPersistCriteriaTemplate.nodes.attempt.inputs.criteria).toEqual({ node: 'readCriteria' })
        expect(tryToPersistCriteriaTemplate.nodes.read.inputs).toEqual({ attempt: { node: 'attempt' }, evaluate: { node: 'evaluate' }, criteria: { node: 'readCriteria' } })
    })

    it('reads persistCriteria\'s drafts as its wording', () => {
        const dir = mkdtempSync(join(tmpdir(), 'criteriaDrafts-'))
        try {
            writeFileSync(join(dir, 'c1.criteria.json'), JSON.stringify({ instruction: 'List the claims.' }))
            expect(tryToPersistDraftConfig('criteria', 'c1', undefined, dir)).toEqual({ config: { ...persistCriteriaNode.config, wording: { instruction: 'List the claims.' } } })
            writeFileSync(join(dir, 'builtIn.criteria.json'), JSON.stringify(DEFAULT_PERSIST_CRITERIA_WORDING))
            expect(tryToPersistDraftConfig('criteria', 'builtIn', undefined, dir)).toEqual({ config: persistCriteriaNode.config })
        } finally {
            rmSync(dir, { recursive: true, force: true })
        }
    })
})
