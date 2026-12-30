//
// The try-to-persist study's corpus (dataSource/actions/tryToPersist/AGENT.md; the seed of oracleLoop's stage 3 suite): commands the steel thread's tools must handle, on `teaTable`,
// `teaTableHammerHeld`, `sideboard` and `deepChain`, one combination each, all played by one actor. Its expectations (`expectations.ts`, oracleLoop stage 3) are kept
// out of the elements, so editing them changes no element's version. Each case's input is its plan (`corpusPlans.ts`, persistPlanInput, the
// user, 2026-12-22), seeded once from triage; its command stays here as the player's words, the source the seeding ran on. A variant is
// its own combination and plan element, on its base case's fixture (`TP-2.expanded`, the oracle study's `OC-20.proposed` naming).
// The lasting split's seven cases also carry an `effects` role, their hand classification (`<case>.effects`, corpusPlans.ts), which only
// the lasting-split template reads: the other templates never consume it, so their entries stand.
// The durability classifier's own cases (`DU-`, durabilityCorpus.ts; the lastingSplit plan, Slice 3c) are combinations with a plan alone:
// no fixture, since a line is judged by the kind of change, never against a scene. A combination must carry every role its template
// reads (llm/graph/slotsFor.ts), so they run under the classifier-only template (`tryToPersistDurability`) only.
//
import type { Corpus } from '../../graphHarness/records'
import { versionedCorpus, type AuthoredCorpus } from '../../graphHarness/versions'
import { TRY_TO_PERSIST_VARIANTS, tryToPersistEffects, tryToPersistPlans } from './corpusPlans'
import { durabilityCases } from './durabilityCorpus'

/** The classifier's own cases, by id: those of `durabilityCases` that aren't try-to-persist plans. */
const DURABILITY_ONLY = Object.keys(durabilityCases).filter((id) => !(id in tryToPersistPlans))

export const TRY_TO_PERSIST_ACTOR = 'Robin'

/** A case: its fixture and the player's command (the words its plan was seeded from). */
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
    // A pour from a vessel that can move (the criteriaState plan, Slice 4, the user, 2026-12-22): the base of `TP-19.pbp`, whose play-by-play
    // expansion has steps a later one undoes (the mug picked up, then set back) and steps no position records (tilted, upright).
    'TP-19': { fixture: 'sideboard', command: 'Pour the coffee from the mug into the cup.' },
}

/** A combination's `effects` role, where the lasting split classifies its plan by hand. */
const effectsRole = (id: string): { effects?: string } => (id in tryToPersistEffects ? { effects: `${id}.effects` } : {})

const fixtures = [...new Set(Object.values(tryToPersistCases).map(({ fixture }) => fixture))]

export const tryToPersistCorpus: Corpus = versionedCorpus({
    elements: {
        ...Object.fromEntries(fixtures.map((name): [string, AuthoredCorpus['elements'][string]] => [name, { id: name, kind: 'fixture', content: name }])),
        actor: { id: 'actor', kind: 'actorName', content: TRY_TO_PERSIST_ACTOR },
        ...Object.fromEntries(Object.entries(tryToPersistPlans).map(([id, plan]): [string, AuthoredCorpus['elements'][string]] => [id, { id, kind: 'plan', content: plan }])),
        ...Object.fromEntries(Object.entries(tryToPersistEffects).map(([id, effects]): [string, AuthoredCorpus['elements'][string]] => [`${id}.effects`, { id: `${id}.effects`, kind: 'effects', content: effects }])),
        ...Object.fromEntries(DURABILITY_ONLY.map((id): [string, AuthoredCorpus['elements'][string]] => [id, { id, kind: 'plan', content: durabilityCases[id].plan }])),
    },
    combinations: Object.fromEntries([
        ...Object.entries(tryToPersistCases).map(([id, { fixture }]) => [id, { id, roles: { fixture, actorName: 'actor', plan: id, ...effectsRole(id) } }]),
        ...Object.entries(TRY_TO_PERSIST_VARIANTS).map(([id, base]) => [id, { id, roles: { fixture: tryToPersistCases[base].fixture, actorName: 'actor', plan: id, ...effectsRole(id) } }]),
        ...DURABILITY_ONLY.map((id) => [id, { id, roles: { plan: id } }]),
    ]),
})
