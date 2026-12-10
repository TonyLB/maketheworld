# Fm2e: match, labelled reasons in the named text (Slice 4)

**Status (2026-12-10):** run on the corpus ([results](#the-corpus-run-2026-12-10)). Built from Fm1 by [a script](#how-it-was-made). The named text's instruction and reply lines change; the ask and the class text are Fm1's.

## What changes from Fm1

**The idea (the user, 2026-12-10):** each reply line's reason starts with the rule that settles its verdict, such as "yes, match by name" or "maybe, partial match by kind". Each template then carries its condition, and the replies wear ruts into the reasoning through the shape of the output, not through instructions alone.

**The split (the user's corrections, my wording):** for a bare noun phrase, "called by this name" and "of this kind" are the same question. The two routes separate only where the phrase has describing words. So the labels fall into two parts:
- **Kind:** "match by name" (yes), "match by kind" (yes, a member: barley for "grain"), "loose match by kind" (maybe: chaff for "grain"; the user, correcting my "maybe by name"), and "not the kind" (no).
- **Description:** for things of the kind, "match by description" (yes), "partial match by description" (maybe: jar3, with its kind half, as [Fm2d](Fm2d.notes.md)), and "not the description" (no).
- **Left out:** a "maybe" by name for a likely typo ("rain" for "grain"; the user). No corpus row tests it, so it's booked on the plan with a typo row to propose.

**In the named text:**
- **The instruction:** its "yes"/"no"/"maybe" sentence about "could be calling by its name" is replaced by the seven labels. It keeps the opening sentence and the "yes, however many there are". This was the second wording of the cases, [finding 4](Fm2c.notes.md#why-maybe-moves-the-four-match-runs-read-together-2026-12-09).
- **Every reply line** carries a label. The jar's four lines each say "it is a jar", so the description labels always follow a kind claim.
- **The grain example:** gains [barley1], "yes, match by kind, barley is a grain" (mine). Without it, no example shows "match by kind", which is the template the steady "maybe"s lack ("[fork1] maybe, it is a piece of cutlery"). Chaff's line becomes "maybe, loose match by kind, chaff comes from grain, but is not grain itself" (mine).
- **The grain lesson** gains "A thing that is a kind of what the phrase names is "yes" too." (mine).

**Departures (mine, flagged):**
- **The ask is unchanged.** I had said the ask's verdict sentence would be reworded with the labels. But the ask is shared with class and added calls, and those texts have no labels, so the definitions went into the named instruction instead. The ask's general sentence ("yes" where the thing is what the phrase describes …) still stands above them.
- **The class text is unchanged.** Its "maybe"s (T-39's "empty", T-22's "something sharp") would need their own labels (quality, use). That's a later arm if this one helps.
- **The label words** "match by description", "partial match by description", "not the kind" and "not the description" are mine. "Match by name", "match by kind" and "partial match" are the user's.

## The run

As Fm2d's: Fm1c's corpus payloads with Fm2e's texts, about 81 calls. Then Fs2b2 on its replies, about 75 calls, joined with B17d and R6. Run beside Fm2d.

## Rubric (written before any run)

**First, what it should show, read against Fm1c and Fm2d:**
- **The steady "maybe"s become "match by kind" "yes":** [fork1], [knife1] and [spoon1] for "a piece of cutlery" (T-37); [candle1] and [lamp1] for "the light" (T-36); [coffee1] and [tea1] for "the drink" (T-38). The drink's containers are read by hand.
- **The saucer for "the cup"** (6 rows in Fm1c): fewer "maybe"s. Any that remain are read by label: "loose match by kind" claims the saucer is nearly a cup; "partial match by description" has no describing word to rest on.
- **Each line's label agrees with its verdict.** I'll count mismatches by hand (this is a diagnostic reading, not a parse the pipeline uses).

**Watch: the new "maybe" template spreading.** "Loose match by kind" on things the phrase plainly isn't, as T-8's hammer for "the table". Counted against Fm1c's "maybe"s on things outside the phrase's kind.

**Guards, no worse than Fm1c:**
- **Things that fit stay "yes":** both teas for "tea" (T-10, T-11, T-25, T-31), [cup1] for "the cup".
- **T-23, "the china cup":** [cup1], the tin cup, "no", by "not the description".
- **Things not in the scene:** none judged. **Match's refusals:** Fm1c had 1 (T-37). **Labels outside the seven:** read, not refused (the reader takes the verdict only).

**The join, against Fm1c with Fs2b2** (24 of 42, 32 of 40) and against Fm2d, with (b) and Gs3 beside them, never as the bar. If Fm2e beats Fm2d, the labels did more than jar3's kind slot alone. If they tie, the smaller change wins.

**Bounds I add (mine, read beside the items above, never as the bar):**
- **At least 2 of T-36, T-37 and T-38** with every expected member "yes".
- **Label and verdict disagree on at most 3 lines** across the run.
- **"Loose match by kind" on no thing of another plain kind** (a saucer, a hammer).

## The corpus run (2026-12-10)

Batches `triage-Fm2e-1..4` (match) and `triage-Fs2b2-Fm2e-1..4` (Fs2b2 on Fm2e's replies) had no errors and judged no thing outside the scene. They were joined with B17d and R6. Output is in the scratchpad's `F2me/`, and the line tally is `maybe/lines2.mjs`.

**Labels:** every named line carries one, and the verdict always agrees with the label. In use:

| Label | Lines |
|---|---|
| "not the kind" (no) | 339 |
| "match by name" (yes) | 59 |
| "loose match by kind" (maybe) | 19 |
| "match by description" (yes) | 3 |
| "match by kind" | 0 |
| "partial match by description" | 0 |
| "not the description" | 0 |

**The saucer for "the cup": gone.** There's no saucer "maybe" in any row (Fm1c 6, Fm2d 5), and T-8's spread didn't recur. T-1, T-4, T-5 and T-31 now ground to [cup1] alone.

**"Loose match by kind" became the one "maybe" bin:**
- **Members:** [fork1], [knife1] and [spoon1] for "a piece of cutlery", each "loose match by kind, it is a piece of cutlery". Tea and coffee for "the drink" ("it is a drink"). [lamp1] for "the light". The reason claims membership, but the label and verdict say "maybe". No member took "match by kind".
- **Holders:** the containers for "the drink" (T-38). For "the coffee" in T-39, the box, mug, jug, tray and teapot each have "could hold coffee, but it isn't coffee itself" (Fm1c 1). [candle1] for "the wick" (T-41), "this is not a candle".
- **Wrong for its own reason:** T-23's tin cup, "loose match by kind, it is a cup, but it is a red tin cup, not china". The reason is "not the description", but the label and verdict say "maybe".
- **Other:** T-29's mug for "the cup" ("similar to a cup"); T-35's table and cup for "under the cup".

**Guards:**
- Both teas "yes" ("match by name") in T-10, T-11, T-25 and T-31. [cup1] "yes" for "the cup". T-24's two cups "yes".
- T-23, "the china cup": the tin cup "maybe", not met (Fm2a, Fm2b, Fm2c and Fm2d the same).

**Refusals: 7 cells (Fm1c 2):**
- **At match:** T-36, T-37 and T-38, each a list of "maybe"s closed by "- [nothing else here]" in brackets, the slip Fm1c and Fm2d also had.
- **At suitability:**
  - T-39 and T-41 (no thing judged, as Fm2d);
  - T-10 ([saucer1] and [table1] judged, though match no longer lists them);
  - T-35 (the listed [cup1] not judged).

**Match grade:** 28 right, 11 wrong (Fm2d 24, 16). **Suitability (Fs2b2):** 26 right, 3 wrong, 7 malformed.

**The join, today's fold: grounding 29 of 42, route 28 of 40** (Fm1c with Fs2b2: 24 and 32; Fm2d 25 and 30). No wrong "Yes" or "No".
- Grounding gained T-1, T-4, T-5, T-24, T-28 and T-31, and lost T-23.
- Route gained T-4 and T-28, and lost T-10, T-23, T-35, T-36, T-38 and T-39. Five of those six are refusals; T-23 is the only judgment loss.

**Under (b): 30 and 29** (31 and 34). The fold's gain is mostly the saucer's, and the labels already took it.

**Against my bounds:**
- At least 2 of T-36, T-37 and T-38 with every member "yes": 0, not met.
- Label and verdict disagree on at most 3 lines: 0 by the tally. By hand, T-23's label disagrees with its own reason.
- "Loose match by kind" on no thing of another plain kind: not met (the holders in T-38, T-39 and T-41, and T-35's table).

**My reading:**
- **Labels fix what they made Micro decide.** Settling the kind first turned the saucer into "not the kind", which no wording of the ask had done in five arms.
- **But only one "maybe" label got used.** "Loose match by kind" absorbed members, holders and a description miss alike, so the bin moved; it didn't close. The other two "maybe"/"yes" labels that would have caught these (match by kind, not the description) were never chosen.
- **The steady "maybe"s didn't move under any arm.** The fork is "a piece of cutlery" and still "maybe", now with a label that says so. A cause the labels don't touch (mine, untested): the named instruction opens "The phrase calls a thing by its name". "A piece of cutlery", "the drink" and "the light" aren't names for a fork, a coffee or a lamp, so those things aren't "called by name".
- **The route loss is mostly refusals, not judgments.** Three are the bracketed "nothing else here", a format slip that refuses the whole call, and two are suitability replies where match's shorter lists left things suitability judged anyway. A rerun of the refused rows would separate chance from cause.

## The refused rows rerun (2026-12-10)

The seven refused cells were rerun once, and the join counts the reruns over the originals:
- `triage-Fm2e-rx`: match on T-36, T-37 and T-38.
- `triage-Fs2b2-Fm2e-rx`: suitability on all seven, using the rerun's match replies and the saved ones.

**Cleared:** T-10, T-38 and T-39.
- T-38's match reply came back well-formed. Tea and coffee were still "loose match by kind" "maybe", but the holders were now "no, not the kind" (in the first run they were "maybe").
- T-10's and T-39's suitability replies were well-formed this time.

**Refused again:**
- **T-36 and T-37 at match:** the same bracketed "- [nothing else here]" after an all-"maybe" list. T-37 also did this in Fm1c and Fm2d.
- **T-35 at suitability:** the listed [cup1] wasn't judged, the same problem as before.
- **T-41 at suitability:** bold fields and an invented "sharpknife", as in Fm1c, Fm2d and Fs2b2's own run.

**The join with the reruns: grounding 30 of 42, route 31 of 40** (first run 29 and 28; Fm1c 24 and 32). Under (b), 31 and 32. No wrong "Yes" or "No".
- **Route against Fm1c:** gained T-4 and T-28, lost T-23 (the tin cup, a judgment), and lost T-35 and T-36 (refusals).
- **Refused cells: 4** (Fm1c 2: T-37 and T-41).

**My reading:**
- **The rerun clears chance and leaves two recurring slips.** The bracketed "nothing else here" closes an all-"maybe" list, so it rides on the steady "maybe"s. T-35's suitability miss is the same mismatch both times.
- **Of Fm2e's route losses against Fm1c, one is a judgment (T-23) and two are refusals.**
- **Grounding at 30 equals Gs3's 30,** without the fold.

## How it was made

`scratchpad/S5/makeFm2de.mjs`: Fm1's ask copied. In Fm1's texts, the named instruction and the grain lesson are each checked against Fm1's exact text and then replaced; the replies are rewritten; and [barley1] is added after [grain2]. The class text is untouched. The drafts test reads every example (`taughtDrafts.test.ts`), including the corpus-word check, and each passes ("cask" and "barley" appear nowhere in calibration). A T-25 render is in the scratchpad, at `S5/Fm2e-T-25.txt`.
