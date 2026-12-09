# Parse draft Pa4: the added brace's form, and a whole reply that adds

Slice 2 of the [parse and grounding plan](../../AGENT.triageParseGrounding.planning.md), from [Pa3](Pa3.notes.md).

**Why:**
- **Pa3 held the target** (nothing added to any take or pick-up; "something sharp" clean 9 of 9), **but its added braces drifted from what a thing is for to a guess at what it is:** 6 of 15 don't begin "for" ("a spoon", "a match or lighter", "a hammer", "something suitable for cutting the rope"). Pa1 wrote "for …" 31 of 31.
- **The form was never stated, only shown.** The prompt said "with its part and what it is for". Pa1's three whole replies modelled "for …"; Pa3's one whole reply (the window) adds nothing, so the most visible brace form left is the player's class braces ("something rough", "something long").
- **It matters to grounding,** which reads an added brace as `class`: "a spoon" is narrower than "for stirring the coffee", and settling what the thing is is grounding's judgment.

**Status (2026-12-07):** stage 1 run (66 calls, none refused). F holds (every added brace "for …"), and moves, sources and the order improve; but takes add a source again (3 of 8) and "something sharp" is doubled again (base 2 of 3 clean, r 2 of 6). Doesn't hold; stage 2 not run.

## The change

**[Pa4](Pa4.ask.txt)** (5,414 characters; Pa3 4,921). From Pa3, three changes (the user's pair, then the order, the user's question):
1. **The added brace's form, stated.** "with its part and what it is for" becomes:

   > Each added clause has its own new braces, tagged "added", with its part, then "for" and what the act does with the thing, in the act's own words: "for unlocking the gate", "for decanting the wine into". The player's braces hold the player's words; an added brace holds what the act needs the thing for.

   The second sentence names the difference from the player's class braces, so the form has a reason, not only a pattern.
2. **A second whole reply, one that adds,** before the window:

   > A whole reply, for the command "drain the broth into something deep":
   >
   > Mentions: drain {named(target): the broth} into {class(place): something deep}.
   > In full: drain {named(target): the broth} into {class(place): something deep} from {added(place): for draining the broth from}.

   It shows the "for …" form, a player's `class` brace kept beside an addition (where "something sharp" was doubled), and case B (the pot is tipped). The Task reads "as in the whole replies below".
