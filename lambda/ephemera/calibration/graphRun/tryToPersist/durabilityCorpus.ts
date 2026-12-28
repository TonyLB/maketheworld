//
// The durability classifier's corpus (the durabilityFanOut plan, Slice 0; DF-5, the user, 2026-12-28): leaf steps, each with the user's
// verdict, `durable` or `transient`. The question (the lastingSplit plan's LS-5) is whether the scene render will change because of the
// step, judged by the kind of change and not against the current scene, so a case is a plan with no scene fixture.
//
// **Three parts, one verdict for each leaf** (the cases and the rulings in `oracleLoopDrafts/durability/corpus.md`):
// - **The new cases** (`DU-n`), drafted across LS-5's kinds and weighted toward transient steps: the player's step grounded as triage
//   gives it, expanded into sub-steps by the plan's own merge as `playByPlay` would (as `TP-19.pbp` is), so the variant that shows the plan
//   has a plan to show. A case with one leaf is the grounded step alone, since an expansion needs two. The sub-steps carry no intents, which
//   would state the change the classifier is judging; two carry a consequence, as play-by-play gives them.
// - **The try-to-persist plans the lasting split didn't classify** (16), every leaf durable (the user, 2026-12-28).
// - **The lasting split's hand verdicts** (11 leaves, `tryToPersistEffects`), referenced, not copied.
//
// **Kept apart from `tryToPersistEffects`:** an id there gives its try-to-persist combination an `effects` role, which would add the cases to
// the lasting split's runs. Nothing reads this corpus yet; the plan's Slice 2 registers it with the classifier's template.
//
// **The user's rulings** (2026-12-28), which settle LS-5's line between what a thing is and its passing states by example: a thing's state
// is durable (open or shut, lit or unlit, its colour, the warmth of a cup's contents), and so are its relations to the scene (its shape,
// whether it is joined); the actor's position is transient, narration only; a stage direction is transient, not choreography.
//
import { type ActionPlan, Plan, type StepDurability, type StepNode } from '../../../dataSource/actions/actionPlan/actionPlan'
import { tryToPersistEffects, tryToPersistPlans } from './corpusPlans'

/** A leaf step and the user's verdict on it, with the consequence play-by-play would give it, if any. */
type Leaf = { says: string; durability: StepDurability; consequence?: string }

/** A new case: the player's step (its words restated by handle, and the player's words as its intent), and its leaves in order. */
type NewCase = { says: string; intent: string; leaves: readonly Leaf[] }

const durable = (says: string, consequence?: string): Leaf => ({ says, durability: 'durable', ...(consequence === undefined ? {} : { consequence }) })
const transient = (says: string, consequence?: string): Leaf => ({ says, durability: 'transient', ...(consequence === undefined ? {} : { consequence }) })

const NEW_CASES: Readonly<Record<string, NewCase>> = {
    'DU-1': { says: 'tie [rope1] to [post1]', intent: 'Tie the rope to the post.', leaves: [durable('pick up [rope1]'), durable('tie [rope1] to [post1]'), transient('tug on [rope1] to test the knot')] },
    'DU-2': { says: 'untie [rope1] and put it in [boat1]', intent: 'Untie the boat.', leaves: [durable('untie [rope1] from [post1]'), durable('coil [rope1]'), durable('toss [rope1] into [boat1]')] },
    'DU-3': { says: 'chain [gate1] shut', intent: 'Chain the gate shut.', leaves: [durable('loop [chain1] through [gate1]'), durable('snap [padlock1] shut on [chain1]'), transient('rattle [gate1]')] },
    'DU-4': { says: 'cut [rope1] with [knife1]', intent: 'Cut the rope.', leaves: [durable('cut [rope1] with [knife1]')] },
    'DU-5': { says: 'eat [bread1]', intent: 'Eat the bread.', leaves: [durable('tear [bread1] in two'), durable('eat [bread1]')] },
    'DU-6': { says: 'greet [guard1]', intent: 'Greet the guard.', leaves: [transient('wave at [guard1]'), transient('bow to [guard1]'), durable('hand [coin1] to [guard1]')] },
    'DU-7': { says: 'look around', intent: 'Look around the room.', leaves: [transient('look under [table1]'), transient('peer into [box1]'), transient('listen at [door1]')] },
    'DU-8': { says: 'check [tea1]', intent: 'Check the tea.', leaves: [transient('sniff [tea1]'), transient('stir [tea1] with [spoon1]'), transient('tap [cup1] with [spoon1]')] },
    'DU-9': { says: 'warm [tea1]', intent: 'Warm the tea.', leaves: [durable('pick up [cup1]'), durable('hold [cup1] over [candle1] until [tea1] is warm'), durable('set [cup1] down on [table1]')] },
    'DU-10': {
        says: 'fill [basin1] from [jug1]', intent: 'Fill the basin.',
        leaves: [durable('pick up [jug1]'), transient('tip [jug1] over [basin1]', '[water1] is in [basin1]'), transient('set [jug1] upright'), durable('put [jug1] back on [shelf1]')],
    },
    'DU-11': { says: 'rest a moment', intent: 'Rest a moment.', leaves: [transient('lean against [wall1]'), transient('sit on [bench1]'), transient('stand up')] },
    'DU-12': { says: 'take [ring1] out of [box1]', intent: 'Open the box and take the ring.', leaves: [durable('open [box1]'), durable('take [ring1] out of [box1]'), durable('close [box1]')] },
    'DU-13': {
        says: 'mend [cup1]', intent: 'Mend the cup.',
        leaves: [durable('spread glue on [handle1]'), durable('press [handle1] onto [cup1]', '[handle1] is stuck to [cup1]'), transient('hold [handle1] there until the glue sets')],
    },
    'DU-14': { says: 'admire [globe1]', intent: 'Admire the snow globe.', leaves: [transient('shake [globe1]'), transient('hold [globe1] up to the light')] },
    'DU-15': { says: 'paint [sign1] red', intent: 'Paint the sign.', leaves: [durable('paint [sign1] red')] },
    'DU-16': { says: 'light [lamp1]', intent: 'Light the lamp.', leaves: [durable('strike [match1]'), durable('light [lamp1] with [match1]'), durable('shake out [match1]')] },
}

