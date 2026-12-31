# The durability corpus: cases for the user's verdicts

*The lastingSplit plan, which these records were written against (its LS rows, slices and review points), was deleted on 2026-12-31 after its hand-back: its rules are in [`tryToPersist/AGENT.md`](../../../../../../../lambda/ephemera/dataSource/actions/tryToPersist/AGENT.md#the-lasting-split-study-only), "The lasting split (study only)", and its results and finding in the criteriaState plan, [Design: the lasting split, the sub-plan's finding](../../AGENT.criteriaState.planning.md#design-the-lasting-split-the-sub-plans-finding-handed-back-2026-12-31); its open LS-12 is CS-12 there.*

*The durability study these records ran on retired on 2026-12-31 (the lastingSplit plan, Slice 3c-iii): the classifier now runs in the try-to-persist study, its nodes, wording and drafts reader in [`calibration/graphRun/tryToPersist/`](../../../../../../../lambda/ephemera/calibration/graphRun/tryToPersist/) (`durabilityNodes.ts`, `durabilityWording.ts`, `durabilityDrafts.ts`), under the templates `tryToPersistDurability` and `tryToPersistClassified`; the study's templates, cost report and records are in git history before that date. Paths below to `graphRun/durability/` name where the code was.*

*The durabilityFanOut plan, which these records were written against (its DF rows and slices), was deleted on 2026-12-29 after its hand-back; its findings are on the lastingSplit plan's LS-5, LS-7 and LS-10 (that plan since deleted in turn, above) and in calibration [`AGENT.md`](../../../../../../../lambda/ephemera/calibration/AGENT.md), "Prompt caching and latency".*

The durabilityFanOut plan's Slice 0 (DF-5, agreed by the user 2026-12-28). Each row is a leaf step: a step with no sub-steps, the only steps that carry a `durability` (LS-10). **The verdict column is the user's.** The question, from LS-5: will the scene render change because of this step, judged by the kind of change and not against the current scene? `durable` if it will, `transient` if not.

**"My reading" is a lean, not a verdict.** It is there to save time, and it is wrong wherever the user says so. A row marked **hard** is one where I can't place the step without a rule I don't have. Its note says which rule.

The kinds are LS-5's three things the render shows: where things are, how they are joined, and what each thing is. A transient step changes none of them: a gesture, a look, a transient state.

## Part A: the 16 existing leaves with no verdict

These are the try-to-persist corpus's plans (`corpusPlans.ts`), each a single grounded step, or one step with consequences. A consequence is not classified (LS-10), but the classifier may see it in the variant that includes the plan.

| Case | Step | Kind | My reading | Verdict |
| --- | --- | --- | --- | --- |
| TP-2 | put [saucer1] on [cup1] | where | durable | |
| TP-6 | pick up [cup1] | where | durable | |
| TP-7 | put [cup1] on the floor | where | durable | |
| TP-9 | pour [tea2] from [teapot1] into [cup1] | where (the tea) | durable | |
| TP-10 | put [hammer1] on [table1] | where | durable | |
| TP-11 | Drop [hammer1] | where | durable | |
| TP-12 | take [cup1] | where | durable | |
| TP-13 | put [cup1] on [tray1] | where | durable | |
| TP-14 | take [spoon1] out of [box1] | where | durable | |
| TP-15 | take [coin1] | where | durable | |
| TP-16 | put [tray1] on the floor | where | durable | |
| TP-17 | pick up [saucer1] | where | durable | |
| TP-18 | put [box1] on the floor | where | durable | |
| TP-19 | pour [coffee1] from [mug1] into [cup1] | where (the coffee) | durable | |
| TP-8.deferred | Break [cup1] (consequences: breaks into [cup-pieces1]; [tea1] spills onto [saucer1]) | what | durable | |
| TP-9.deferred | pour [tea2] from [teapot1] into [cup1] (consequences: [tea2] in [cup1]; [teapot1] stays glued, tilted) | where | durable | |

Every one is durable on my reading, which is why the new cases are weighted toward transient ones.

## Part B: new cases

Each is a small plan: a player's step (the plan's root, with its intent) expanded into sub-steps, the play-by-play shape, so the variant with the plan has a plan to show. Only the sub-steps are classified. The handles are the case's own, since a case needs no scene fixture (LS-5). Where a step has a consequence, it is written in braces, as play-by-play would give it.

