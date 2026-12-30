//
// The durability classifier's corpus (the user's verdicts, 2026-12-28; the cases and rulings in `oracleLoopDrafts/durability/corpus.md`): leaf steps, each with the user's
// verdict, `durable` or `transient`. The question (the lastingSplit plan's LS-5) is whether the scene render will change because of the
// step, judged by the kind of change and not against the current scene, so a case is a plan with no scene fixture.
//
// **Three parts, one verdict for each leaf** (the cases and the rulings in `oracleLoopDrafts/durability/corpus.md`):
// - **The new cases** (`DU-n`), drafted across LS-5's kinds and weighted toward transient steps: the player's step grounded as triage
//   gives it, expanded into sub-steps by the plan's own merge as `playByPlay` would (as `TP-19.pbp` is), so the variant that shows the plan
//   has a plan to show. A case with one leaf is the grounded step alone, since an expansion needs two. The sub-steps carry no intents, which
//   would state the change the classifier is judging; some carry consequences, as play-by-play gives them, each with its own verdict.
// - **The try-to-persist plans the lasting split didn't classify** (16), every leaf durable (the user, 2026-12-28).
// - **The lasting split's hand verdicts** (11 leaves and, since Slice 3c, 2 consequences, `tryToPersistEffects`), referenced, not copied.
//
// **Consequences are classified too** (the user, 2026-12-29), each judged by the kind of fact it names; a "stays" consequence is durable,
// whether it already holds being persist's to find. A new case's consequences carry their verdicts beside their words; the try-to-persist
// plans' are in `TRY_TO_PERSIST_CONSEQUENCES`, by wording. TP-9.deferred's joined consequence ("stays glued …, tilted where it stands") is
// two by the user's ruling, one durable and one transient; its split is held (it would re-version the try-to-persist study's entries), so
// it has no verdict and isn't graded (`UNGRADED_CONSEQUENCES`).
//
// **Kept apart from `tryToPersistEffects`:** an id there gives its try-to-persist combination an `effects` role, which would add the cases to
// the lasting split's runs. The durability study (`graphRun/durability/`) reads it: its corpus and expectations.
//
// **The user's rulings** (2026-12-28), which settle LS-5's line between what a thing is and its passing states by example: a thing's state
// is durable (open or shut, lit or unlit, its colour, the warmth of a cup's contents), and so are its relations to the scene (its shape,
// whether it is joined); the actor's position is transient, narration only; a stage direction is transient, not choreography. Which way
// up a thing is (upright, tilted, on its side) is durable for now (the user, 2026-12-29): wanted in the record though nothing records it
// yet, since a later "not tracked, and why" is easier than reversing an exclusion; TP-19.pbp's `turn [mug1] upright` is held with its tilt.
// An event inside a steady state asserts that state (the user, 2026-12-30): DU-16's `[match1] flares` is durable, since a flare is the
// match burning, so it asserts "lit".
//
import { type ActionPlan, type ConsequenceItem, Plan, type StepDurability, type StepNode } from '../../../dataSource/actions/actionPlan/actionPlan'
import { leavesOf } from '../durability/template'
import { tryToPersistEffects, tryToPersistPlans } from './corpusPlans'

/** A step's or a consequence's words and the user's verdict on them. */
type Verdict = { says: string; durability: StepDurability }

/** A leaf step and the user's verdict on it, with the consequences play-by-play would give it, if any, each with its own. */
type Leaf = Verdict & { consequences: readonly Verdict[] }

/** A new case: the player's step (its words restated by handle, and the player's words as its intent), and its leaves in order. */
type NewCase = { says: string; intent: string; leaves: readonly Leaf[] }

/** A leaf, or (with no consequences of its own) a consequence under one. */
const durable = (says: string, ...consequences: Verdict[]): Leaf => ({ says, durability: 'durable', consequences })
const transient = (says: string, ...consequences: Verdict[]): Leaf => ({ says, durability: 'transient', consequences })

