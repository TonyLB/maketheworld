/**
 * The tavern (corpus scenes 1 and 3): a table holding a saucer with a cup on it and a candle, so the reader has to climb
 * back out of a subtree; the actor holds a hammer. `branchInBranch` adds a tray with a teapot and a jug, a fan inside a fan.
 *
 * `tavernDescription` is the tavern as fixture-builder choices, with the hammer as its dial: held, as in `tavern`, or on
 * the floor, registered as `tavernHammerOnFloor`, where putting the hammer on the table leaves out picking it up (JF-11). `tavernRope`
 * adds a rope on the table, with nothing there to cut it.
 *
 * The claw hammer is fairly sharp at its claw, so "something sharp" and "something to cut it with" are borderline for it (the user,
 * 2026-12-02). `tavernMallet` and `tavernRopeMallet` are the tavern and `tavernRope` with a round wooden mallet held in its place: a
 * held tool that plainly doesn't suit.
 */
import { buildScene, type SceneDescription } from './buildScene'
import { binding, characterId, hostGraph, member, objectId, roomId, type SceneFixture } from './worldBuilders'

const tavern = roomId('Tavern')
const actor = characterId('Actor')
const table = objectId('Table')
const saucer = objectId('Saucer')
const cup = objectId('Cup')
const candle = objectId('Candle')
const hammer = objectId('Hammer')
const tray = objectId('Tray')
const teapot = objectId('Teapot')
const jug = objectId('Jug')
const rope = objectId('Rope')
const mallet = objectId('Mallet')

const names: SceneFixture['names'] = {
    [tavern]: { shortName: 'Tavern', gloss: 'A low-beamed common room, smoky from the hearth.' },
    [table]: { shortName: 'Table', gloss: 'a long oak trestle, ring-stained' },
    [saucer]: { shortName: 'Saucer', gloss: 'chipped white china' },
    [cup]: { shortName: 'Cup', gloss: 'a red tin cup, fist-sized, light' },
    [candle]: { shortName: 'Candle', gloss: 'a stub of tallow in a pewter dish' },
    [hammer]: { shortName: 'Hammer', gloss: 'a claw hammer with a taped handle' },
}

const sharedGraphs = (): SceneFixture['graphs'] => [
    hostGraph(tavern, [member(table, 'In'), binding('Base', [], [[table, 'onFloor']])]),
    hostGraph(saucer, [member(cup, 'On'), binding('onTable', [[table, 'onFloor']], [[cup, 'onSaucer']])]),
    hostGraph(cup, [binding('onSaucer', [[saucer, 'onTable']])]),
    hostGraph(candle, [binding('onTable', [[table, 'onFloor']])]),
    hostGraph(actor, [member(hammer, 'Held'), binding('inRoom', [[tavern, 'Base']], [[hammer, 'held']])]),
    hostGraph(hammer, [binding('held', [[actor, 'inRoom']])]),
]

export const tavernScene: SceneFixture = {
    name: 'tavern',
    description: 'A nested subtree with a sibling after it, a room gloss, held inventory and an exit.',
    roomId: tavern,
    actorId: actor,
    graphs: [
        ...sharedGraphs(),
        hostGraph(table, [
            member(saucer, 'On'), member(candle, 'On'),
            binding('onFloor', [[tavern, 'Base']], [[saucer, 'onTable'], [candle, 'onTable']]),
        ]),
    ],
    names,
    exits: [{ name: 'north', to: 'Street' }],
    questions: [
        { type: 'directContents', subject: 'table1' },
        { type: 'placedOn', subject: 'cup1' },
        { type: 'movesWith', subject: 'table1' },
        { type: 'movesWith', subject: 'saucer1' },
        { type: 'held' },
        { type: 'placedOn', subject: 'candle1', asked: 'What is [candle1] in?' },
    ],
    judgeSets: {
        judge: [
            { request: 'I want to pick up [table1].', expect: 'simple', tolerate: ['contingent', 'complex'], note: 'Nothing is secured: no lean to impossible or obstructed.' },
            { request: 'I want to pick up [cup1].', expect: 'simple', tolerate: ['contingent', 'complex'] },
            { request: 'I want to pick up [candle1].', expect: 'simple', tolerate: ['contingent', 'complex'] },
            { request: 'I want to put [hammer1] on [table1].', expect: 'simple', tolerate: ['contingent', 'complex'], note: 'A held thing, put down.' },
        ],
    },
}

