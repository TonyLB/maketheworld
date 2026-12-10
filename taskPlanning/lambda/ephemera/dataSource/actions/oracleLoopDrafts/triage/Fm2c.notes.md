# Fm2c: match, the holds sentence cut to its first clause (Slice 4)

**Status (2026-12-09):** run on the corpus ([results](#the-corpus-run-2026-12-09)). Built from Fm1 by [a script](#how-it-was-made); one sentence of the ask shortened is the one change.

## What changes from Fm1

**In the ask (the user, 2026-12-09):**
- Fm1: "A phrase describes each thing it fits, wherever that thing is and whatever it holds or is held by."
- Fm2c: "A phrase describes each thing it fits."

**Why:**
- **The qualifiers go (the user):** the sentence also parses as "describes … whatever it holds or is held by", which teaches the saucer "maybe" for "the cup". And match's scene no longer shows what holds what, so words about holding raise the topic where nothing else in the call does.
- **The first clause stays:** it's the clause the user meant to keep. [Fm2b](Fm2b.notes.md), which deleted the whole sentence through my misreading of the request, suggests it does work. Without it, things that fit turned "maybe" (both teas for "tea", both cups for "the cup"), and the run fell to 23 and 28.

**Unchanged:** the rest of the ask and all of Fm1's texts. An arm from Fm1, the common base, beside Fm2a and Fm2b.

**Still watched (mine):** each thing's scene line, "In everything the scene doesn't say, [saucer1] is as an ordinary saucer is". Fm2b's saucer held in 5 of 6 rows without the qualifiers, so if it holds here too, that line and the named instruction's "might be calling by its name, or might not, is maybe" are the next to read.

## The run

As Fm2a's and Fm2b's: Fm1c's corpus payloads (all 42 rows) with Fm2c's ask swapped in, about 81 calls in 4 batches; then Fs2b2 on Fm2c's replies by `replay-upstream`, about 75 calls in 4 batches; joined with B17d and R6. About 156 calls, 30 s between batches. No code change, so no deploy.

**If a match reply names a thing not in the scene** (Fm2b's [spoon2]), its suitability batch is refused whole (Booked on the plan). That batch is rerun without the row, and the row counted as refused, as Fm2b's was.

## Rubric (written before any run)

**First, the two things it should show, read against Fm1c and Fm2b:**
- **Things that fit stay "yes":** both teas for "tea" (T-10, T-11, T-25, T-31), both cups for "the cup" (T-24), [cup1] for "the cup" where it sits on the saucer. Fm1c had them "yes" (T-24's cups aside); Fm2b turned them "maybe".
- **The holder "maybe"s:** [saucer1] for "the cup" (T-1, T-4, T-5, T-10, T-31, T-35; Fm1c 6, Fm2b 5 plus T-17), the holders for "the coffee" (Fm1c the box, Fm2b the mug: T-28, T-29, T-39), the containers for "the drink" (T-38, 5). Each read by hand, with its reason.

**Guards, no worse than Fm1c:**
- **Phrases that fit several things:** T-24, T-36, T-37, each thing at least "maybe".
- **Things not in the scene:** none judged (Fm2b's [spoon2]).
- **Match's refusals:** Fm1c 1 (T-37), Fm2b 3.
- **T-23, "the china cup":** [cup1], the tin cup, "no" (Fm1c right; Fm2a and Fm2b "maybe").

**The join, against Fm1c with Fs2b2** (today's fold: 24 of 42, 32 of 40), with (b) beside it (31 and 34) as the pipeline's distance to Gs3 (30 and 36), never as the bar. A single row's move is read by its reason (Fm2a's T-40 moved with its text unchanged).

**Bounds I add (mine, read beside the items above, never as the bar):**
- **No thing that fits turned "maybe"** against Fm1c (the teas, [cup1] on the saucer).
- **The saucer "maybe" in at most 3 of the 6 rows.** Looser than Fm2b's bound of 1, since Fm2b showed the qualifiers aren't its main cause.

## The corpus run (2026-12-09)

Batches `triage-Fm2c-1..4` (match, 81 calls) and `triage-Fs2b2-Fm2c-1..4` (Fs2b2 on Fm2c's replies, 75 calls): no errors, no thing outside the scene. Joined with B17d and R6. Output and scripts are in the scratchpad's `F2mc/`.

**"Maybe" lines:** 49 (Fm1c 44, Fm2b 43): named 38 (Fm1c 26, Fm2b 32), class 8, added 3.

**Things that fit stayed "yes":** both teas for "tea" in T-10, T-11, T-25 and T-31, as in Fm1c (Fm2b "maybe"). [cup1] for "the cup" "yes" throughout. T-24's two cups "maybe", as in Fm1c and Fm2b.

**The holder "maybe"s grew:**
- **[saucer1] for "the cup":** T-1, T-4, T-5, T-8, T-10, T-17, T-31, T-35, 8 rows (Fm1c 6). Reasons such as "the scene does not specify what the saucer is with".
- **New holders for other phrases:** [table1], [saucer1] and [cup1] for "the candle" (T-18, "the cup isn't described as holding a candle"); [saucer1] for "the table" (T-19, T-20, "a table setting"); [table1] for "a cloth" (T-14).
- **"The coffee":** the box back in T-39 only. **"The drink":** the containers as in Fm1c.

**New: "maybe" for things the phrase plainly isn't.** T-8, "the table": [saucer1], [cup1], [candle1] and [hammer1], each "maybe, the scene doesn't specify if it's a table or not". T-23's tin cup again "maybe" for "china" (Fm2a, Fm2b too).

**Refusals at match:** T-37 only, as Fm1c.

**Suitability (Fs2b2):** 36 right, 3 wrong (T-20, T-34, T-39's teapot).

**The join, today's fold: grounding 18 of 42, route 30 of 40** (Fm1c with Fs2b2: 24, 32; Fm2b 23, 28). No wrong "Yes" or "No".
- **Grounding gained:** T-28. **Lost:** T-8, T-14, T-17, T-18, T-19, T-20, T-23, all to the new "maybe"s.
- **Route gained:** T-20, T-28. **Lost:** T-17, T-18, T-19, T-23.

**Under (b): 28 and 34** (31 and 34): T-10, T-14 and T-35 lost on grounding; route the same.

**Against my bounds:** no thing that fits turned "maybe": met. The saucer in at most 3 of the 6 rows: 8 rows, not met.

**My reading:**
- **The clause does what Fm2b suggested:** with it, things that fit stay "yes".
- **But without the qualifiers, "maybe" spreads further, not less.** The guesses reached things that hold nothing the phrase names (the candle's holders) and things the phrase plainly isn't (T-8's hammer as maybe "the table"), with the reason "the scene doesn't specify".
- **So the qualifiers weren't the guesses' cause, and their removal let them spread.** Whatever the second parse taught, the long sentence was also holding the call to the thing itself. Both arms on this sentence (Fm2b, Fm2c) kept Fm1's saucer or grew it, as Fm2a's jar lesson did beside it.
- **The common reason is now "the scene doesn't specify",** which reads as the ask's own "maybe" ("where it might be but might not") meeting "in everything the scene leaves unsaid, each is as an ordinary thing of its kind is": anything unsaid becomes a "might". That's a reading, untested.

## Why "maybe" moves: the four match runs read together (2026-12-09)

**The question (the user's hypothesis, 2026-12-09):** the instructions are broken down by cases, each with its own "yes", "no" and "maybe", in a way that gives Micro nowhere to start with confidence, so "maybe" is what it falls back to where no case clearly and uniquely covers a thing.

**The data:** Fm1c, Fm2a, Fm2b and Fm2c, four runs of match on the same 42 rows and the same parse replies, each changing one sentence of Fm1. Every judged line on a named brace, tallied by verdict and by the shape of its reason. Scripts and the per-judgment table are in the scratchpad's `maybe/` (`lines.mjs`, `flips.mjs`, `lines.json`).

**1. Every change is into or out of "maybe".** Of the 372 named judgments (row, brace, thing) made in all four runs, 337 never change. All 35 that do change move into or out of "maybe"; none moves between "yes" and "no".

**2. "Yes" and "no" each have a template; "maybe" has none.** Per run, named "yes" lines are "it is the …" (54 to 62), and named "no" lines are "it is a …, not a …" (296 to 334, of 312 to 362). Named "maybe" lines most often give "the scene doesn't specify …" or the like (14 to 27 per run).

**3. The steadiest "maybe"s are phrases that describe a thing without calling it by its name.** 14 judgments are "maybe" in all four runs. Most are:
- "a piece of cutlery" (T-37): "[fork1] maybe, it is a piece of cutlery", for each of the three. The reason states the fit; the verdict is still "maybe".
- "the light" (T-36): "[lamp1] maybe, the lamp could be a source of light", and the candle.
- "the drink" (T-38): [tea1] and [coffee1] (and [jug1]).
- "the wick" (T-41): [candle1].
- The corpus expects "yes" for the cutlery, the lamp and candle, and the drinks.

**4. The cases are worded two ways.** The ask: "yes" where the thing is what the phrase describes, "maybe" where it might be but might not, "no" where it is not. The `named` text: "yes" where the phrase "could be calling [it] by its name", "maybe" where it "might be calling [it] by its name, or might not", "no" where it "could not". A category, a function or a part ("cutlery", "the light", "the wick") isn't covered by "calling by its name".

**5. Lines in one call copy each other.** Fm2c's T-8 ("the table"): after "[table1] yes", every line copies the second's reason word for word, "[hammer1] maybe, the scene doesn't specify if it's a table or not" among them; Fm1c gave each "it is a …, not a table". T-18 ("the candle") likewise, "isn't described as holding a candle". So the count of "maybe" lines (named: 26, 33, 32, 38) moves by whole calls.

**6. The saucer is the exception.** [saucer1] for "the cup" is "maybe" in all four runs (T-1, T-4, T-5, T-10, T-35), though "it is a saucer, not a cup" fits it as well as any "no". Its reasons are about what the scene doesn't say is on it ("the scene does not specify what is on the saucer").

## How it was made

`scratchpad/S5/makeFm2c.mjs`: Fm1's ask with the sentence matched exactly once and replaced by its first clause; Fm1's texts copied unchanged. The drafts test reads every example (`taughtDrafts.test.ts`), and each passes. A T-25 render is in the scratchpad, at `S5/Fm2c-T-25.txt`.
