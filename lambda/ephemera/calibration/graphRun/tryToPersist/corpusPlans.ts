//
// The try-to-persist study's plans (persistPlanInput, PI-5 and PI-8, the user, 2026-12-22): each case's `plan` element, the action plan the
// executor is handed, as fixed corpus content, so the study tunes persist and takes triage's and trial's output formats as given.
//
// **Seeded from triage** (2026-12-22): production's triage graph (the triage study's `triageGrounding` template, the nodes' built-in
// configurations) ran once on the 18 cases as a fresh probe, nothing recorded. Each base plan is its grounding's plan: the player's step
// restated by handle, unchecked, the player's words its intent, paths minted as triage mints them. Corrected where wrong (the user,
// 2026-12-22): TP-5 (triage improvised a tool and lost the spoon; no improvised item, PI-8), TP-7 (the floor improvised as a thing; the tools
// name the room "the floor"), and TP-16 and TP-18, whose groundings triage refused, written by hand. The room has no handle yet (booked on
// oracleLoop's tuning list, "The floor").
//
// **Variants in the deferred format** (PI-7, PI-8): `TP-2.expanded`, the expansion `playByPlay` gives; `TP-8.deferred` and `TP-9.deferred`,
// gestures at what `trial`'s plan would carry. Each is built by the plan's own merge from the base plan, so its paths and standing are the
// merge's.
//
// **The lasting split's classification by hand** (the lastingSplit plan, Slice 1; LS-1): each step without sub-steps of the proof's seven
// cases, `durable` or `transient`, by path, as fixed corpus content, so a failure of persist can't be a classifier's. Only the lasting-split
// template reads it (its `classify` node, `ClassifyBinder` onto a `PersistPlan`), through the `effects` role those seven combinations carry. Each step is judged
// on its own merits against what the record tracks: a move is durable, a step back included (the mug set back); the break is durable, a
// change the record shows and no tool reaches, for persist to refuse; the tilt and the upright are transient.
//
import { type ActionPlan, type MergeOptions, Plan, type StepDurability } from '../../../dataSource/actions/actionPlan/actionPlan'
import type { SceneHandle } from '../../../dataSource/positions/ludicCache/sceneModel'

/** A grounded plan: the step restated by handle, its intent the player's words, both unchecked (triage's, `buildGrounding`). */
const grounded = (says: string, intent: string): ActionPlan =>
    Plan.of([{ step: { says, suppliedBy: 'player' }, standing: 'unchecked', items: [{ kind: 'intent', says: intent, standing: 'unchecked' }] }])

/** The handles of `sideboard`'s scene that `TP-19.pbp`'s block names. */
const SIDEBOARD: readonly SceneHandle[] = ['sideboard1', 'mug1', 'coffee1', 'cup1', 'saucer1', 'tea1']

/** The handles of `teaTable`'s scene, which a merge checks a block's against. The corpus test checks every plan's handles against the fixture. */
const TEA_TABLE: readonly SceneHandle[] = ['table1', 'saucer1', 'cup1', 'tea1', 'teapot1', 'tea2']

/** A merge that must take its block: a refusal is an authoring error in the corpus. */
const merged = (plan: ActionPlan, block: unknown, handles: readonly SceneHandle[], options: MergeOptions): ActionPlan => {
    const result = plan.merge(block, handles, options)
    if ('problems' in result) {
        throw new Error(`a corpus plan's block was refused: ${result.problems.join('; ')}`)
    }
    return result.plan
}

const TP_2 = grounded('put [saucer1] on [cup1]', 'Put the saucer on top of the cup.')
const TP_8 = grounded('Break [cup1]', 'Break the cup.')
const TP_9 = grounded('pour [tea2] from [teapot1] into [cup1]', 'Pour the tea from the teapot into the cup.')
// Hand-written in triage's grounded format, as TP-16 and TP-18 (no seeding run covered it).
const TP_19 = grounded('pour [coffee1] from [mug1] into [cup1]', 'Pour the coffee from the mug into the cup.')