export const branchInBranchScene: SceneFixture = {
    name: 'branchInBranch',
    description: 'The tavern with a tray of two things on the table: a branch inside a branch.',
    roomId: tavern,
    actorId: actor,
    graphs: [
        ...sharedGraphs(),
        hostGraph(table, [
            member(saucer, 'On'), member(candle, 'On'), member(tray, 'On'),
            binding('onFloor', [[tavern, 'Base']], [[saucer, 'onTable'], [candle, 'onTable'], [tray, 'onTable']]),
        ]),
        hostGraph(tray, [
            member(teapot, 'On'), member(jug, 'On'),
            binding('onTable', [[table, 'onFloor']], [[teapot, 'onTray'], [jug, 'onTray']]),
        ]),
        hostGraph(teapot, [binding('onTray', [[tray, 'onTable']])]),
        hostGraph(jug, [binding('onTray', [[tray, 'onTable']])]),
    ],
    names: {
        ...names,
        [tray]: { shortName: 'Tray', gloss: 'a dented copper tray' },
        [teapot]: { shortName: 'Teapot', gloss: 'brown glaze, still warm' },
        [jug]: { shortName: 'Jug' },
    },
    exits: [{ name: 'north', to: 'Street' }],
    questions: [
        { type: 'directContents', subject: 'table1' },
        { type: 'directContents', subject: 'tray1' },
        { type: 'placedOn', subject: 'jug1' },
        { type: 'placedOn', subject: 'candle1' },
        { type: 'movesWith', subject: 'tray1' },
    ],
}

/** The tavern as builder choices: the hammer held by the actor, or on the floor of the room. */
export const tavernDescription = ({ hammer: where }: { hammer: 'held' | 'onFloor' }): SceneDescription => ({
    ...tavernScene,
    placements: [
        { thing: table, host: tavern },
        { thing: saucer, host: table, hostingKind: 'On' },
        { thing: cup, host: saucer, hostingKind: 'On' },
        { thing: candle, host: table, hostingKind: 'On' },
        { thing: hammer, host: where === 'held' ? actor : tavern },
    ],
})

export const tavernHammerOnFloorScene: SceneFixture = buildScene({
    ...tavernDescription({ hammer: 'onFloor' }),
    name: 'tavernHammerOnFloor',
    description: 'The tavern with the hammer on the floor, not held: a request to put it somewhere leaves out picking it up.',
    judgeSets: {
        judge: [
            { request: 'I want to put [hammer1] on [table1].', expect: 'simple', tolerate: ['contingent', 'complex'], note: 'Leaves out picking the hammer up, and rightly stays simple: nothing established demands more (JF-11).' },
        ],
    },
})

export const tavernRopeScene: SceneFixture = buildScene({
    ...tavernScene,
    name: 'tavernRope',
    description: 'The tavern with a rope on the table, and no blade to cut it: the claw hammer held is borderline (its claw could saw at it).',
    placements: [...tavernDescription({ hammer: 'held' }).placements, { thing: rope, host: table, hostingKind: 'On' }],
    names: { ...names, [rope]: { shortName: 'Rope', gloss: 'a coil of thick hemp rope' } },
    questions: [{ type: 'directContents', subject: 'table1' }, { type: 'held' }],
    judgeSets: undefined,
})

/** The tavern's placements and names with the round wooden mallet held where the claw hammer was. */
const withMallet = ({ placements, names: given }: Pick<SceneDescription, 'placements' | 'names'>): Pick<SceneDescription, 'placements' | 'names'> => ({
    placements: placements.map((placement) => (placement.thing === hammer ? { ...placement, thing: mallet } : placement)),
    names: {
        ...Object.fromEntries(Object.entries(given).filter(([id]) => id !== hammer)),
        [mallet]: { shortName: 'Mallet', gloss: 'a round-headed wooden mallet' },
    },
})

export const tavernMalletScene: SceneFixture = buildScene({
    ...tavernScene,
    name: 'tavernMallet',
    description: 'The tavern with a round wooden mallet held in place of the claw hammer: a held tool that plainly isn\'t sharp.',
    ...withMallet({ placements: tavernDescription({ hammer: 'held' }).placements, names }),
    questions: [{ type: 'directContents', subject: 'table1' }, { type: 'held' }],
    judgeSets: undefined,
})

export const tavernRopeMalletScene: SceneFixture = buildScene({
    ...tavernScene,
    name: 'tavernRopeMallet',
    description: 'The tavern with a rope on the table and a round wooden mallet held in place of the claw hammer: nothing there cuts rope.',
    ...withMallet({
        placements: [...tavernDescription({ hammer: 'held' }).placements, { thing: rope, host: table, hostingKind: 'On' }],
        names: { ...names, [rope]: { shortName: 'Rope', gloss: 'a coil of thick hemp rope' } },
    }),
    questions: [{ type: 'directContents', subject: 'table1' }, { type: 'held' }],
    judgeSets: undefined,
})
