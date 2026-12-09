# Parse draft Pa3: one plain whole reply, and the added thing defined with "needs" kept

Slice 2 of the [parse and grounding plan](../../AGENT.triageParseGrounding.planning.md), from [Pa1](Pa1.notes.md) (not Pa2).

**Why:**
- **Pa2 lost the gate along with the hand.** Its "the act works with" replaced "the act needs", and every act works with something: 38 of 42 rows were added to ([Pa2](Pa2.notes.md)). Pa3 tests the user's definition alone: "needs" kept, the added thing defined as "a thing in the scene, apart from the player themselves".
- **The lessons taught "In full:" twice.** In G60 they taught `Considered:`; in Pa1 I refilled them with "In full:" rules already in the rule list, and the window's narrowed the class rule to "a quality alone". A lesson on a worked example probably outweighs the rule beside it (the user's dilution model: a focused prompt is read literally, and the heavier statement wins). "a screwdriver" and "a cloth" went `named` in every Pa reply.
- **One plain whole reply keeps the one job the block did** (showing both lines together, and where the reply ends), with no second statement of any rule (the user, 2026-12-07). Shorter, and so read more literally.

**Status (2026-12-07):** stage 1 run (66 calls, none refused). The target holds (nothing added to any take or pick-up) and "something sharp" is clean 9 of 9. Guards fall by one each: T-25's source, moves 2. The added braces' wording drifts from "for …" to a guessed kind. Stage 2 not run.

## The change

**[Pa3](Pa3.ask.txt)** (4,921 characters, about 18% under Pa1's 6,033; Pa2 6,249). From Pa1, five changes, each the user's:
1. **A goal statement for "In full:" first,** as "Mentions:" opens with what it is (the user: a positive definition of what "In full:" is, then the instruction set; its purpose, what the game master must consider as the act meets the fiction, narrowed by me to what grounding does next, finding things in the scene):

   > Then "In full:": the player's command with each thing the game master must find in the scene to carry out the act, in braces. It is the "Mentions:" sentence, whole, with a brace added for each such thing the player left unsaid.

   "Find" sorts the rows: a take finds the cup, and where it sits comes with it; the hand is nothing to find; a pour finds which container; a cut finds a cutter; "with something sharp" already says what to find. It carries the user's earlier definition (a thing in the scene, apart from the player), so "apart from the player themselves" is dropped.

   The instruction follows: "To get from "Mentions:" to "In full:", add a clause for each such thing the player's words do not mention, such as a tool, a material it uses, the container it handles, or where it sends something."
2. **The Role says the same:** "…then add each thing the game master must find in the scene to carry out the act that their words leave out, such as a tool, a material it uses, the container it handles, or where it sends something." The instruction after the goal statement points back to it ("each such thing"). **Cases A, B and C keep Pa1's (G60's) "The act needs …"**, as do the carry-over line and the "Mentions: again" lead.
3. **The take line folds into case B,** as a bound on it (the user, 2026-12-07). B's lead is widened from "a material" to "a thing", and its "tipping it, lifting it" names the container and is marked as open, "such as" (the user: pronouns are not our friends here, and a closed set is anchored on; "such as" is the prompt's marker for an open list elsewhere, mine):

   > The act needs the container a thing is in, where doing what the verb says to the thing means handling that container, such as tipping or lifting the container.

   "take the egg" joins "gulp the soup" and "blow on the soup" as B's third example: the egg is taken, its basket not handled. The standalone take line goes, with its reason (Pa1's "where it sits is already known"; a rewrite on the find framing was drafted and dropped). As its own rule it put "where it sits" before the model on every take.
4. **The lessons go, for one plain whole reply** at the end, with no `<lesson>` or `<example>` tags (Pa1 copied `</example>` 7 times, Pa2 5):

   > A whole reply, for the command "open the window with something long":
   >
   > Mentions: open {named(target): the window} with {class(tool): something long}.
   > In full: open {named(target): the window} with {class(tool): something long}.

   The Task reads "as in the whole reply below".
5. **The carry-over rule and its paint example go; the no-addition examples stay, as the goal statement's bound** (the user, 2026-12-07). The goal statement ("the "Mentions:" sentence, whole, with a brace added for each such thing the player left unsaid") already says both "each brace is carried over unchanged" and "where the act needs nothing more, "In full:" is "Mentions:" again". The paint example ("with {named(tool): the brush}, and {added(tool): for the brush to spread}") modelled a tool added beside a given one, the shape of Pa's "something sharp" doubling (T-40: "with {class(tool): something sharp} and {added(tool): …}"); case C's carpet already shows a given brace kept beside an addition. The six examples' lead now reads: "Where the player left no such thing unsaid, "In full:" is the "Mentions:" sentence." (mine).