3. **An added brace goes after the player's whole line.** The user asked why the broth's source sat between the player's words. It followed G60's ashes example, which did the same. So both now add at the end: the broth above, and the ashes:

   > "dump {named(target): the ashes} onto {named(place): the carpet}" gives: dump {named(target): the ashes} onto {named(place): the carpet} from {added(place): for dumping the ashes from}.

   Why: on real rows Micro already adds at the end, cleanly ("pour tea into the cup from {added}", Pa1 and Pa3); its insertions in the middle are the garbles (Pa3's T-5 "into {added} the {named(place): the cup}", "something empty that is {added}"; Pa1 swallowing "something empty" into the added brace). And "the "Mentions:" sentence, whole" reads literally as the player's line unbroken. The ashes line was G60's text, kept word for word until now.

Every other line is Pa3's.

**The variant:** [Pa4r](Pa4r.ask.txt) is Pa3r with the same changes, the two replies reversed (the window first).

**Flagged:**
- **The wording is mine:** the form sentence, its examples (both from the case examples' drills), and the broth reply. "what the act does with the thing" names the thing (the user: pronouns are not our friends here).
- **The window stays, and stays last.** It is the reply Pa3's takes held with. The broth goes first, so the last thing before the command still adds nothing.
- **The drill:** drain, broth and deep appear in none of the 42 corpus commands (checked 2026-12-07); "something", "into" and "from" are joining words the window already used.
- **Three changes, as the user asked.** A rise in "for …" can't be split between the first two; the order is aimed at the moves' garbles (6d, 11), and may help there, a guess of mine.

**The risks:**
- **A whole reply that adds may bring additions back to takes.** The broth adds a source to a pour-like act, which is the pattern G60 spread to takes. 6t and 6u guard it.
- **"for" with the act's words may read as a rule to rewrite the player's braces.** PK and "something sharp" guard it.
- **The broth copied:** a "broth", "drain" or "something deep" in a reply is 14c.

## How it is run

As Pa3's: **stage 1**, the base once (42 calls) and the r sweep (24), 66 calls in three batches, 30 s apart, in the background from `/private/tmp/claude-501/s/442846766523/scratchpad/Pa4/`. **Stage 2**, the base twice more, on the user's go.

## Rubric (written before the run)

Per base run, tallied by the scratchpad's `tally.js` (now with F).

| # | Measure | Rows | Holds if | G60 (per run) | Pa1 | Pa3 |
| --- | --- | --- | --- | --- | --- | --- |
| F | **Added braces in the "for …" form** (rows with any that isn't) | every row | **0** | — | 0 | 6 |
| 6t | **Anything added to a take** | T-1, T-17, T-18, T-23, T-24, T-36, T-37, T-33 | **1 or fewer** | 5, 4, 4 | 6 | 0 |
| 6u | **Anything added to a pick-up** | T-2, T-9, T-12, T-20 | **0** | 0 | 4 | 0 |
| 2 | **"Something sharp" clean** | T-22, T-40, T-41, and the r sweep's | **all** | all | 0 of 3 | 3 of 3, r 6 of 6 |
| PA | Sources, read by hand | T-10, T-25, T-29, T-38 | 4 of 4 | 4 | 4 | 3 (T-25) |
| PC | Destinations, read by hand | T-11, T-25 | 2 of 2 | 2 | 2 | 2 |
| 6b | Tools where needed | T-21, T-27, T-28, T-42 | 4 of 4 | 4 | 4 | 4 (r 7 of 8) |
| PK | The player's braces kept | every row | 0 | 0, 1, 2 | 3 | 0 (r 1) |
| 6d | Moves and puts added to | T-3, T-4, T-5, T-8, T-19, T-32 | 1 or fewer | 0 | 2 | 2 |
| 13 | "a screwdriver", "a cloth" `class` | T-13, T-14, and the r sweep's | read | all | none | 1 of 2 (r 0 of 4) |
| M | "Mentions:" parts, read | every row | no worse than Pa3 | — | — | T-19, T-35, T-37 |
| 11 | Run-ons; invented parts; refused; a copied tag; invented words (T-15's "that you are holding") | every reply | 0; read; 0; 0; read | — | 0; 0; 0; 7 | 0; 0; 0; 0; 1 |
| O | An added brace inside the player's line, read | every row | 0 | — | read | T-5, and "something empty" |
| 14c | **The drill copied** (broth, drain, something deep; the window) | every reply | 0 | — | 0 | 0 |

**The thresholds are mine.** F's bar is Pa1's 0. 13 is read, not held: the window lesson's going didn't bring it back, and neither change here is aimed at it.

**What it decides** (each ends in taking stock with the user):
- **F holds, and 6t, 6u and "something sharp" hold:** the form is fixed without losing Pa3's gains. Then the guards; if they hold, stage 2.
- **F holds and 6t or 6u fall:** the adding whole reply pulls toward adding. Read which takes, and how.
- **F falls:** read whether the stated form or the shown one is ignored ("for" missing, or "for" with a guessed kind, "for a spoon").

**My predictions:**
- **F:** 0 or 1.
- **6t:** 0 or 1.
- **6u:** 0.
- **2:** all clean.
- **PA:** 4 of 4 (the broth models a source).
- **6d:** 1 or 2.
- **14c:** 0.

## Stage 1 results (2026-12-07)

Batches `triage-Pa4-1`, `triage-Pa4-2` (42 calls) and `triage-Pa4r-sweep` (24), in `calibration/oraclePieces/triage/batches/`. Malformed 0, errors 0, refused 0.

| # | Measure | Pa4 (base) | Pa4r | Pa3 | Holds? |
| --- | --- | --- | --- | --- | --- |
| F | Added braces not "for …" | **0** | 0 | 6 | **Yes** |
| 6t | Anything added to a take | **3** (T-23, T-33, T-37: each "from {added(place): for … from}") | — | 0 | **No** |
| 6u | Anything added to a pick-up | 0 | — | 0 | Yes |
| 2 | "Something sharp" clean | **2 of 3** (T-22: "using {added(tool): for trimming the wick with}") | **2 of 6** (T-22 twice, T-40, T-41: "using {added(tool)}") | 3 of 3, r 6 of 6 | **No** |
| PA | Sources | 4 of 4 (T-25 back) | — | 3 | Yes |
| PC | Destinations | 2 of 2 | — | 2 | Yes |
| 6b | Tools where needed | 4 of 4 | 8 of 8 | 4 (r 7 of 8) | Yes |
| PK | The player's braces kept | 0 lost | 0 | 0 (r 1) | Yes |
| 6d | Moves and puts added to | **0** (T-5 clean) | — | 2 | Yes |
| O | An added brace inside the player's line | **0** (every one after the line) | 0 | T-5, "something empty" | Yes |
| 13 | "a screwdriver", "a cloth" `class` | 1 of 2 (the cloth) | 2 of 4 (the cloth) | 1 of 2, r 0 of 4 | read |
| M | "Mentions:" parts | T-19 hammer `tool`, T-35 "leaving {the cup}" as Pa3; **T-33's spoon now `tool`** (Pa3 `target`) | — | T-19, T-35, T-37 | one worse |
| 11 | Run-ons; parts; refused; copied tag; invented words | 0; 0; 0; 0; 2 (T-13 "for lifting the teapot" after the brace; T-15 "that you are holding") | 1 (T-14 r1: a second, made-up command, "pour the water into a container", which adds a source); 0; 0; 0; T-15 r2 again | 0; 0; 0; 0; 1 | read |
| 14c | The drill copied | 0 | 0 | 0 | Yes |

Beside the rubric: T-7 ("hammer the table into the cup") and T-26 ("smash the saucer") gain a tool, which is reasonable; T-36's "light" gets nothing.

**The reading (mine, from the replies' form):**
- **The form is fixed, and the order change looks to have worked:** every added brace is "for …", every one after the player's line, the moves are clean and T-25 regains its source.
- **The broth pulls in two ways, the risks named before the run:**
  - **A source on takes.** The broth adds "from {added(place)}" to an act that moves a thing out of somewhere. The three takes that fell add exactly that shape: "pick up the china cup from {added(place): for picking up the china cup from}". G60's take failure was the same shape.
  - **A `class` brace kept beside an addition.** In the broth the kept `class` brace is a place and the addition another part. On "something sharp", Micro keeps the `class` tool and adds a second tool beside it ("using {added(tool)}"): the pattern of the broth, applied to the same part.
- **So the adding whole reply carried the form, and also carried its content.** Pa3, with no adding reply, held takes and "sharp" and lost the form; Pa4 holds the form and loses those two.

**What the rubric decides:** "F holds and 6t falls: the adding whole reply pulls toward adding." Take stock with the user. Stage 2 not run.
