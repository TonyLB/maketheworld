import { toolSpecProblems, type LoopTool, type ToolStep } from '../../../llm/toolLoop'
import { moveTool, type PersistToolsState } from '../../../dataSource/actions/tryToPersist/persistTools'
import { DEFAULT_PERSIST_WORDING } from '../../../dataSource/actions/tryToPersist/persistWording'
import { explicitSceneText, sceneAfter, sceneOf } from '../../../dataSource/actions/tryToPersist/sceneAfter'
import { persistSceneOf, tryToPersistNode } from '../../../dataSource/actions/tryToPersist/tryToPersistNode'
import { renderPrompt } from '../../../llm/graph'
import { sceneFixture } from '../../../dataSource/positions/ludicCache/sceneFixtures'
import type { ProposedMove } from '../../../dataSource/positions/manipulation/proposedMoves'
import { placementOf } from './template'
import { actorHandleFor, changePositionsToolsFor, fictionSceneText, readStudyPersistResult, replyVerdictOf, requiredHowToolsFor, tryToPersistStudyNode, studySceneText, withSceneAnswers, type ChangePositionsState, type ChangePositionsWording } from './studyNode'
import { tryToPersistDraftConfig } from './graphDrafts'

const startOf = async (name: string): Promise<PersistToolsState> => {
    const { roomId, actorId, graphs, names, exits } = sceneFixture(name)
    const world = { roomId, actorId, graphs, names, ...(exits !== undefined ? { exits } : {}) }
    return { world, handles: (await sceneOf(world)).handles, moves: [] }
}

const refused = (step: ToolStep<PersistToolsState>): string => {
    if (!('error' in step)) {
        throw new Error('accepted')
    }
    return step.error
}

const accepted = (step: ToolStep<PersistToolsState>): PersistToolsState => {
    if ('error' in step) {
        throw new Error(`refused: ${step.error}`)
    }
    return step.state
}

describe('the required-how study tools', () => {
    const [move, finish, cannotRecord] = requiredHowToolsFor(DEFAULT_PERSIST_WORDING)

    it('require how over its four values, within the schema subset Nova reads, and keep production\'s other tools', () => {
        expect([move, finish, cannotRecord].flatMap(({ spec }) => toolSpecProblems(spec))).toEqual([])
        expect(move.spec.inputSchema.required).toEqual(['thing', 'to', 'how'])
        expect(move.spec.inputSchema.properties.how).toMatchObject({ enum: ['on', 'in', 'held', 'floor'] })
        expect([finish.spec.name, cannotRecord.spec.name]).toEqual(['finish', 'cannotRecord'])
    })

    it('make the move production makes: held for you, floor for the floor, on or in for a thing', async () => {
        const start = await startOf('teaTable')
        for (const [study, production] of [
            [{ thing: 'cup1', to: 'you', how: 'held' }, { thing: 'cup1', to: 'you' }],
            [{ thing: 'cup1', to: 'the floor', how: 'Floor' }, { thing: 'cup1', to: 'the floor' }],
            [{ thing: '[cup1]', to: '[table1]', how: 'on' }, { thing: '[cup1]', to: '[table1]', how: 'on' }],
        ]) {
            expect(await move.handle(start, study)).toEqual(await moveTool.handle(start, production))
        }
    })

    it('refuse a how that does not agree with to, or is none of the four, leaving the state as it was', async () => {
        const start = await startOf('teaTable')
        expect(refused(await move.handle(start, { thing: 'cup1', to: 'table1', how: 'held' }))).toBe('With to table1, how must be on or in, not held.')
        expect(refused(await move.handle(start, { thing: 'cup1', to: 'you', how: 'on' }))).toBe('With to you, how must be held, not on.')
        expect(refused(await move.handle(start, { thing: 'cup1', to: 'the floor', how: 'held' }))).toBe('With to the floor, how must be floor, not held.')
        expect(refused(await move.handle(start, { thing: 'cup1', to: 'you', how: 'carried' }))).toBe('how must be on, in, held or floor.')
    })

    it('leave an ended command, and a to that is not a string, to production', async () => {
        const ended = { ...(await startOf('teaTable')), end: { narration: 'Robin waits.' } }
        expect(await move.handle(ended, { thing: 'cup1', to: 'you', how: 'held' })).toEqual(await moveTool.handle(ended, { thing: 'cup1', to: 'you' }))
        const start = await startOf('teaTable')
        expect(refused(await move.handle(start, { thing: 'cup1', to: 3, how: 'held' }))).toBe('thing and to must each be given as a string.')
    })

    it('name the arguments as the wording shows them, in the schema and the messages', async () => {
        const wording = { ...DEFAULT_PERSIST_WORDING, move: { ...DEFAULT_PERSIST_WORDING.move, names: { to: 'newPlace', how: 'placement' } } }
        const [renamed] = requiredHowToolsFor(wording)
        expect(renamed.spec.inputSchema.required).toEqual(['thing', 'newPlace', 'placement'])
        const start = await startOf('teaTable')
        expect(refused(await renamed.handle(start, { thing: 'cup1', newPlace: 'you', placement: 'in' }))).toBe('With newPlace you, placement must be held, not in.')
        expect(accepted(await renamed.handle(start, { thing: 'cup1', newPlace: 'table1', placement: 'on' })).moves)
            .toEqual([{ moved: 'OBJECT#Cup', from: 'OBJECT#Saucer', to: 'OBJECT#Table', hostingKind: 'On' }])
    })
})

