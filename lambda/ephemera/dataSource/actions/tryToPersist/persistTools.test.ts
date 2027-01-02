import { toolSpecProblems, type ToolStep } from '../../../llm/toolLoop'
import { sceneFixture } from '../../positions/ludicCache/sceneFixtures'
import { cannotRecordTool, moveAttempt, persistTools, persistToolsFor, finishTool, moveTool, type PersistToolsState } from './persistTools'
import { DEFAULT_PERSIST_WORDING } from './persistWording'
import { REFUSAL_WORDING, refusalText } from './refusalWording'
import { explicitSceneText, sceneAfter, sceneOf } from './sceneAfter'

const startOf = async (name: string): Promise<PersistToolsState> => {
    const { roomId, actorId, graphs, names, exits } = sceneFixture(name)
    const world = { roomId, actorId, graphs, names, ...(exits !== undefined ? { exits } : {}) }
    return { world, handles: (await sceneOf(world)).handles, moves: [] }
}

/** The step's next state, failing the test if the call was refused. */
const accepted = (step: ToolStep<PersistToolsState>): PersistToolsState => {
    if ('error' in step) {
        throw new Error(`refused: ${step.error}`)
    }
    return step.state
}

const refused = (step: ToolStep<PersistToolsState>): string => {
    if (!('error' in step)) {
        throw new Error('accepted')
    }
    return step.error
}

