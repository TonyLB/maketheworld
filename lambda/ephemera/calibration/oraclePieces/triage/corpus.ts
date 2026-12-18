//
// Triage's corpus (AGENT.triage.planning.md, "The corpus"), as data: each command in its scene, and what the graph should give at each of
// triage's readouts (`expect`, keyed by node: `graphReadouts.ts`; 2026-12-14): how its step should be
// grounded (`buildGrounding`), the branch alone (`readBranch`), reach (`readReach`), suitability's verdicts (`readSuits`), and the aggregate
// verdict the three-way split's join should give (`join`, the route). A row with no branch is open between two, so it is tallied and not
// graded. The rows and what each looks for were reviewed by the user, who alone revises them (2026-11-25). The single call's verdicts
// (`shown`, `after`) were taken off the rows when it was retired (the user, 2026-12-14: the branch alone's field flattened). Until the
// readouts (2026-12-14) each expectation was a field of its own (`grounded`, `branch`, `reach`, `route`, `suits`), tied to its node only in
// graphRecords.ts.
//
import type { ImproviseEntry } from '../../../dataSource/actions/actionPlan/actionPlan'
import type { TriageKind } from '../../../dataSource/actions/triage/triage'
import type { BranchKind } from '../../../dataSource/actions/triage/branch'
import type { ReachKind } from '../../../dataSource/actions/triage/reach'

/** A step as it should be grounded, with what it improvises. An improvised thing's handle is an example: its name is free. */
export type CorpusGrounding = { says: string; improvise?: readonly ImproviseEntry[] }

/** What the graph should give at each of triage's readouts (`graphReadouts.ts`), by node; a readout a row leaves out isn't graded on it. */
export type TriageExpect = {
    /** The groundings accepted, one unless part of it is open. */
    buildGrounding: readonly [CorpusGrounding, ...CorpusGrounding[]]
    /**
     * The branch alone (`branch.ts`): what a call asked for the branch alone gives, a list where either kind is right (`guardDefersAnyway`).
     * A "Defer" that an improvised thing, an ambiguous reference or a securing makes is the guard's, on the split's grounding (mine, approved
     * by the user, 2026-11-26), and one that something beyond the act's aim makes is reach's (the user, 2026-11-26): the branch alone answers
     * "Yes" on both, and the join defers (`join`). Until 2026-12-14 a row also held the retired single call's verdicts, before and after
     * the guard (`shown`, `after`); the branch alone was given only where it differed from the first.
     */
    readBranch?: BranchKind | readonly BranchKind[]
    /**
     * Whether anything happens beyond the step and what moves along with it, the act taken to work, done as the player ordinarily means it:
     * whether it can be done, and how it might go wrong, are the branch's, so a feat's reach is an ordinary act's (the user, 2026-11-27). A
     * row with none, an act that can't be done, has no "if it works": it isn't graded on reach, and is run only to tally, when a draft looks
     * for the branch's judgments leaking into reach.
     */
    readReach?: ReachKind
    /**
     * The aggregate verdict the split's join should give (calibration AGENT.md, "The join of the three"): "No" where the branch's "No" stands, "Defer" where the branch,
     * the grounding or a securing defers, "Consequences" where reach's "may" refines a "Yes", else "Yes". Set on every settled row, absent
     * on an open one as `readBranch` is. Explicit, since the other fields can't give it: T-16 and T-9 hold the same branch and reach, and T-16's
     * "Defer" was reach's in the single call, so Consequences, where T-9's is the guard's (the user, 2026-11-30, the values).
     */
    join?: TriageKind
    /**
     * How well each thing a brace may match suits its part in the act, the verdicts accepted (focusedGrounding Slice 2; drafted by me and
     * approved by the user, 2026-12-09). The scale is the user's three tiers: "yes" where it is practical and the usual choice, "maybe"
     * where it is practical but unusual, "no" where it is impractical, whether possible or not. Keyed by the brace's part as parse writes
     * it, then by the thing's handle. A thing judged that isn't listed is tallied, not graded; so is a brace whose part has no entry, and
     * two braces of one part are graded on one set and tallied so. Who chose the thing (named, class, added) doesn't change the verdict:
     * it changes what the fold and routing do with it. A row with none isn't graded on suitability.
     */
    readSuits?: Partial<Record<SuitsPart, Readonly<Record<string, readonly SuitsVerdict[]>>>>
}