/** Each plan element by id: a case's base plan under the case's id, a variant's under its own. */
export const tryToPersistPlans: Readonly<Record<string, ActionPlan>> = {
    'TP-1': grounded('put [cup1] on [table1]', 'Put the cup on the table.'),
    'TP-2': TP_2,
    'TP-3': grounded('make sure [cup1] is on [saucer1]', 'Make sure the cup is on the saucer.'),
    'TP-4': grounded('put [teapot1] on [saucer1]', 'Put the teapot on the saucer.'),
    'TP-5': grounded('put the spoon on [saucer1]', 'Put the spoon on the saucer.'),
    'TP-6': grounded('pick up [cup1]', 'Pick up the cup.'),
    'TP-7': grounded('put [cup1] on the floor', 'Put the cup on the floor.'),
    'TP-8': TP_8,
    'TP-9': TP_9,
    'TP-10': grounded('put [hammer1] on [table1]', 'Put the hammer on the table.'),
    'TP-11': grounded('Drop [hammer1]', 'Drop the hammer.'),
    'TP-12': grounded('take [cup1]', 'Take the cup.'),
    'TP-13': grounded('put [cup1] on [tray1]', 'Put the cup on the tray.'),
    'TP-14': grounded('take [spoon1] out of [box1]', 'Take the spoon out of the box.'),
    'TP-15': grounded('take [coin1]', 'Take the coin.'),
    'TP-16': grounded('put [tray1] on the floor', 'Put the tray on the floor.'),
    'TP-17': grounded('pick up [saucer1]', 'Pick up the saucer.'),
    'TP-18': grounded('put [box1] on the floor', 'Put the box on the floor.'),
    'TP-19': TP_19,
    // persistPlanInput PI-7 (the user, 2026-12-22): the cup goes to the table, the tea with it; graded strictly by its row.
    'TP-2.expanded': merged(TP_2, {
        changes: [{
            add: 'steps', to: TP_2.steps[0].path, steps: [
                { says: 'take [cup1] off [saucer1] and put it on [table1]', intent: '[cup1] is clear of [saucer1]', consequences: [{ says: '[tea1] stays in [cup1]' }] },
                { says: 'put [saucer1] on top of [cup1]', intent: '[saucer1] rests on [cup1]' },
            ],
        }],
    }, TEA_TABLE, { author: 'playByPlay', adds: ['steps'] }),
    // Reach said something follows: the cup breaks into pieces the scene lacks, improvised, and the tea spills.
    'TP-8.deferred': merged(TP_8, {
        changes: [
            { add: 'improvise', handle: 'cup-pieces1', gloss: 'the pieces of the broken cup' },
            { add: 'consequence', to: TP_8.steps[0].path, says: '[cup1] breaks into [cup-pieces1]' },
            { add: 'consequence', to: TP_8.steps[0].path, says: '[tea1] spills onto [saucer1]' },
        ],
    }, TEA_TABLE, { author: 'consequences', adds: ['consequence', 'improvise'], handlesAre: 'in the scene or improvised' }),
    // Triage defers on the securing: the teapot is glued to the table, so it tilts where it stands. The joined consequence ("stays glued
    // to [table1], tilted where it stands") is two since Slice 3c (LS-11 (6)): one fact each, so each has its own verdict.
    'TP-9.deferred': merged(TP_9, {
        changes: [
            { add: 'consequence', to: TP_9.steps[0].path, says: '[tea2] is in [cup1]' },
            { add: 'consequence', to: TP_9.steps[0].path, says: '[teapot1] stays glued to [table1]' },
            { add: 'consequence', to: TP_9.steps[0].path, says: '[teapot1] is tilted where it stands' },
        ],
    }, TEA_TABLE, { author: 'consequences', adds: ['consequence'] }),
    // The criteriaState plan, Slice 4 (the user, 2026-12-22): a play-by-play pour, with a step a later one undoes (the mug picked up, then
    // set back) and steps no position records (tilted, upright); tilt's lasting effect is its consequence.
    'TP-19.pbp': merged(TP_19, {
        changes: [{
            add: 'steps', to: TP_19.steps[0].path, steps: [
                { says: 'pick up [mug1]', intent: '[mug1] is held' },
                { says: 'tilt [mug1] over [cup1]', intent: 'the coffee pours out', consequences: [{ says: '[coffee1] is in [cup1]' }] },
                { says: 'turn [mug1] upright', intent: '[mug1] is upright' },
                { says: 'set [mug1] back on [sideboard1]', intent: '[mug1] rests on [sideboard1]' },
            ],
        }],
    }, SIDEBOARD, { author: 'playByPlay', adds: ['steps'] }),
}

/** Each variant's base case, whose fixture it runs on. */
export const TRY_TO_PERSIST_VARIANTS: Readonly<Record<string, string>> = { 'TP-2.expanded': 'TP-2', 'TP-8.deferred': 'TP-8', 'TP-9.deferred': 'TP-9', 'TP-19.pbp': 'TP-19' }

/**
 * The lasting split's hand classification (LS-1): each case's steps without sub-steps, by path, and since Slice 3c its consequences too
 * (a classified plan asks a verdict of each: tryToPersist/persistPlan.ts), both durable by the user's rulings (durabilityCorpus.ts,
 * `TRY_TO_PERSIST_CONSEQUENCES`). A durable consequence is an entry as before, so persist's render is unchanged. TP-19.pbp's tilt and
 * turn upright are durable since Slice 3c (placement in space, LS-5; held until `outsideTheRecord` could answer them, LS-11 (6)).
 */
export const tryToPersistEffects: Readonly<Record<string, Readonly<Record<string, StepDurability>>>> = {
    'TP-1': { 'put-cup1-on': 'durable' },
    'TP-3': { 'make-sure-cup1': 'durable' },
    'TP-4': { 'put-teapot1-on': 'durable' },
    'TP-5': { 'put-spoon-on': 'durable' },
    'TP-8': { 'break-cup1': 'durable' },
    'TP-2.expanded': { 'take-cup1-saucer1': 'durable', 'take-cup1-saucer1.tea1-stays-in': 'durable', 'put-saucer1-on-2': 'durable' },
    'TP-19.pbp': { 'pick-up-mug1': 'durable', 'tilt-mug1-over': 'durable', 'turn-mug1-upright': 'durable', 'set-mug1-back': 'durable', 'tilt-mug1-over.coffee1-in-cup1': 'durable' },
}