describe('the persist tools', () => {
    it('keep every spec within the schema subset Nova reads', () => {
        expect(persistTools.flatMap(({ spec }) => toolSpecProblems(spec))).toEqual([])
        expect(persistTools.map(({ spec }) => spec.name)).toEqual(['move', 'finish', 'cannotRecord'])
    })

    it('hold plain data in their state, so a render hash can cover it', async () => {
        const state = accepted(await moveTool.handle(await startOf('teaTable'), { thing: 'cup1', to: 'you' }))
        expect(JSON.parse(JSON.stringify(state))).toEqual(state)
    })

    describe('move', () => {
        it('accepts a move, works out where the thing was, and answers with the move and the whole scene after it', async () => {
            const start = await startOf('teaTable')
            const step = await moveTool.handle(start, { thing: '[cup1]', to: '[table1]', how: 'on' })
            expect(step).toEqual({
                text: expect.stringMatching(/^Moved: \[cup1\] from \[saucer1\] onto \[table1\]\.\n\nThe scene now:\n\nScene: The Parlour\n/),
                state: { ...start, moves: [{ moved: 'OBJECT#Cup', from: 'OBJECT#Saucer', to: 'OBJECT#Table', hostingKind: 'On' }] },
            })
            const after = await sceneAfter(start.world, accepted(step).moves, start.handles)
            if (after.verdict !== 'legal') {
                throw new Error('the accepted move no longer dry-runs')
            }
            expect('text' in step && step.text.endsWith(explicitSceneText(after.scene))).toBe(true)
            expect('text' in step && step.text).toContain('On [table1] there are [saucer1] Saucer, [teapot1] Teapot and [cup1] Cup.')
        })

        it('takes "you" and "the floor" as destinations', async () => {
            const start = await startOf('teaTable')
            expect(accepted(await moveTool.handle(start, { thing: 'cup1', to: 'you' })).moves).toEqual([{ moved: 'OBJECT#Cup', from: 'OBJECT#Saucer', to: 'CHARACTER#Actor' }])
            expect(accepted(await moveTool.handle(start, { thing: 'cup1', to: 'The Floor' })).moves).toEqual([{ moved: 'OBJECT#Cup', from: 'OBJECT#Saucer', to: 'ROOM#Parlour' }])
            const step = await moveTool.handle(start, { thing: 'cup1', to: 'the floor' })
            expect('text' in step && step.text.split('\n')[0]).toBe('Moved: [cup1] from [saucer1] to the floor.')
        })

        it('works out where a thing is from the moves already accepted', async () => {
            const cupOnTable = accepted(await moveTool.handle(await startOf('teaTable'), { thing: 'cup1', to: 'table1', how: 'on' }))
            const both = accepted(await moveTool.handle(cupOnTable, { thing: 'saucer1', to: 'cup1', how: 'on' }))
            expect(both.moves[1]).toEqual({ moved: 'OBJECT#Saucer', from: 'OBJECT#Table', to: 'OBJECT#Cup', hostingKind: 'On' })
            expect(accepted(await moveTool.handle(both, { thing: 'cup1', to: 'you' })).moves[2]).toMatchObject({ moved: 'OBJECT#Cup', from: 'OBJECT#Table' })
        })

        it('moves a held thing from the actor', async () => {
            const start = await startOf('teaTableHammerHeld')
            const step = await moveTool.handle(start, { thing: 'hammer1', to: 'the floor' })
            expect(accepted(step).moves).toEqual([{ moved: 'OBJECT#Hammer', from: 'CHARACTER#Actor', to: 'ROOM#Parlour' }])
            expect('text' in step && step.text.split('\n')[0]).toBe('Moved: [hammer1] from you to the floor.')
        })

        it('refuses with the reason worded for the model, leaving the state as it was', async () => {
            const start = await startOf('teaTable')
            expect(refused(await moveTool.handle(start, { thing: 'teapot1', to: 'you' }))).toBe(refusalText('securedToBlocksMove', { thing: '[teapot1]', from: '[table1]', to: 'you' }))
            expect(refused(await moveTool.handle(start, { thing: 'table1', to: 'cup1', how: 'in' }))).toBe('[table1] cannot go onto or into [cup1], because [cup1] is [table1] itself or is on or in it.')
            expect(refused(await moveTool.handle(start, { thing: 'saucer1', to: 'table1', how: 'on' }))).toBe('[saucer1] is already directly on or in [table1].')
            expect(refused(await moveTool.handle(start, { thing: 'cup1', to: 'table1' }))).toBe('Say whether [cup1] goes on or in [table1], with how.')
            expect(refused(await moveTool.handle(start, { thing: 'cup1', to: 'saucer1', how: 'on' }))).toBe('[cup1] is already directly on or in [saucer1].')
            expect(refused(await moveTool.handle(start, { thing: 'cup9', to: 'you' }))).toBe('There is no [cup9] in the scene.')
            expect(refused(await moveTool.handle(start, { thing: 'cup1', to: 'shelf1' }))).toBe('There is no [shelf1] in the scene.')
            expect(refused(await moveTool.handle(start, { thing: 'cup1', to: 'you', how: 'under' }))).toBe('how must be on or in, or left out.')
            expect(refused(await moveTool.handle(start, { thing: 3, to: 'you' }))).toBe('thing and to must each be given as a string.')
        })

        it('tags the world\'s refusals, and no fault of the call, in moveAttempt; moveHandler answers the same bare error', async () => {
            const start = await startOf('teaTable')
            const attempt = moveAttempt((code) => code)
            expect(await attempt(start, { thing: 'teapot1', to: 'you' })).toEqual({ error: refusalText('securedToBlocksMove', { thing: '[teapot1]', from: '[table1]', to: 'you' }), refused: true })
            expect(await attempt(start, { thing: 'spoon1', to: 'you' })).toEqual({ error: 'There is no [spoon1] in the scene.' })
            expect(await attempt(start, { thing: 'cup1', to: 'saucer1', how: 'on' })).not.toHaveProperty('refused')
            expect(await attempt(start, { thing: 'cup1', to: 'table1' })).toEqual({ error: 'Say whether [cup1] goes on or in [table1], with how.' })
            expect(await moveTool.handle(start, { thing: 'teapot1', to: 'you' })).toEqual({ error: refusalText('securedToBlocksMove', { thing: '[teapot1]', from: '[table1]', to: 'you' }) })
        })

        it('keeps a refusal out of the state, so a later move is tried from the accepted moves alone', async () => {
            const cupHeld = accepted(await moveTool.handle(await startOf('teaTable'), { thing: 'cup1', to: 'you' }))
            refused(await moveTool.handle(cupHeld, { thing: 'teapot1', to: 'cup1' }))
            expect(accepted(await moveTool.handle(cupHeld, { thing: 'saucer1', to: 'the floor' })).moves.map(({ moved }) => moved)).toEqual(['OBJECT#Cup', 'OBJECT#Saucer'])
        })

        it('accepts the same host when another kind is asked for', async () => {
            const step = await moveTool.handle(await startOf('teaTable'), { thing: 'cup1', to: 'saucer1', how: 'in' })
            expect(accepted(step).moves).toEqual([{ moved: 'OBJECT#Cup', from: 'OBJECT#Saucer', to: 'OBJECT#Saucer', hostingKind: 'In' }])
        })
    })

    describe('finish', () => {
        it('ends the command with its line, trimmed', async () => {
            const start = await startOf('teaTable')
            expect(await finishTool.handle(start, { narration: ' Robin picks up the cup. ' })).toEqual({ text: 'Recorded.', state: { ...start, end: { narration: 'Robin picks up the cup.' } } })
        })

        it('refuses a line that names a thing by its handle, or an empty line', async () => {
            const start = await startOf('teaTable')
            expect(refused(await finishTool.handle(start, { narration: 'Robin picks up [cup1].' }))).toBe('The narration names [cup1] by its handle. Name people and things by their names, not their handles.')
            expect(refused(await finishTool.handle(start, { narration: '  ' }))).toBe('narration must be one sentence, given as a string.')
        })
    })

    describe('cannotRecord', () => {
        it('ends the command with the reason, keeping the moves for the reader to drop', async () => {
            const cupHeld = accepted(await moveTool.handle(await startOf('teaTable'), { thing: 'cup1', to: 'you' }))
            expect(accepted(await cannotRecordTool.handle(cupHeld, { reason: 'Pouring is not a move.' }))).toEqual({ ...cupHeld, end: { cannotRecord: 'Pouring is not a move.' } })
        })
    })

    it('refuse every call once the command has ended', async () => {
        const ended = accepted(await finishTool.handle(await startOf('teaTable'), { narration: 'Robin waits.' }))
        const message = 'The command has already ended; no more tools can be called.'
        expect(refused(await moveTool.handle(ended, { thing: 'cup1', to: 'you' }))).toBe(message)
        expect(refused(await finishTool.handle(ended, { narration: 'Robin waits again.' }))).toBe(message)
        expect(refused(await cannotRecordTool.handle(ended, { reason: 'No.' }))).toBe(message)
    })
})

