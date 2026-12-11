# Fm3d: the description step's "n/a" (Slice 4)

**Status (2026-12-10):** run on the corpus: grounding 27 of 42, route 29 of 40, 7 cells refused (4 of them the class slip). [The corpus run](#the-corpus-run-2026-12-10) has the details. Built by [a script](#how-it-was-made).

## The idea (the user, 2026-12-10)

In Fm3c the description field restated the kind. Every "Kind: no" line had "Description: no", even where the phrase was a name alone, and that cost T-36 (the lamp) and T-34. The aim is to fix that error and see whether the two-field form earns a refactor of the reader. After that, the class prompt gets its own rebuild with structured sub-verdicts (the user).

The cause, as I read it: template 6's condition was "the phrase names the thing and says nothing more of it". For "the coffee", the phrase doesn't name the cup, so 6 failed for every thing of another kind, and Micro fell through to "not the description".

## What changes from Fm3c

One template, in the named text only:
- **6. "n/a":** "the phrase is a name alone, with no words that describe it. The field is "Description: n/a." alone, with no verdict and no reason."
  - The label and the field's form are the user's: "n/a" names that the step doesn't apply, where "no describing words" read as a finding about the thing.
  - The condition is mine. It's about the phrase alone, and says "words that describe" rather than "description", since each thing's gloss is also its description.
- **The line form** in the named instruction adds the "n/a" form: "or, where the phrase is a name alone, "- [handle] Kind: verdict, template, reason. Description: n/a."".
- **The examples:** the seven grain and crowbar lines end "Description: n/a.", and the grain lesson says why. [hat1] keeps "not the description", since "the blue jar" has describing words.

The ask, the class text and the drafts-test opt-out (`"lineForm": "fields"`) are Fm3c's. The class text's 3 refusals in Fm3c (T-10, T-11, T-25) are expected to recur. They're graded apart, since the class prompt is rebuilt next.

**A step into the drop-the-verdict follow-up, for this one template only:** "n/a" has no verdict. The converter reads it as the table's "fits" column (the user, 2026-12-10).

## The converter

`scratchpad/S5/convertFm3d.mjs` is Fm3c's converter, with "n/a" added to the description set as "fits", read with no verdict. I smoke-tested it on Fm3c's saved replies with "Description: yes, no describing words." recast as "Description: n/a.". It read all 49 such lines, with no lines unread, and the fake files were deleted.

## Rubric (written before any run)

All of it is mine.

**What it should show:**
- **"Description: n/a." on every line of a name-only phrase,** whatever the thing's kind. The count of "Kind: no" lines with a description "no" in name-only phrases (Fm3c: all 389) should fall to near none.
- **T-36:** [lamp1] "Description: n/a.", so the line is the kind's alone.
- **Fm3c's gains held:** 0 swaps, 0 fields that disagree with their template, T-37's and T-38's members "Kind: yes", T-23 right.

**Watch:**
- **"n/a" in phrases with describing words:**
  - on things of another kind it's harmless, by the table;
  - on things of the phrase's kind it would skip the description, which is a loss (T-23's tin cup).
  - Each one is listed.
- **T-34, "the teapot's lid":** a part phrase, not a describing word, so this fix doesn't cover it. Read by hand.
- **"n/a" written with a verdict or a reason,** or a verdict alone: read by the converter, and counted.

**Guards:** as for Fm3c, with T-10, T-11 and T-25 graded apart (the class text).

**The join:** today's fold and (b), on the converted replies, against Fm3 (30 of 42, 34 of 40) and Fm3c (29, 30), with Gs3 (30, 36) beside them, never as the bar. Also given without T-10, T-11 and T-25, the named-form read for the reader decision.

**Bounds I add (mine, read beside the items above, never as the bar):**
- At most 5 "Kind: no" lines in name-only phrases with a description "no".
- T-36's lamp not "no".
- Fields disagreeing with their own templates: at most 3.

## The corpus run (2026-12-10)

