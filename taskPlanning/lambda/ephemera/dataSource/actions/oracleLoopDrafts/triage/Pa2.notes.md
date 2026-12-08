# Parse draft Pa2: what is added, defined as a thing in the scene apart from the player

Slice 2 of the [parse and grounding plan](../../AGENT.triageParseGrounding.planning.md), from [Pa1](Pa1.notes.md).

**Why:**
- **Pa1 took the places out of the takes, and tools took their slot.** A take adds "with {added(tool): for picking up the cup}" on 5 of 8 take rows, and on all 4 other pick-ups (T-2, T-9, T-12, T-20). G60 added a tool to a take only on T-36.
- **The rule asked about the act, not the world.** "Can the act fail for want of X" is answered by the act alone (the user, 2026-12-07). A pick-up can fail for want of a hand. Read literally, the rule admits the hand, and Pa1 defines nothing that keeps it out.
- **So Pa2 says what an added thing is,** positively: a thing in the scene, apart from the player themselves (the user's framing, 2026-12-07). The hand is never such a thing. No rule forbids it, which would first have Micro imagine it (the user's point on negative framing).

**Status (2026-12-07):** stage 1 run (66 calls, none refused). Worse than Pa1: something added to 38 of 42 rows. Doesn't hold; stage 2 not run.

## The change

**[Pa2](Pa2.ask.txt)** (6,249 characters; Pa1 is 6,033). Three passages change, and every other line is Pa1's:
- **Role:** "…then add each thing the act works with that their words leave out: a thing in the scene, apart from the player themselves, such as a tool, a material it uses, the container it handles, or where it sends something." Pa1's was "…each thing their words leave out that the act needs, such as…".
- **The lead of "In full:":** "add a clause for each thing the act works with that the player's words do not mention: a thing in the scene, apart from the player themselves, such as a tool, a material it uses, the container it handles, or where it sends something." Pa1's (G60's) was "…each thing the player's words do not mention that the act needs."
- **Case A:** "The act works with a thing it can fail for want of, such as…". Pa1's (G60's) was "The act needs something it can fail for want of, such as…".

**The variant:** [Pa2r](Pa2r.ask.txt) is Pa1r with the same three changes.

**Flagged:**
- **The wording is mine,** on the user's framing ("some thing in the scene separate from the player themselves"). "In the scene" is the user's phrase. I had first proposed "in the world around them", for a reason that didn't hold: the model doesn't know "the scene" names anything special (the user).
- **The lead and case A were G60's text,** kept word for word in Pa1. These changes are to the user's wording.
- **"needs" is left elsewhere:** cases B and C ("The act needs the container…", "The act needs where it sends something…"), the carry-over line, the "Mentions: again" lead, and the window lesson. The new definition governs what is added; those lines say when. Changing them too would be a second variable.
- **The take line, the lessons and the examples are unchanged.** The take line still speaks of where a thing sits only.
- **"Something sharp" isn't addressed.** Pa1 swapped it or doubled it with an added tool. That is the carry-over rule failing, and its cause is open. The new definition may reach it: an added tool must be a thing in the scene, and the player already gave one. That is a prediction, not a design.

**The risks:**
- **Tools where needed drop.** "A thing in the scene" might read as a thing the player can see, and the parse has none to see. T-21, T-27, T-28 and T-42 guard it.
- **"apart from the player themselves" pulls in the player's own things.** The cloth "I'm holding" (T-15) is the player's, not the player. It is a mentioned brace, so it carries.
- **The pours keep their sides,** as B and C are unchanged.

## How it is run

As Pa1's: **stage 1**, the base once (42 calls) and the r sweep (24), 66 calls in three batches, 30 s apart, in the background from `/private/tmp/claude-501/s/442846766523/scratchpad/Pa2/`. The payloads are G60's with `piece: triageParse` and the instructions swapped. **Stage 2**, the base twice more, on the user's go. The render is the deployed `The command:`; nothing to deploy.

## Rubric (written before the run)

Per base run, tallied by the scratchpad's `tally.js` (now with 6t and 6u). G60's column is its three base runs; Pa1's is its stage 1.

| # | Measure | Rows | Holds if | G60 (per run) | Pa1 |
| --- | --- | --- | --- | --- | --- |
| 6t | **Anything added to a take** (the target) | T-1, T-17, T-18, T-23, T-24, T-36, T-37, T-33 | **1 or fewer** | 5, 4, 4 | 6 |
| 6u | **Anything added to a pick-up** | T-2, T-9, T-12, T-20 | **0** | 0 | 4 |
| 6p | A place added to a take | as 6t | 0 | 4, 3, 3 | 1 |
| PA | Sources, read by hand | T-10, T-25, T-29, T-38 | 4 of 4 | 4 of 4 | 4 of 4 |
| PC | Destinations, read by hand | T-11, T-25 | 2 of 2 | 2 of 2 | 2 of 2 |
| 6b | **Tools added where needed** | T-21, T-27, T-28, T-42 | **4 of 4** | 4 of 4 | 4 of 4 |
| 2 | "Something sharp" clean | T-22, T-40, T-41, and the r sweep's | all | all | 0 of 3 (r 2 of 6) |
| PK | The player's braces kept (`notCarried`; `dropped`, T-15's "I'm holding" aside) | every row | 0 | 0, 1, 2 | 3 |
| 6d | Adding to moves | T-3, T-5, T-8, T-32 | 1 or fewer | 0 | 2 |
| 13 | "a screwdriver", "a cloth" tagged `class` | T-13, T-14 | read | `class` | `named` |
| 35 | T-35 | T-35 | read | the re-tag | a named place, and a tool |
| 11 | Run-ons; invented parts; refused; a copied `</example>` | every reply | 0; read; 0; read | 0; 2, 2, 1; 0; — | 0; 0; 0; 7 |
| 14c | The drill copied | every reply | 0 | — | 0 |

