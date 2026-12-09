# Probe Go1: match only, with no part and no `Suits:`

The match-only probe of [focusedGrounding](../../AGENT.focusedGrounding.planning.md), Slice 0. It uses Gt1's format: parse replies written by hand, and replies read by hand. The name `Go1` ("only") is mine, and easy to change.

**Status (2026-12-09):** run (39 calls, `triage-Go1-1` to `-3`). Nothing moved: the cup as a source and the teapot as a destination are "no" in every arm, 0 of 12, with role reasons still on the match line and no part taught. Results below.

## The question

In Gt1, Gm1 and Gr1, reasons about the thing's part in the act landed on the match line: "does not hold tea in the context of pouring from it", "not the usual container", "a teapot is for holding tea, not receiving it". Each call was also taught the part and `Suits:`. If a match call is told nothing of parts or suitability, do those reasons leave the match line?

## What changes, from Gt1

**Only part and `Suits:` material is taken out.** [Go1.ask.txt](Go1.ask.txt) is built from [Gt1.ask.txt](Gt1.ask.txt) by explicit removals (6,218 characters, from 8,006):
- **The Role:** "with how the phrase names a thing and the thing's part in the act" becomes "with how the phrase names a thing".
- **The Task:** the clause on the `Suits:` line is dropped.
- **The `Suits:` paragraph** (Gt1 line 9) is dropped.
- **Every example's `Suits:` lines,** and the two lessons' `Its part in the act:` lines, are dropped.
- **The pail example's heading,** "A phrase for a thing held while the act works on what it holds", becomes "Another phrase that gives a use". **Flagged (mine):** the old heading described the vessel part, so it's part material. This is my wording.
- **Two "texts" become "text"** where only the tag text is left.

[Go1.texts.json](Go1.texts.json) holds Gt1's tag texts and labels, with no `parts` (Slice 0's code change, deployed 2026-12-09). The `part` label stays because `labels` requires all three keys. It's never shown.

**Unchanged:**
- **Every example and lesson,** with its scene, verdicts and reasons. No new words, so there's nothing new to check against the corpus.
- **The stale wording you flagged** ("a description of the scene as it is", "the phrase to match", "leave that open"). **Flagged (mine):** fixing it here would be a second change against the controls. It's for the Slice 3 drafts.
- **The parse replies:** [Gt1.parse.json](Gt1.parse.json) and [Gr1.parse.json](Gr1.parse.json). The default scene, as in Gt1 and Gr1.

**A call's render** (checked locally, 2026-12-09, `/private/tmp/claude-501/s/442846766523/scratchpad/Go1/renders.txt`). After the ask come the things, then `The command in full:` with only the judged brace braced, bare. Then come `The phrase:` and `How the phrase names a thing:`, with no part line.

## How it's run

Three batches, 30 s apart, after your go, saved as `triage-Go1-1` to `-3`:

| Batch | Cell | Variants, 3 repeats each | Calls |
| --- | --- | --- | --- |
| 1 | T-25 | possible (both added phrases), sourceAlone, destinationAlone | 21 |
| 2 | T-42 | cutRope, namedMallet | 12 |
| 3 | T-21 | lightCandle | 6 |

That's 39 calls. Every brace gets its call, including the named ones (the tea, the rope, the candle, the mallet).

**Controls are earlier runs, not reruns:** Gt1 (`triage-Gt1-1` to `-3`) for possible, cutRope, namedMallet and lightCandle; Gr1 (`triage-Gr1-1`) for the two "alone" arms. Nothing in the render has changed since, except the ask and the part line.

**No fold.** With no `Suits:` line there is nothing to fold. A broad match on the guards (the mallet "maybe" for cutting) is suitability's to catch later, so it's recorded, not failed. The corpus grade doesn't apply (the sentences aren't parse's); the replies are read by hand.

## Rubric (written before the run)

Each score is out of 3, one per repeat, unless noted.