describe('the required-how tools with on taken for the floor (requiredHowFloorOn)', () => {
    const [move] = requiredHowToolsFor(DEFAULT_PERSIST_WORDING, true)

    it('take on or floor with the floor as the floor, and still refuse in', async () => {
        const start = await startOf('teaTable')
        const production = await moveTool.handle(start, { thing: 'cup1', to: 'the floor' })
        expect(await move.handle(start, { thing: 'cup1', to: 'the floor', how: 'on' })).toEqual(production)
        expect(await move.handle(start, { thing: 'cup1', to: 'floor', how: 'floor' })).toEqual(await moveTool.handle(start, { thing: 'cup1', to: 'floor' }))
        expect(refused(await move.handle(start, { thing: 'cup1', to: 'the floor', how: 'in' }))).toBe('With to the floor, how must be floor or on, not in.')
        expect(refused(await move.handle(start, { thing: 'cup1', to: 'you', how: 'on' }))).toBe('With to you, how must be held, not on.')
    })
})

describe('the study scene in the Fiction alone', () => {
    const inputsOf = async (fixture: string) => {
        const { roomId, actorId, graphs, names, exits } = sceneFixture(fixture)
        return { scene: await persistSceneOf({ roomId, actorId, graphs, names, ...(exits !== undefined ? { exits } : {}) }), actorName: 'Robin', command: 'Take the coin.' }
    }

    it('is the explicit render\'s heading, Fiction and close, without the list of things', async () => {
        const { scene } = await inputsOf('deepChain')
        const fiction = fictionSceneText(scene.scene)
        expect(fiction).toBe([
            'Scene: The Study', 'Fiction:\nIn the Study there is [table1] Table.\nOn [table1] there is [box1] Box.\nIn [box1] there is [bag1] Bag.\nIn [bag1] there is [coin1] Coin.\nYou are holding nothing.', 'End of scene.',
        ].join('\n\n'))
        expect(explicitSceneText(scene.scene).startsWith(fiction.replace('\n\nEnd of scene.', ''))).toBe(true)
    })

    it('replaces the scene in the prompt, and nothing else, where the configuration asks for it', async () => {
        const inputs = await inputsOf('deepChain')
        const plain = await renderPrompt(tryToPersistStudyNode, inputs, tryToPersistStudyNode.config)
        const fiction = await renderPrompt(tryToPersistStudyNode, inputs, { ...tryToPersistStudyNode.config, studyScene: 'fiction' })
        expect(fiction.prompt).toBe(plain.prompt.replace(explicitSceneText(inputs.scene.scene), fictionSceneText(inputs.scene.scene)))
        expect(fiction.renderHash).not.toBe(plain.renderHash)
    })

    it('answers an accepted move with the scene after in the Fiction alone, and leaves refusals as they are', async () => {
        const [move] = requiredHowToolsFor(DEFAULT_PERSIST_WORDING, true)
        const fictionMove = withSceneAnswers(fictionSceneText)(move)
        const start = await startOf('deepChain')
        const step = await fictionMove.handle(start, { thing: 'coin1', to: 'you', how: 'held' })
        const state = accepted(step)
        const after = await sceneAfter(state.world, state.moves, state.handles)
        if (after.verdict !== 'legal') {
            throw new Error('the accepted move no longer dry-runs')
        }
        expect('text' in step && step.text).toBe(`Moved: [coin1] from [bag1] to you.\n\nThe scene now:\n\n${fictionSceneText(after.scene)}`)
        expect(await fictionMove.handle(start, { thing: 'coin1', to: 'you', how: 'on' })).toEqual(await move.handle(start, { thing: 'coin1', to: 'you', how: 'on' }))
    })
})

