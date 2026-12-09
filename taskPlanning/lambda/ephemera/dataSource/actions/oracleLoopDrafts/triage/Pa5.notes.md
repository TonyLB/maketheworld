# Parse draft Pa5: the added brace as "something for …"

Slice 2 of the [parse and grounding plan](../../AGENT.triageParseGrounding.planning.md), from [Pa3](Pa3.notes.md), with what [Pa4](Pa4.notes.md) taught.

**Why:**
- **Pa4 fixed the form, but its adding whole reply brought its content back:** a source on 3 of 8 takes ("from {added(place)}"), and "something sharp" doubled with "using {added(tool)}". The broth carried the form and its shape too.
- **The bare "for" is not a thing.** Read without the braces, "trim the wick with for trimming the wick with" is not grammatical, while every other brace keeps the sentence whole (the user, 2026-12-07). The replies show the strain:
  - Pa3 rewrote the purpose as a noun on its own ("a spoon", "a hammer", "something suitable for cutting the rope");
  - the phrase leaks out of the braces (Pa4's T-13: "a screwdriver} for lifting the teapot") or swallows the player's (Pa1's T-39: "for pouring the coffee into something empty");
  - its last word wanders ("for smashing the saucer with", "for smashing the saucer").
- **"something for …" is a thing,** in the shape of the player's own class braces ("something sharp"). That suits grounding, which reads an added brace as `class`; the corpus's improvise glosses are already in that shape ("something for cutting rope", T-27).
- **A guess, mine:** a second tool written "using {added(tool): something for trimming the wick}" beside "something sharp" reads as the redundancy it is, where a purpose clause didn't.

**Status (2026-12-07):** stage 1 run (66 calls, none refused). The form nearly holds (2 rows off "something for", no bare "for"), takes and pick-ups 0, "something sharp" clean in the base; but sources fall to 2 of 4 (T-25, T-38), the r sweep doubles "something sharp" twice, and T-39's "something empty" is doubled in every reply. Doesn't hold; stage 2 not run.

## The change

**[Pa5](Pa5.ask.txt)** (5,102 characters; Pa3 4,921, Pa4 5,414). From Pa3, built fresh (independent arms), not from Pa4:
1. **The form, stated with "something for"** (the user's change; the wording mine). "with its part and what it is for" becomes:

   > Each added clause has its own new braces, tagged "added", with its part, then "something for" and what the act needs the thing to do, such as "something for unlocking the gate" or "something for receiving the wine".

   Pa4's contrast ("The player's braces hold the player's words; …") is gone: the added brace is now in the same shape as the player's class braces. **What the act needs, not the verb:** a first draft said "in the act's own words", which the user corrected (2026-12-07): it allows only "the player used this verb, so we need something to do that verb", where the brace should come from reasoning about what the verb requires. Every earlier example echoed the verb, so they taught the echo too.
2. **Every added brace in the examples reads "something for …", naming the need** (7, in cases A, B and C): unlocking the gate (the verb is the need), fuelling the lantern, receiving the wine, containing the soup, containing and receiving the ashes. The trailing "from" and "into" go; the part and the joining word before the brace carry the side.
3. **The ashes order** (Pa4's): "dump the ashes onto the carpet" adds its source after the player's line.

**No broth.** The window stays the one whole reply, as in Pa3, and the Task reads "the whole reply". So whether the stated form is enough, with only the cases' examples to show it, is what Pa5 tests.

**The variant:** [Pa5r](Pa5r.ask.txt) is Pa3r with the same changes.

**Flagged:**
- **The wording is mine,** on the user's "something for" and "what the verb requires". "holding" was avoided: it is in T-15's command; fuelling, receiving and containing are in none (checked 2026-12-07).
- **The lantern's part stays `tool`,** as in G60, though fuel is a material; unchanged here.
- **Three changes.** The form sentence and the examples are one change (the form); the order is aimed at moves and T-5's garble, which Pa4 cleared, so its effect there is not Pa5's question.
- **I said the parse grader's comment on "(for …)" would need changing.** It doesn't: that comment is about a parenthetical clarification kept in a brace's words, not the added form. Nothing in the code reads "for" or "something for".

**The risks:**
- **The form drifts back to a guessed kind,** as in Pa3, the shown form being only the cases' examples. F guards it.
- **"something for" may read as permission to add,** looking like a player's class brace; takes and pick-ups (6t, 6u) guard it.
- **"containing" and "receiving" taken as a frame,** echoed on every row as "works with" was in Pa2: a take reading "from {added(place): something for containing the cup}" is that. 6t and N show it.
- **"something sharp" doubled** may stay, if its cause is not the form. 2 guards it.

## How it is run

As Pa4's: **stage 1**, the base once (42 calls) and the r sweep (24), 66 calls in three batches, 30 s apart, in the background from `/private/tmp/claude-501/s/442846766523/scratchpad/Pa5/`. **Stage 2**, the base twice more, on the user's go. Nothing to deploy.

## Rubric (written before the run)

Per base run, tallied by the scratchpad's `tally.js` (F now "something for"; F2 the bare "for").

| # | Measure | Rows | Holds if | Pa1 | Pa3 | Pa4 |
| --- | --- | --- | --- | --- | --- | --- |
| F | **Rows with an added brace not "something for …"** | every row | **0** | 29 | 15 | 16 |
| F2 | Rows with a bare "for …" brace | every row | read | 29 | 9 | 16 |
| 6t | **Anything added to a take** | T-1, T-17, T-18, T-23, T-24, T-36, T-37, T-33 | **1 or fewer** | 6 | 0 | 3 |
| 6u | **Anything added to a pick-up** | T-2, T-9, T-12, T-20 | **0** | 4 | 0 | 0 |
| 2 | **"Something sharp" clean** | T-22, T-40, T-41, and the r sweep's | **all** | 0 of 3 | 3 of 3, r 6 of 6 | 2 of 3, r 2 of 6 |
| PA | Sources, read by hand | T-10, T-25, T-29, T-38 | 4 of 4 | 4 | 3 | 4 |
| PC | Destinations, read by hand | T-11, T-25 | 2 of 2 | 2 | 2 | 2 |
| 6b | Tools where needed | T-21, T-27, T-28, T-42 | 4 of 4 | 4 | 4 (r 7 of 8) | 4 (r 8 of 8) |
| PK | The player's braces kept | every row | 0 | 3 | 0 (r 1) | 0 |
| 6d | Moves and puts added to | T-3, T-4, T-5, T-8, T-19, T-32 | 1 or fewer | 2 | 2 | 0 |
| O | An added brace inside the player's line | every row | 0 | read | T-5, "something empty" | 0 |
| 13 | "a screwdriver", "a cloth" `class` | T-13, T-14, and the r sweep's | read | none | 1 of 2 (r 0 of 4) | 1 of 2 (r 2 of 4) |
| M | "Mentions:" parts | every row | no worse than Pa3 | — | T-19, T-35, T-37 | T-33 worse |
| 11 | Run-ons; invented parts; refused; a copied tag; words outside braces (T-13's "for lifting", T-15's "that you are holding") | every reply | 0; read; 0; 0; read | 0; 0; 0; 7; — | 0; 0; 0; 0; 1 | 0 (r 1); 0; 0; 0; 2 |
| N | An added brace names the need, or echoes the verb ("something for pouring the tea" against "something for receiving the tea"), read | every added brace | read | — | — | — |
| 14c | The drill copied (the window; fuelling, receiving, containing outside a source, destination or material) | every reply | 0 | 0 | 0 | 0 |

**The thresholds are mine.** F counts rows, as Pa4's did; Pa3's 15 is its 6 guessed kinds plus 9 bare "for" (the earlier F counted only the 6). The earlier rows' F and F2 are recounted by the new tally from their saved batches.

**What it decides** (each ends in taking stock with the user):
- **F, 6t, 6u and "something sharp" hold:** the stated form is enough, without an adding reply. Then the guards; if they hold, stage 2.
- **F holds, "something sharp" falls:** the doubling isn't the form's; read Pa4's and Pa5's side by side.
- **F falls to guessed kinds:** a stated form needs a shown one; then an adding whole reply whose content doesn't pull (not a source, not a kept `class` brace) is the next arm.

**My predictions:**
- **F:** 0 to 2.
- **6t:** 0 or 1.
- **6u:** 0.
- **2:** all clean in the base, r 5 or 6 of 6.
- **PA:** 3 or 4.
- **6d:** 0 to 2.
- **11:** T-13's leaked phrase gone.

## Stage 1 results (2026-12-07)

Batches `triage-Pa5-1`, `triage-Pa5-2` (42 calls) and `triage-Pa5r-sweep` (24), in `calibration/oraclePieces/triage/batches/`. Malformed 0, errors 0, refused 0.

| # | Measure | Pa5 (base) | Pa5r | Pa3 | Pa4 | Holds? |
| --- | --- | --- | --- | --- | --- | --- |
| F | Rows with an added brace not "something for" | **2** (T-35 "{added(place): the table}"; T-39 "suitable for receiving the coffee") | 0 | 15 | 16 | **No, by 2** |
| F2 | Bare "for" | 0 | 0 | 9 | 16 | — |
| 6t | Anything added to a take | **0** | — | 0 | 3 | **Yes** |
| 6u | Anything added to a pick-up | **0** | — | 0 | 0 | **Yes** |
| 2 | "Something sharp" clean | **3 of 3** | **4 of 6** (T-22 r1 "using {added(tool)}"; T-41 r2 "{added(tool): something for trimming the wick} that is {class(tool): something sharp}") | 3, r 6 | 2, r 2 | **No, in the r sweep** |
| PA | Sources | **2 of 4** (T-25 gives only a destination; T-38's sip adds nothing) | — | 3 | 4 | **No** |
| PC | Destinations | 2 of 2 | — | 2 | 2 | Yes |
| 6b | Tools where needed | 4 of 4 | 8 of 8 | 4 | 4 | Yes |
| PK | The player's braces kept | 0 lost (T-15 splits "the cloth} I'm holding") | **T-39 twice** ("something empty" swallowed or split) | 0 | 0 | No, in the r sweep |
| 6d | Moves and puts added to | 1 (T-32, "from {added(place): something for containing the saucer}") | — | 2 | 0 | Yes |
| O | An added brace inside the player's line | **2** (T-10 "pour tea from {added} into the cup"; T-39 "that is {added}") | T-39, T-41 r2 | 2 | 0 | **No** |
| N | Need or verb echo | Pours name the need ("containing the tea", "receiving the tea"), never on a take; tools echo the verb (lighting, cutting, stirring), r T-26 "breaking the saucer" | | — | — | read |
| 13 | "a screwdriver", "a cloth" `class` | 1 of 2 (the cloth) | **0 of 4** | 1, r 0 | 1, r 2 | read |
| M | "Mentions:" parts | T-19 hammer `tool` (as before); T-33's spoon `target` again; T-35's cup now `place`; **T-41 splits "the wick} of {the candle"** | — | T-19, T-35, T-37 | T-33 | read |
| 11 | Run-ons; parts; refused; copied tag; words outside braces | 0; 0; 0; 0; 0 (T-13's "for lifting" and T-15's "that you are holding" gone) | 0; 0; 0; 0; 0 | | | Yes |
| 14c | The drill copied | 0 | 0 | 0 | 0 | Yes |

Beside the rubric: T-16 ("tip the table") gains "something for tipping the table"; T-35 adds "the table" as a place where the saucer stands.

**The reading (mine, from the replies' form):**
- **"something for" took.** No bare "for" anywhere, no guessed kind, no phrase leaking out of a brace; the two misses are a named place (T-35) and "suitable for" (T-39). **The need, not the verb, took where it differs:** every source and destination names containing or receiving; tools echo the verb, where the verb is the need. "containing" and "receiving" never reach a take: the frame risk didn't show.
- **Without an adding whole reply, bare sources weaken again,** as in Pa3: T-25 and T-38 lose theirs (Pa3 lost T-25). Pa4's broth brought them back with the takes.
- **The player's `class` brace for the needed part is still doubled.** T-39 ("into something empty") gains "something for receiving the coffee" in all three replies, and "something sharp" twice in the r sweep, both joined by "that is" or "using". It's the same failure on two parts: the player's quality-only brace is read as leaving the need unfilled. It holds across Pa1 to Pa5 in some form, whatever the form of the added brace.

**What the rubric decides:** the targets (takes, pick-ups, the form) hold or nearly; sources, O and the r sweep's "something sharp" fall. Take stock with the user. Stage 2 not run.