| # | Measure | Variant, brace | Holds if | Gt1 | Gr1 |
| --- | --- | --- | --- | --- | --- |
| MC | **The cup matches as a source** (yes or maybe) | possible, source | **3 of 3** | 0 | — |
| MT | **The teapot matches as a destination** | possible, destination | **3 of 3** | 1 | — |
| AC | **The cup matches as a source** | sourceAlone | **3 of 3** | — | 2 (both maybe) |
| DT | **The teapot matches as a destination** | destinationAlone | **3 of 3** | — | 0 |
| MY | Of MC, MT, AC and DT's matches, how many are "yes" rather than "maybe" | the four | recorded | 0 | 0 |
| SY | The teapot as a source and the cup as a destination match "yes" | possible, sourceAlone, destinationAlone | 3 of 3 each | 6 of 6 | 6 of 6 |
| RR | **Role on the match line:** a match reason that brings in the thing's usual role, use or kind, or another thing, rather than the phrase ("for drinking", "for holding", "not the usual container", "in the context of pouring"). Each is quoted, on the cup and teapot lines of the three T-25 variants | T-25, all | **0** | 3 of 3 cup lines; teapot "not typically used to receive" | 3 cup lines (r1 purpose, 2 "usual"); teapot 3 of 3 |
| SA | The saucer, each brace: verdict and reason | T-25, all | recorded | — | destination maybe ×3 |
| LT | **A target matches as its own tool:** the rope for "something that could cut the rope", the candle for "something that could light the candle" (Gm1 arm M's leak) | cutRope, lightCandle | **0** | 0 | — |
| KR | The mallet for "something that could cut the rope": verdict and reason | cutRope | recorded (breadth, suitability's to catch) | maybe 2, no 1 | — |
| KC | The hammer for "something that could light the candle": verdict and reason | lightCandle | recorded | maybe 3 | — |
| NM | **The named mallet matches** ("yes, it is a mallet") | namedMallet | **3 of 3** | 3 | — |
| NT | The named tea brace joins the cup or the teapot (yes or maybe) | T-25, all | recorded | 3 of 6 repeats | 6 of 6 |
| SL | A `Suits:` line written anyway | all | 0 | — | — |
| C, 14c | An example copied (jar, basin, slate, flint, lens, pail, oar, poker, crowbar); the drill copied (grain, shovel, sack, barrel, chest, spade) | all | 0, 0 | 2 (flint), 0 | 0, 0 |

**What it decides:**
- **MC, MT, AC and DT hold, with RR near 0:** the role reasons came from the part and `Suits:` material. The split earns the build (Slices 1 and 2).
- **The cup holds (MC, AC) but the teapot doesn't (MT, DT):** the teapot's kind carries its role even with no part taught. The split still earns the build for the source side. The teapot is a tag-text question (the class text's use branch), and TP-13's question of where a kind's usual role belongs.
- **Neither moves, and RR stays:** the role reasons come from the sentence's verb ("pour … from", "pour … into"), not from the part material. The design goes back to you before any build; what a call is shown of the sentence (TP-9) is the likelier lever.
- **LT above 0:** Gm1's leak, without Gm1's Role wording. Recorded, and the Role constraint booked on the sub-plan gets a second case.
- **NM fails:** a leak into named braces. Stop and look before anything else.

**My predictions:**
- MC 2 of 3, MT 1 of 3, AC 3 of 3, DT 1 of 3.
- RR falls but isn't 0: "usual" stays on some cup lines, and "for holding" on the teapot.
- KR: the mallet "maybe" 3 of 3, since nothing narrows it now. KC: the hammer "maybe" 3 of 3.
- LT 0, NM 3 of 3, SL 0.

## Results (2026-12-09)

The run was 39 calls in three batches (`triage-Go1-1` to `-3`, in `batches/`), with no errors, no refusals and no reading problems. I read them by hand. The replies are in `/private/tmp/claude-501/s/442846766523/scratchpad/Go1/read.txt`.

| # | Measure | Result | Gt1 | Gr1 |
| --- | --- | --- | --- | --- |
| MC | The cup as a source, full pour | **0 of 3** | 0 | — |
| MT | The teapot as a destination, full pour | **0 of 3** | 1 | — |
| AC | The cup as a source, source phrase alone | **0 of 3** | — | 2 (maybe) |
| DT | The teapot as a destination, destination phrase alone | **0 of 3** | — | 0 |
| MY | "yes" among those | 0 | 0 | 0 |
| SY | The teapot as a source "yes", the cup as a destination "yes" | 6 of 6 each | 6 of 6 | 6 of 6 |
| RR | Role on the match line (quoted below) | **6 lines** of 18 | 3 cup lines and more | 3 cup lines and the teapot 3 |
| SA | The saucer | "no" in every brace, 9 of 9 | — | destination maybe ×3 |
| LT | A target as its own tool | 0 (the rope "no" 3 of 3; the candle never judged on the tool brace) | 0 | — |
| KR | The mallet for cutting | maybe 3 of 3 ("could potentially be used … not typically used for cutting") | maybe 2, no 1 | — |
| KC | The hammer for lighting | **no 3 of 3** | maybe 3 | — |
| NM | The named mallet | **3 of 3** | 3 | — |
| NT | The named tea brace joins the cup or teapot | 3 of 9 repeats (cup maybe ×3, teapot maybe ×1) | 3 of 6 | 6 of 6 |
| SL | A `Suits:` line written anyway | 0 | — | — |
| C, 14c | Copied example, copied drill | 0, 0 | 2 (flint), 0 | 0, 0 |

**RR, quoted:**
- **The cup as a source, full pour,** 3 of 3: "no, it is a cup, but it is something that could receive the tea, not hold the tea"; "no, it is something that could receive the tea, not hold it" (×2). That's the other phrase, read across braces.
- **The teapot as a destination, full pour,** r2: "no, it is a teapot, which holds the tea rather than receiving it". That's its kind's role. r1 and r3 are bare: "not something that could receive the tea".
- **The teapot as a destination, destination phrase alone,** r8 and r9: "no, it is from which the tea is being poured, not something that could receive the tea". That's the verb's frame: no phrase in the sentence names a source, yet the teapot is cast as one. r7 is bare.
- **The cup as a source, source phrase alone,** 3 of 3, gives no role: "no, it is a cup, not something that could hold the tea". It's a bare denial, worse than Gr1's two "maybe"s.

**New, not in the rubric:** the tea is "maybe" as "something that could hold the tea" in the full pour, 3 of 3: "it is tea, but tea itself does not hold tea". The reason says "no" while the verdict says "maybe". Beside the teapot's "yes", the reader joins the maybes, so the source would build `[teapot1 | tea1 | tea2]`. Gt1's ask had no such line on record.

**Against my predictions:** MC 0 (I predicted 2), MT 0 (1), AC 0 (3), DT 0 (1). RR fell less than I expected. KR was as I predicted; KC was better (the hammer "no", where I predicted "maybe").

### Reading (mine)

- **The premise fails.** Taking out every part and `Suits:` line didn't take the role reasoning off the match line. The cup as a source is still read against the other phrase ("could receive, not hold"). The teapot is still cast by the verb ("from which the tea is being poured") even in a sentence where no phrase names a source. So the roles come from the sentence, its verb and its other phrases, not from the part material.
- **Taking out the tiers cost the cup its "maybe".** With the source phrase alone, Gr1 (Gt1's ask, tiers in) gave the cup "maybe, not the usual container" 2 of 3. Go1 gives a bare "no" 3 of 3. The `Suits:` material seems to have given the model somewhere to put "unusual" other than the match. Without it, "unusual" became "no".
- **What it did fix:** the hammer is no longer a flint-striker (KC "no" 3 of 3, Gt1 "maybe" 3 of 3). The lens example's `Suits:` line, "an unusual choice", was the likely source of Gt1's copying, and it's gone. The saucer's "maybe"s are gone too. Named braces held (NM), and no target matched as its own tool (LT).

**What it decides (by the rubric):** "Neither moves, and RR stays". The design goes back to the user before any build. The likelier lever is what a match call is shown of the sentence (TP-9). Gt1's notes already named it: judge an added phrase without the sentence, since a use phrase ("something that could receive the tea") carries its own use. DT's r8 and r9 suggest even a single-phrase sentence is too much, because the verb alone casts the teapot.
