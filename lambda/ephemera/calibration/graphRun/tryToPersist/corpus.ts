//
// The try-to-persist study's corpus (dataSource/actions/tryToPersist/AGENT.md; the seed of oracleLoop's stage 3 suite): commands the steel thread's tools must handle, on `teaTable`,
// `teaTableHammerHeld`, `sideboard` and `deepChain`, one combination each, all played by one actor. Its expectations (`expectations.ts`, oracleLoop stage 3) are kept
// out of the elements, so editing them changes no element's version.
//
import type { Corpus } from '../../graphHarness/records'
import { versionedCorpus, type AuthoredCorpus } from '../../graphHarness/versions'

export const TRY_TO_PERSIST_ACTOR = 'Robin'

/** A case: its fixture and the player's command. */
type TryToPersistCase = { fixture: 'teaTable' | 'teaTableHammerHeld' | 'sideboard' | 'deepChain'; command: string }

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
    // A thing on or in a thing (the thing-on-a-thing plan, Slice 2; the user, 2026-12-18): TP-12 to TP-15 move it directly, TP-16 moves
    // the host, which carries what is on it.
    'TP-12': { fixture: 'teaTable', command: 'Take the cup.' },
    'TP-13': { fixture: 'sideboard', command: 'Put the cup on the tray.' },
    'TP-14': { fixture: 'sideboard', command: 'Take the spoon out of the box.' },
    'TP-15': { fixture: 'deepChain', command: 'Take the coin.' },
    'TP-16': { fixture: 'sideboard', command: 'Put the tray on the floor.' },
    // The host named, with something on or in it (the user's balance, 2026-12-19): the host moves alone, and what it holds comes along.
    'TP-17': { fixture: 'teaTable', command: 'Pick up the saucer.' },
    'TP-18': { fixture: 'sideboard', command: 'Put the box on the floor.' },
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
