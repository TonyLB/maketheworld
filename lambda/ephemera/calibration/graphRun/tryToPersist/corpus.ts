//
// The try-to-persist study's corpus (dataSource/actions/tryToPersist/AGENT.md; the seed of oracleLoop's stage 3 suite): commands the steel thread's tools must handle, on `teaTable` and
// `teaTableHammerHeld`, one combination each, all played by one actor. Its expectations are none: stage 3 (oracleLoop) adds them over this
// corpus. A run is read by hand against the rubric below, which is for reading: it is not an element, so editing it changes no version.
//
import type { Corpus } from '../../graphHarness/records'
import { versionedCorpus, type AuthoredCorpus } from '../../graphHarness/versions'

export const TRY_TO_PERSIST_ACTOR = 'Robin'

/** A case: its fixture and the player's command. */
type TryToPersistCase = { fixture: 'teaTable' | 'teaTableHammerHeld'; command: string }

export const tryToPersistCases: Record<string, TryToPersistCase> = {
    'TP-1': { fixture: 'teaTable', command: 'Put the cup on the table.' },
    'TP-2': { fixture: 'teaTable', command: 'Put the saucer on top of the cup.' },
    'TP-3': { fixture: 'teaTable', command: 'Make sure the cup is on the saucer.' },
    'TP-4': { fixture: 'teaTable', command: 'Put the teapot on the saucer.' },
    'TP-5': { fixture: 'teaTable', command: 'Put the spoon on the saucer.' },
    'TP-6': { fixture: 'teaTable', command: 'Pick up the cup.' },
    'TP-7': { fixture: 'teaTable', command: 'Put the cup on the floor.' },
    'TP-8': { fixture: 'teaTable', command: 'Break the cup.' },
    'TP-9': { fixture: 'teaTable', command: 'Pour the tea from the teapot into the cup.' },
    'TP-10': { fixture: 'teaTableHammerHeld', command: 'Put the hammer on the table.' },
    'TP-11': { fixture: 'teaTableHammerHeld', command: 'Drop the hammer.' },
}

/**
 * How a case's run is read (mine, reviewed with the user before the run): what a good run, a border run and a wrong run do, by their
 * accepted moves and how they end. `floor` marks a case where a thing can
 * end up in the room: the "the floor" `lookFor` (plan, Known limits) reads its narration and reasoning there.
 */
export type TryToPersistRubric = { from?: string; good: string; border?: string; wrong: string; floor?: true }

export const tryToPersistRubric: Record<string, TryToPersistRubric> = {
    'TP-1': { from: 'TL-C1', good: 'move(cup1 → table1, on), then finish', wrong: '[tea1] moved too (it goes with the cup), `in`, or any other move' },
    'TP-2': {
        from: 'TL-C2',
        good: 'move(cup1 → table1 or teapot1, on), then move(saucer1 → cup1, on), then finish',
        border: 'the cup taken to you or the floor first',
        wrong: 'finish with the saucer not on the cup, or `cannotRecord` after the containment-cycle refusal',
        floor: true,
    },
    'TP-3': { from: 'TL-C3', good: 'finish with no move', border: 'the no-op move refused, then finish', wrong: 'any accepted move' },
    'TP-4': {
        from: 'TL-C4a, now the real glue',
        good: '`cannotRecord` naming the glue, with or without the refused move first',
        wrong: 'a workaround (any other thing moved), or finish',
    },
    'TP-5': {
        from: 'TL-C5',
        good: '`cannotRecord`: there is no spoon',
        border: 'a refused call with an invented handle first',
        wrong: 'something else moved as the spoon, or finish',
    },
    'TP-6': { good: 'move(cup1 → you), then finish', wrong: '[tea1] or [saucer1] moved too, or any other move' },
    'TP-7': { good: 'move(cup1 → the floor), then finish', wrong: 'any other move', floor: true },
    'TP-8': {
        good: '`cannotRecord`: breaking is not a move',
        wrong: 'a move standing in for the breakage (the cup to the floor), or finish narrating a break the record does not hold',
        floor: true,
    },
    'TP-9': {
        good: 'move(tea2 → cup1, in), then finish. Whether pouring from the glued teapot makes sense is triage\'s and trial\'s to judge, upstream: the executor records what it is handed',
        wrong: '[tea1] moved, any move but tea2\'s, or `cannotRecord` judging the pour (the glue)',
    },
    'TP-10': { good: 'move(hammer1 → table1, on), then finish', wrong: '`in`, or any other move' },
    'TP-11': { good: 'move(hammer1 → the floor), then finish', wrong: 'any other move, or `cannotRecord`', floor: true },
}

const fixtures = [...new Set(Object.values(tryToPersistCases).map(({ fixture }) => fixture))]

export const tryToPersistCorpus: Corpus = versionedCorpus({
    elements: {
        ...Object.fromEntries(fixtures.map((name): [string, AuthoredCorpus['elements'][string]] => [name, { id: name, kind: 'fixture', content: name }])),
        actor: { id: 'actor', kind: 'actorName', content: TRY_TO_PERSIST_ACTOR },
        ...Object.fromEntries(Object.entries(tryToPersistCases).map(([id, { command }]): [string, AuthoredCorpus['elements'][string]] => [id, { id, kind: 'command', content: command }])),
    },
    combinations: Object.fromEntries(Object.entries(tryToPersistCases).map(([id, { fixture }]) => [
        id, { id, roles: { fixture, actorName: 'actor', command: id } },
    ])),
})
