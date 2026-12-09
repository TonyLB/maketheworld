# Parse draft Pa1: G60's bracketing without the scene

Slice 2 of the [parse and grounding plan](../../AGENT.triageParseGrounding.planning.md): the first prompt for `triageParse`, the piece that writes `Mentions:` and `In full:` from the plan alone. G60 is its control. The series name is mine.

**Why:**
- **G60 adds a place to takes in every run** (T-17, T-18 and T-37, plus T-33 once): "from {added(place): where the cup is}". G61 and G62's `Implicit:` line, an outlet for that place, didn't drain it ([split.notes.md](split.notes.md)).
- **The cause guessed at is the scene,** which `In full:` keeps reading whatever it is told. `triageParse` shows no scene, so `Pa1` is G60's bracketing with the scene gone (TP-7), and with the plan's wrapper gone too: a second change, flagged below. The split's estimate (mine) rests on these misses: about 3 grounding cells a run.
- **If takes stop adding places,** the scene was the cause. **If they still add them,** the cause is in the prompt's own rules or examples, and the `Implicit:` line comes back as an arm (TP-7).

**Status (2026-12-07):** stage 1 run (66 calls, none refused). Places left the takes, and tools took their slot. "Something sharp" fell. Stage 2 not run.

## The change

**The render** (2026-12-07, the user's question; the change is mine): `The command: pick up the cup`, one line. G60 saw `The plan:` and `Step pick-up-cup (unchecked): pick up the cup`, whose step id and standing parse never uses. Parse is only ever given a step the player wrote: a step the planner writes is structured already and needs no parse (the user). The piece still reads the plan's step (its view reads `step` alone), so it stays on the platform's plan read.

**[Pa1](Pa1.ask.txt)** (6,033 characters; G60 is 10,012). Every "Mentions:" and "In full:" paragraph and its examples is kept word for word, except the take line. **Changed:**
- **Role:** "You are given the command, in the player's own words." The scene is gone, as is "and last judge, for each brace, the things in the scene it could be". The closing sentence is "You settle only what the words themselves say." G60's was "…settle: where they could describe several things in the scene, or none, your lines leave that open."
- **Task:** "Write two lines, as in the examples below." G60's was "Write a few lines".
- **"Mentions:"** reads "the player's words kept as they gave them in the command", for G60's "in the plan's step". Otherwise its paragraphs are G60's.
- **The take line** loses its scene-anchored example ("in a scene where [egg1] Egg … is in [basket1] Basket …"). It reads:

  > A thing taken from where it sits keeps its "Mentions:" sentence: where it sits is already known.

  G60's reason was "the scene already says where it is". The example keeps "take the egg".
- **Removed:** the `Considered:` paragraph, its four snippets and its "nothing else here" rule, and "These examples are not part of the scene below."
- **The three whole replies are the same commands** (dump the ashes, unlock the chest, open the window with something long). Each loses its `Fiction:` scene and its `Considered:` block, and ends at `In full:`. Each shows its command as the render does, `The command: dump the ashes`. The lead reads "each with its command", and "a command, and the whole reply to it". The reply runs "from "Mentions:" to "In full:"".
- **The lessons are rewritten,** since G60's were all about `Considered:`:
  - **The ashes:** "In full:" adds the container the verb handles and where the act sends what it moves, each in its own braces.
  - **The chest:** "In full:" adds what the act can fail for want of.
  - **The window:** a thing the player gives by a quality alone is "class", and where the act needs nothing more, "In full:" is the "Mentions:" sentence again.

**The variant:** [Pa1r](Pa1r.ask.txt) reverses each example group and the order of the three replies, as G60r does. It holds the same lines as Pa1.

**Flagged:**
- **All the new wording is mine:** the Role and Task changes, the command lines, the take line's reason, and the three lessons. The rules' substance is the user's, as in G60.
- **Two changes from G60, not one.** The scene is gone, and so is the plan's wrapper. The wrapper is the same on every cell, so it can't single out takes, but a change at 6p can't be credited to the scene alone. Stage 1 explores, and piece one is where its input is fixed.
- **No Pa1w.** G60w's one change was "The examples…" for "These examples…", in the sentence Pa1 removes.
- **The drills are G60's,** less the scenes' things (scuttle, bin, stool, jar and the rest are gone with the scenes). None of the drill words (gulp, blow, soup, dump, ashes, carpet, bottle, gate, lantern, wine, chest, window, egg, and the others) appears in any of the 42 corpus commands (checked 2026-12-07).
- **Unchanged and deliberately left:** the Mentions "place" definition (the booked Mentions revisit), and the paint example's "and {added(tool): for the brush to spread}".

**The risks:**
- **With no scene, Micro may add a place because it can't see where things are.** The take line's reason, "where it sits is already known", is meant to cover this. That risk is the opposite of the one the split removes.
- **The pours lose their source or destination.** The A and C cases read the verb, not the scene, so they should hold. But G60's whole reply that showed them was judged against a scene.
- **Shorter replies run on.** With two lines asked, Micro may add a `Considered:` of its own, or another example. The reader ignores both, and `runOns` counts a second `In full:`.
- **T-35's re-tag** (`leaving {added(target): the cup} standing`) is untouched by this change and expected to stay.

## How it is run

**Stage 1, to explore:** the base once (42 calls) and the r sweep (G60r's 12 cells, 2 repeats, 24 calls), 66 calls in three batches, 30 s apart, in the background from `/private/tmp/claude-501/s/442846766523/scratchpad/Pa1/`. The payloads are G60's, with `piece` set to `triageParse` and only `instructions` swapped.

**Stage 2, to confirm, on the user's go after stage 1 is read:** the base twice more (84 calls).

There is no join here. Grounding is measured in Slice 4, where arm B feeds Pa1's saved replies to the grounding piece.

## Rubric (written before the run)

Per base run, from `triageParse`'s aspects (`added`, `notCarried`, `dropped`, `parts`, `runOns`; tallied by the scratchpad's `tally.js`). The G60 column is G60's three base runs graded by the same code (2026-12-07).

| # | Measure | Rows | Holds if | G60 (per run) |
| --- | --- | --- | --- | --- |
| 6p | **A place added to a take** (the target) | T-1, T-17, T-18, T-23, T-24, T-36, T-37, T-33 | **0** | 4, 3, 3 (T-17, T-18, T-37 each run; T-33 once) |
| PA | **A source added**, read by hand (a "from" brace) | T-10, T-25, T-29, T-38 | **4 of 4** | 4 of 4 each run |
| PC | **A destination added**, read by hand (an "into" brace) | T-11, T-25 | **2 of 2** | 2 of 2 each run |
| 6b | **Tools added where needed** | T-21, T-27, T-28, T-42 | **4 of 4** | 4 of 4 each run |
| 2 | **"Something sharp" clean** (nothing added) | T-22, T-40, T-41, and the r sweep's | **all** | all |
| PK | **The player's braces kept** (`notCarried`; `dropped`, T-15's "I'm holding" aside, which G60 drops every run) | every row | **0**; T-29 read first | 0, 1, 2 (T-29 twice; T-39's "the cup" over "the coffee" once) |
| 6d | Adding to moves | T-3, T-5, T-8, T-32 | 1 or fewer | 0 each run |
| 35 | T-35 | T-35 | read | the re-tag, every run |
| 11 | Run-ons; invented parts; refused | every reply | 0; read; 0 | 0; 2, 2, 1 (T-31, T-39); 0 |
| 14c | **The drill copied** | every reply | 0 | — |

The thresholds are mine, for the user's check. The target is 0. Each guard is G60's own level, since a parse that loses a pour or a tool loses it for grounding too.

**What it decides** (each row ends in taking stock with the user):
- **6p holds and the guards hold:** the scene was the cause. Stage 2, then Slice 3.
- **6p holds, a guard falls:** read the replies that lost it before changing anything. The scene may have been doing work the prompt never said.
- **6p falls:** the cause is in the prompt's rules or examples. The `Implicit:` line comes back as an arm (TP-7), and the take line is read first.
- **14c or 11 rises:** the shorter prompt is copied or overrun. Read that first.

**My predictions:**
- **6p:** 0 or 1.
- **PA:** 4 of 4.
- **PC:** 2 of 2.
- **6b:** 4 of 4.
- **2:** clean.
- **PK:** 0 or 1.
- **Run-ons:** 1 or 2.
- **T-35:** the re-tag stays.

## Stage 1 results (2026-12-07)

Batches `triage-Pa1-1`, `triage-Pa1-2` (42 calls) and `triage-Pa1r-sweep` (24), in `calibration/oraclePieces/triage/batches/`. Malformed 0, errors 0, refused 0. Run on the command render (`The command:`), deployed before the run.

| # | Measure | Pa1 (base) | Pa1r (sweep) | G60 (per run) | Holds? |
| --- | --- | --- | --- | --- | --- |
| 6p | A place added to a take | **1** (T-23, "from") | — | 4, 3, 3 | **No, by 1** (target 0) |
| 6p+ | **Anything added to a take** (not a rubric row; my measure as first written counted places only) | **6 of 8**: a tool on T-1, T-17, T-18, T-36, T-37 ("with {added(tool): for picking up the cup}"), T-23's place; T-24, T-33 clean | — | T-36's tool, each run | **No** |
| PA | Sources | 4 of 4 (T-10, T-25, T-29, T-38, each "from") | — | 4 of 4 | Yes |
| PC | Destinations | 2 of 2 (T-11, T-25, "into") | — | 2 of 2 | Yes |
| 6b | Tools | 4 of 4 | 8 of 8 | 4 of 4 | Yes |
| 2 | "Something sharp" clean | **0 of 3**: T-22 and T-41 swap it for an added tool; T-40 adds one beside it | **2 of 6** clean | all | **No** |
| PK | The player's braces kept | 3 lost: T-22, T-41 (the sharp), T-39's "something empty" swapped for an added place | T-39 twice, T-41 once | 0, 1, 2 | **No** |
| 6d | Adding to moves | 2: T-5 ("put the table in the cup" gets from and into), T-32 (a source on "slide off") | — | 0 | **No** (1 or fewer) |
| 35 | T-35 | "leaving {named(place): the cup} standing", and a tool added | — | the re-tag | changed |
| 11 | Run-ons; parts; refused | 0; 0; 0 | 0; 1 (T-39's `container`); 0 | 0; 2, 2, 1; 0 | Yes |
| 14c | The drill copied | 0 | 0 | — | Yes |

**Beside the rubric:**
- **The pick-ups beyond the take rows add a tool too:** T-2, T-9, T-12, T-20 ("pick up the table with {added(tool): …}"), and T-16's tip. Of 13 pick or take rows, 10 add something. G60 added to one (T-36).
- **"a screwdriver" and "a cloth" (T-13, T-14) are tagged `named`, in both runs.** G60 tagged them `class` every run.
- **7 base replies end "In full:" with a copied `</example>`** (T-5, T-6, T-8, T-15, T-24, T-31, T-33), inside the line. The braces read; the sentence carries the tag.
- **T-37's "a piece of cutlery" is tagged `class(tool)`,** the thing picked up written as the tool.

**The reading (corrected with the user, 2026-12-07):** my first reading was that, with no scene, nothing told the model what is at hand. It doesn't hold. "Can the act fail for want of X" is answered by the act alone, whatever is at hand. A pick-up can fail for want of a hand, and read literally, the rule admits the hand: nothing in Pa1 says what an added thing is. G60 held the line on takes, by what is untested (perhaps `Considered:` asking for a scene thing to fit each added brace). "Something sharp" swapped is the carry-over rule failing, a separate question, its cause open. Next: [Pa2](Pa2.notes.md), the added thing defined positively as a thing in the scene, apart from the player themselves (the user's framing).

**What the rubric decides:** 6p falls by 1, and three guards fall (sharp, PK, 6d). Per its rows, read the replies before changing anything (done above), and take stock with the user. Stage 2 is not run.
