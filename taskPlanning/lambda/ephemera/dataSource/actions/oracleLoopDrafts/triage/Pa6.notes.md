# Parse draft Pa6: a mention is the needed thing; a quality-only brace beside the addition it fills

Slice 2 of the [parse and grounding plan](../../AGENT.triageParseGrounding.planning.md), from [Pa5](Pa5.notes.md).

**Why:**
- **The one failure every draft shares** (Pa1 to Pa5): where the player gives the needed thing by a quality alone, Micro adds a second brace for the same part. Pa5: T-39 ("pour the coffee into something empty") in all 3 replies, "something sharp" on 2 of 6 in the r sweep, joined by "that is" or "using", or the player's brace swallowed.
- **The prompt shows the quality-only brace filling a need only away from the need.** "scrape the pan with something rough" sits in the no-addition list at the end, and in "Mentions:". Each case shows only the addition.
- **So Pa6 pairs them, inside case A** (my idea, the user agreed to target the doubling, 2026-12-07): beside each example that adds, the same command with the player's quality-only brace in that slot, unchanged.

**Status (2026-12-07):** stage 1 run (66 calls, none refused). **The doubling is gone:** D 0 in the base and the r sweep, "something sharp" clean 9 of 9, F 0. But T-39's "something empty" is swapped for an added brace in both r replies (its "Mentions:" split it first), and pours lose sources (2 of 4, T-29 new). Target holds on tools, not on T-39; stage 2 not run.

## The change

**[Pa6](Pa6.ask.txt)** (5,740 characters; Pa5 5,102). From Pa5, two changes.