describe('the study scene in the executor render', () => {
    const inputsOf = async (name: string) => {
        const { roomId, actorId, graphs, names, exits } = sceneFixture(name)
        return { scene: await persistSceneOf({ roomId, actorId, graphs, names, ...(exits !== undefined ? { exits } : {}) }), actorName: 'Robin', command: 'Put the cup on the table.' }
    }

    it('replaces the scene in the prompt with the executor render, its rules in the draft\'s templates over the defaults', async () => {
        const inputs = await inputsOf('teaTable')
        const plain = await renderPrompt(tryToPersistStudyNode, inputs, tryToPersistStudyNode.config)
        const executor = await renderPrompt(tryToPersistStudyNode, inputs, { ...tryToPersistStudyNode.config, studyScene: 'executor' })
        expect(executor.prompt).toBe(plain.prompt.replace(explicitSceneText(inputs.scene.scene), studySceneText('executor')(inputs.scene.scene)))
        expect(executor.prompt).toContain('The record\'s rules:\n- [teapot1] can\'t be given a new place while it is glued to [table1]')
        const drafted = await renderPrompt(tryToPersistStudyNode, inputs, { ...tryToPersistStudyNode.config, studyScene: 'executor', studyRenderTemplates: { heading: 'Rules:' } })
        expect(drafted.prompt).toContain('Rules:\n- [teapot1] can\'t be given a new place while it is glued to [table1]')
        expect(new Set([plain.renderHash, executor.renderHash, drafted.renderHash]).size).toBe(3)
    })

    it('answers an accepted change with the scene after in the executor render', async () => {
        const [changePositions] = changePositionsToolsFor(DEFAULT_PERSIST_WORDING, { description: 'd', changes: 'c', thing: 't', newPlace: 'n', placement: 'p' })
        const answered = withSceneAnswers(studySceneText('executor'))(changePositions)
        const step = await answered.handle(await startOf('teaTable'), { changes: [{ thing: 'cup1', newPlace: 'table1', placement: 'on' }] })
        const state = accepted(step)
        const after = await sceneAfter(state.world, state.moves, state.handles)
        if (after.verdict !== 'legal') {
            throw new Error('the accepted change no longer dry-runs')
        }
        expect('text' in step && step.text.endsWith(`The scene now:\n\n${studySceneText('executor')(after.scene)}`)).toBe(true)
        expect('text' in step && step.text).toContain('- [teapot1] can\'t be given a new place while it is glued to [table1]')
    })
})