describe('the refusal wording', () => {
    const names = { thing: '[cup1]', from: '[saucer1]', to: '[table1]' }

    it('covers every code a move can meet', () => {
        expect(Object.keys(REFUSAL_WORDING).sort()).toEqual([
            'alreadyOnDestination', 'containmentCycle', 'destinationBindingMissing', 'moverBindingAmbiguous',
            'moverBindingMissing', 'moverNotOnFromHost', 'securedToBlocksMove', 'unresolvedDissolveEdge',
        ])
        Object.keys(REFUSAL_WORDING).forEach((code) => {
            expect(refusalText(code, names)).not.toContain(code)
        })
    })

    it('names an unlisted code in a plain sentence', () => {
        expect(refusalText('edgeIdConflict', names)).toBe('The move of [cup1] to [table1] was refused (edgeIdConflict).')
    })
})

describe('the persist tools under renamed arguments', () => {
    const [move, finish, cannotRecord] = persistToolsFor({
        ...DEFAULT_PERSIST_WORDING,
        move: { ...DEFAULT_PERSIST_WORDING.move, names: { to: 'destination', how: 'onOrIn' } },
        finish: { ...DEFAULT_PERSIST_WORDING.finish, names: { narration: 'line' } },
        cannotRecord: { ...DEFAULT_PERSIST_WORDING.cannotRecord, names: { reason: 'why' } },
    })

    it('show the new names, each with its argument\'s description', () => {
        expect(move.spec.inputSchema.properties).toEqual({
            thing: { type: 'string', description: DEFAULT_PERSIST_WORDING.move.thing },
            destination: { type: 'string', description: DEFAULT_PERSIST_WORDING.move.to },
            onOrIn: { type: 'string', enum: ['on', 'in'], description: DEFAULT_PERSIST_WORDING.move.how },
        })
        expect(move.spec.inputSchema.required).toEqual(['thing', 'destination'])
        expect(Object.keys(finish.spec.inputSchema.properties)).toEqual(['line'])
        expect(Object.keys(cannotRecord.spec.inputSchema.properties)).toEqual(['why'])
    })

    it('make the same moves, and name the arguments as shown in their messages', async () => {
        const start = await startOf('teaTable')
        expect(accepted(await move.handle(start, { thing: 'cup1', destination: 'table1', onOrIn: 'on' })).moves)
            .toEqual(accepted(await moveTool.handle(start, { thing: 'cup1', to: 'table1', how: 'on' })).moves)
        expect(refused(await move.handle(start, { thing: 'cup1', destination: 'table1' }))).toBe('Say whether [cup1] goes on or in [table1], with onOrIn.')
        expect(refused(await move.handle(start, { thing: 'cup1', destination: 'you', onOrIn: 'under' }))).toBe('onOrIn must be on or in, or left out.')
        expect(refused(await move.handle(start, { thing: 3, destination: 'you' }))).toBe('thing and destination must each be given as a string.')
        expect(refused(await finish.handle(start, { line: '' }))).toBe('line must be one sentence, given as a string.')
        expect(refused(await cannotRecord.handle(start, { why: '' }))).toBe('why must be given as a string.')
    })
})