**1. What a mention is, stated** (the user's point and principle, 2026-12-07: a tool the player describes loosely needs no clarification, being as specific as the player meant; the wording mine). In the "In full:" paragraph, after "…or where it sends something.":

> A thing the player mentions is as specific as the player meant it to be, however little they say of it, so nothing of it is left unsaid: in "unlock the gate with something thin", "something thin" is the player's tool, and the game master finds it in the scene from those words.

"add a clause for each such thing the player's words do not mention" never said what mentioning is; the replies read "something sharp" as mentioned but not yet found. The sentence ties to the goal's test (found in the scene), and uses the pair's drill, not the corpus's "something sharp". **The principle is the player's intent, not the act's need** (the user, 2026-12-07): "a tool or place specified by the player is as specified as it needs to be"; "it is as specified as the player intended it to be". Two earlier wordings were set aside: "is the thing the act needs" assumed one unique tool per act (the user: more "a", less "the"); "fills a need of the act" was probably true but not the principle. "so nothing of it is left unsaid" ties it to the goal's gate ("a brace added for each such thing the player left unsaid"), mine. "the player's tool" says whose choice it is, not that it is the one tool.

**2. The pairs:** two lines in case A, each straight after its pair:

> "unlock {named(target): the gate} with {class(tool): something thin}" gives: unlock {named(target): the gate} with {class(tool): something thin}.
>
> "decant {named(target): the wine} from {named(place): the bottle} into {class(place): something clear}" gives: decant {named(target): the wine} from {named(place): the bottle} into {class(place): something clear}.

One for a tool ("something sharp"'s part), one for a destination (T-39's).

**The variant:** [Pa6r](Pa6r.ask.txt) is Pa5r with the same sentence and the same lines, each straight before its pair, keeping the group reversed.

**Flagged:**
- **The wording is mine.** "thin" and "clear" are in no corpus command (checked 2026-12-07); the rest of each line is its pair's drill.
- **Built from Pa5,** the best on the form and on takes. Pa5's sources (2 of 4) are booked separately (manipulating, not containing, the user, 2026-12-07) and not changed here; PA is read, not held.
- **Two changes, at the user's asking.** A fall in D can't be split between the sentence and the pairs.
- **Cases B and C get no pair.** The doubling shows on a tool and a destination; B's and C's examples add sources, which the booking will rewrite.

**The risks:**
- **The sentence or the pairs read as "a mention fills every need", or "a quality-only brace adds nothing, ever"**, so a needed thing beside it is lost: T-29 ("pour the coffee into the cup") must keep its source; T-39 keeps its source too (a pour), only its destination is filled.
- **"thin" or "clear" copied** (14c).
- **Length:** 638 characters more.

## How it is run

As Pa5's: **stage 1**, the base once (42 calls) and the r sweep (24), 66 calls in three batches, 30 s apart, in the background from `/private/tmp/claude-501/s/442846766523/scratchpad/Pa6/`. **Stage 2**, the base twice more, on the user's go. Nothing to deploy.

## Rubric (written before the run)

Per base run, tallied by the scratchpad's `tally.js`, now with D (a `class` brace and an `added` brace of the same part in one reply). D misses a swallowed or swapped player's brace; PK catches those.

| # | Measure | Rows | Holds if | Pa3 | Pa4 | Pa5 |
| --- | --- | --- | --- | --- | --- | --- |
| D | **Doubled: a `class` and an `added` brace, same part** | every row, and the r sweep's | **0, base and r** | 1, r 0 | 2, r 6 | 1, r 3 |
| 2 | **"Something sharp" clean** | T-22, T-40, T-41, and the r sweep's | **all** | 3, r 6 | 2, r 2 | 3, r 4 |
| T-39 | **"something empty" kept, alone as the destination** | T-39, and the r sweep's | **all** | read | read | 0 of 3 |
| PK | The player's braces kept | every row | 0 | 0 (r 1) | 0 | 0 (r 2, T-39) |
| F | Rows off "something for" | every row | 0 | 15 | 16 | 2 |
| 6t / 6u | Added to a take / a pick-up | as before | 1 or fewer / 0 | 0 / 0 | 3 / 0 | 0 / 0 |
| 6b | Tools where needed | T-21, T-27, T-28, T-42 | 4 of 4 | 4 | 4 | 4 |
| PA / PC | Sources / destinations, read | as before | read / 2 of 2 | 3 / 2 | 4 / 2 | 2 / 2 |
| T-39s | T-39's source still added | T-39 | read | | | |
| 6d | Moves and puts added to | as before | 1 or fewer | 2 | 0 | 1 |
| O | An added brace inside the player's line | every row | 0 | 2 | 0 | 2 |
| 13, M, 11, N | As Pa5 | | read | | | |
| 14c | The drill copied ("thin", "clear", the window) | every reply | 0 | 0 | 0 | 0 |

**The thresholds are mine.** PA is read, not held: its fix is booked.

**What it decides** (each ends in taking stock with the user):
- **D, "something sharp" and T-39 hold, and the guards hold:** the pairs fill the gap. Then the booked sources draft, from Pa6.
- **D holds, but needed things are lost** (tools, T-29's source): the pairs read as "a quality brace stops adding". Read which.
- **D falls:** the doubling isn't for want of a shown contrast; read its joining words ("that is", "using") for what Micro thinks the second brace adds.

**My predictions:**
- **D:** 0 base, r 0 or 1.
- **2:** all, r 5 or 6 of 6.
- **T-39:** 1 base, r 2 of 2.
- **F, 6t, 6u, 6b:** as Pa5.

## Stage 1 results (2026-12-07)

Batches `triage-Pa6-1`, `triage-Pa6-2` (42 calls) and `triage-Pa6r-sweep` (24), in `calibration/oraclePieces/triage/batches/`. Malformed 0, errors 0, refused 0.

| # | Measure | Pa6 (base) | Pa6r | Pa5 | Holds? |
| --- | --- | --- | --- | --- | --- |
| D | Doubled part | **0** | **0** | 1, r 3 | **Yes** |
| 2 | "Something sharp" clean | **3 of 3** | **6 of 6** | 3, r 4 | **Yes** |
| T-39 | "something empty" kept, alone | **kept** | **0 of 2: swapped** for "{added(place): something for receiving the coffee}"; both r "Mentions:" split it first ("into something {class(place): empty}") | 0 of 3 | **No, in the r sweep** |
| PK | The player's braces kept | 0 lost | T-39 twice (the swap) | 0, r 2 | No, in the r sweep |
| F | Rows off "something for" | 0 | 0 | 2 | Yes |
| 6t / 6u | Added to a take / a pick-up | 1 (T-33, a source) / 0 | — | 0 / 0 | Yes |
| 6b | Tools where needed | 4 of 4 | 8 of 8 | 4, r 8 | Yes |
| PA / PC | Sources / destinations | 2 of 4 (T-10, T-38; **T-25 and T-29 none**) / 2 of 2 | — | 2 / 2 | read (booked) |
| T-39s | T-39's source added | no | no | — | read |
| 6d | Moves and puts added to | 1 (T-32, "onto {added(place): something for receiving the saucer}") | — | 1 | Yes |
| O | Added brace inside the player's line | 0 (T-10 now at the end) | 0 | 2 | Yes |
| 13 | "a screwdriver", "a cloth" `class` | **0 of 2** | **0 of 4** | 1, r 0 | read (worse) |
| M | "Mentions:" parts | T-19 hammer `tool`; **T-34's "the teapot's lid" `class`**; T-39 r split twice; T-41 r2 "trim the wick of {the candle}" | | | read |
| 11 | Invented words; run-ons | T-15 "that you are holding" back (base) | 0 | | read |
| 14c | The drill copied (thin, clear, gate, wine, window; whole words) | 0 | 0 | 0 | Yes |

Beside the rubric: **tools added where the player gave everything:** T-31 ("pour tea from the teapot into the cup") "using {added(tool): something for pouring the tea}"; T-34 ("balance the saucer on the teapot's lid") "using {added(tool): something for balancing the saucer}". T-16 ("tip the table") is clean again. T-21 base "something for igniting the candle".

**The reading (mine, from the replies' form):**
- **The gate links across for tools without exception** (9 of 9 "something sharp" clean, no "using" or "that is" beside it), and **for the place where "Mentions:" braces it whole** (T-39 base: "into {class(place): something empty}", kept alone). Where "Mentions:" splits the phrase ("something {class(place): empty}"), "empty" is no longer a thing, and the destination reads as unsaid: the r sweep's swap starts in "Mentions:", not in the gate.
- **The gate reaches past what was mentioned, on pours:** T-29 and T-39 (base) lose their sources, a destination given seeming to leave nothing unsaid. Pa5 lost T-25 and T-38 instead; the bare-pour sources were already weak (booked). Whether this is the sentence or the booked sources' weakness can't be split here.
- **Two odd tools** (T-31, T-34) on commands that gave every thing. Pa5 had neither.

**What the rubric decides:** "D, 'something sharp' and T-39 hold" holds but for T-39's r sweep, whose cause reads as "Mentions:"'s split. Take stock with the user. Stage 2 not run.