describe('the actor as a handled thing (studyActor, L-23)', () => {
    const inputsOf = async (name: string) => {
        const { roomId, actorId, graphs, names, exits } = sceneFixture(name)
        return { scene: await persistSceneOf({ roomId, actorId, graphs, names, ...(exits !== undefined ? { exits } : {}) }), actorName: 'Robin', command: 'Pick up the cup.' }
    }
    const words: ChangePositionsWording = { description: 'Records.', changes: 'The changes.', thing: 'The thing.', newPlace: 'Where.', placement: 'How.' }
    const config = { ...tryToPersistStudyNode.config, studyTools: 'changePositions' as const, studyWording: { changePositions: words }, studyScene: 'executor' as const, studyActor: 'handle' as const }
    const startWithActor = async (name: string) => tryToPersistStudyNode.tools.initial(await inputsOf(name), config) as ChangePositionsState
    const [change, finish] = changePositionsToolsFor(DEFAULT_PERSIST_WORDING, words)

    it('mints the handle from the name, past a handle the scene has', () => {
        expect(actorHandleFor([{ handle: 'cup1', id: 'OBJECT#Cup' }], 'Robin')).toBe('robin1')
        expect(actorHandleFor([{ handle: 'robin1', id: 'OBJECT#Robin' }, { handle: 'robin2', id: 'OBJECT#Robin2' }], 'Robin')).toBe('robin3')
        expect(actorHandleFor([], 'Ada Lovelace')).toBe('ada-lovelace1')
    })

    it('puts the handle in the table and on the state, and the held sentence in the prompt; without the option, neither', async () => {
        const inputs = await inputsOf('teaTable')
        const start = await startWithActor('teaTable')
        expect(start.handles).toContainEqual({ handle: 'robin1', id: start.world.actorId })
        expect(start.actor).toEqual({ handle: 'robin1', name: 'Robin' })
        const rendered = await renderPrompt(tryToPersistStudyNode, inputs, config)
        expect(rendered.prompt).toContain('You, [robin1] Robin, are holding nothing.')
        const { studyActor: _none, ...without } = config
        expect(tryToPersistStudyNode.tools.initial(inputs, without)).toEqual(tryToPersistNode.tools.initial(inputs, without))
        expect((await renderPrompt(tryToPersistStudyNode, inputs, without)).prompt).toContain('You are holding nothing.')
    })

    it('records a change to the handle, held, as a move to the actor, answered by the handle; you is still taken', async () => {
        const start = await startWithActor('teaTable')
        for (const newPlace of ['robin1', '[robin1]', 'you']) {
            const step = await change.handle(start, { changes: [{ thing: 'cup1', newPlace, placement: 'held' }] })
            expect(accepted(step).moves).toEqual([{ moved: 'OBJECT#Cup', from: 'OBJECT#Saucer', to: start.world.actorId }])
            expect('text' in step && step.text.startsWith('Moved: [cup1] from [saucer1] to [robin1].')).toBe(true)
        }
        const answered = withSceneAnswers((scene, state) => studySceneText('executor', undefined, (state as ChangePositionsState).actor)(scene))(change)
        const step = await answered.handle(start, { changes: [{ thing: 'cup1', newPlace: 'robin1', placement: 'held' }] })
        expect('text' in step && step.text).toContain('You, [robin1] Robin, are holding [cup1] Cup.')
    })

    it('refuses moving the actor, a place naming nothing in the scene, and held with a thing, in what was not recorded', async () => {
        const start = await startWithActor('teaTable')
        const moveActor = await change.handle(start, { changes: [{ thing: 'robin1', newPlace: 'table1', placement: 'on' }, { thing: 'cup1', newPlace: 'table1', placement: 'on' }] })
        expect('text' in moveActor && moveActor.text).toContain('Moved: [cup1] from [saucer1] onto [table1].\nNot recorded: [robin1] is you: a change gives things places, not you.')
        expect((accepted(moveActor) as ChangePositionsState).unresolved).toEqual(['Not recorded: [robin1] is you: a change gives things places, not you.'])
        for (const [newPlace, line] of [['held', 'There is no [held] in the scene.'], ['Robin', 'There is no [Robin] in the scene.']]) {
            const step = await change.handle(start, { changes: [{ thing: 'cup1', newPlace, placement: 'held' }] })
            expect('text' in step && step.text).toBe(`Not recorded: Change 1: ${line}\nNothing was changed.`)
        }
        const onThing = await change.handle(start, { changes: [{ thing: 'cup1', newPlace: 'table1', placement: 'held' }] })
        expect('text' in onThing && onThing.text).toBe('Not recorded: Change 1: with newPlace table1, placement must be on or in, not held.\nNothing was changed.')
        expect(await finish.handle(accepted(onThing), { narration: 'Robin picks up the cup.' })).toMatchObject({ text: expect.stringContaining('The command is not ended.') })
    })

    it('leaves the study\'s grading naming the actor you', async () => {
        const inputs = await inputsOf('teaTable')
        const start = await startWithActor('teaTable')
        const moved = accepted(await change.handle(start, { changes: [{ thing: 'cup1', newPlace: 'robin1', placement: 'held' }] }))
        expect(placementOf(inputs.scene, { kind: 'act', moves: moved.moves, narration: 'Robin picks up the cup.' })).toEqual({ kind: 'act', placed: { cup1: 'you' } })
    })
})

