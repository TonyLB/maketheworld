# Fm3g: a text of its own for `added` braces

Fm3e's ask, named text and class text, with one change: `added` braces get a text of their own instead of being shown the `class` text (the user, 2026-12-10). Built by `scratchpad/S5/makeFm3g.mjs`.

## Why

Pa7's ask writes every added brace as "something for" plus what the act needs the thing to do ([Pa7.ask.txt](Pa7.ask.txt), the "In full:" paragraph). The corpus bears this out: all ten added phrases are uses, and all four class phrases ("something sharp", "something empty", "empty") are qualities. The class text has to cover qualities, uses and kinds, so on an added brace Micro must work out which family it faces, and it mixed them. On added braces across Fm3e's three runs:

- **The tea slip:** 22 `[tea1] not the kind, it is tea, not something for holding the tea.` lines (T-10, T-11, T-25), half of them with no verdict, and so unread.
- **Other off-list labels:** "lacks the use" 7 (T-21), "lacks the quality" 4 (T-26), "related" 1.
- **"use depends" on ordinary things,** 44 lines, its "if" made up:
  - "a saucer could hold the tea if it is large enough" (T-10, T-11, T-25, in each run);
  - "a cup could hold a spoon if it is large enough" (T-33);
  - "a round-headed wooden mallet could potentially cut rope if it were sharp enough" (T-42, 3 of 3);
  - "a fork could stir coffee if used unconventionally" (T-28).

## The change

**Code (needs a deploy):** `braceTexts.tags` takes an optional `added` text ([groundingOnParse.ts](../../../../../../../lambda/ephemera/calibration/oraclePieces/triage/groundingOnParse.ts), `TagTexts` and `tagText`). Where it's given, an added brace's call is shown it; otherwise the call takes the `class` text, as before. The sentence and the default labels still show `added` as `class`, so only the text changes. This departs from TP-4's "`added` is shown as `class`" (the user, 2026-12-06) for the text alone; the user agreed to it on 2026-12-10.

**The `added` text:**
- The instruction states the phrase's form: "something for" what the act needs a thing to do.
- **The templates are Fm3e's use block,** with each condition about "an ordinary thing of its kind". Kept from Fm3e: the three names, the verdicts, and the shape of each reason.
- **Mine:**
  - "Each thing is judged as it is now, in the form the scene gives it";
  - "the scene shows nothing that stops this one" in "fit", and "the scene shows something that stops this one" in "unfit";
  - "use depends" bounded to "ordinary things of its kind differ, some able to do it and some not", with the "if" naming how they differ.
- **No quality, kind or description templates,** so there is nothing on the list for Micro to borrow.
- **No "named in the phrase" template** (the user, 2026-12-10: it has no bearing on membership). Instead, the first example judges the door "unfit for the use" against "something for propping the door".

**The examples (mine):**
1. **"something for propping the door"**, led by two "yes" lines: a wedge (the usual use) and a boot (unusual, by its weight), neither ranked. Then a feather "no" and the door itself "no".
2. **"something for reaching the shelf",** led by a "no":
   - a ladder with rotted rungs, "unfit", since the scene stops this one;
   - a sturdy chair, "yes";
   - a stool, "use depends", since ordinary stools differ in height.
3. **"something for digging the flower bed":** a held mitten "no", then "- nothing else here."

**Corpus words:** the drafts test checks every example against the corpus's commands and the fixtures' names and glosses, and passes. It caught "oak", "wooden", "tin" and "pewter" from fixture glosses, which I swapped out. I also swapped "saw" by hand: a corpus look-for has the claw hammer sawing at the rope (T-27).

A render of T-25's calls is at `/private/tmp/claude-501/s/442846766523/scratchpad/S5/Fm3g-T-25.txt`: the named call is unchanged, and both added calls show the new text.

## The rubric

Written before any run.

**The run:**
- Fm3g on Pa7's saved replies, all 42 rows, the same four batches as Fm3e.
- Suitability is Fs2b2, replayed.
- The join reads named lines through the bare-Kind and end-marker converter (`convertFm3eBN.mjs`), as Fm3e r3 did. Added and class lines are in the single-verdict form, which the strict reader reads.
- One exploratory run first; repeats only on your go.