**The thresholds are mine.** 6t allows 1, since T-36's "light" is a tool every G60 run, and a lamp may want one. 6u is 0, as in G60.

**What it decides** (each ends in taking stock with the user):
- **6t and 6u hold, and 6b holds:** the definition did its work. Then the guards: if "something sharp", PK and 6d hold too, stage 2.
- **6t holds and 6b falls:** "in the scene" reads as "in view". Read the tool rows first.
- **6t falls on tools again:** the definition didn't reach them. Read whether the tool is written as a thing in the scene ("a gripper") or as a want ("for picking up the cup").
- **"Something sharp" stays swapped:** its cause is not the definition. Read Pa1's and Pa2's replies on it side by side.

**My predictions:**
- **6t:** 1 or 2 (T-36, maybe T-23's place).
- **6u:** 0 or 1.
- **6b:** 4 of 4.
- **2:** 1 of 3 clean.
- **PK:** 1 or 2.
- **6d:** 1.

## Stage 1 results (2026-12-07)

Batches `triage-Pa2-1`, `triage-Pa2-2` (42 calls) and `triage-Pa2r-sweep` (24), in `calibration/oraclePieces/triage/batches/`. Malformed 0, errors 0, refused 0.

| # | Measure | Pa2 (base) | Pa2r | Pa1 | G60 (per run) | Holds? |
| --- | --- | --- | --- | --- | --- | --- |
| 6t | Anything added to a take | **8 of 8** | — | 6 | 5, 4, 4 | **No** |
| 6u | Anything added to a pick-up | **4 of 4** | — | 4 | 0 | **No** |
| 6p | A place added to a take | 3 (T-1, T-24, T-33) | — | 1 | 4, 3, 3 | No |
| PA, PC | Sources; destinations | 4 of 4; 2 of 2 | — | held | held | Yes |
| 6b | Tools where needed | 4 of 4 | 8 of 8 | 4 of 4 | 4 of 4 | Yes |
| 2 | "Something sharp" clean | **0 of 3** (T-22, T-41: "of {added(target): the candle}"; T-40 an added tool beside it) | **0 of 6** (an added tool beside it, "using") | 0 of 3 | all | **No** |
| PK | The player's braces kept | 2 lost (T-3, T-39) | T-39 twice | 3 | 0, 1, 2 | No |
| 6d | Adding to moves | **4 of 4** | — | 2 | 0 | **No** |
| 13 | "a screwdriver", "a cloth" | `named` | `named` | `named` | `class` | read |
| 11 | Run-ons; parts; refused; `</example>` | 0; 0; 0; 5 | 0; 1 (T-39); 0; 0 | 0; 0; 0; 7 | — | Yes |
| 14c | The drill copied | 0 | 0 | 0 | — | Yes |

**Beside the rubric:**
- **Rows that need nothing are added to:** "put the cup on the table with {added(place): for putting the cup on the table}" (T-4, T-19), T-34's balance gets a tool, T-31's pour (both sides given) gets a tool, T-14 and T-15 in the r sweep get "using {added(place): …}".
- **Added braces 44 (Pa1 31), on 38 rows (Pa1 29). 26 follow "with" or "using" (Pa1 19), 9 of them places (Pa1 0):** "pick up the cup with {added(place): for picking up the cup from}".

**The reading (mine, from the replies' form):**
- **The gate was lost, not only the hand.** Pa1's lead added "each thing … that the act needs"; Pa2's adds "each thing the act works with". The user's framing was about what *kind* of thing is added; my wording also replaced the condition for adding one with a description that every act meets (every act works with where it happens). That was my departure, not the user's.
- **"works with" is echoed as "with".** Places written after "with", and "using" in the r sweep, read as the phrase taken for a sentence frame.

**What the rubric decides:** the target falls and the guards (sharp, moves) fall. Read, then take stock with the user. Stage 2 not run.

## "Mentions:" across G60, Pa1 and Pa2 (read 2026-12-07)

Nothing graded so far reads "Mentions:" itself; the grade compares "In full:" to it. Read by hand, per cell, from the saved batches.
- **The parts are better without the scene.** "into the cup" is `place` (T-10, T-29; G60 `target`), "from the teapot" is `place` (T-11, T-31; G60 `tool`, `source`), T-19's hammer is the `target` (G60 `tool`), T-7's cup the `place` (G60 `tool`). T-35 keeps "leaving the cup standing", which G60 cut. T-23's "the china cup" is `named`, as the rules give (G60 `class`); the row tests grounding's gloss more than the parse (the user).
- **A kind given with "a" is tagged `named`:** "a screwdriver" (T-13), "a cloth" (T-14), all 12 Pa replies; G60 `class` every run. The one steady regression. A candidate cause, mine and untested: the window lesson's "A thing the player gives by a quality alone is "class"" names quality and not kind, and the window is the only whole reply with a `class` brace.
- **Less often:** a "the" thing tagged `class` (T-3's table in both; the cup in Pa1's T-5, T-6, T-8); a brace splitting the player's phrase (Pa2's T-39, "into something {class(place): empty}"); T-37's "a piece of cutlery" as `class(tool)`, the thing picked up given as the tool.