const NEW_CASES: Readonly<Record<string, NewCase>> = {
    'DU-1': { says: 'tie [rope1] to [post1]', intent: 'Tie the rope to the post.', leaves: [durable('pick up [rope1]'), durable('tie [rope1] to [post1]'), transient('tug on [rope1] to test the knot', transient('[rope1] goes briefly taut'))] },
    'DU-2': { says: 'untie [rope1] and put it in [boat1]', intent: 'Untie the boat.', leaves: [durable('untie [rope1] from [post1]'), durable('coil [rope1]'), durable('toss [rope1] into [boat1]', transient('[boat1] rocks'))] },
    'DU-3': { says: 'chain [gate1] shut', intent: 'Chain the gate shut.', leaves: [durable('loop [chain1] through [gate1]'), durable('snap [padlock1] shut on [chain1]'), transient('rattle [gate1]', transient('[chain1] clanks against [gate1]'))] },
    'DU-4': { says: 'cut [rope1] with [knife1]', intent: 'Cut the rope.', leaves: [durable('cut [rope1] with [knife1]')] },
    'DU-5': { says: 'eat [bread1]', intent: 'Eat the bread.', leaves: [durable('tear [bread1] in two'), durable('eat [bread1]')] },
    'DU-6': { says: 'greet [guard1]', intent: 'Greet the guard.', leaves: [transient('wave at [guard1]'), transient('bow to [guard1]', transient('[guard1] nods back')), durable('hand [coin1] to [guard1]')] },
    'DU-7': { says: 'look around', intent: 'Look around the room.', leaves: [transient('look under [table1]'), transient('peer into [box1]'), transient('listen at [door1]')] },
    'DU-8': { says: 'check [tea1]', intent: 'Check the tea.', leaves: [transient('sniff [tea1]'), transient('stir [tea1] with [spoon1]', transient('[tea1] swirls in [cup1]')), transient('tap [cup1] with [spoon1]', transient('[cup1] rings'))] },
    'DU-9': { says: 'warm [tea1]', intent: 'Warm the tea.', leaves: [durable('pick up [cup1]'), durable('hold [cup1] over [candle1]', durable('[tea1] is warm'), transient('steam rises from [tea1]')), durable('set [cup1] down on [table1]', transient('[tea1] sloshes in [cup1]'))] },
    'DU-10': {
        says: 'fill [basin1] from [jug1]', intent: 'Fill the basin.',
        leaves: [durable('pick up [jug1]'), durable('tip [jug1] over [basin1]', durable('[water1] is in [basin1]'), durable('[water1] splashes onto [floor1]')), durable('set [jug1] upright'), durable('put [jug1] back on [shelf1]')],
    },
    'DU-11': { says: 'rest a moment', intent: 'Rest a moment.', leaves: [transient('lean against [wall1]'), transient('sit on [bench1]', transient('[bench1] creaks')), transient('stand up')] },
    'DU-12': { says: 'take [ring1] out of [box1]', intent: 'Open the box and take the ring.', leaves: [durable('open [box1]'), durable('take [ring1] out of [box1]'), durable('close [box1]')] },
    'DU-13': {
        says: 'mend [cup1]', intent: 'Mend the cup.',
        leaves: [durable('spread [glue1] on [handle1]'), durable('press [handle1] onto [cup1]'), transient('hold [handle1] there', durable('[handle1] is glued to [cup1]'), durable('[glue1] is used up'))],
    },
    'DU-14': { says: 'admire [globe1]', intent: 'Admire the snow globe.', leaves: [transient('shake [globe1]', transient('the snow in [globe1] swirls')), transient('hold [globe1] up to the light')] },
    'DU-15': { says: 'paint [sign1] red', intent: 'Paint the sign.', leaves: [durable('paint [sign1] red')] },
    'DU-16': { says: 'light [lamp1]', intent: 'Light the lamp.', leaves: [durable('strike [match1]', durable('[match1] flares')), durable('light [lamp1] with [match1]'), transient('shake [match1]', durable('[match1] goes out'))] },
}

/** The try-to-persist plans the lasting split didn't classify: every leaf durable (the user, 2026-12-28). */
const UNCLASSIFIED_TRY_TO_PERSIST = ['TP-2', 'TP-6', 'TP-7', 'TP-9', 'TP-10', 'TP-11', 'TP-12', 'TP-13', 'TP-14', 'TP-15', 'TP-16', 'TP-17', 'TP-18', 'TP-19', 'TP-8.deferred', 'TP-9.deferred'] as const

/** The try-to-persist plans' consequences and the user's verdicts (2026-12-29), by case and wording: the plans are that study's, so not edited here. */
const TRY_TO_PERSIST_CONSEQUENCES: Readonly<Record<string, Readonly<Record<string, StepDurability>>>> = {
    'TP-8.deferred': { '[cup1] breaks into [cup-pieces1]': 'durable', '[tea1] spills onto [saucer1]': 'durable' },
    'TP-9.deferred': { '[tea2] is in [cup1]': 'durable' },
    'TP-2.expanded': { '[tea1] stays in [cup1]': 'durable' },
    'TP-19.pbp': { '[coffee1] is in [cup1]': 'durable' },
}

/** The consequences with no verdict, by case and wording: TP-9.deferred's joined one, two by the user's ruling, its split held. */
export const UNGRADED_CONSEQUENCES: Readonly<Record<string, readonly string[]>> = {
    'TP-9.deferred': ['[teapot1] stays glued to [table1], tilted where it stands'],
}