**The bar:** the whole system against Fm3e's three runs.
- Grounding: 29, 30 and 28 of 42.
- Route: 30, 31 and 30 of 40.

No added-brace cell may be worse than it was in all three of Fm3e's runs, unless the change is named and explained. Those cells are T-7, T-10, T-11, T-21, T-25, T-26, T-27, T-28, T-33, T-39 and T-42. Attribution beside a miss names the brace and its lines.

Also required: no unread added line, and no added line outside the three templates.

**Look-fors, from the corpus:**
- **T-10, T-11, T-25:** the teas get "no, unfit for the use" with a reason, and the saucer has no "if it is large enough" hedge. In T-11 and T-25 the saucer is optional as a destination (TEA_DESTINATIONS), so "no" and "yes" are both fine there. In T-10's vessel brace it isn't among TEA_SOURCES.
- **T-42:** the mallet is "no, unfit for the use", the corpus's NO, with no "if it were sharp".
- **T-27:** the claw hammer gets "maybe" or "no" (MAYBE_NO).
- **T-26:** the hammer is "yes". The saucer is "no, unfit for the use", not "lacks the quality".
- **T-21:** the hammer is "no" (NO). The candle is "unfit", since it cannot light itself, not "lacks the use".
- **T-28:** the spoon is "yes". The fork and knife are graded MAYBE. Watch for a "yes": that joins them, which the route (Yes) can't afford. Watch for a "maybe" whose "if" is no ordinary difference.
- **T-33:** the mug for "holding the spoon": whether ordinary cups and mugs now go "yes" where Fm3e hedged. The route is Defer either way; the effect on the join is read, not graded here.
- **T-39 ("receiving the coffee"):** what the cup, which holds tea, takes now that things are judged "as it is now". "unfit, it holds tea" agrees with the corpus, where the cup isn't empty.

**Form:** every "use depends" line's "if" is read by hand, against "how ordinary things of its kind differ".

**Bounds I added, read beside the look-fors and never as the bar:**
- at most 8 "use depends" lines on added braces in the run (Fm3e had 44 over three runs, about 15 a run);
- no "use depends" whose "if" is a size ordinary things of that kind don't come in, such as "a saucer … if it is large enough".

**A standing check (mine):** each added phrase in the parse replies starts "something for". All ten saved replies do, so this run can't fail it. It matters for any new parse reply this text is shown.

**Untested:** a use phrase the player typed (tagged `class`) stays on the class text, so this arm doesn't reach it. That's the class arm's job.

## The corpus run (2026-12-10)

One run, all 42 rows: 81 match calls and 73 suitability calls, with no errors. The batches are `triage-Fm3g-1..4` and `triage-Fs2b2-Fm3g-1..4` in `calibration/oraclePieces/triage/batches/`. Named lines were read through the bare-Kind and end-marker converter (`-converted-bn-results.json`).

| Run | Grounding / 42 | Route / 40 | Refused |
|---|---|---|---|
| Fm3e r1 | 29 | 30 | 5 |
| Fm3e r2 | 30 | 31 | 4 |
| Fm3e r3 | 28 | 30 | 4 |
| **Fm3g** | **29** | **33** | **2** |

**The bar holds.** No added-brace cell is worse than in any of Fm3e's runs.
- **Gained:** T-10 and T-11 route right (refused in r1 and r2), and T-25 route right (refused in r1 and r3).
- **T-22 (class)** moves between runs, as it did across Fm3e's.
- **The two refusals,** T-35 (the cup listed and not judged) and T-41 (class: no thing judged), aren't added cells. Both were refused the same way in all three Fm3e runs.
- **The wrong routes:**
  - T-1, T-3 and T-20 are branch or reach misses;
  - T-28 is ambiguous: the fork's "maybe" kept by suitability, as in every Fm3e run;
  - T-40 is class.

**Form: required, and met.**
- All 94 added lines were read, each on one of the three templates: 73 "unfit", 15 "fit", 6 "use depends".
- The tea slip is gone. Every tea line is "no, unfit for the use, tea could not hold tea".
- There are no off-list labels (Fm3e had 34 over three runs).
- Four replies end with a bare "nothing else here." (no "- "), which the end-marker rule reads.

