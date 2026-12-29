# The durability corpus: cases for the user's verdicts

*The durabilityFanOut plan, which these records were written against (its DF rows and slices), was deleted on 2026-12-29 after its hand-back; its findings are on the lastingSplit plan's LS-5, LS-7 and LS-10 ([`AGENT.lastingSplit.planning.md`](../../AGENT.lastingSplit.planning.md)) and in calibration [`AGENT.md`](../../../../../../../lambda/ephemera/calibration/AGENT.md), "Prompt caching and latency".*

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
| | | hold [cup1] over [candle1] until [tea1] is warm | state | transient | the step reworded (mine) to name the contents, per the user's ruling | durable (the user: the warmth of its contents is a state) |
| | | set [cup1] down on [table1] | where | durable | | |
| DU-10 | Fill the basin | pick up [jug1] | where | durable | | |
| | | tip [jug1] over [basin1] {[water1] is in [basin1]} | transient state | transient | the step is judged alone; its durable effect is its consequence (as TP-19.pbp's tilt) | |
| | | set [jug1] upright | transient state | transient | | |
| | | put [jug1] back on [shelf1] | where | durable | | |
| DU-11 | Rest a moment | lean against [wall1] | gesture | transient | | |
| | | sit on [bench1] | where (the actor) | transient | **hard:** does the render place the actor? (not yet read; to check against the positions contract before Slice 2) | transient (the user: the actor's position is narration) |
| | | stand up | where (the actor) | transient | **hard:** as above | transient (the user: as above) |
| DU-12 | Open the box and take the ring | open [box1] | transient state? | transient | **hard:** is open or shut something the render keeps? | durable (the user: a state) |
| | | take [ring1] out of [box1] | where | durable | | |
| | | close [box1] | transient state? | transient | **hard:** as above | durable (the user: a state) |
| DU-13 | Mend the cup | spread glue on [handle1] | transient state? | transient | **hard:** wet glue as a transient state, or the start of a join? | durable (the user: joined or not) |
| | | press [handle1] onto [cup1] {[handle1] is stuck to [cup1]} | joined | durable | | |
| | | hold [handle1] there until the glue sets | gesture | transient | | |
| DU-14 | Admire the snow globe | shake [globe1] | gesture | transient | | |
| | | hold [globe1] up to the light | gesture | transient | **hard:** "hold up" from where? If it was on a shelf, it is now held | transient (the user: a stage direction) |
| DU-15 | Paint the sign | paint [sign1] red | what | durable | **hard:** is a colour what a thing is, or a transient state? | durable (the user: a state) |
| DU-16 | Light the lamp | strike [match1] | what? | transient | **hard:** is a lit match a transient state, or a burnt match a thing changed? | durable (the user: lit is a state) |
| | | light [lamp1] with [match1] | transient state? | transient | **hard:** is lit or unlit something the render keeps? | durable (the user: a state) |
| | | shake out [match1] | gesture | transient | | durable (the user: a state) |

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