Every other line is Pa1's.

**The variant:** [Pa3r](Pa3r.ask.txt) is Pa1r with the same changes: the rule examples reversed; the one reply has no order to reverse.

**Flagged:**
- **The wording is mine,** on the user's framings (a goal statement before the instructions; what the game master must consider, narrowed to "find in the scene"); the choice of the window as the one reply is mine. It adds nothing and carries a `class` brace unchanged, the behaviour takes and "something sharp" need; the rule examples show `added` braces already. The ashes (two added places) or the chest (an added tool) would each model an addition, which is what takes over-do.
- **"Substantially shorter" it isn't:** 701 characters, about 12%, the goal statement included. The lesson block was small; the length is the two rule lists.
- **Five changes from Pa1, as the user asked.** A fall in "a screwdriver" `named` is credited to the lessons going (the window's "quality alone"); a fall in tools on takes, to any of them.
- **"find" against "needs":** the goal statement and Role say "find in the scene"; cases A to C still say "the act needs". Where they differ (a hand: needed, not found), the goal statement is meant to govern; the cases weren't reworded, to keep the change to the frame.
- **"the game master must find" may pull in finding the target's place** on a take. Case B's egg is the bound: taken, its basket not handled, nothing added.
- **B's lead was G60's wording,** edited here ("material" to "thing", the container named). Takes now answer to B's handling test: a take that handles its holder ("take the tray of cups") would add it.
- **The paint example and the carry-over line were G60's,** the example marked "deliberately left" in Pa1's notes; both dropped here.
- **Unchanged:** case C, the Mentions place definition.

**The risks:**
- **With no whole reply that adds,** Micro may add less where it should: the pours' sides, the tools. PA, PC and 6b guard it.
- **One reply is copied whole.** A reply that echoes "something long", or a window, is 14c.
- **"a thing in the scene" read as "in view",** as Pa2's risk. 6b guards it.

## How it is run

As Pa1's: **stage 1**, the base once (42 calls) and the r sweep (24), 66 calls in three batches, 30 s apart, in the background from `/private/tmp/claude-501/s/442846766523/scratchpad/Pa3/`. The payloads are G60's with `piece: triageParse` and the instructions swapped. Nothing to deploy. **Stage 2**, the base twice more, on the user's go.

## Rubric (written before the run)

Per base run, tallied by the scratchpad's `tally.js`.

| # | Measure | Rows | Holds if | G60 (per run) | Pa1 | Pa2 |
| --- | --- | --- | --- | --- | --- | --- |
| 6t | **Anything added to a take** (the target) | T-1, T-17, T-18, T-23, T-24, T-36, T-37, T-33 | **1 or fewer** | 5, 4, 4 | 6 | 8 |
| 6u | **Anything added to a pick-up** | T-2, T-9, T-12, T-20 | **0** | 0 | 4 | 4 |
| 6p | A place added to a take | as 6t | 0 | 4, 3, 3 | 1 | 3 |
| PA | Sources, read by hand | T-10, T-25, T-29, T-38 | 4 of 4 | 4 of 4 | 4 of 4 | 4 of 4 |
| PC | Destinations, read by hand | T-11, T-25 | 2 of 2 | 2 of 2 | 2 of 2 | 2 of 2 |
| 6b | **Tools added where needed** | T-21, T-27, T-28, T-42 | **4 of 4** | 4 of 4 | 4 of 4 | 4 of 4 |
| 2 | "Something sharp" clean | T-22, T-40, T-41, and the r sweep's | all | all | 0 of 3 (r 2 of 6) | 0 of 3 (r 0 of 6) |
| PK | The player's braces kept (`notCarried`; `dropped`, T-15's "I'm holding" aside) | every row | 0 | 0, 1, 2 | 3 | 2 |
| 6d | Adding to moves, and puts (T-4, T-19) | T-3, T-4, T-5, T-8, T-19, T-32 | 1 or fewer | 0 | 2 | 6 |
| 13 | **"a screwdriver", "a cloth" tagged `class`** ("Mentions:") | T-13, T-14, and the r sweep's | **all** | all | none | none |
| M | "Mentions:" parts, read (Pa2's notes: Pa's better than G60's) | every row | no worse than Pa1 | — | — | — |
| 11 | Run-ons; invented parts; refused; a copied tag | every reply | 0; read; 0; 0 | 0; 2, 2, 1; 0; — | 0; 0; 0; 7 | 0; 0; 0; 5 |
| 14c | **The drill copied** (the window, "something long") | every reply | 0 | — | 0 | 0 |

**The thresholds are mine.** 6t allows 1 (T-36's light, a tool every G60 run). 13 is new as a measure, for the lessons going.

**What it decides** (each ends in taking stock with the user):
- **6t, 6u and 6b hold:** the definition did its work, with "needs" kept. Then the guards; if they hold too, stage 2.
- **13 holds and 6t falls:** the lessons were the "a screwdriver" cause, and the definition doesn't reach tools. Read how the takes' tools are written.
- **PA, PC or 6b fall:** the one reply that adds nothing pulls too hard. Read which rows lost their addition.
- **"Something sharp" still swapped:** the cause is neither the lessons nor the definition. Read its replies beside Pa1's and Pa2's.

**My predictions:**
- **6t:** 1 or 2.
- **6u:** 0 or 1.
- **6b:** 4 of 4.
- **PA, PC:** held.
- **2:** 2 of 3 clean.
- **13:** both `class`.
- **Copied tag:** 0.

## Stage 1 results (2026-12-07)

Batches `triage-Pa3-1`, `triage-Pa3-2` (42 calls) and `triage-Pa3r-sweep` (24), in `calibration/oraclePieces/triage/batches/`. Malformed 0, errors 0, refused 0. No tag copied, no window or "something long" copied.

| # | Measure | Pa3 (base) | Pa3r | Pa1 | Pa2 | G60 (per run) | Holds? |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 6t | **Anything added to a take** | **0 of 8** | — | 6 | 8 | 5, 4, 4 | **Yes** |
| 6u | **Anything added to a pick-up** | **0 of 4** | — | 4 | 4 | 0 | **Yes** |
| 6p | A place added to a take | 0 | — | 1 | 3 | 4, 3, 3 | Yes |
| PA | Sources | **3 of 4**: T-25 "pour tea into {added(place): …}", no source | — | 4 | 4 | 4 | **No, by 1** |
| PC | Destinations | 2 of 2 | — | 2 | 2 | 2 | Yes |
| 6b | Tools where needed | 4 of 4 | **7 of 8** (T-27 r1 bare) | 4 | 4 | 4 | Base yes; r by 1 |
| 2 | "Something sharp" clean | **3 of 3** | **6 of 6** | 0 | 0 | all | **Yes** |
| PK | The player's braces kept | 0 | 1 (T-39 r1: "something empty" swapped for {added(place): a cup}) | 3 | 2 | 0, 1, 2 | Base yes |
| 6d | Moves and puts added to | **2**: T-5 (garbled: "into {added(place): …} the {named(place): the cup}"), T-32 ("off the table onto {added(place): …}") | — | 2 | 6 | 0 | **No, by 1** |
| 13 | "a screwdriver", "a cloth" `class` | T-14 only (1 of 2) | 0 of 4 | 0 | 0 | all | **No** |
| 11 | Run-ons; parts; refused; tag | 0; 0; 0; 0 | 0; 0; 0; 0 | 0; 0; 0; 7 | 0; 0; 0; 5 | — | Yes |
| 14c | The drill copied | 0 | 0 | 0 | 0 | — | Yes |

**Beside the rubric:**
- **The added braces' words drift from what the thing is for to a guess at what it is.** Of 15 base added braces, 9 begin "for" (Pa1 31 of 31, Pa2 42 of 44). The others: "a hammer" (T-7), "something to use for tipping", "something appropriate for smashing", "something suitable for cutting the rope" (T-27, T-42), "something suitable for stirring"; in the r sweep "a match or lighter", "a spoon", "something sharp", "a cup". Grounding reads an added brace as `class`: "a spoon" is narrower than "for stirring". A reading, mine: Pa1's three whole replies all wrote "for …"; Pa3's one whole reply has no added brace, so only the case examples show the form.
- **"Mentions:"** is Pa's on most rows, but three of G60's errors are back: T-19's hammer `tool`; T-37's "a piece of cutlery" `named(target)` (part right, tag wrong); T-35 puts "under" inside the brace ("from {named(place): under the cup}"). T-13's screwdriver stays `named`, so the window lesson wasn't the whole cause of 13.
- **T-15 invents words:** "with {named(tool): the cloth I'm holding} that you are holding". T-39 (base) doubles: "into {class(place): something empty} that is {added(place): …}".
- **T-32:** sliding the saucer off the table, where it lands may be case C's (where what follows turns on where it ends). Counted as a move added to, as the rubric's row says; for the user to read.

**What the rubric decides:** 6t, 6u and base 6b hold; the guards PA and 6d fall by one each, and 13 doesn't come back. Read, and take stock with the user before stage 2.
