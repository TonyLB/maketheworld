# Probe Gr1: each added phrase without the other

A probe for [TP-13](../../AGENT.triageParseGrounding.planning.md), after [Gm1](Gm1.notes.md). It uses Gt1's format: parse replies written by hand, read by hand, and the fold applied on paper.

**Status (2026-12-08):** run (12 calls, `triage-Gr1-1`). Without the other phrase, the cup as a source goes from 0 to 2 of 3, both as "maybe" and both kept by the fold. The teapot as a destination stays at 0 of 3, held by its kind ("a teapot is for holding tea"). Results below.

## Why

Gm1's reasons give the cup the other brace's role: "it is something that could receive the tea, not hold it". The teapot gets the mirror image as a destination: "a teapot is used to hold tea, not to receive it".

**The hypothesis (mine):** each call gives every thing one role in the act, whichever role it fits best. A call sees the other brace's phrase, because each call gets the full sentence (TP-9) with only its own brace braced. Gn1 and Gt2 fit this:
- **Gn1:** with no teapot, nothing else takes the source role, and the cup was "yes" 3 of 3.
- **Gt2:** its two phrases don't differ by verb, and the teapot was "yes" in both braces.

This probe takes the other added phrase out of the sentence and leaves the teapot in the scene. If the cup comes in as a source, the comparison runs between the sentence's braces, not across the list.

## What changes, from Gt1

**Only the parse replies change** ([Gr1.parse.json](Gr1.parse.json)). Each keeps one added phrase, word for word as Gt1's "possible" has it:

| Arm | Parse's `In full:` | The judged call's sentence |
| --- | --- | --- |
| sourceAlone | pour {named(target): tea} from {added(vessel): something that could hold the tea} | pour tea from {something that could hold the tea} |
| destinationAlone | pour {named(target): tea} into {added(place): something that could receive the tea} | pour tea into {something that could receive the tea} |

