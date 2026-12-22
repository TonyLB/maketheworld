import { persistSceneOf, type PersistScene } from '../../../dataSource/actions/tryToPersist/tryToPersistNode'
import { sceneFixture } from '../../../dataSource/positions/ludicCache/sceneFixtures'
import type { ProposedMove } from '../../../dataSource/positions/manipulation/proposedMoves'
import type { OutputOf } from '../../../llm/graph'
import type { LoopTool } from '../../../llm/toolLoop'
import type { PersistToolsState } from '../../../dataSource/actions/tryToPersist/persistTools'
import { DEFAULT_PERSIST_WORDING } from '../../../dataSource/actions/tryToPersist/persistWording'
import { closingTextOf, DEFAULT_PERSIST_EVALUATE_WORDING, persistEvaluateNode, persistEvaluateRender, readPersistEvaluatedResult } from './persistEvaluate'
import { tryToPersistEvaluatedTemplate } from './template'
import { tryToPersistStudyNode, type ChangePositionsState, type ChangePositionsWording } from './studyNode'

type Attempt = OutputOf<typeof tryToPersistStudyNode>

const teaTable = async (): Promise<PersistScene> => {
    const { roomId, actorId, graphs, names, exits } = sceneFixture('teaTable')
    return persistSceneOf({ roomId, actorId, graphs, names, ...(exits !== undefined ? { exits } : {}) })
}

const attemptOf = (fields: Partial<Attempt>): Attempt => ({ reply: '', stop: 'endTurn', rounds: 1, result: { moves: [], log: [] }, ...fields }) as Attempt

describe('persistEvaluate\'s render (PE-3)', () => {
    it('shows the command, who you are, the scene before, the changes as answered, the scene after, the attempt\'s account and the instruction', async () => {
        const scene = await teaTable()
        const cup = scene.handles.find(({ handle }) => handle === 'cup1')!.id
        const saucer = scene.handles.find(({ handle }) => handle === 'saucer1')!.id
        const moves = [{ moved: cup, from: saucer, to: scene.world.actorId }] as ProposedMove[]
        const log = ['Moved: [cup1] from [saucer1] to [robin1].', 'Not recorded: [teapot1] can\'t be given a new place while it is glued to [table1].']
        const attempt = attemptOf({ reply: '<thinking>The cup goes to Robin.</thinking>\n\nThe cup is held.', result: { moves, log } })
        const text = await persistEvaluateRender({ scene, attempt, actorName: 'Robin', command: 'Take the cup.' }, persistEvaluateNode.config)
        const parts = text.split('\n\n')
        expect(parts[0]).toBe('The player\'s command: Take the cup.')
        expect(parts[1]).toBe('In the scene, "you" is Robin, the player\'s character, [robin1].')
        expect(text).toContain('The scene before the command:\n\nScene: The Parlour')
        expect(text).toContain(`The changes asked for, as the record answered them:\n${log.join('\n')}`)
        const after = text.slice(text.indexOf('The scene after the changes:'))
        expect(after).toContain('You, [robin1] Robin, are holding [cup1] Cup.')
        expect(after).toContain('[teapot1] can\'t be given a new place while it is glued to [table1].')
        expect(text).toContain('How the attempt said it stopped: The cup is held.')
        expect(text.endsWith(DEFAULT_PERSIST_EVALUATE_WORDING.instruction)).toBe(true)
        expect(DEFAULT_PERSIST_EVALUATE_WORDING.instruction).toContain('A change the record refused that the command needs is a reason too.\n\nFirst say')
    })

    it('says no change was made where none was asked, words a draft\'s instruction, and refuses an attempt with no log', async () => {
        const scene = await teaTable()
        const text = await persistEvaluateRender({ scene, attempt: attemptOf({ reply: 'There is no spoon.' }), actorName: 'Robin', command: 'Put the spoon on the saucer.' }, { ...persistEvaluateNode.config, wording: { instruction: 'Say it.' } })
        expect(text).toContain('The changes asked for, as the record answered them:\nNo change was made.')
        expect(text.endsWith('How the attempt said it stopped: There is no spoon.\n\nSay it.')).toBe(true)
        await expect(persistEvaluateRender({ scene, attempt: attemptOf({ result: { moves: [] } }), actorName: 'Robin', command: 'x' }, persistEvaluateNode.config))
            .rejects.toThrow('kept no log')
    })

    it('takes the thinking out of the closing text, keeping it only where nothing else is left', () => {
        expect(closingTextOf('<thinking>a</thinking> Done. <thinking>b')).toBe('Done.')
        expect(closingTextOf('<thinking>only this</thinking>')).toBe('<thinking>only this</thinking>')
    })
})