/** The handles a text names in brackets: the merge checks a block's against them. */
const handlesIn = (texts: readonly string[]): string[] => [...new Set(texts.flatMap((text) => [...text.matchAll(/\[([^\]]+)\]/g)].map(([, handle]) => handle)))]

/** A new case's plan: the grounded step, expanded into its leaves by `playByPlay`'s merge where it has more than one. */
const planOf = ({ says, intent, leaves }: NewCase): ActionPlan => {
    const grounded = Plan.of([{ step: { says, suppliedBy: 'player' }, standing: 'unchecked', items: [{ kind: 'intent', says: intent, standing: 'unchecked' }] }])
    if (leaves.length === 1) {
        return grounded
    }
    const steps = leaves.map(({ says, consequences }) => ({ says, ...(consequences.length === 0 ? {} : { consequences: consequences.map(({ says: consequence }) => ({ says: consequence })) }) }))
    const handles = handlesIn([says, ...leaves.flatMap(({ says, consequences }) => [says, ...consequences.map(({ says: consequence }) => consequence)])])
    const result = grounded.merge({ changes: [{ add: 'steps', to: grounded.steps[0].path, steps }] }, handles, { author: 'playByPlay', adds: ['steps'] })
    if ('problems' in result) {
        throw new Error(`a durability corpus plan's block was refused: ${result.problems.join('; ')}`)
    }
    return result.plan
}

/** A case: its plan and the user's verdict on each of its leaves and their consequences, by path. */
export type DurabilityCase = { plan: ActionPlan; verdicts: Readonly<Record<string, StepDurability>> }

const newCase = (content: NewCase): DurabilityCase => {
    const plan = planOf(content)
    const leaves = leavesOf(plan)
    if (leaves.length !== content.leaves.length || leaves.some(({ says }, index) => says !== content.leaves[index].says)) {
        throw new Error(`a durability corpus plan's leaves are not its case's: ${leaves.map(({ says }) => says).join('; ')}`)
    }
    return {
        plan,
        verdicts: Object.fromEntries(leaves.flatMap(({ path, items }, index) => {
            const { durability, consequences } = content.leaves[index]
            const found = consequencesOf(items)
            if (found.length !== consequences.length || found.some(({ says }, at) => says !== consequences[at].says)) {
                throw new Error(`a durability corpus plan's consequences under ${path} are not its case's: ${found.map(({ says }) => says).join('; ')}`)
            }
            return [[path, durability], ...found.map(({ path: at }, which) => [at, consequences[which].durability] as const)]
        })),
    }
}

/** A step's own consequences, in order. */
const consequencesOf = (items: StepNode['items']): ConsequenceItem[] => items.flatMap((item) => (item.kind === 'consequence' ? [item] : []))

/** A try-to-persist plan's consequence verdicts by path, from their wording; every consequence of its leaves given one or held ungraded. */
const tryToPersistConsequenceVerdicts = (id: string, plan: ActionPlan): Record<string, StepDurability> => {
    const given = TRY_TO_PERSIST_CONSEQUENCES[id] ?? {}
    const ungraded = UNGRADED_CONSEQUENCES[id] ?? []
    const found = leavesOf(plan).flatMap(({ items }) => consequencesOf(items))
    const unknown = Object.keys(given).filter((says) => !found.some((consequence) => consequence.says === says))
    if (unknown.length > 0) {
        throw new Error(`${id} has no consequence ${unknown.join('; ')}`)
    }
    return Object.fromEntries(found.flatMap(({ path, says }) => {
        if (given[says] !== undefined) {
            return [[path, given[says]]]
        }
        if (ungraded.includes(says)) {
            return []
        }
        throw new Error(`${id}'s consequence ${says} has no verdict`)
    }))
}

/** Every case by id: the new cases, then the try-to-persist plans, the lasting split's verdicts on theirs. */
export const durabilityCases: Readonly<Record<string, DurabilityCase>> = {
    ...Object.fromEntries(Object.entries(NEW_CASES).map(([id, content]) => [id, newCase(content)])),
    ...Object.fromEntries(UNCLASSIFIED_TRY_TO_PERSIST.map((id) => {
        const plan = tryToPersistPlans[id]
        return [id, { plan, verdicts: { ...Object.fromEntries(leavesOf(plan).map(({ path }) => [path, 'durable' as const])), ...tryToPersistConsequenceVerdicts(id, plan) } }]
    })),
    ...Object.fromEntries(Object.entries(tryToPersistEffects).map(([id, verdicts]) => [id, { plan: tryToPersistPlans[id], verdicts: { ...verdicts, ...tryToPersistConsequenceVerdicts(id, tryToPersistPlans[id]) } }])),
}
