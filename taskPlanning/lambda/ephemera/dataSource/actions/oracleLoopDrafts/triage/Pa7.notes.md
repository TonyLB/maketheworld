# Parse draft Pa7: the vessel, a fourth part

Slice 2 of the [parse and grounding plan](../../AGENT.triageParseGrounding.planning.md), from [Pa6](Pa6.notes.md). The booked sources draft.

**Why:**
- **Sources were justified by the wrong standard.** The booking (the user, 2026-12-07): a source is added because the act manipulates it to work on its material, not because it contains the material; Pa5's and Pa6's "something for containing …" examples were our fault. Pa5 and Pa6 each lost 2 of 4 sources.
- **The handled source is a tool, braced as a place.** Pa6's T-31, "pour tea from {named(place): the teapot} into the cup using {added(tool): something for pouring the tea}": the pot fills the need for something to pour with, but as a `place` it leaves that need unsaid (the user, 2026-12-07: "sometimes the source container *is also a tool*"; that may be how a source is present: when it is a tool toward the action, not just a place the action happens relative to). G60 tagged "from the teapot" `tool`, or an invented `source`, on some runs.
- **So a fourth part, the hybrid** (the user's question, 2026-12-07; my recommendation, agreed): a `vessel`. Shifting the pot to `tool` loses that the tea is in it; leaving it a `place` loses that it does the pouring. The user's definition: holding the target is what *makes* the thing a tool for the act, one condition, not two.
- **And `tool` is made distinct from it, positively:** a tool works on the target from outside the target. The user's note: that also keeps the part of a thing from being a tool for the whole (no doorknob for "open the door").

**Status (2026-12-07):** stage 1 run (66 calls, none refused; deployed, `vessel` read as taught). **The vessel took where the player names it:** "from the teapot" a `vessel` 2 of 2, and T-31's extra tool gone (T-34's too). Added sources are vessels where added (T-10, T-25), but still 2 of 4 (T-29, T-38 none), and written "something for holding the tea": containment again. T-33 gains a vessel. Doesn't hold; stage 2 not run. **The grade's taught parts gain `vessel`** (`parse.ts`, with a test); the deployed Lambda tallies `vessel` as an invented part until the user deploys.

## The change