describe('the changePositions tools', () => {
    const words: ChangePositionsWording = { description: 'Records.', changes: 'The changes.', thing: 'The thing.', newPlace: 'Where.', placement: 'How.' }
    const [change, finish, cannotRecord] = changePositionsToolsFor(DEFAULT_PERSIST_WORDING, words)
    const textOf = (step: ToolStep<PersistToolsState>): string => {
        if (!('text' in step)) {
            throw new Error(`no text: ${JSON.stringify(step)}`)
        }
        return step.text
    }
    const linesOf = (step: ToolStep<PersistToolsState>): string[] => textOf(step).split('\n\nThe scene now:\n\n')[0].split('\n')

    it('offer changePositions, its changes an array of whole objects, finish and cannotRecord, within the schema subset Nova reads', () => {
        expect([change, finish, cannotRecord].flatMap(({ spec }) => toolSpecProblems(spec))).toEqual([])
        expect([change.spec.name, finish.spec.name, cannotRecord.spec.name]).toEqual(['changePositions', 'finish', 'cannotRecord'])
        expect(change.spec.inputSchema.required).toEqual(['changes'])
        expect(change.spec.inputSchema.properties.changes).toMatchObject({
            type: 'array',
            items: { type: 'object', required: ['thing', 'newPlace', 'placement'], properties: { placement: { enum: ['on', 'in', 'held', 'floor'] } } },
        })
    })

    it('record a change, answer with it and the scene after, and leave the command open for finish', async () => {
        const start = await startOf('sideboard')
        const step = await change.handle(start, { changes: [{ thing: '[spoon1]', newPlace: 'you', placement: 'held' }] })
        const state = accepted(step)
        expect(state.moves).toEqual([{ moved: 'OBJECT#Spoon', from: 'OBJECT#Box', to: 'CHARACTER#Actor' }])
        expect(state.end).toBeUndefined()
        const after = await sceneAfter(state.world, state.moves, state.handles)
        if (after.verdict !== 'legal') {
            throw new Error('the accepted move no longer dry-runs')
        }
        expect(textOf(step)).toBe(`Moved: [spoon1] from [box1] to you.\n\nThe scene now:\n\n${explicitSceneText(after.scene)}`)
        expect(accepted(await finish.handle(state, { narration: 'Robin takes the spoon out of the box.' })).end).toEqual({ narration: 'Robin takes the spoon out of the box.' })
    })

    it('work out the order: the cup off the saucer before the saucer onto the cup, whatever order they are given in', async () => {
        const start = await startOf('teaTable')
        const state = accepted(await change.handle(start, {
            changes: [{ thing: 'saucer1', newPlace: 'cup1', placement: 'on' }, { thing: 'cup1', newPlace: 'table1', placement: 'on' }],
        }))
        expect(state.moves).toEqual([
            { moved: 'OBJECT#Cup', from: 'OBJECT#Saucer', to: 'OBJECT#Table', hostingKind: 'On' },
            { moved: 'OBJECT#Saucer', from: 'OBJECT#Table', to: 'OBJECT#Cup', hostingKind: 'On' },
        ])
        expect((state as ChangePositionsState).unresolved).toBeUndefined()
    })

    it('keep what it could record, note what it could not, and count a change already so as done', async () => {
        const start = await startOf('teaTable')
        const step = await change.handle(start, {
            changes: [{ thing: 'saucer1', newPlace: 'cup1', placement: 'on' }, { thing: 'tea1', newPlace: 'cup1', placement: 'in' }, { thing: 'teapot1', newPlace: 'the floor', placement: 'on' }],
        })
        expect(linesOf(step)).toEqual([
            'Already so: [tea1] in [cup1].',
            'Not recorded: [saucer1] cannot go onto or into [cup1], because [cup1] is [saucer1] itself or is on or in it.',
            'Not recorded: [teapot1] cannot be moved: it, or something on or in it, is fastened to something that would stay behind.',
        ])
        const state = accepted(step) as ChangePositionsState
        expect(state.moves).toEqual([])
        expect(state.unresolved).toEqual(linesOf(step).slice(1))
    })

    it('keep the change it made beside the one it could not, as the scene after shows (the user\'s spoon-and-saucer shape)', async () => {
        const start = await startOf('teaTable')
        const step = await change.handle(start, { changes: [{ thing: 'teapot1', newPlace: 'the floor', placement: 'floor' }, { thing: 'cup1', newPlace: 'table1', placement: 'on' }] })
        expect(linesOf(step)).toEqual([
            'Moved: [cup1] from [saucer1] onto [table1].',
            'Not recorded: [teapot1] cannot be moved: it, or something on or in it, is fastened to something that would stay behind.',
        ])
        const state = accepted(step) as ChangePositionsState
        expect(state.moves).toEqual([{ moved: 'OBJECT#Cup', from: 'OBJECT#Saucer', to: 'OBJECT#Table', hostingKind: 'On' }])
        expect(textOf(step)).toContain('On [table1] there are [saucer1] Saucer, [teapot1] Teapot and [cup1] Cup.')
        const again = accepted(await change.handle(state, { changes: [{ thing: 'cup1', newPlace: 'table1', placement: 'on' }] })) as ChangePositionsState
        expect(again.moves).toEqual(state.moves)
        expect(again.unresolved).toBeUndefined()
    })

    it('answer an empty list with the scene, and take on for the floor', async () => {
        const start = await startOf('teaTable')
        expect(linesOf(await change.handle(start, { changes: [] }))).toEqual(['No changes.'])
        expect(accepted(await change.handle(start, { changes: [{ thing: 'cup1', newPlace: 'the floor', placement: 'on' }] })).moves)
            .toEqual([{ moved: 'OBJECT#Cup', from: 'OBJECT#Saucer', to: 'ROOM#Parlour' }])
    })

    it('replace the note with the latest call\'s: a later call that records everything clears it', async () => {
        const start = await startOf('teaTable')
        const partial = accepted(await change.handle(start, { changes: [{ thing: 'saucer1', newPlace: 'cup1', placement: 'on' }] })) as ChangePositionsState
        expect(partial.unresolved).toHaveLength(1)
        const fixed = accepted(await change.handle(partial, {
            changes: [{ thing: 'cup1', newPlace: 'table1', placement: 'on' }, { thing: 'saucer1', newPlace: 'cup1', placement: 'on' }],
        })) as ChangePositionsState
        expect(fixed.unresolved).toBeUndefined()
        expect(fixed.moves).toHaveLength(2)
        expect(accepted(await finish.handle(fixed, { narration: 'Robin sets the saucer on the cup.' })).end).toEqual({ narration: 'Robin sets the saucer on the cup.' })
    })

    it('make finish a double entry while the latest call left changes unrecorded: it lists them, clears the note, and ends on the second call', async () => {
        const start = await startOf('teaTable')
        const partial = accepted(await change.handle(start, { changes: [{ thing: 'saucer1', newPlace: 'cup1', placement: 'on' }] })) as ChangePositionsState
        const first = await finish.handle(partial, { narration: 'Robin tries.' })
        expect(textOf(first)).toBe([
            'The command is not ended. The latest changes were not all recorded:',
            'Not recorded: [saucer1] cannot go onto or into [cup1], because [cup1] is [saucer1] itself or is on or in it.',
            'If the scene shows where the command leaves things, call finish again; otherwise change positions, or call cannotRecord.',
        ].join('\n'))
        const confirmed = accepted(first)
        expect(confirmed.end).toBeUndefined()
        expect((confirmed as ChangePositionsState).unresolved).toBeUndefined()
        expect(accepted(await finish.handle(confirmed, { narration: 'Robin leaves the saucer where it is.' })).end).toEqual({ narration: 'Robin leaves the saucer where it is.' })
    })

    it('let finish end a command at once where nothing changes, before any changePositions', async () => {
        const start = await startOf('teaTable')
        expect(accepted(await finish.handle(start, { narration: 'Robin checks the cup.' }))).toEqual({ ...start, end: { narration: 'Robin checks the cup.' } })
    })

    it('refuse a malformed call whole, changing nothing, answered as not recorded and noted for finish', async () => {
        const start = await startOf('teaTable')
        const notRecorded = async (input: Record<string, unknown>, error: string) => {
            const step = await change.handle(start, input)
            expect('text' in step && step.text).toBe(`Not recorded: ${error}\nNothing was changed.`)
            expect(accepted(step)).toEqual({ ...start, unresolved: [`Not recorded: ${error}`] })
        }
        await notRecorded({ changes: [{ thing: 'cup1', newPlace: 'you', placement: 'held' }, { thing: 'cup1', newPlace: 'table1', placement: 'on' }] }, '[cup1] is in changes twice: give each thing once, with where it ends up.')
        await notRecorded({ changes: [{ thing: 'cup1', newPlace: 'you', placement: 'on' }] }, 'Change 1: with newPlace you, placement must be held, not on.')
        await notRecorded({ changes: [{ thing: 'cup1', newPlace: 'table1' }] }, 'Change 1: thing, newPlace and placement must each be given as a string.')
        await notRecorded({ changes: 'cup1' }, 'changes must be a list of changes.')
        expect(refused(await change.handle({ ...start, end: { narration: 'x' } }, { changes: [] }))).toBe('The command has already ended; no more tools can be called.')
    })

    it('answer a hold given as held or the actor\'s name with the place that holds a thing (run 11)', async () => {
        const start = await startOf('teaTable')
        const hold = 'Not recorded: Change 1: to hold cup1, newPlace is you, with placement held.\nNothing was changed.'
        for (const newPlace of ['held', 'Robin', 'table1']) {
            const step = await change.handle(start, { changes: [{ thing: 'cup1', newPlace, placement: 'held' }] })
            expect('text' in step && step.text).toBe(hold)
        }
        const asPlace = await change.handle(start, { changes: [{ thing: 'cup1', newPlace: 'held', placement: 'in' }] })
        expect('text' in asPlace && asPlace.text).toBe(hold)
    })

    it('hold a finish after a call refused for its arguments, in the same round, to the double entry (run 11, TP-17)', async () => {
        const start = await startOf('teaTable')
        const after = accepted(await change.handle(start, { changes: [{ thing: 'saucer1', newPlace: 'held', placement: 'held' }] }))
        const held = await finish.handle(after, { narration: 'Robin picks up the saucer.' })
        expect('text' in held && held.text).toContain('The command is not ended. The latest changes were not all recorded:\nNot recorded: Change 1: to hold saucer1, newPlace is you')
        expect(accepted(held).end).toBeUndefined()
    })

    it('show the changes\' fields under the names the words give, in the schema and the messages', async () => {
        const [renamed] = changePositionsToolsFor(DEFAULT_PERSIST_WORDING, { ...words, names: { changes: 'edits', 'changes.newPlace': 'endsUp' } })
        expect(renamed.spec.inputSchema.required).toEqual(['edits'])
        const start = await startOf('teaTable')
        const misplaced = await renamed.handle(start, { edits: [{ thing: 'cup1', endsUp: 'you', placement: 'in' }] })
        expect('text' in misplaced && misplaced.text).toBe('Not recorded: Change 1: with endsUp you, placement must be held, not in.\nNothing was changed.')
        const hold = await renamed.handle(start, { edits: [{ thing: 'cup1', endsUp: 'Robin', placement: 'held' }] })
        expect('text' in hold && hold.text).toContain('to hold cup1, endsUp is you, with placement held.')
        expect(accepted(await renamed.handle(start, { edits: [{ thing: 'cup1', endsUp: 'you', placement: 'held' }] })).moves)
            .toEqual([{ moved: 'OBJECT#Cup', from: 'OBJECT#Saucer', to: 'CHARACTER#Actor' }])
    })

    it('are what draft 10 runs: the Fiction alone, changePositions answering in it, finish and cannotRecord', async () => {
        const made = tryToPersistDraftConfig('attempt', '10', undefined)
        if (!('config' in made)) {
            throw new Error(made.problems.join('; '))
        }
        const config = made.config as typeof tryToPersistStudyNode.config
        const tools = tryToPersistStudyNode.tools.tools as (config: typeof tryToPersistStudyNode.config) => LoopTool<PersistToolsState>[]
        const drafted = tools(config)
        expect(drafted.map(({ spec }) => spec.name)).toEqual(['changePositions', 'finish', 'cannotRecord'])
        const { roomId, actorId, graphs, names, exits } = sceneFixture('sideboard')
        const scene = await persistSceneOf({ roomId, actorId, graphs, names, ...(exits !== undefined ? { exits } : {}) })
        const rendered = await renderPrompt(tryToPersistStudyNode, { scene, actorName: 'Robin', command: 'Take the spoon out of the box.' }, config)
        expect(rendered.prompt.startsWith(fictionSceneText(scene.scene))).toBe(true)
        const step = await drafted[0].handle(await startOf('sideboard'), { changes: [{ thing: 'spoon1', newPlace: 'you', placement: 'held' }] })
        expect(textOf(step)).toContain('\n\nThe scene now:\n\nScene: The Dining Room\n\nFiction:\n')
        expect(textOf(step)).not.toContain('The things')
        expect(() => tools({ ...config, studyWording: undefined })).toThrow('changePositions needs studyWording.changePositions')
    })
})