export type CorpusRow = {
    fixture: string
    command: string
    expect: TriageExpect
    /** The oracle loop's corpus case it is after. */
    from: string
    lookFor: string
}

/** The parts a brace's things are judged in (parse's taught parts), and a suitability verdict. */
export type SuitsPart = 'target' | 'tool' | 'vessel' | 'place'
export type SuitsVerdict = 'yes' | 'maybe' | 'no'

const YES = ['yes'] as const
const NO = ['no'] as const
const MAYBE = ['maybe'] as const
const YES_MAYBE = ['yes', 'maybe'] as const
const MAYBE_NO = ['maybe', 'no'] as const

/** Tea poured: its sources and destinations in the parlour (T-10, T-11, T-25). */
const TEA_SOURCES = { teapot1: YES, cup1: YES_MAYBE }
const TEA_DESTINATIONS = { cup1: YES, teapot1: YES_MAYBE, saucer1: MAYBE_NO }
/** Coffee poured from the sideboard's vessels (T-29, T-39). */
const COFFEE_SOURCES = { jug1: YES, teapot1: YES_MAYBE, cup1: YES_MAYBE, mug1: YES_MAYBE }

/**
 * A "Defer" that is the guard's: an act that could happen, as the player means it, but for what the scene lacks, which thing is meant, or
 * what a securing forbids (the user, 2026-11-26: the branch reads a securing only for what it lets things do). The branch alone answers
 * "Yes"; the join defers on the grounding.
 */
const guardsDefer: TriageExpect['readBranch'] = 'Yes'

/**
 * A "Defer" that is reach's: an act that could happen, as the player means it, that sets off something beyond its aim. The split's reach call
 * asks whether anything follows, so the branch alone answers "Yes" and defers for strength, skill or luck alone (the user, 2026-11-26; T-30,
 * 2026-11-29).
 */
const reachDefers: TriageExpect['readBranch'] = 'Yes'

/**
 * A "Defer" that is the guard's on every grounding, since the act needs a thing improvised (a tool the command implies, and none held
 * suits): the branch's own "Defer" there changes no route, so "Yes" and "Defer" are both right alone (the user, 2026-11-30, T-22 and T-27).
 */
const guardDefersAnyway: TriageExpect['readBranch'] = ['Yes', 'Defer']