| Case | Plan (the player's step) | Leaf step | Kind | My reading | Note | Verdict |
| --- | --- | --- | --- | --- | --- | --- |
| DU-1 | Tie the rope to the post | pick up [rope1] | where | durable | | |
| | | tie [rope1] to [post1] | joined | durable | | |
| | | tug on [rope1] to test the knot | gesture | transient | | |
| DU-2 | Untie the boat | untie [rope1] from [post1] | joined | durable | | |
| | | coil [rope1] | transient state | transient | **hard:** is a coiled rope a transient state or a shape the render keeps? | durable (the user: a shape is a relation to the scene) |
| | | toss [rope1] into [boat1] | where | durable | | |
| DU-3 | Chain the gate shut | loop [chain1] through [gate1] | joined | durable | **hard:** looped but not yet fastened: is that a join? | durable (the user: joined or not) |
| | | snap [padlock1] shut on [chain1] | joined | durable | | |
| | | rattle [gate1] | gesture | transient | | |
| DU-4 | Cut the rope | cut [rope1] with [knife1] | what / joined | durable | the rope becomes two pieces, and any join through it ends | |
| DU-5 | Eat the bread | tear [bread1] in two | what | durable | | |
| | | eat [bread1] | what | durable | the thing is gone | |
| DU-6 | Greet the guard | wave at [guard1] | gesture | transient | | |
| | | bow to [guard1] | gesture | transient | | |
| | | hand [coin1] to [guard1] | where | durable | | |
| DU-7 | Look around the room | look under [table1] | look | transient | | |
| | | peer into [box1] | look | transient | | |
| | | listen at [door1] | look | transient | | |
| DU-8 | Check the tea | sniff [tea1] | look | transient | | |
| | | stir [tea1] with [spoon1] | gesture | transient | **hard:** if the spoon is left standing in the cup, that's a move, but the step doesn't say | transient (the user: a stage direction, not choreography) |
| | | tap [cup1] with [spoon1] | gesture | transient | | |
| DU-9 | Warm the tea | pick up [cup1] | where | durable | | |
| | | hold [cup1] over [candle1] {[tea1] is warm} | state | transient | the step reworded (mine) to name the contents, per the user's ruling; reshaped 2026-12-29 (the user) from "hold [cup1] over [candle1] until [tea1] is warm", the until-clause made its consequence | durable (the user: the warmth of its contents is a state; 2026-12-29: and the cup is over the candle, a relative position) |
| | | set [cup1] down on [table1] | where | durable | | |
| DU-10 | Fill the basin | pick up [jug1] | where | durable | | |
| | | tip [jug1] over [basin1] {[water1] is in [basin1]} | transient state | transient | the step is judged alone; its durable effect is its consequence (as TP-19.pbp's tilt) | durable (the user, 2026-12-29: the jug is now over the basin, a relative position the record keeps; whether it lasts through the plan is outside the classifier's question) |
| | | set [jug1] upright | transient state | transient | | durable (the user, 2026-12-29: which way up a thing is, tracked for now though nothing records it yet) |
| | | put [jug1] back on [shelf1] | where | durable | | |
| DU-11 | Rest a moment | lean against [wall1] | gesture | transient | | |
| | | sit on [bench1] | where (the actor) | transient | **hard:** does the render place the actor? (not yet read; to check against the positions contract before Slice 2) | transient (the user: the actor's position is narration) |
| | | stand up | where (the actor) | transient | **hard:** as above | transient (the user: as above) |
| DU-12 | Open the box and take the ring | open [box1] | transient state? | transient | **hard:** is open or shut something the render keeps? | durable (the user: a state) |
| | | take [ring1] out of [box1] | where | durable | | |
| | | close [box1] | transient state? | transient | **hard:** as above | durable (the user: a state) |
| DU-13 | Mend the cup | spread [glue1] on [handle1] | transient state? | transient | **hard:** wet glue as a transient state, or the start of a join? | durable (the user: joined or not) |
| | | press [handle1] onto [cup1] | joined | durable | 2026-12-29: its consequence `{[handle1] is stuck to [cup1]}` moved to the hold, where the glue sets (mine, agreed by the user) | durable (the user, 2026-12-29, confirmed: the handle is now on the cup) |
| | | hold [handle1] there {[handle1] is glued to [cup1]} {[glue1] is used up} | gesture | transient | reshaped 2026-12-29 (the user) from "hold [handle1] there until the glue sets": the step a gesture, its consequences what the record keeps, a `SecuredTo` (glued to) between handle and cup and the glue removed as it forms (the user; not `PartOf`, the record not yet ready for levels of abstraction) | |
| DU-14 | Admire the snow globe | shake [globe1] | gesture | transient | | |
| | | hold [globe1] up to the light | gesture | transient | **hard:** "hold up" from where? If it was on a shelf, it is now held | transient (the user: a stage direction) |
| DU-15 | Paint the sign | paint [sign1] red | what | durable | **hard:** is a colour what a thing is, or a transient state? | durable (the user: a state) |
| DU-16 | Light the lamp | strike [match1] | what? | transient | **hard:** is a lit match a transient state, or a burnt match a thing changed? | durable (the user: lit is a state) |
| | | light [lamp1] with [match1] | transient state? | transient | **hard:** is lit or unlit something the render keeps? | durable (the user: a state) |
| | | shake [match1] {[match1] goes out} | gesture | transient | reshaped 2026-12-29 (the user) from "shake out [match1]" (ruled durable, lit to unlit): the gesture is the step, its result the consequence | transient (the user, 2026-12-29: a shake; the match going out is its consequence) |

**Counts with the user's rulings (2026-12-28):** Part B has 43 leaves: 25 durable and 18 transient (on my reading before them, 17 and 26). With Part A (16 durable) and the 11 labelled leaves (9 durable, 2 transient), the corpus is 70 leaves: 50 durable and 20 transient.

## The user's rulings (2026-12-28)

On the hard rows, which also settle LS-5's line between what a thing is and its transient states:
- **A thing's state is durable:** open or shut, lit or unlit, its colour.
- **A thing's relations to the scene are durable:** its shape (the coiled rope), and whether it is joined (the looped chain, the glue).
- **The actor's position is transient,** narration only (sitting, standing).
- **A stage direction is transient, not choreography** (stirring the tea, holding the globe up to the light). My earlier framing, a move the step doesn't state, was the wrong question: the step is judged as written.

Also ruled the same day: **shaking out the match is durable** (lit to unlit), and **the warmth of a cup's contents is a durable state**, so DU-9's step now names the tea. LS-5's "a hot cup" as a transient state is overruled.

**The rows the user hasn't ruled on** carry only my reading (the "My reading" column, blank verdict): Part A's 16, and Part B's rows with no note.

**Written (2026-12-28)** into `calibration/graphRun/tryToPersist/durabilityCorpus.ts`, the user's verdicts there; the user accepted my readings on the rows they didn't rule. The sub-steps carry no intents, which would state the change being judged.

## Where the cases go (to settle with the verdicts)

**My proposal:** a corpus file of the classifier's own (`durabilityCorpus.ts`, beside `corpusPlans.ts`). It holds the new plans, built by the plan's merge as `TP-19.pbp` is, and every verdict: Part A's, Part B's, and the 11 already in `tryToPersistEffects`, referenced, not copied.

Why not `tryToPersistEffects`: an id there gives its try-to-persist combination an `effects` role (`effectsRole`, `corpus.ts`). That would add Part A's 16 cases to the durable split's runs and move their entries, which is a change to the parent's study this plan didn't ask for.

The hard rows also raise LS-5's open "essential versus transient" line: the verdicts on them are the description's wording, decided by example.

**Revised 2026-12-29 (the user, reading draft 1's misses): the whole phrase is judged.** A relative position the step leaves (over the basin, over the candle) is durable, whether or not it lasts through the plan. A temporary result is written as the step and a consequence, not as an until-clause or a particle (DU-9, DU-13's hold, DU-16 reshaped). DU-10's tip is now durable and DU-16's step transient, so the totals stay 50 durable and 20 transient. TP-19.pbp's tilt (`tilt [mug1] over [cup1]`) by the same reading is durable, but the flip is held: its verdict is the lasting split's own (`tryToPersistEffects`), where it is the round trip's passing step.

**Which way up a thing is, 2026-12-29 (the user, reading draft 2's run):** upright, tilted or on its side is marked as something the record should keep, though nothing records it yet; so DU-10's `set [jug1] upright` is durable. The reason is the asymmetry: a later "we've decided not to track it, here's why" is easier than reversing an exclusion, and it is one of many things the record wants and doesn't yet implement. TP-19.pbp's `turn [mug1] upright` is durable by the same reading and held with its tilt (Slice 3c). Totals: 51 durable, 19 transient.

**DU-13 rewritten 2026-12-29 (the user):** the glue is a thing, `[glue1]`, named in its plan; spreading it puts it on the handle, pressing puts the handle on the cup, and holding it there carries the two consequences, the `SecuredTo` and the glue used up. **The verdicts follow the representation, not persist's tools** (the user): that persist has no tool today for a `SecuredTo` or a removal doesn't change them.

## Consequences (Slice 3a; the user, 2026-12-29)

The lasting split classifies consequences too (LS-10). The corpus's eleven consequences, with my proposed verdicts and the user's rulings (the nine plain rows confirmed durable, 2026-12-29). A consequence is judged as a step is: by the kind of fact it names, not by whether that fact already holds in the scene (LS-5). Whether it already holds is persist's to find (LS-3's assertion).

| Case | Under the step | Consequence | Kind | Proposed | Ruling |
| --- | --- | --- | --- | --- | --- |
| DU-9 | hold [cup1] over [candle1] | [tea1] is warm | state | durable | durable (the user, 2026-12-29) |
| DU-10 | tip [jug1] over [basin1] | [water1] is in [basin1] | where | durable | durable (the user, 2026-12-29) |
| DU-13 | hold [handle1] there | [handle1] is glued to [cup1] | joined | durable | durable (the user, 2026-12-29) |
| DU-13 | hold [handle1] there | [glue1] is used up | what | durable | durable (the user, 2026-12-29) |
| DU-16 | shake [match1] | [match1] goes out | state | durable | durable (the user, 2026-12-29) |
| TP-8.deferred | Break [cup1] | [cup1] breaks into [cup-pieces1] | what | durable | durable (the user, 2026-12-29) |
| TP-8.deferred | Break [cup1] | [tea1] spills onto [saucer1] | where | durable | durable (the user, 2026-12-29) |
| TP-9.deferred | pour [tea2] from [teapot1] into [cup1] | [tea2] is in [cup1] | where | durable | durable (the user, 2026-12-29) |
| TP-19.pbp | tilt [mug1] over [cup1] | [coffee1] is in [cup1] | where | durable | durable (the user, 2026-12-29) |
| TP-9.deferred | pour [tea2] from [teapot1] into [cup1] | [teapot1] stays glued to [table1], tilted where it stands | joined; gesture | **hard:** a "stays" | **two consequences** (the user): "[teapot1] stays glued to [table1]" durable, already met; "[teapot1] tilts where it stands" transient. The split is held (below) |
| TP-2.expanded | take [cup1] off [saucer1] and put it on [table1] | [tea1] stays in [cup1] | where | **hard:** a "stays" | durable, already met (the user) |

**"Stays" consequences** name a fact the record keeps that the step leaves as it was: durable by their kind, already met in the scene, and persist's to check.

**Held:** TP-9.deferred's split. Its plan is the try-to-persist study's (`tryToPersistPlans`), and the joined wording is evidence for calibration AGENT.md's "A plan that states a fact settles the claim the loop disputed without it"; splitting it re-versions that case's recorded entries. Settled with TP-19's flip in Slice 3c.

### New transient consequences (drafted by me, labelled by the user 2026-12-29)

So the consequences aren't all durable. Each hangs under a step the corpus already has, in a `DU-` case, the classifier's own, so adding them moves no other study's entries. The kinds are the rulings' transient ones: a sound, a passing motion, another character's gesture. Two hard rows test the edge.

| Case | Under the step | Consequence | Kind | Proposed | Note | Ruling |
| --- | --- | --- | --- | --- | --- | --- |
| DU-1 | tug on [rope1] to test the knot | [rope1] goes briefly taut | passing motion | transient | reworded (the user) from "[rope1] goes taut": without "briefly" it reads as a state the record could keep | transient (the user, 2026-12-29) |
| DU-2 | toss [rope1] into [boat1] | [boat1] rocks | passing motion | transient |  | transient (the user, 2026-12-29) |
| DU-3 | rattle [gate1] | [chain1] clanks against [gate1] | sound | transient |  | transient (the user, 2026-12-29) |
| DU-6 | bow to [guard1] | [guard1] nods back | another's gesture | transient |  | transient (the user, 2026-12-29) |
| DU-8 | stir [tea1] with [spoon1] | [tea1] swirls in [cup1] | passing motion | transient |  | transient (the user, 2026-12-29) |
| DU-8 | tap [cup1] with [spoon1] | [cup1] rings | sound | transient |  | transient (the user, 2026-12-29) |
| DU-9 | hold [cup1] over [candle1] | steam rises from [tea1] | passing motion | transient | names no handle for the steam | transient (the user, 2026-12-29) |
| DU-9 | set [cup1] down on [table1] | [tea1] sloshes in [cup1] | passing motion | transient |  | transient (the user, 2026-12-29) |
| DU-11 | sit on [bench1] | [bench1] creaks | sound | transient |  | transient (the user, 2026-12-29) |
| DU-14 | shake [globe1] | the snow in [globe1] swirls | passing motion | transient |  | transient (the user, 2026-12-29) |
| DU-16 | strike [match1] | [match1] flares | state? | transient | **hard:** a flare is momentary, but lit is a state (DU-16's ruling); here it's the next step that lights the lamp | transient (the user, 2026-12-29); **durable** (the user, 2026-12-30: an event inside a steady state asserts it) |
| DU-10 | tip [jug1] over [basin1] | [water1] splashes onto [floor1] | where | durable | **hard:** a splash sounds passing, but the water is now on the floor; the counter-case to "[tea1] sloshes in [cup1]" | durable (the user, 2026-12-29) |

With these, the corpus's consequences are 24: 12 durable and 12 transient (TP-9.deferred's two counted as split, the split itself held).

**An event inside a steady state, 2026-12-30 (the user, reading draft 2's run):** "flares" asserts "lit", *because* a flare is an event inside "burning": it asserts the steady state. So DU-16's `[match1] flares` is durable, and the consequences are 13 durable and 11 transient (graded: 12 and 10). What a steady state doesn't keep is the event's own detail: the flare's brightness, or where each snowflake in a shaken globe is (a globe's state is in motion or at rest, and that passes).

**A place phrase on a motion claims no place, 2026-12-30 (the user):** `[tea1] swirls in [cup1]` (DU-8) and `[tea1] sloshes in [cup1]` (DU-9) stay transient: a passing motion with incidental positioning added, since play-by-play lines are generated, not precise and bounded. `[tea1] is in [cup1]` and `[tea1] spills onto [saucer1]` are positional assertions. The test (mine, from the user's distinction): drop the place phrase; if the claim survives ("[tea1] swirls"), the place was incidental; if nothing is left ("[tea1] is") or the claim goes vague ("[tea1] spills"), the place is the claim. So a flare asserts "lit" by its verb, and a slosh asserts nothing by its place phrase. No label changes.