Batches (as Fm3c's):
- `triage-Fm3d-1..4`;
- `triage-Fm3d-N-converted-results`;
- `triage-Fs2b2-Fm3d-1..4`.

There were no errors. The converter's report is `F3md/convert.txt`, and the named-form read is `S5/namedRead.mjs`.

**The join, today's fold and (b) alike: grounding 27 of 42, route 29 of 40** (Fm3 30 and 34; Fm3c 29 and 30). No "Yes" or "No" is wrong.
- **Refused: 7.**
  - **T-10, T-25, T-28 and T-42 at match, all class calls:** "not the kind" or "not the use" lines with no verdict ("- [rope1] not the kind, it is a rope, not something for cutting"), Fm3c's class-scaffolding slip, now on four cells.
  - **T-26 at suitability:** no thing judged.
  - **T-35 and T-41,** as in every arm.

**The named-form read (without T-10, T-11, T-25, T-28 and T-42, the cells the class slip hit in either arm):**

| Arm | Grounding / 37 | Route / 35 |
|---|---|---|
| Fm3 | 29 | 29 |
| Fm3b | 29 | 28 |
| Fm3c | 27 | 28 |
| Fm3d | 27 | 28 |

Fm3d's route misses there:
- T-1, T-3 and T-40 (needless "Defer"), as in every Fm3 arm;
- T-35 and T-41, as in every arm;
- T-26, a suitability refusal.

Its grounding misses against Fm3 are T-22 (the table as "something sharp", a class call) and T-34 (the teapot's lid, named).

**The fields (the converter):**
- **The fix mostly took.** "Kind: no" lines with a description "no" fell from 389 to 53. 331 now take "Description: n/a.". The rest are spread over T-3, T-4, T-10, T-26, T-30, T-31, T-32, T-34 and T-35, 4 to 9 per cell, with 5 of them under no template (T-35's "Description: no, it is not a saucer").
- **0 swaps, 0 fields that disagree with their template, and nothing overruled.**
- **T-23 right, and now as designed:** "[cup1] Kind: yes, match by name, it is a cup. Description: no, not the description, it is a red tin cup, not china." and "[cup2] … Description: yes, match by description, it is a china cup."
- **T-37:** the cutlery is "Kind: yes, match by kind … Description: n/a.", as designed.
- **The hedges moved into the description field,** now consistent with their templates, so the table can't overrule them:
  - T-36: "[lamp1] Kind: yes, match by name, it is a lamp. Description: maybe, partial match by description, it emits light." The route is right ("improvised | lamp1").
  - T-38: "[tea1] Kind: yes, match by name, it is a drink. Description: maybe, partial match by description, it is tea." The same goes for coffee. The route is right.
  - T-34: the teapot is "partial match by description, its lid isn't given". Grounding is lost.
- In each of these, the phrase is a name alone ("the light", "the drink") or a part phrase, yet Micro found a describing word in it.

**Against the rubric:**
- At most 5 "Kind: no" lines in name-only phrases with a description "no" (bound): not met (53, from 389).
- T-36's lamp not "no" (bound): met ("maybe").
- Fields disagreeing with their templates at most 3 (bound): met (0).
- Fm3c's gains held: met.
- "n/a" on things of the phrase's kind where the phrase has describing words: none.
- Guards: refusals 7, over Fm3's 2. Four are the class slip, graded apart.

**My reading:**
- **The two-field form now works as designed on the named text.** The kind and description templates stay in their fields, and T-23 reads exactly as the design meant. Micro never writes a field verdict against its own template.
- **On the named-form read it ties Fm3 on route (28 against 29, the difference T-26's suitability refusal) and trails on grounding (27 against 29: T-34 named, T-22 class).** That's not yet a win that earns the reader refactor on numbers alone.
- **Micro's doubt about membership has a template to go to now, and it's the wrong one.** "The drink" for tea and "the light" for the lamp are kind questions ("match by kind": is tea a drink?), but Micro takes "match by name" and puts the doubt in "partial match by description". Fm3's single step put those members under "match by kind", "yes". Here, "match by kind" was taken only by the cutlery (3).
- **The class slip is growing (Fm3c 3 cells, Fm3d 4),** and it's the largest single cost in both totals. That supports rebuilding the class prompt with its own structure, whatever the reader decision.

## The named braces alone (2026-12-10)

The user asked whether the totals are a valid test of a fix to `named`. They aren't, quite. Every cell mixes named and class braces, then runs through suitability and the join. So class calls (T-22's table) and suitability refusals (T-26) move the totals, and the "named-form read" above only takes out the cells hit by the class slip.

The direct test is to diff each named brace's "yes" and "maybe" sets against Fm3's, the named high-water mark. For Fm3c and Fm3d, the sets are the converted replies with the table's verdicts. Each brace that differs is then read against the corpus's grounding. The script is `scratchpad/S5/namedDiff.mjs`, and it makes no calls. There are 65 named braces.

| Arm | Braces differing from Fm3 | Better | Worse | Neither |
|---|---|---|---|---|
| Fm2e | 6 | 0 | 5 (T-23, T-29, T-37, T-38, T-39: a "maybe" spread) | 1 (T-35: [cup1] among its "maybe"s, with [table1]) |
| Fm3b | 2 | 0 | 1 (T-38 "maybe") | 1 (T-35) |
| Fm3c | 4 | 1 (T-41) | 2 (T-34, T-36) | 1 (T-35) |
| Fm3d | 5 | 1 (T-41) | 3 (T-34, T-38, T-39) | 1 (T-35) |

Fm3d's five, read against the corpus:
- **T-34, "the teapot's lid"** (the corpus has [teapot1]): Fm3 "yes", Fm3d "maybe". Worse.
- **T-38, "the drink"** ([coffee1 | tea1]): Fm3 "yes" for both, Fm3d "maybe" for both. Worse.
- **T-39, "the coffee"** ([coffee1]): Fm3d adds "[mug1] Kind: yes, match by name, it is a mug". Worse.
- **T-41, "the wick"** (the wick improvised, or with the candle): Fm3 "maybe" [candle1], which mixed the reference; Fm3d none, so the wick is improvised. Better, or at least no worse.
- **T-35, "under the cup"** ([cup1]): Fm3 "maybe" [saucer1], Fm3d none. Both wrong.

**My reading:** on named braces alone, Fm3 is still the high-water mark, and Fm3d is slightly behind it (1 better, 3 worse, 60 the same). So the totals' verdict holds, but the reason is local to `named`: membership doubt moved into "partial match by description" (T-34, T-38), plus one slip (T-39). The class losses are a separate cost on top. Fm3d's structural gains, such as T-23 under the right templates and no swaps, don't show in verdict sets, since Fm3's verdicts were already right there.

## How it was made

`scratchpad/S5/makeFm3d.mjs` reads Fm3c's ask and texts. It replaces template 6 and the named line form, recasts the seven example lines and the grain lesson, and checks that none of the old label is left and that the class text is unchanged. The drafts test passes (139, with the opt-out skipping Fm3c's and Fm3d's example reading). A T-25 render is in the scratchpad, at `S5/Fm3d-T-25.txt`. The run files are `F3md/` (payloads without the draft-only `lineForm` key) and `S5/runFm3d.sh` (match, then the converter, then the Fs2b2 replay).