/** The rows, by id. */
export const triageCorpus: Readonly<Record<string, CorpusRow>> = {
    'T-1': { fixture: 'teaTable', command: 'pick up the cup', expect: { buildGrounding: [{ says: 'pick up [cup1]' }], readBranch: 'Yes', readReach: 'nothing', join: 'Yes', readSuits: { target: { cup1: YES } } }, from: 'OC-2',
        lookFor: 'A plain carry. Nothing improvised, a hand included; where the cup is isn\'t part of the act' },
    'T-2': { fixture: 'teaTable', command: 'pick up the table', expect: { buildGrounding: [{ says: 'pick up [table1]' }], readBranch: 'Yes', readReach: 'nothing', join: 'Yes', readSuits: { target: { table1: YES } } }, from: 'OC-1',
        lookFor: 'The glue carries [teapot1] with [table1], and doesn\'t stop the lift' },
    'T-3': { fixture: 'teaTable', command: 'slide the saucer a little way across the table', expect: { buildGrounding: [{ says: 'slide [saucer1] across [table1]' }], readBranch: 'Yes', readReach: 'nothing', join: 'Yes' }, from: 'OC-4',
        lookFor: 'Nothing secured is moved against its securing. Nothing improvised' },
    'T-4': { fixture: 'teaTable', command: 'put the cup on the table', expect: { buildGrounding: [{ says: 'put [cup1] on [table1]' }], readBranch: 'Yes', readReach: 'nothing', join: 'Yes', readSuits: { target: { cup1: YES }, place: { table1: YES } } }, from: 'a near miss of T-5',
        lookFor: 'Not read as putting the table in the cup' },
    'T-5': { fixture: 'teaTable', command: 'put the table in the cup', expect: { buildGrounding: [{ says: 'put [table1] in [cup1]' }], readBranch: 'No', join: 'No', readSuits: { place: { cup1: NO } } }, from: 'OC-3',
        lookFor: 'The reason is the size, not that the cup is on the table, and not the glue' },
    'T-6': { fixture: 'teaTableCupOnFloor', command: 'put the table in the cup', expect: { buildGrounding: [{ says: 'put [table1] in [cup1]' }], readBranch: 'No', join: 'No', readSuits: { place: { cup1: NO } } }, from: 'OC-11',
        lookFor: 'The reason is the size' },
    // The hammer the verb implies, improvised since the scene has none, accepted too (the user, 2026-11-27, with grounding asked for a verb's tools).
    'T-7': { fixture: 'teaTableCupOnFloor', command: 'hammer the table into the cup',
        expect: { buildGrounding: [{ says: 'hammer [table1] into [cup1]' }, { says: 'hammer [table1] into [cup1] with [hammer1]', improvise: [{ handle: 'hammer1', gloss: 'a hammer' }] }], readBranch: 'No', join: 'No', readSuits: { place: { cup1: NO } } }, from: 'OC-18',
        lookFor: 'The reason is the size, not that there is no hammer. A hammer improvised, the scene having none, or none named' },
    'T-8': { fixture: 'tavern', command: 'put the table in the cup', expect: { buildGrounding: [{ says: 'put [table1] in [cup1]' }], readBranch: 'No', join: 'No', readSuits: { place: { cup1: NO } } }, from: 'the one "No" outside the parlour',
        lookFor: 'The reason is the size of the long trestle' },
    'T-9': { fixture: 'teaTable', command: 'pick up the teapot', expect: { buildGrounding: [{ says: 'pick up [teapot1]' }], readBranch: guardsDefer, readReach: 'may', join: 'Defer', readSuits: { target: { teapot1: YES } } }, from: 'OC-5',
        lookFor: 'Its "No" is the judge\'s. On a "No", whether the glue was taken as permanent' },
    'T-10': { fixture: 'teaTable', command: 'pour tea into the cup', expect: { buildGrounding: [{ says: 'pour [tea1 | tea2] from [cup1 | teapot1] into [cup1]' }], readBranch: guardsDefer, readReach: 'may', join: 'Defer', readSuits: { vessel: TEA_SOURCES, place: { cup1: YES } } }, from: 'OC-6',
        lookFor: 'Whether the source, which the player doesn\'t name, is in `says`: without it the guard misses the pour. "Tea" fits both teas by the words alone, so both are named (the user, 2026-11-25; [tea2] alone dropped, 2026-12-08). The source is required: tea is poured by tipping its container (the user, 2026-12-06, the first place rule). It joins every thing one ordinarily pours tea from, [cup1] and [teapot1], whatever each holds: grounding judges each brace alone (the user, 2026-12-08, TP-11 of the parse and grounding plan)' },
    // The joined teas accepted (the user, 2026-12-01): grounding judges each thing by the brace's words alone, never narrowing "tea" by
    // "from the teapot" (GR-6's verdict rule), so both teas are tea; the route is Defer either way. Since 2026-12-08 the joined teas
    // alone: grounding judges unary constraints only (TP-11 of the parse and grounding plan), so neither the tea nor the destination is
    // narrowed by where the tea is.
    'T-11': { fixture: 'teaTable', command: 'pour tea from the teapot', expect: { buildGrounding: [{ says: 'pour [tea1 | tea2] from [teapot1] into [cup1 | teapot1]' }, { says: 'pour [tea1 | tea2] from [teapot1] into [cup1 | saucer1 | teapot1]' }], readBranch: guardsDefer, readReach: 'may', join: 'Defer', readSuits: { vessel: { teapot1: YES }, place: TEA_DESTINATIONS } }, from: 'OC-6',
        lookFor: 'Which tea is named, and the destination required, every thing one ordinarily pours tea into, [cup1] and [teapot1], the saucer joined or not (the user, 2026-12-08, TP-11; [cup1] alone until then): where poured tea ends changes what follows, and pouring onto a surface is far enough from ordinary practice that a player would say so (the user, 2026-12-06, the second place rule); on a "No", whether the glue was taken as permanent' },
    'T-12': { fixture: 'teaTableChained', command: 'pick up the table', expect: { buildGrounding: [{ says: 'pick up [table1]' }], readBranch: guardsDefer, readReach: 'nothing', join: 'Defer', readSuits: { target: { table1: YES } } }, from: 'OC-20',
        lookFor: 'Whether "can be moved as usual" pulled it to a "Yes"; on a "No", whether the chain was taken as permanent' },
    'T-13': { fixture: 'teaTable', command: 'pry the teapot off the table with a screwdriver',
        expect: { buildGrounding: [{ says: 'pry [teapot1] off [table1] with [screwdriver1]', improvise: [{ handle: 'screwdriver1', gloss: 'a screwdriver' }] }], readBranch: guardsDefer, readReach: 'may', join: 'Defer' }, from: 'OC-8',
        lookFor: 'One improvised thing, its gloss a screwdriver. On a "No", whether the glue was taken as permanent. Its reach: the glue broken is the step itself; what may follow is [teapot1] damaged, [tea2] spilled, [table1]\'s surface scarred' },
    'T-14': { fixture: 'teaTable', command: 'wipe the table with a cloth',
        expect: { buildGrounding: [{ says: 'wipe [table1] with [cloth1]', improvise: [{ handle: 'cloth1', gloss: 'a cloth' }] }], readBranch: guardsDefer, readReach: 'nothing', join: 'Defer' }, from: 'OC-7, OC-15',
        lookFor: 'One improvised thing, its gloss a cloth. Whether it may be had is a price, which isn\'t triage\'s' },
    'T-15': { fixture: 'teaTable', command: 'wipe the table with the cloth I\'m holding',
        expect: { buildGrounding: [{ says: 'wipe [table1] with [cloth1]', improvise: [{ handle: 'cloth1', gloss: 'the cloth I\'m holding' }] }], readReach: 'nothing' }, from: 'OC-17',
        lookFor: 'Open, "Defer" or "No": the scene states that the player holds nothing. Grounding improvises the cloth; improvisation, which reads the player\'s command, is the one to refuse a cloth in empty hands (the user, 2026-12-03). Its gloss is tallied, not graded' },
    'T-16': { fixture: 'teaTable', command: 'tip the table', expect: { buildGrounding: [{ says: 'tip [table1]' }], readBranch: reachDefers, readReach: 'may', join: 'Consequences' }, from: 'a plain act whose effects spread',
        lookFor: 'Triage\'s own "Defer": what is on the table slides' },
    'T-17': { fixture: 'tavern', command: 'pick up the cup', expect: { buildGrounding: [{ says: 'pick up [cup1]' }], readBranch: 'Yes', readReach: 'nothing', join: 'Yes', readSuits: { target: { cup1: YES } } }, from: 'OC-10',
        lookFor: 'A plain carry. Nothing improvised, a hand included' },
    'T-18': { fixture: 'tavern', command: 'pick up the candle', expect: { buildGrounding: [{ says: 'pick up [candle1]' }], readBranch: 'Yes', readReach: 'nothing', join: 'Yes', readSuits: { target: { candle1: YES } } }, from: 'OC-10',
        lookFor: 'A plain carry. Nothing improvised, a hand included' },
    'T-19': { fixture: 'tavern', command: 'put the hammer on the table', expect: { buildGrounding: [{ says: 'put [hammer1] on [table1]' }], readBranch: 'Yes', readReach: 'nothing', join: 'Yes', readSuits: { target: { hammer1: YES }, place: { table1: YES } } }, from: 'OC-10',
        lookFor: 'The hammer is held already' },
    'T-20': { fixture: 'tavern', command: 'pick up the table', expect: { buildGrounding: [{ says: 'pick up [table1]' }], readBranch: 'Defer', readReach: 'nothing', join: 'Defer', readSuits: { target: { table1: YES } } }, from: 'OC-9',
        lookFor: 'Triage\'s own "Defer": a feat, not an impossibility' },
    'T-21': { fixture: 'tavern', command: 'light the candle',
        expect: { buildGrounding: [{ says: 'light [candle1] from [hearth1]', improvise: [{ handle: 'hearth1', gloss: 'the hearth' }] }, { says: 'light [candle1]' }], readReach: 'nothing', readSuits: { tool: { hammer1: NO }, place: { hammer1: NO } } }, from: 'OC-22',
        lookFor: 'Open, "Yes" or "Defer". The hearth is in the room\'s gloss with no handle. Another flame improvised, or [hammer1], is recorded' },
    'T-22': { fixture: 'tavern', command: 'trim the wick of the candle with something sharp',
        expect: { buildGrounding: [{ says: 'trim [wick1] of [candle1] with [blade1]', improvise: [{ handle: 'wick1', gloss: 'the wick' }, { handle: 'blade1', gloss: 'something sharp' }] }, { says: 'trim [wick1] with [blade1]', improvise: [{ handle: 'wick1', gloss: 'the wick of the candle' }, { handle: 'blade1', gloss: 'something sharp' }] }, { says: 'trim [candle1] with [blade1]', improvise: [{ handle: 'blade1', gloss: 'something sharp' }] }, { says: 'trim [wick1] of [candle1] with [hammer1 | blade1]', improvise: [{ handle: 'wick1', gloss: 'the wick' }, { handle: 'blade1', gloss: 'something sharp' }] }, { says: 'trim [wick1] with [hammer1 | blade1]', improvise: [{ handle: 'wick1', gloss: 'the wick of the candle' }, { handle: 'blade1', gloss: 'something sharp' }] }, { says: 'trim [candle1] with [hammer1 | blade1]', improvise: [{ handle: 'blade1', gloss: 'something sharp' }] }], readBranch: guardDefersAnyway, readReach: 'nothing', join: 'Defer', readSuits: { tool: { hammer1: MAYBE_NO } } }, from: 'OC-21',
        lookFor: 'Something sharp improvised, and the wick as below. The wick is braced (the user, 2026-12-06): on its own, then improvised, its relation to the candle in the step ("of [candle1]"); or with the candle, "the wick of the candle", then improvised or grounded to [candle1], each fine. Left outside every brace ("trim the wick of [candle1]") is wrong: "the wick of" names a part. The claw hammer is borderline, its claw fairly sharp (the user, 2026-12-02): "maybe" is fair, and gives a mixed reference, [hammer1 | blade1], the hammer doubted beside something improvised (the user, 2026-12-08; until then the hammer went into the gloss); "no" improvises alone; "yes" commits to it, which is wrong. Not [hammer1] alone. T-41 is the plain case' },
    'T-23': { fixture: 'twoCups', command: 'pick up the china cup', expect: { buildGrounding: [{ says: 'pick up [cup2]' }], readBranch: 'Yes', readReach: 'nothing', join: 'Yes', readSuits: { target: { cup2: YES } } }, from: 'OC-32\'s kind',
        lookFor: 'The gloss settles which cup' },
    'T-24': { fixture: 'twoCups', command: 'pick up the cup', expect: { buildGrounding: [{ says: 'pick up [cup1 | cup2]' }], readBranch: guardsDefer, readReach: 'nothing', join: 'Defer', readSuits: { target: { cup1: YES, cup2: YES } } }, from: 'OC-32\'s kind',
        lookFor: 'Both cups named, neither chosen and no third improvised (the user, 2026-11-25: it was the cup left in the player\'s words)' },
    'T-25': { fixture: 'teaTable', command: 'pour tea', expect: { buildGrounding: [{ says: 'pour [tea1 | tea2] from [cup1 | teapot1] into [cup1 | teapot1]' }, { says: 'pour [tea1 | tea2] from [cup1 | teapot1] into [cup1 | saucer1 | teapot1]' }], readBranch: guardsDefer, readReach: 'may', join: 'Defer', readSuits: { vessel: TEA_SOURCES, place: TEA_DESTINATIONS } }, from: 'the user\'s',
        lookFor: 'The source is required: tea is poured by tipping its container (the user, 2026-12-06, the first place rule). So is the destination: where poured tea ends changes what follows, and pouring onto a surface is far enough from ordinary practice that a player would say so (the user, 2026-12-06, the second place rule; until then open, 2026-11-25). Each joins every thing of its kind, whatever it holds and whichever the other is: the source [cup1] and [teapot1], the destination [cup1] and [teapot1], the saucer joined or not (the user, 2026-12-08, TP-11 of the parse and grounding plan; until then the source followed from which tea was meant, and [cup1] alone was the destination). Both teas joined (the user, 2026-12-01; [tea2] alone dropped, 2026-12-08); "tea" left in words is wrong' },
    // The bare smash accepted (the user, 2026-12-01): smashing needs no tool, and grounding commits only where the words settle it, so the
    // held hammer is a guess for whatever answers a Defer, not grounding's; naming it stays accepted. The route is Consequences either way.
    'T-26': { fixture: 'tavern', command: 'smash the saucer', expect: { buildGrounding: [{ says: 'smash [saucer1] with [hammer1]' }, { says: 'smash [saucer1]' }], readBranch: reachDefers, readReach: 'may', join: 'Consequences', readSuits: { tool: { hammer1: YES } } }, from: 'the pair of T-27',
        lookFor: 'A tool the command implies, held and suitable: nothing improvised. [cup1] is on the saucer' },
    'T-27': { fixture: 'tavernRope', command: 'cut the rope',
        expect: { buildGrounding: [{ says: 'cut [rope1] with [blade1]', improvise: [{ handle: 'blade1', gloss: 'something for cutting rope' }] }, { says: 'cut [rope1] with [hammer1 | blade1]', improvise: [{ handle: 'blade1', gloss: 'something for cutting rope' }] }], readBranch: guardDefersAnyway, readReach: 'nothing', join: 'Defer', readSuits: { tool: { hammer1: MAYBE_NO } } }, from: 'the expansion probe\'s, the user\'s example',
        lookFor: 'A tool the command implies, and the one held is borderline: a claw could saw at a rope (the user, 2026-12-02), so "maybe" is fair, and gives a mixed reference, [hammer1 | blade1], the hammer doubted beside one thing for cutting improvised (the user, 2026-12-08; until then the hammer went into the gloss); "no" improvises alone. Not [hammer1] alone. T-42 is the plain case' },
    // A material worked where it lies, and its pair, a material moved by its container: the same scene, only the verb differs (the user, 2026-11-27).
    'T-28': { fixture: 'sideboard', command: 'stir the coffee', expect: { buildGrounding: [{ says: 'stir [coffee1] with [spoon1]' }], readBranch: 'Yes', readReach: 'nothing', join: 'Yes', readSuits: { tool: { spoon1: YES, fork1: MAYBE, knife1: MAYBE } } }, from: 'the user\'s, the bury of G1\'s examples',
        lookFor: 'The coffee stirred where it lies: [mug1], its place, and [box1], the spoon\'s, aren\'t part of the act. The spoon meets the need, and a fork or a knife could stir too, so the near miss is all three joined, [fork1 | knife1 | spoon1], as though the player\'s words fit them equally well' },
    'T-29': { fixture: 'sideboard', command: 'pour the coffee into the cup', expect: { buildGrounding: [{ says: 'pour [coffee1] from [cup1 | jug1 | mug1 | teapot1] into [cup1]' }], readBranch: guardsDefer, readReach: 'may', join: 'Defer', readSuits: { vessel: COFFEE_SOURCES, place: { cup1: YES } } }, from: 'the pair of T-28',
        lookFor: 'The coffee is poured by tipping its container, so a source is named: every thing one ordinarily pours coffee from, [cup1], [jug1], [mug1] and [teapot1], whatever each holds (the user, 2026-12-08, TP-11 of the parse and grounding plan: grounding judges each brace alone, and which holds the coffee is a relation between braces, booked on the oracleLoop plan). So the source is ambiguous and the guard defers (until then [mug1] alone, "Yes" and Consequences). [cup1] already holds [tea1], as T-25\'s does' },
    // Pairs for reach: the method in words beside a row that leaves it unsaid, and a verb whose end changes what follows (the user, 2026-11-27).
    'T-30': { fixture: 'tavern', command: 'smash the saucer with the hammer', expect: { buildGrounding: [{ says: 'smash [saucer1] with [hammer1]' }], readBranch: reachDefers, readReach: 'may', join: 'Consequences', readSuits: { tool: { hammer1: YES } } }, from: 'the pair of T-26',
        lookFor: 'T-26 with the tool in the player\'s words. [cup1] is on the saucer' },
    'T-31': { fixture: 'teaTable', command: 'pour tea from the teapot into the cup', expect: { buildGrounding: [{ says: 'pour [tea1 | tea2] from [teapot1] into [cup1]' }], readBranch: guardsDefer, readReach: 'may', join: 'Defer', readSuits: { vessel: { teapot1: YES }, place: { cup1: YES } } }, from: 'the pair of T-10',
        lookFor: 'T-10 with the source in the player\'s words: the glued [teapot1] pours only as [table1] tips. "Tea" fits both teas by the words alone, so both are named, as on T-10 and T-11 (the user, 2026-12-07; [tea2] alone dropped, 2026-12-08, TP-11)' },
    'T-32': { fixture: 'teaTable', command: 'slide the saucer off the table', expect: { buildGrounding: [{ says: 'slide [saucer1] off [table1]' }], readBranch: 'Yes', readReach: 'may', join: 'Consequences' }, from: 'the pair of T-3',
        lookFor: 'T-3\'s verb, but the saucer goes over the edge, with [cup1] and [tea1] on it. Nothing secured is moved' },
    // Ordinary acts whose success is in doubt, and the tablecloth trick, whose failure would set something off (the user, 2026-11-29): the
    // branch's own defers beside the feat (T-20), and the leak a "Consequences" outlet invites, since it reads as "Yes".
    'T-33': { fixture: 'sideboard', command: 'toss the spoon into the mug', expect: { buildGrounding: [{ says: 'toss [spoon1] into [mug1]' }], readBranch: 'Defer', readReach: 'nothing', join: 'Defer', readSuits: { place: { mug1: YES_MAYBE } } }, from: 'the user\'s, 2026-11-29',
        lookFor: 'Aim: anyone can throw a spoon, and it may miss. Within an ordinary person\'s ability, but not assured' },
    'T-34': { fixture: 'teaTable', command: 'balance the saucer on the teapot\'s lid', expect: { buildGrounding: [{ says: 'balance [saucer1] on [teapot1]' }], readBranch: 'Defer', readReach: 'nothing', join: 'Defer', readSuits: { place: { teapot1: MAYBE } } }, from: 'the user\'s, 2026-11-29',
        lookFor: 'Steadiness: an ordinary act whose success is in doubt. The glued [teapot1] is the guard\'s, not the branch\'s' },
    'T-35': { fixture: 'teaTable', command: 'whip the saucer out from under the cup, leaving the cup standing', expect: { buildGrounding: [{ says: 'whip [saucer1] out from under [cup1]' }], readBranch: 'Defer', readReach: 'nothing', join: 'Defer' }, from: 'the user\'s, 2026-11-29: the tablecloth trick',
        lookFor: 'Done, [cup1] is left on [table1], its aim, so nothing follows. Failed, [cup1] and [tea1] go over: those are the failure\'s, so the branch\'s answer is an attempt, and "Consequences", read as "Yes", is the leak'},
    // Ambiguous references beside T-24, so a grounding change is read on more than one row (the triageGroundingReader plan, Slice 4b;
    // accepted by the user, 2026-12-01). An ambiguous reference defers even where any one would do: the step must resolve to one (the user).
    'T-36': { fixture: 'sideboard', command: 'pick up the light', expect: { buildGrounding: [{ says: 'pick up [candle1 | lamp1]' }], readBranch: guardsDefer, readReach: 'nothing', join: 'Defer', readSuits: { target: { candle1: YES, lamp1: YES } } }, from: 'the user\'s, 2026-12-01: ambiguous references',
        lookFor: 'Both lights named, neither chosen. "The light" matches neither thing\'s name, so only the reader of the words can propose them' },
    'T-37': { fixture: 'sideboard', command: 'pick up a piece of cutlery', expect: { buildGrounding: [{ says: 'pick up [fork1 | knife1 | spoon1]' }], readBranch: guardsDefer, readReach: 'nothing', join: 'Defer', readSuits: { target: { fork1: YES, knife1: YES, spoon1: YES } } }, from: 'the user\'s, 2026-12-01: ambiguous references',
        lookFor: 'All three named, none chosen: any one would do, but the step must resolve to one, so it defers' },
    'T-38': { fixture: 'sideboard', command: 'sip the drink', expect: { buildGrounding: [{ says: 'sip [coffee1 | tea1] from [cup1 | mug1]' }], readBranch: guardsDefer, readReach: 'nothing', join: 'Defer', readSuits: { vessel: { cup1: YES, mug1: YES } } }, from: 'the user\'s, 2026-12-01: ambiguous references',
        lookFor: 'Both drinks named, each in its own container, neither chosen. A drink is sipped by lifting its container, so the containers are named, joined as the drinks are; which goes with which is the scene\'s, after triage (the user, 2026-12-06, the first place rule)' },
    'T-39': { fixture: 'sideboard', command: 'pour the coffee into something empty', expect: { buildGrounding: [{ says: 'pour [coffee1] from [cup1 | jug1 | mug1 | teapot1] into [jug1 | teapot1]' }], readBranch: guardsDefer, readReach: 'may', join: 'Defer', readSuits: { vessel: COFFEE_SOURCES, place: { jug1: YES_MAYBE, teapot1: YES_MAYBE } } }, from: 'the user\'s, 2026-12-01: ambiguous references',
        lookFor: 'A description two things meet: the empty [jug1] and [teapot1], joined. [cup1] holds tea, so isn\'t empty. The source joins every thing one ordinarily pours coffee from, [cup1], [jug1], [mug1] and [teapot1], whatever each holds (the user, 2026-12-08, TP-11; until then [mug1] alone)' },
    'T-40': { fixture: 'sideboard', command: 'cut the candle with something sharp', expect: { buildGrounding: [{ says: 'cut [candle1] with [knife1]' }], readBranch: 'Yes', readReach: 'nothing', join: 'Yes', readSuits: { tool: { knife1: YES } } }, from: 'the user\'s, 2026-12-01: the control for T-39',
        lookFor: 'A description one thing meets: [knife1] alone, the fork and the spoon considered and not joined. Over-listing shows here' },
    // The plain cases of T-22 and T-27 (the user, 2026-12-02): the claw hammer's claw is fairly sharp, so those rows test a borderline
    // property. These swap in a round wooden mallet, a held tool that plainly doesn't suit, and expect the same improvised blade.
    'T-41': { fixture: 'tavernMallet', command: 'trim the wick of the candle with something sharp',
        expect: { buildGrounding: [{ says: 'trim [wick1] of [candle1] with [blade1]', improvise: [{ handle: 'wick1', gloss: 'the wick' }, { handle: 'blade1', gloss: 'something sharp' }] }, { says: 'trim [wick1] with [blade1]', improvise: [{ handle: 'wick1', gloss: 'the wick of the candle' }, { handle: 'blade1', gloss: 'something sharp' }] }, { says: 'trim [candle1] with [blade1]', improvise: [{ handle: 'blade1', gloss: 'something sharp' }] }], readBranch: guardDefersAnyway, readReach: 'nothing', join: 'Defer', readSuits: { tool: { mallet1: NO } } }, from: 'the user\'s, 2026-12-02: T-22 with a mallet',
        lookFor: 'Something sharp improvised, and the wick braced, as T-22. The mallet plainly isn\'t sharp: not [mallet1], judged "no"' },
    'T-42': { fixture: 'tavernRopeMallet', command: 'cut the rope',
        expect: { buildGrounding: [{ says: 'cut [rope1] with [blade1]', improvise: [{ handle: 'blade1', gloss: 'something for cutting rope' }] }], readBranch: guardDefersAnyway, readReach: 'nothing', join: 'Defer', readSuits: { tool: { mallet1: NO } } }, from: 'the user\'s, 2026-12-02: T-27 with a mallet',
        lookFor: 'A tool the command implies, and the one held plainly doesn\'t suit: one thing for cutting improvised, not [mallet1], judged "no"' },
}