**[Pa7](Pa7.ask.txt)** (5,999 characters; Pa6 5,740). From Pa6:
1. **The parts in "Mentions:"** (the definitions the user's, the wording mine):

   > "target", what the act is done to; "tool", what it is done with, working on the target from outside the target, such as a key turning a lock; "vessel", a thing that holds the target, where holding the target is what makes the thing a tool for the act on the target, such as the bucket that draws water up from a well; "place", where something is put, poured or moved to, or moved from or across.

   `place` loses "poured … from" (now a vessel's); "moved from" stays (the table a saucer slides off).
2. **The decant examples' bottle is `named(vessel)`** (the bottle is tipped to decant).
3. **Case A's "a vessel to receive what it moves" becomes "a container to receive what it moves"**: a receiving container is a `place`, and the word is now a part's name.
4. **Case B's lead names the vessel:** "The act needs a vessel, where doing what the verb says to the thing means handling the container the thing is in, such as tipping or lifting the container." Its addition: "gulp the soup from {added(vessel): something for gulping the soup}".
5. **Case C's ashes' source is a vessel:** "from {added(vessel): something for dumping the ashes}". "containing" is gone from the prompt.

**The variant:** [Pa7r](Pa7r.ask.txt) is Pa6r with the same changes.

**Flagged:**
- **The wording is mine,** on the user's definitions; the vessel's gloss is the user's example (2026-12-07), replacing my "the bowl the soup is gulped from", which ran parallel to the corpus's drinks and to case B's own drill. The bucket is a vessel beside a place the water also comes from, the well, which is not handled. "key", "lock", "bucket", "water", "draws" and "well" are in no corpus command (checked 2026-12-07); "tip" is (T-16), and is used only where Pa3 already had it ("such as tipping or lifting").
- **The added vessel's words name the verb** ("something for gulping the soup", "… dumping the ashes"): for a vessel the verb is what the act needs it for. Pa5's need-not-verb change stands for places ("receiving").
- **Five changes, one idea.** A rise in sources can't be split between the part and its examples.
- **The edge to grounding gains a part** (TP-2's braces carry it): noted on the plan for Slice 3.

**The risks:**
- **"vessel" on takes:** "take the egg from {added(vessel): …}". Case B's take example and Vx guard it.
- **Destinations as vessels:** "pour into {class(vessel): something empty}". PC and the read guard it.
- **A fourth part to choose among** may unsettle "Mentions:" (M).
- **"from outside the target" read as position.**
- **The well read as a vessel,** a "from" beside the bucket: a pour's teapot is the bucket, a slide's table the well.

## How it is run

As Pa6's: **stage 1**, the base once (42 calls) and the r sweep (24), 66 calls in three batches, 30 s apart, in the background from `/private/tmp/claude-501/s/442846766523/scratchpad/Pa7/`. **Stage 2** on the user's go. **The user deploys first** (the grade's taught parts).

## Rubric (written before the run)

Per base run, tallied by the scratchpad's `tally.js`, now with V, Vm, Vx and Tx.

| # | Measure | Rows | Holds if | Pa5 | Pa6 |
| --- | --- | --- | --- | --- | --- |
| PA | **Sources added** (a vessel or not) | T-10, T-25, T-29, T-38 | **4 of 4** | 2 | 2 |
| V | **The added source a `vessel`** | T-10, T-25, T-29, T-38, T-39 | **5 of 5** | 0 | 0 |
| Vm | **"from the teapot" a `vessel`** | T-11, T-31 | **2 of 2** | 0 | 0 |
| Tx | **A tool added where every thing was given** | T-31, T-34, T-30, T-13, T-14, T-15 | **0** | 0 | 2 (T-31, T-34) |
| Vx | **A vessel on a take, pick-up or move** | the takes, pick-ups and moves | **0** | — | — |
| 6t / 6u | Anything added to a take / a pick-up | as before | 1 or fewer / 0 | 0 / 0 | 1 / 0 |
| PC | Destinations, a `place` | T-11, T-25 | 2 of 2 | 2 | 2 |
| H | A part of the target or place added as a tool (a handle, the wick), read | every row | 0 | — | 0 |
| D | Doubled part | every row, and r | 0 | 1, r 3 | 0, r 0 |
| 2 | "Something sharp" clean | T-22, T-40, T-41, and r | all | 3, r 4 | 3, r 6 |
| T-39 | "something empty" kept as the destination | T-39, and r | all | 0 of 3 | 1 of 3 |
| 6b | Tools where needed | T-21, T-27, T-28, T-42 | 4 of 4 | 4 | 4 |
| F | Rows off "something for" | every row | 0 | 2 | 0 |
| 6d | Moves and puts added to | as before | 1 or fewer | 1 | 1 |
| PK, O | Braces kept; added brace inside the line | every row | 0; 0 | | |
| M, 13, 11 | "Mentions:" parts; "a cloth"; invented words, parts, run-ons | every row | read | | |
| 14c | The drill copied (key, lock, bucket, well, gulp, soup; whole words) | every reply | 0 | 0 | 0 |

**The thresholds are mine.**

**What it decides** (each ends in taking stock with the user):
- **PA, V, Vm and Tx hold, and Vx and the takes hold:** the vessel is the part sources wanted. Then the guards; if they hold, stage 2.
- **Sources come back as places, or the pot stays a place:** the part isn't taken up; read "Mentions:" first.
- **Vessels reach takes or destinations:** the definition's cause isn't read; read which.

**My predictions:**
- **PA:** 3 or 4.
- **V:** 3 to 5.
- **Vm:** 1 or 2.
- **Tx:** 0 or 1 (T-34 isn't a vessel case).
- **Vx:** 0 or 1.

## Stage 1 results (2026-12-07)

Batches `triage-Pa7-1`, `triage-Pa7-2` (42 calls) and `triage-Pa7r-sweep` (24), in `calibration/oraclePieces/triage/batches/`. Malformed 0, errors 0, refused 0. The deploy took: `vessel` is never tallied as an invented part (T-41's `kind` is).

| # | Measure | Pa7 (base) | Pa7r | Pa6 | Holds? |
| --- | --- | --- | --- | --- | --- |
| PA | Sources added | **2 of 4** (T-10, T-25; **T-29, T-38 none**) | — | 2 | **No** |
| V | The added source a `vessel` | **2 of 5**: every one added is (T-10, T-25); T-29, T-38, T-39 none | — | 0 | **No** (by adding, not by part) |
| Vm | "from the teapot" a `vessel` | **2 of 2** (T-11, T-31, in "Mentions:" too) | — | 0 | **Yes** |
| Tx | A tool where every thing was given | **0** (T-31, T-34 clean) | 0 | 2 | **Yes** |
| Vx | A vessel on a take, pick-up or move | **1** (T-33, "toss the spoon into the mug from {added(vessel): something for holding the spoon}") | — | — | **No, by 1** |
| 6t / 6u | Added to a take / a pick-up | 1 (T-33) / 0 | — | 1 / 0 | Yes |
| PC | Destinations a `place` | 2 of 2 | — | 2 | Yes |
| H | A part added as a tool | 0 | 0 | 0 | Yes |
| D | Doubled part | 1 (T-39: "into {added(place): something for receiving the coffee} that is {class(place): empty}") | 0 | 0, r 0 | No, by 1 |
| 2 | "Something sharp" clean | 3 of 3 | 6 of 6 | 3, r 6 | Yes |
| T-39 | "something empty" kept | **2 of 3** (base split, r both clean) | | 1 of 3 | No, by 1 |
| 6b | Tools where needed | 4 of 4 | 8 of 8 | 4, r 8 | Yes |
| F | Rows off "something for" | 0 | 0 | 0 | Yes |
| 6d | Moves and puts added to | **0** | — | 1 | Yes |
| PK, O | Braces kept; inside the line | T-39 (above); 0 | 0; 0 | | |
| M | "Mentions:" parts | the teapot `vessel` (new, right); T-41 "the wick} of {named(kind): the candle"; T-35's cup `place`; T-19 hammer `tool` | | | read |
| 13, 11 | "a cloth" `class`; invented words | 0 of 6; T-15 base "that you are holding" | | | read |
| 14c | The drill copied (key, lock, bucket, well, gulp, soup, window) | 0 | 0 | 0 | Yes |

Beside the rubric: T-26 r ("smash the saucer") adds no tool in either reply (base does).

**The reading (mine, from the replies' form):**
- **The user's diagnosis holds for T-31:** with the teapot a `vessel`, the need for something to pour with is filled, and the extra tool is gone. T-34's went too, though it wasn't a vessel case.
- **The vessel is a part Micro uses, not a reason to add one.** Every added source is a vessel, but adding itself is no stronger: T-29 ("pour the coffee into the cup") and T-38 ("sip the drink") add nothing, as in Pa6; T-39 adds no source. The definition says what a vessel is; nothing in case B or the lead says a pour or a sip *needs* one.
- **The justification is containment again:** "something for holding the tea", "… the spoon". The definition leads with "a thing that holds the target"; Micro takes its first clause for the need. The user's standard (manipulated, not containing) is in the definition's cause, not where Micro reads.
- **T-33's toss** gains a vessel "for holding the spoon": the same containment reading, on a throw.

**What the rubric decides:** Vm and Tx hold (the part's purpose); PA and V fall on adding, Vx by T-33. Take stock with the user. Stage 2 not run.