describe('readPersistEvaluated (PE-5)', () => {
    const moves = [{ moved: 'OBJECT#Cup', from: 'OBJECT#Saucer', to: 'CHARACTER#Actor' }] as ProposedMove[]
    const block = (object: unknown) => `It matches.\n\n\`\`\`json\n${JSON.stringify(object)}\n\`\`\``

    it('reads a narration as an act with the attempt\'s moves, or none, and cannotRecord with its moves dropped', () => {
        expect(readPersistEvaluatedResult(attemptOf({ result: { moves } }), { reply: block({ narration: 'Robin takes the cup.' }) })).toEqual({ kind: 'act', moves, narration: 'Robin takes the cup.' })
        expect(readPersistEvaluatedResult(attemptOf({}), { reply: block({ narration: 'The cup is on the saucer.' }) })).toEqual({ kind: 'act', moves: [], narration: 'The cup is on the saucer.' })
        expect(readPersistEvaluatedResult(attemptOf({ result: { moves } }), { reply: block({ cannotRecord: 'Breaking is no place.' }) })).toEqual({ kind: 'cannotRecord', reason: 'Breaking is no place.' })
    })

    it('reads an unreadable evaluation, and a loop stopped by anything but its turn\'s end, as unfinished', () => {
        expect(readPersistEvaluatedResult(attemptOf({}), { reply: 'It matches.' })).toEqual({ kind: 'unfinished', stop: 'endTurn' })
        expect(readPersistEvaluatedResult(attemptOf({ stop: 'roundCap' }), { reply: block({ narration: 'x' }) })).toEqual({ kind: 'unfinished', stop: 'roundCap' })
    })
})

describe('the evaluated template and the loop under it (PE-1, PE-2)', () => {
    it('plans evaluate between attempt and read, reading the scene, the attempt and the roles', () => {
        expect(Object.keys(tryToPersistEvaluatedTemplate.nodes)).toEqual(['scene', 'attempt', 'evaluate', 'read', 'placed'])
        expect(tryToPersistEvaluatedTemplate.nodes.evaluate.inputs).toEqual({ scene: { node: 'scene' }, attempt: { node: 'attempt' }, actorName: { root: 'actorName' }, command: { root: 'command' } })
        expect(tryToPersistEvaluatedTemplate.nodes.read.inputs).toEqual({ attempt: { node: 'attempt' }, evaluate: { node: 'evaluate' } })
    })

    it('under studyEnd evaluate, offers changePositions alone, starts an empty log, logs every answer line, and puts the log in the result', async () => {
        const words: ChangePositionsWording = { description: 'Records.', changes: 'The changes.', thing: 'The thing.', newPlace: 'Where.', placement: 'How.' }
        const config = { ...tryToPersistStudyNode.config, wording: DEFAULT_PERSIST_WORDING, studyTools: 'changePositions' as const, studyWording: { changePositions: words }, studyEnd: 'evaluate' as const }
        const tools = (tryToPersistStudyNode.tools.tools as (c: typeof config) => LoopTool<PersistToolsState>[])(config)
        expect(tools.map(({ spec }) => spec.name)).toEqual(['changePositions'])
        const scene = await teaTable()
        const start = tryToPersistStudyNode.tools.initial({ scene, actorName: 'Robin', command: 'x' }, config) as ChangePositionsState
        expect(start.log).toEqual([])
        const step = await tools[0].handle(start, { changes: [{ thing: 'teapot1', newPlace: 'saucer1', placement: 'on' }, { thing: 'cup1', newPlace: 'table1', placement: 'on' }] })
        const state = ('state' in step ? step.state : start) as ChangePositionsState
        expect(state.log).toEqual(['Moved: [cup1] from [saucer1] onto [table1].', expect.stringMatching(/^Not recorded: .*teapot1/)])
        expect(tryToPersistStudyNode.tools.result!(state)).toEqual({ moves: state.moves, log: state.log })
        const plain = tryToPersistStudyNode.tools.initial({ scene, actorName: 'Robin', command: 'x' }, { ...config, studyEnd: 'reply' }) as ChangePositionsState
        expect(plain.log).toBeUndefined()
        expect(tryToPersistStudyNode.tools.result!(plain)).toEqual({ moves: [] })
    })
})