**Look-fors:**
- **Met:**
  - the teas;
  - T-21: the hammer "no", and the candle "could not light itself";
  - T-26: the hammer "yes", and the saucer "unfit";
  - T-10's saucer "no";
  - T-33's cup and mug now "yes", where Fm3e hedged on size.
- **Missed:**
  - **T-42's mallet** is still "maybe", now "if it is swung with force". That's no ordinary difference between mallets. The grade (NO) holds only because suitability rules it out.
  - **T-28's knife** is "no, a knife could not stir coffee". The corpus grades it MAYBE. Grounding misses on the fork either way.
  - **T-11 and T-25's teapot** is "no" as a destination, "a teapot is for brewing tea, not receiving it". That's its usual use deciding, against "whether or not that is its usual use". The corpus has the teapot in TEA_DESTINATIONS.
  - **T-39's jug and teapot** get usual-use "no"s: "too large for a single serving", "meant for brewing". The cup, which holds tea, is "yes, it could hold the coffee", so "as it is now" wasn't applied. Route holds through the class "empty" brace.
- **T-27's hammer is "yes, it could cut the rope".** The corpus grade, MAYBE_NO, allows "maybe" or "no". Grounding and route still hold through the joined reference.

**Bounds (mine):**
- 6 "use depends" lines, within 8.
- The size hedge isn't gone: "a saucer could hold tea if it is wide enough" (T-25) and "if it is large enough" (T-33).
- 4 of the 6 "if"s are no ordinary difference: the mallet's force, the fork's "handle and not too big", the tray's compartment, and the saucer's size. The cup "if it is a heavy one" (T-26) is the one fair one.

**A cost to name:** each reply now judges nearly every thing in the scene. T-28 has 14 things and T-33 has 15, nearly all "no, unfit". Fm3e r2 did the same on T-28. Nothing reads them, but they're calls' worth of tokens.

**Reading:** the arm does what it was built to do. The vocabulary slip is gone, and with it the refusals it cost (route 33 against 30, 31 and 30). What's left is in the judgments, not the form: usual-use "no"s on vessels, and "if"s that aren't ordinary differences. Both are in the "use depends" and "unfit" conditions, for a later arm.

## The repeats (2026-12-10)

Two more runs, made the same way. The batches are `triage-Fm3g-r2-…`, `triage-Fm3g-r3-…`, `triage-Fs2b2-Fm3g-r2-…` and `triage-Fs2b2-Fm3g-r3-…`.

| Run | Grounding / 42 | Route / 40 | Refused |
|---|---|---|---|
| Fm3g r1 | 29 | 33 | 2 |
| Fm3g r2 | 31 | 33 | 2 |
| Fm3g r3 | 28 | 32 | 2 |
| Fm3e r1–r3 | 29, 30, 28 | 30, 31, 30 | 5, 4, 4 |

**The route gain holds across all three runs.** T-10, T-11 and T-25 route right in all three; in Fm3e, two of the three runs refused them.

**One added cell is worse than in all three of Fm3e's runs: T-42 in r3.** It still routes right, but loses its grounding (Fm3e had it right in all three runs).
- The match line is the same in all three Fm3g runs and was the same in all three Fm3e runs: the mallet "maybe … if it is swung with force".
- In r1 and r2, suitability ruled the mallet out. In r3 it softened ("might be able to cut a rope under extraordinary circumstances") and kept it, so the grounding joined the mallet with the improvised blade.
- So the cause is the booked judgment miss (a "use depends" with no ordinary difference), exposed by suitability's run-to-run variation. The added text didn't change it.

**T-33 grounds right in r2 alone. T-22 (class) moves, as it did across Fm3e's runs.**

**Form holds in every run:**
- no unread added line;
- no off-list label;
- the tea slip gone;
- tallies of 73 "unfit", 14 or 15 "fit", and 6 to 8 "use depends".

**My bound of 8 "use depends" lines** is met in every run, at its edge in r2 and r3. The "if"s stay mostly non-ordinary:
- the saucer "if it is filled" or "if it is under the cup";
- the teapot "if it is empty", in a scene where it holds tea;
- the fork "if it is used carefully";
- the cup "if it is small enough".

These, and the usual-use "no"s, are the booked judgment arm's.