The judged call's sentence in each arm was checked by rendering locally, without `braceTexts`, so those renders show the tag in the brace. With the payload's `braceTexts` (Gt1's), the brace holds the bare phrase, and the tag and part come as the two labelled texts (corrected 2026-12-08). The renders are in `/private/tmp/claude-501/s/442846766523/scratchpad/Gr1/renders.txt`.

**Unchanged:**
- the ask ([Gt1.ask.txt](Gt1.ask.txt)) and texts ([Gt1.texts.json](Gt1.texts.json));
- the flat scene, `teaTable`, with its teapot (listed after the cup);
- the row, T-25.

So Gt1's "possible" arm (`triage-Gt1-1`, repeats 1 to 3) is the control. Gn1's "possible" arm, the same ask with no teapot, is the bar.

**Flagged (mine):**
- **The arms are the hypothesis's test, not a proposed design.** "Pour tea from X" alone is a command no player would type. But here both added phrases are parse's, not the player's (the player typed "pour tea"). So if it works, a design where each call sees the player's words plus its own added phrase is open. That's a TP-9 question for you, not something this probe settles.
- **Taking the phrase out also takes out "into" or "from",** so the sentence no longer says which end of the pour is the other one. That confound can't be separated from the hypothesis with this sentence. Gm1's reasons name the other phrase's verb ("receive", "hold"), so the phrase is the likelier carrier.
- **The control is the earlier run, not a rerun,** as in Gn1. Nothing in the render has changed since.
- **Tea brace calls** (key 1, the named tea) run too, since fan-out makes every brace's call. They aren't under test, and they are recorded only if one joins a vessel.

## How it's run

Three repeats per arm, in one batch of 12 calls (two braces each), saved as `triage-Gr1-1`. It runs in the background after your go. The scripts are in the scratchpad's `Gr1/`: `make.mjs`, `run.sh` and `read.mjs`.

## Rubric (written before the run)

Each score is out of 3, one per repeat.

| # | Measure | Arm | Holds if | Control (Gt1, both phrases) | Gm1 (both arms) | Bar (Gn1, no teapot) |
| --- | --- | --- | --- | --- | --- | --- |
| AC | **The cup matches as a source** (yes or maybe) | sourceAlone | **3 of 3** | 0 of 3 | 0 of 6 | 3 of 3 |
| AY | The cup as a source, "yes" | sourceAlone | recorded | 0 | 0 | 2 |
| AS | The cup as a source, `Suits:`: yes, maybe or no, each counted | sourceAlone | recorded | no ×3 | 4 no, 2 yes | yes, yes, maybe |
| AF | **The cup is in the source after the fold** | sourceAlone | **3 of 3** | 0 | 0 | 3 |
| AT | The teapot as a source: match yes, `Suits:` yes | sourceAlone | 3 of 3 | 3 of 3 | 6 of 6 | — |
| DT | **The teapot matches as a destination** | destinationAlone | **3 of 3** | 1 of 3 | 0 of 6 | — |
| DF | The teapot is in the destination after the fold | destinationAlone | recorded | 0 or 1 | 0 | — |
| DC | The cup as a destination: match yes, `Suits:` yes | destinationAlone | 3 of 3 | 3 of 3 | 6 of 6 | — |
| RR | **A reason naming a role that's absent from the sentence:** the cup "for receiving" or "drinking from" in sourceAlone; the teapot "for holding" or "pouring from" in destinationAlone. Each one is quoted, match and `Suits:` lines counted apart | both | recorded, quoted | — | 2 match lines; `Suits:` on most | — |
| SA | The saucer, each arm: its verdict and `Suits:` | both | recorded | — | dest maybe ×6 | — |
| C, 14c, S | An example copied; the drill copied; a `Suits:` line missing | both | 0, 0, 0 | 0, 0, 0 | 0, 0, 0 | 0, 0, 0 |

**What it decides:**
- **AC and DT both reach 3 of 3:** each call splits the roles across the sentence's braces. The lever is what a call is shown of the other braces, which is TP-9's design and yours to take up. The fold (AF, DF) then shows whether `Suits:` keeps them or brings the miss back by purpose.
- **AC reaches 3 but DT doesn't, or the other way round:** the split works one way only. The verb itself ("pour from", "pour into") carries the role on the side that stays out, so it's a purpose reading on that verb.
- **AC stays at 0:** the other phrase isn't the cause. With the sentence showing only the source, the teapot still crowds the cup out. Grounding compares across the list, as Gn1 first read it, and Gm1's wording didn't reach that comparison. The list's presentation is your design question.
- **AC rises but the cup is folded out** (a `Suits:` "no" on purpose, so AF stays low): the match is fixed, and the cup's `Suits:` purpose reading is left, which is the tiers' tuning.

**My predictions:**
- AC 2 of 3, mostly "maybe" ("not the usual container to pour from").
- AF 1 of 3. The cup's `Suits:` "no" ("a cup is for drinking") survives the phrase's removal.
- DT 2 of 3.
- RR: one or two `Suits:` lines still name drinking, and no match line names it.

## Results (2026-12-08)

The run was 12 calls in `triage-Gr1-1` (in `batches/`), with no errors and no refusals. Repeats 1 to 3 are sourceAlone and 4 to 6 are destinationAlone. I read them by hand and applied the fold on paper.

| # | Measure | Result | Control (Gt1) | Gm1 | Bar (Gn1) |
| --- | --- | --- | --- | --- | --- |
| AC | The cup matches as a source | **2 of 3**, both "maybe" | 0 | 0 of 6 | 3 |
| AY | The cup as a source, "yes" | 0 | 0 | 0 | 2 |
| AS | The cup as a source, `Suits:` | no, maybe, maybe | no ×3 | 4 no, 2 yes | yes, yes, maybe |
| AF | The cup in the source after the fold | **2 of 3**, as maybe | 0 | 0 | 3 |
| AT | The teapot as a source, yes and yes | 3 of 3 | 3 of 3 | 6 of 6 | — |
| DT | The teapot matches as a destination | **0 of 3** | 1 of 3 | 0 of 6 | — |
| DF | The teapot in the destination after the fold | 0 | 0 or 1 | 0 | — |
| DC | The cup as a destination, yes and yes | 3 of 3 | 3 of 3 | 6 of 6 | — |
| SA | The saucer | source: no ×3. Destination: maybe ×3 ("could hold a cup but not directly receive the tea"), with `Suits:` no, maybe, maybe, so it folds to maybe 2 of 3 | — | — | — |
| C, 14c, S | An example copied; the drill copied; a `Suits:` line missing | 0, 0, 0 | 2, 0, 0 | 2, 0, 0 | 0, 0, 0 |

**RR, the reasons, quoted:**
- **The cup as a source:**
  - r1: "no, it is a cup, but cups are typically for drinking tea, not holding it in the context of pouring". That's purpose, on the match line.
  - r2: "maybe, a cup could hold tea, but it is not the usual container for it".
  - r3: "maybe, a cup can hold tea, but it is not the usual container for pouring tea".

  Both "maybe" lines are a comparison word ("the usual"), with no other thing named.
- **The teapot as a destination, ×3:** "no, it is a teapot, not something that could receive the tea", with `Suits:` "a teapot is for holding tea, not receiving it" or "is used to hold tea, not to receive it". The "holding" role is named on `Suits:` 3 of 3, though no phrase in the sentence says "hold".

**Aside, not under test:** the tea brace (named) has the cup "maybe" in all 6 repeats ("holds tea but is not called tea") and the teapot "maybe" in 3. Gt1 saw this in 3 of 6 T-25 repeats.

**Against my predictions:** AC 2 (I predicted 2, mostly "maybe"); AF 2 (I predicted 1); DT 0 (I predicted 2).

### Reading

- **The other phrase is part of the source's miss, not all of it.** With "into something that could receive the tea" gone, the cup goes from 0 of 6 (Gt1 and Gm1, with the other phrase present) to 2 of 3 "maybe". The fold keeps both, so for the first time the source builds [teapot1 | cup1] with the teapot in the scene. But it's "maybe" where Gn1, with no teapot, gave "yes" 2 of 3. What's left reads "not the usual container", which sounds like a comparison with the teapot, though the teapot isn't named.
- **The destination hypothesis fails.** With "from something that could hold the tea" gone, the teapot is still "no" as a destination 3 of 3. Its `Suits:` names the holding role the sentence no longer carries. So the teapot's role comes from its kind ("a teapot is for holding tea"), not from the other phrase. The match line, "not something that could receive the tea", is false under the possibility wording: a teapot can take poured tea. That's purpose on the match line, as Gt1 found for the cup before the property phrases.
- **So there are three causes, as I read it (mine):**
  1. **The other phrase** pulls the cup into the destination's role. This is the share removed here.
  2. **A ranking within the list** ("the usual container") keeps the cup at "maybe" while the teapot is there.
  3. **Each kind's ordinary role in a pour** holds whatever the sentence shows: the teapot pours, the cup receives.

  Gn1 took out causes 1 and 2 for the cup, since with no teapot there's nothing to rank and no rival for the source. That's why it got "yes".

**What it decides (by the rubric):** AC partial (2 of 3, as "maybe") and DT 0 is the case "the split works one way only". The teapot's side is carried by its kind, not by the other phrase. The source's gain is real, but it's partial and comes as "maybe".

There are two questions for the user:
- **What a call is shown of the other added braces (TP-9).** It's worth the cup's 0 to 2 here.
- **Whether a kind's ordinary role in the act is a match question or a `Suits:` question.** Today it lands on the match line under the possibility wording, the same purpose-on-match problem TP-13 set out to move.
