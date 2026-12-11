# Fm3e: the kind field's map, "partial match by kind" with "borderline kind" (Slice 4)

**Status (2026-12-10):** run on the corpus three times: grounding 29, 30 and 27 of 42, route 29, 30 and 27 of 40. On named braces against Fm3, it is 0 worse in all three runs, so it clears the bar 3 of 3. Every named loss is a form slip, not a judgment. [The repeats](#the-repeats-2026-12-10) have the details. [The corpus run](#the-corpus-run-2026-12-10) has the details. Built by [a script](#how-it-was-made).

## The idea (the user, 2026-12-10)

"partial match by kind" and "borderline kind" go in together, since they're complementary (the user). The kind field's "maybe" templates set each other's boundaries, so they're one design change.

**What the Fm3d lines show (my reading):** the named losses weren't doubt over whether a thing is of the phrase's kind. They came from a gap in specificity between the phrase and the thing, which Micro put in the description field:
- T-38, "the drink": `[tea1] Kind: yes, match by name, it is a drink. Description: maybe, partial match by description, it is tea.`
- T-36, "the light": `[lamp1] Kind: yes, match by name, it is a lamp. Description: maybe, partial match by description, it emits light.`

Both phrases are a name alone, so the description should be "n/a". Both things are narrower than the phrase, so the kind should be "match by kind". The kind field had a template for one direction only (narrower: "match by kind"), and it didn't say which direction it was. Fm3e names both directions.

**Built from Fm3d** (the user's go on this arm, 2026-12-10). Fm3e is the test of Fm3d's failure, so it isn't an independent arm from a common base.

## What changes from Fm3d

The named text only. All the wording is mine.
- **Template 2, "match by kind",** names what it covers: "the thing is of the kind the phrase names, under another word, or of a narrower kind within it, as a couch is a sofa and a hawk is a bird" (it was "one of what the phrase names"). It covers the exact kind and the narrower one (the user, 2026-12-10: my first wording, "narrower" alone, dropped the exact kind under another word).
- **A new template 3, "partial match by kind", "maybe":** "the thing is of a broader kind that takes in what the phrase names, and the scene leaves open whether it is one, as a bird may be a hawk. Its reason: "it is a …, and may be a …"."
  - It sits before "related, but distinct" and "not the kind", so a thing that may be one isn't caught as "something else" first.
  - Where the scene rules it out (a blue gemstone for "ruby"), "not the kind" holds, since the scene doesn't leave it open.
- **The templates after it are renumbered:** kind 1 to 6, and description 7 to 10.
- **The grain example:**
  - gains `[seeds1] Seeds (a heap of mixed seeds).`, with the line `- [seeds1] Kind: maybe, partial match by kind, it is seed, and may be grain. Description: n/a.`, placed right after [barley1];
  - its lesson draws the contrast: "Barley is a narrower kind within grain, so it is "yes"; seed is a broader kind that takes in grain, and the scene leaves open whether these seeds are grain, so they are "maybe". Each thing takes "Description: n/a.", since the phrase has no words that describe."

**Unchanged:** the ask, the class text, the line form, `"lineForm": "fields"`, and the description templates' wording. The class text's own list of kind templates doesn't gain "partial match by kind", since the class prompt gets its own rebuild.

**Corpus words:** "seed", "seeds", "heap" and "pouch" are absent from `corpus.ts`. "Seed" appears only in the objectMatch embedding ladders, not in the triage fixtures.

## The combination table, extended (mine; approved by the user, 2026-12-10, recorded 2026-12-11)

"partial match by kind" takes "borderline kind"'s row:

| Kind | Description | Verdict |
|---|---|---|
| "borderline kind" or "partial match by kind" | "not the description" | no |
| "borderline kind" or "partial match by kind" | any other | maybe |

The rest of the table is unchanged. `scratchpad/S5/convertFm3e.mjs` is Fm3d's converter with this row added. I haven't smoke-tested it on fake lines, since the change is two table entries and the label doesn't share a prefix with any other.

## Rubric (written before any run)

All of it is mine.

**The bar (from the plan's ordering, 2026-12-10):** Fm3e's named braces against Fm3's, read per brace (`S5/namedDiff.mjs`). Fm3e passes if no brace is worse, or if each worse one is named and explained. If it passes, the two-field form earns the reader refactor, and the class rebuild with its own sub-verdicts follows. If it doesn't, the class rebuild goes ahead in Fm3's single-template form. Totals are given, but the class slip makes them a poor measure here.

**What it should show:**
- **T-38, "the drink":** [tea1] and [coffee1] are "Kind: yes, match by kind" with "Description: n/a.", which brings back Fm3's "yes" for both.
- **T-36, "the light":** [lamp1] and [candle1] are "match by kind" with "Description: n/a.".
- **Fm3d's gains held:**
  - "Description: n/a." on name-only phrases (Fm3d: 331 of the "Kind: no" lines, 53 left over);
  - 0 swaps;
  - T-23 under the right templates;
  - T-41 kept.

**Watch:**
- **Where "partial match by kind" spreads:** each line that takes it is listed and read by hand.
  - It's right where the thing is broader and the scene leaves it open.
  - It's wrong on a thing that is plainly the phrase's kind or narrower (tea for "the drink"), or plainly something else (a mug for "the coffee").
  - The corpus has no row where it's the right answer, so this run measures its spread only, not whether it gets a "ruby" right.
- **T-39, "the coffee":** Fm3d's slip, `[mug1] Kind: yes, match by name, it is a mug`. Read it again: does the mug, which may hold coffee, now take "partial match by kind"? That would be wrong: a mug holds coffee, so it's "related, but distinct".
- **"match by name" on a thing the scene calls by another word** (T-38's "it is a drink" for tea): counted, since template 2's direction may or may not pull it to "match by kind".
- **T-34, "the teapot's lid":** a part phrase, which neither kind template covers. Read by hand.
- **T-35:** [cup1] among the "maybe"s, as in every arm since Fm2e.

**Guards:** as for Fm3d, with the class slip (T-10, T-11, T-25, T-28, T-42) graded apart, since the class text is unchanged.

**The join:** today's fold and (b), on the converted replies, against Fm3 (30 of 42, 34 of 40) and Fm3d (27, 29), with Gs3 (30, 36) beside them, never as the bar. Also given on the named-form read (without the class-slip cells), against Fm3's 29 and 29.

**Bounds I add (mine, read beside the items above, never as the bar):**
- "partial match by kind" on at most 3 lines in the whole run, each one read.
- None on a thing the scene calls by the phrase's own name.
- T-38: both drinks "yes".

## How it was made

`scratchpad/S5/makeFm3e.mjs` builds Fm3e from Fm3d. It checks that:
- each replaced text occurs once;
- the templates number 1 to 10;
- 8 reply lines end "Description: n/a.";
- the class text is unchanged.

The ask is Fm3d's, byte for byte. A render of T-25's match call is at `/private/tmp/claude-501/s/442846766523/scratchpad/S5/Fm3e-T-25.txt` (3 calls). The drafts test passes: 141 passed and 18 skipped, with Fm3e's example-reading check skipped under `"lineForm": "fields"`.

**The run (the user's go, 2026-12-10):** `runFm3e.sh`, `runFm3d.sh`'s steps on Fm3e: the match, then `convertFm3e.mjs`, then the replay from the converted results, then Fs2b2, in `scratchpad/F3me`.

## The corpus run (2026-12-10)

Batches:
- `triage-Fm3e-1..4`;
- `triage-Fm3e-N-converted-results`;
- `triage-Fs2b2-Fm3e-1..4`.

There were no errors. The converter's report is `F3me/convert.txt`. The tallies are from `S5/linesFm3e.mjs`, the per-brace diff from `S5/namedDiffE.mjs`, and the named-form read from `S5/namedReadE.mjs`.

**The join, today's fold and (b) alike: grounding 29 of 42, route 29 of 40** (Fm3 30 and 34; Fm3d 27 and 29). No "Yes" or "No" is wrong. 6 cells refused: T-10, T-11 and T-25 (the class slip), T-35 and T-41 (as in every arm), and T-38 (new, a form slip, below).

**Against Fm3, cell by cell:**
- **Grounding:** loses T-22 and T-28 (both class calls), gains T-42.
- **Route:** loses T-10, T-11, T-25 and T-28 (class) and T-38 (the form slip), gains none.

**The named-form read** (T-10, T-11, T-25, T-28 and T-42 left out):

| Arm | Grounding / 37 | Route / 35 |
|---|---|---|
| Fm3 | 29 | 29 |
| Fm3d | 27 | 28 |
| Fm3e | 28 | 28 |

Fm3e's one named-form route miss beyond Fm3's is T-38, and its grounding miss is T-22, a class call.

**The named braces alone, against Fm3 (the bar):** 2 of 65 differ.
- **T-41, "the wick":** Fm3 has [candle1] "maybe", Fm3e has nothing. Better, as in Fm3c and Fm3d.
- **T-35, "under the cup":** Fm3 has [saucer1] "maybe", Fm3e has nothing. Neither, as before.
- **T-34, T-38 and T-39 are back to Fm3's verdicts.**

So on named braces Fm3e passes: 0 worse, against Fm3d's 3 worse.

**How it got there, which isn't the way the rubric expected (my reading):**
- **"partial match by kind": 0 lines.** It didn't spread, and it wasn't used.
- **"match by kind": 4 lines in the whole run.** T-38's drinks still take "match by name": `[tea1] Kind: yes, match by name, it is a drink. Description: yes, match by description, it is tea.` (coffee likewise). The gap in specificity still goes to the description field, but as a "yes" now, where Fm3d gave a "maybe". The table reads that as "yes", so the verdict is right. Only one run, so whether the contrast in the grain lesson caused the shift isn't settled.
- **T-36:** [lamp1] is still "match by name" with "partial match by description" ("it is light, but it is not specified if it is the light"). [candle1] is "not the kind, it is a candle, not a light". The verdict set is Fm3's, and the route is right.
- **T-39:** [mug1] is "not the kind", so Fm3d's slip is gone.
- **"Kind: no" with a description "no": 9** (Fm3d 53, Fm3c 389).
- **0 swaps, 0 fields that disagree with their template, 0 overruled.**

**T-38's refusal is a form slip, not a judgment.** Its 13 "no" lines drop the description field (`- [mug1] Kind: no, not the kind, it is a mug, not a drink.`), and the converter passes such lines through unread, so the reader refused the brace. The verdicts are right: drinks "yes", everything else "no". By the signed-off table, a "not the kind" line is "no" whatever the description, so a reader keyed on templates could read these lines as they stand. I haven't rerun T-38's suitability with them read, since that would be a call.

**The rubric:**
- T-38: both drinks "yes": met in the verdicts, but by "match by description", not "match by kind"; the cell was lost to the form slip.
- T-36: "match by kind" with "n/a": not met (the lamp keeps "partial match by description"). The verdict and route are right.
- Fm3d's gains held: met (0 swaps, T-23, T-41).
- "partial match by kind" spread: none (0 lines).
- T-39's [mug1]: met ("not the kind").
- T-34: back to Fm3's "yes".
- Bounds (mine): at most 3 "partial match by kind" lines, met (0); none on a thing called by the phrase's own name, met; T-38 both "yes", met in the verdicts.

**My reading:**
- **On named braces, Fm3e clears the bar,** and it's the first two-field arm that does: it ties Fm3 or does better on every named brace. By the plan's ordering, the two-field form earns the reader refactor, and the class rebuild with its own sub-verdicts follows.
- **The evidence is thinner than the bar suggests.** The new kind templates went unused, and the recovery came from the description field reading a gap in specificity as "match by description". It's one run, so a repeat or two would settle whether it holds.
- **The reader should be keyed on templates,** as the converter is. That makes a missing field harmless where the table doesn't need it, which is T-38's slip.

## The repeats (2026-12-10)

Two more runs of the same payloads (the user's go), each with the converter, the replay and Fs2b2. Batches: `triage-Fm3e-r2-1..4` and `-r3-`, each with its `-converted-results` and `triage-Fs2b2-Fm3e-rN-1..4`. Scripts: `S5/runFm3eRepeats.sh`, `joinFm3eR.sh`, `namedReadER.mjs`, `namedDiffER.mjs` and `linesFm3eR.mjs`.

| Run | Grounding / 42 | Route / 40 | Refused | Named-form grounding / 37 | Named-form route / 35 |
|---|---|---|---|---|---|
| Fm3 (one run) | 30 | 34 | 2 | 29 | 29 |
| Fm3e r1 | 29 | 29 | 6 | 28 | 28 |
| Fm3e r2 | 30 | 30 | 5 | 29 | 28 |
| Fm3e r3 | 27 | 27 | 7 | 26 | 24 |

The joins under today's fold and (b) agree in every run. r3 has one wrong "Yes": T-22, a class call.

**The named braces against Fm3 (the bar):**

| Run | Differing | Worse | Better | Neither |
|---|---|---|---|---|
| r1 | 2 | 0 | 1 (T-41) | 1 (T-35) |
| r2 | 1 | 0 | 0 | 1 (T-35) |
| r3 | 1 | 0 | 0 | 1 (T-35) |

In r2 and r3, T-41 ties Fm3 ([candle1] "maybe"), by the misuse below.

**Every named loss in the totals is a form slip; the verdicts match Fm3's:**
- **Lines without a description field,** such as `- [mug1] Kind: no, not the kind, it is a mug, not a drink.` There were 13 in r1, 12 in r2 and 0 in r3, all in T-38, which refused T-38 in r1 and r2. The table reads "not the kind" as "no" whatever the description, so a reader keyed on templates reads them.
- **"Nothing else here" in a malformed form in r3:** T-36 `- - nothing else here.` and T-37 `- [nothing else here]` (also T-33's third brace, in a class call). Fm3c had the same T-36 slip. This form slip isn't new to the two fields.
- **Other refusals:** T-25 (r3) and T-10 and T-11 (r1, r2) are the class slip. T-26 (r3) is a suitability "no thing judged", and T-35 and T-41 refuse in every arm.

**The templates across the three runs:**
- **T-38's drinks: "yes" in all three,** each time as "match by name, it is a drink" with "match by description, it is tea". The specificity gap goes to the description field, as a "yes", every time. The contrast didn't move it to "match by kind".
- **"match by kind":** 4 lines in each run.
- **"partial match by kind":** 0, 1 and 1 lines, and both uses are a misuse: T-41's `[candle1] Kind: maybe, partial match by kind, it holds a wick, and is a candle, not a wick.` A candle has a wick as a part, so it's "related, but distinct". "partial match by kind" sits before that template, and Micro read "holds a wick" as "takes in what the phrase names". That brings back Fm3's "maybe", which is why T-41 ties in r2 and r3.
- **T-36's lamp:** "match by name" with "partial match by description" in all three; the verdict set is Fm3's.
- **"Kind: no" with a description "no":** 9, 27 and 32 (Fm3d 53, Fm3c 389). The drift is back up in r2 and r3.
- **0 swaps, 0 disagreements, 0 overruled** in all three.

**My reading:**
- **The bar holds 3 of 3:** no named brace is worse than Fm3 in any run, and the judgments are stable. Fm3 was one run, so it's a single bar.
- **The named losses are all in reading the form,** so they're the reader refactor's to fix:
  - read by template, so that a missing field is harmless where the table says "any";
  - decide how to read the "nothing else here" variants (yours to call: a reader that accepts them, or a fix in the prompt).
- **The new kind templates earned nothing:**
  - "match by kind" stayed rare;
  - "partial match by kind" was used only wrongly, on a thing that has the phrase's thing as a part.
  - The obvious fix is to place "related, but distinct" before "partial match by kind" (mine, not built). Whether to keep "partial match by kind" at all is yours. Its case (ruby) still has no corpus row.

## Bare "Kind:" lines read (2026-12-10)

The user's go: the converter reads a line with "Kind:" and no "Description:" by its kind template. Where the table's row is "no" whatever the description ("related, but distinct", "not the kind"), it's "no"; with any other kind template, the line stays unread and is listed. The converter is `S5/convertFm3eBare.mjs`, and it writes `-converted-bare-results.json` beside the old files.

**Cells changed:** T-38 only, in r1 (13 lines) and r2 (12). r3 had no bare lines. None were left unread, and every other line converts as before.

**The rerun:** Fs2b2 on T-38 alone in r1 and r2, 2 calls, replayed from the bare converted replies. Batches: `triage-Fs2b2-Fm3e-T38` and `-r2-T38`, with `triage-Fm3e-3-converted-bare-results` and `-r2-3-`. Each was spliced into its run's batch 3 (replies and upstream) for the join.

| Run | Route / 40 before | after | Named-form route / 35 after |
|---|---|---|---|
| r1 | 29 | 30 | 29 |
| r2 | 30 | 31 | 29 |

T-38 now routes right in both runs, with tea and coffee "yes" at suitability. Its grounding stays wrong, as in Fm3, since the parse gives no brace for the cup or mug. On the named-form read, r1 and r2 now tie Fm3's route (29 of 35), and r3 stays at 24, through its "nothing else here" slips.

## The end marker, synthesized (2026-12-10)

**The user's rule:** a line is the end marker where its match is "nothing", "nothing else", "nothing here" or "nothing else here", in any mix of upper and lower case, and nothing outside that match on the line has an alphanumeric character. The words may be separated by any characters that aren't alphanumeric (mine). It replaces today's `NOTHING` and the variants I'd proposed accepting beside it.
- **Where it's stricter than today:** `NOTHING` also accepts a reason after the marker ("nothing else here, the rest are furniture"). Across all 482 result files in `batches/`, today's rule reads 2180 lines as the marker, and none of them has letters after it, so the narrowing costs nothing that has been seen.
- **Safe for the reader:** `readVerdicts` drops the marker before reading, and the brace's entry comes from the verdicts alone. A line with no other alphanumeric character has no handle, verdict or reason, so dropping it loses nothing.

The converter is `S5/convertFm3eBN.mjs`, which is the bare-Kind converter plus this rule. Each matching line is rewritten `- nothing else here.`. The rule now lives in the pipeline's two-field reader (`END_MARKER` in `twoFieldLines.ts`, 2026-12-11).

**Cells changed:** T-33 (`- [nothing else here]`, in an added brace), T-36 (`- - nothing else here.`) and T-37 (`- [nothing else here]`), all in r3, the only refusals caused by the marker. It also rewrites 11 bare `nothing else here.` lines (no "- ") across the runs; the reader already ended the list there, so they change nothing.

**The rerun:** Fs2b2 on T-33, T-36 and T-37 in r3, one batch, spliced into r3's batch 3 (reads and upstream). Batches: `triage-Fs2b2-Fm3e-r3-nothing` and `triage-Fm3e-r3-3-converted-bn-results`.

| Run | Grounding / 42 | Route / 40 | Named-form route / 35 (Fm3 29) |
|---|---|---|---|
| r1 (bare Kind) | 29 | 30 | 29 |
| r2 (bare Kind) | 30 | 31 | 29 |
| r3 (end marker) | 28 | 30 | 27 |

All three cells now route right, and T-37's grounding is right too. r3's named-form shortfall against Fm3 is T-22 (a class call, its wrong "Yes") and T-26 (a suitability refusal, "no thing judged"), so neither comes from a named match.

**Where Fm3e stands, with both form rules read:** on named-form route, r1 and r2 tie Fm3, and r3's two misses come from elsewhere. Every named loss in the three runs was a form slip, and the two rules recover them all.