describe('the ending in the reply (studyEnd, ER-1 to ER-5)', () => {
    const words: ChangePositionsWording = { description: 'Records.', changes: 'The changes.', thing: 'The thing.', newPlace: 'Where.', placement: 'How.' }
    const moves = [{ moved: 'OBJECT#Cup', from: 'OBJECT#Saucer', to: 'CHARACTER#Actor' }] as ProposedMove[]
    const verdict = (object: unknown, after: string = ''): string => `The cup is held.\n\n\`\`\`json\n${JSON.stringify(object)}\n\`\`\`${after}`
    const ended = (reply: string, stop: 'endTurn' | 'roundCap' = 'endTurn') => readStudyPersistResult({ form: 'replyVerdict', reply, result: { moves }, stop })

    it('reads a reply ending in either verdict, prose after the block tolerated: a narration an act, cannotRecord with its moves dropped', () => {
        expect(ended(verdict({ narration: ' Robin picks up the cup. ' }))).toEqual({ kind: 'act', moves, narration: 'Robin picks up the cup.' })
        expect(ended(verdict({ cannotRecord: 'Breaking is not a place.' }, '\n\nLet me know if you need more.'))).toEqual({ kind: 'cannotRecord', reason: 'Breaking is not a place.' })
    })

    it('reads no block, neither key, both keys, or an empty string as unfinished, and any stop but the turn\'s end too', () => {
        expect(replyVerdictOf('The scene now matches the command.')).toEqual({ problem: 'no JSON block' })
        expect(replyVerdictOf(verdict({ said: 'x' }))).toEqual({ problem: 'neither narration nor cannotRecord' })
        expect(replyVerdictOf(verdict({ narration: 'a', cannotRecord: 'b' }))).toEqual({ problem: 'both narration and cannotRecord' })
        expect(replyVerdictOf(verdict({ narration: ' ' }))).toEqual({ problem: 'narration is not a non-empty string' })
        expect(ended('The scene now matches the command.')).toEqual({ kind: 'unfinished', stop: 'endTurn' })
        expect(ended(verdict({ narration: 'Robin picks up the cup.' }), 'roundCap')).toEqual({ kind: 'unfinished', stop: 'roundCap' })
    })

    it('reads an output without the form as production does: the tools\' end, the reply ignored', () => {
        const reply = verdict({ narration: 'Robin picks up the cup.' })
        expect(readStudyPersistResult({ reply, result: { moves }, stop: 'endTurn' })).toEqual({ kind: 'unfinished', stop: 'endTurn' })
        expect(readStudyPersistResult({ reply, result: { moves, end: { narration: 'Robin takes the cup.' } }, stop: 'endTurn' }))
            .toEqual({ kind: 'act', moves, narration: 'Robin takes the cup.' })
    })

    it('offers changePositions alone and marks the form under the option; without it, the three tools and no form', () => {
        expect(changePositionsToolsFor(DEFAULT_PERSIST_WORDING, words, true).map(({ spec }) => spec.name)).toEqual(['changePositions'])
        const base = { ...tryToPersistStudyNode.config, studyTools: 'changePositions' as const, studyWording: { changePositions: words } }
        const tools = tryToPersistStudyNode.tools.tools as (config: typeof tryToPersistStudyNode.config) => LoopTool<PersistToolsState>[]
        expect(tools({ ...base, studyEnd: 'reply' }).map(({ spec }) => spec.name)).toEqual(['changePositions'])
        expect(tools(base).map(({ spec }) => spec.name)).toEqual(['changePositions', 'finish', 'cannotRecord'])
        expect(tryToPersistStudyNode.form?.({ ...base, studyEnd: 'reply' })).toBe('replyVerdict')
        expect(tryToPersistStudyNode.form?.(base)).toBeUndefined()
    })
})