/** The try-to-persist plans the lasting split didn't classify: every leaf durable (the user, 2026-12-28). */
const UNCLASSIFIED_TRY_TO_PERSIST = ['TP-2', 'TP-6', 'TP-7', 'TP-9', 'TP-10', 'TP-11', 'TP-12', 'TP-13', 'TP-14', 'TP-15', 'TP-16', 'TP-17', 'TP-18', 'TP-19', 'TP-8.deferred', 'TP-9.deferred'] as const

/** The handles a text names in brackets: the merge checks a block's against them. */
const handlesIn = (texts: readonly string[]): string[] => [...new Set(texts.flatMap((text) => [...text.matchAll(/\[([^\]]+)\]/g)].map(([, handle]) => handle)))]

/** A plan's steps without sub-steps, in plan order: the steps that carry a durability (LS-10). */
export const leavesOf = (plan: ActionPlan): StepNode[] => plan.allSteps().filter(({ items }) => !items.some(({ kind }) => kind === 'step'))

/** A new case's plan: the grounded step, expanded into its leaves by `playByPlay`'s merge where it has more than one. */
const planOf = ({ says, intent, leaves }: NewCase): ActionPlan => {
    const grounded = Plan.of([{ step: { says, suppliedBy: 'player' }, standing: 'unchecked', items: [{ kind: 'intent', says: intent, standing: 'unchecked' }] }])
    if (leaves.length === 1) {
        return grounded
    }
    const steps = leaves.map(({ says, consequence }) => ({ says, ...(consequence === undefined ? {} : { consequences: [{ says: consequence }] }) }))
    const handles = handlesIn([says, ...leaves.flatMap(({ says, consequence }) => [says, ...(consequence === undefined ? [] : [consequence])])])
    const result = grounded.merge({ changes: [{ add: 'steps', to: grounded.steps[0].path, steps }] }, handles, { author: 'playByPlay', adds: ['steps'] })
    if ('problems' in result) {
        throw new Error(`a durability corpus plan's block was refused: ${result.problems.join('; ')}`)
    }
    return result.plan
}

/** A case: its plan and the user's verdict on each of its leaves, by path. */
export type DurabilityCase = { plan: ActionPlan; verdicts: Readonly<Record<string, StepDurability>> }

const newCase = (content: NewCase): DurabilityCase => {
    const plan = planOf(content)
    const leaves = leavesOf(plan)
    if (leaves.length !== content.leaves.length || leaves.some(({ says }, index) => says !== content.leaves[index].says)) {
        throw new Error(`a durability corpus plan's leaves are not its case's: ${leaves.map(({ says }) => says).join('; ')}`)
    }
    return { plan, verdicts: Object.fromEntries(leaves.map(({ path }, index) => [path, content.leaves[index].durability])) }
}

/** Every case by id: the new cases, then the try-to-persist plans, the lasting split's verdicts on theirs. */
export const durabilityCases: Readonly<Record<string, DurabilityCase>> = {
    ...Object.fromEntries(Object.entries(NEW_CASES).map(([id, content]) => [id, newCase(content)])),
    ...Object.fromEntries(UNCLASSIFIED_TRY_TO_PERSIST.map((id) => {
        const plan = tryToPersistPlans[id]
        return [id, { plan, verdicts: Object.fromEntries(leavesOf(plan).map(({ path }) => [path, 'durable' as const])) }]
    })),
    ...Object.fromEntries(Object.entries(tryToPersistEffects).map(([id, verdicts]) => [id, { plan: tryToPersistPlans[id], verdicts }])),
}
