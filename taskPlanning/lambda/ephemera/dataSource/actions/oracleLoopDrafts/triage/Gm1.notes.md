# Probe Gm1: the ask in membership terms

A probe for [TP-13](../../AGENT.triageParseGrounding.planning.md), after [Gn1](Gn1.notes.md). It uses Gt1's format: parse replies written by hand, read by hand, and the fold applied on paper.

**Status (2026-12-08):** run (36 calls, `triage-Gm1-1` to `-4`). Neither arm moves the cup as a source (0 of 3 each), and arm M breaks its guards: the rope and the candle match as their own tools. Results below.

## Why

Gn1 found that grounding compares the things in its list. Under Gt1's "possible" wording, the cup as a source is 0 of 3 with the teapot in the scene and 3 of 3 without it. Grouped calls stay (the user, 2026-12-08), so the fix has to be in how a call is asked to judge its list.

**A reading of the ask (2026-12-08, after the user's question about line 63):** the ask's framing is reference resolution. Its role is "a reference to", it talks of "what the phrase describes" in the singular, and it says "the thing in the scene closest to" twice. Line 63 says "could mean either of two things". The tag texts, by contrast, are membership: "each thing … is "yes", however many there are". Micro meets the reference frame first, and "closest" is the only procedure the ask spells out. That's my reading of the prompt, not a measurement. This probe measures it.

## The arms

Both arms are on Gt1's ask, texts and parse replies, with the default scene (`teaTable` for T-25, with its teapot). Each is a separate change from that common base.

### Arm M, membership: [Gm1m.ask.txt](Gm1m.ask.txt) (7,811 characters; Gt1 8,006)

The reference lines are reworded into membership terms. Nothing else changes.

| Line | Gt1 | Gm1m |
| --- | --- | --- |
| 1, the Role | to match a phrase in the command against things in the scene that it could be a reference to … so where the phrase could describe several things in the scene, or none, your lines leave that open. | to find which things in the scene a phrase in the command fits … so the phrase may fit several things in the scene, or none, and your lines say so of each. |
| 3, the Task | saying whether that thing is what the phrase describes | saying whether the phrase fits that thing |
| 7 | The verdict is on what the phrase describes … "yes" where the thing is what the phrase describes, "maybe" where it might be but might not, and "no" where it is not. A phrase describes each thing it fits, … | The verdict is on whether the phrase fits the thing … "yes" where the phrase fits the thing, "maybe" where it might fit but might not, and "no" where it does not. A phrase fits each thing it describes, … |
| 11 | The lines judge at least the thing in the scene closest to what the phrase describes, even where it is a "no". Where nothing in the scene is what the phrase describes, the last line is "- nothing else here." | The lines judge each thing in the scene that the phrase fits or might fit, and may judge other things "no" as well. Where nothing in the scene fits the phrase, the last line is "- nothing else here." |
| 53, the no-match example's heading | Where nothing in the scene is what the phrase describes, the closest thing is judged "no". | Where nothing in the scene fits the phrase, the last line is "- nothing else here." |
| 63, the first lesson | When the phrase could mean either of two things in the scene, each is judged on its own, and each is "yes". When something in the scene might be what the phrase describes but might not, that thing is "maybe". | When the phrase fits two things in the scene, each is "yes". When the phrase might fit a thing but might not, that thing is "maybe". |
| 88, the second lesson | When nothing in the scene is what the phrase describes, the thing closest to what the phrase describes is judged "no", and the reply ends "- nothing else here." | When nothing in the scene fits the phrase, each thing judged is "no", and the reply ends "- nothing else here." |

The example replies are kept as they are, including the poker's "no" in the no-match example. It now shows a "no" line without saying the poker is the closest thing.

### Arm B, "fits it better": [Gm1b.ask.txt](Gm1b.ask.txt) (8,064 characters)

Gt1's ask with one clause added to line 7, and nothing else changed:

> A phrase describes each thing it fits, wherever that thing is and whatever it holds or is held by, **and even where another thing in the scene fits it better.**

This is the narrower wording I proposed after the user turned down "as if nothing else were there". It's aimed only at the comparison, and leaves the rest of the act in view. The two arms test two theories:
- **Arm M** tests whether the frame drives the comparison.
- **Arm B** tests whether naming the comparison stops it.

**Flagged (mine):**
- **Every wording in both arms is mine:** "fits", "find which things in the scene a phrase … fits", "say so of each", "fits or might fit, and may judge other things "no" as well", and "even where another thing in the scene fits it better".
- **Arm B isn't something the user asked for.** It's 9 calls, so drop it if you'd rather.
- **Line 11 no longer asks for a near miss.** A reply that is only "- nothing else here." is now allowed. The reader accepts that reply (`readBraceItems`: "nothing else here" is an item, so it isn't refused as "no thing judged"), and it builds an improvised entry with no candidates. The grade's `considered` lists will be shorter where nothing fits. No cell in this probe has such a brace, so this is untested here.
- **The examples still lead with their best candidate,** because each scene lists that thing first. I left their order alone so arm M stays the frame alone. If arm M falls short, reordering one example's scene is a possible next arm.
- **Unchanged in both arms:** the tag texts and part texts ([Gt1.texts.json](Gt1.texts.json), already membership: "however many there are"), the `Suits:` tiers, line 5 ("that phrase alone"), the labels, and the scene. Gt1's lens and flint example stays, so the flint copy Gt1 saw (C, lightCandle) may come back. It's the same in the control.
- **No drill words are added.** "Fits" and "better" are in no corpus row as drill vocabulary.

## How it's run

Each run uses Gt1's parse replies ([Gt1.parse.json](Gt1.parse.json)), three repeats per variant, and the flat scene. There are four batches, under the 24-call cap:

| Batch | Arm | Row | Variants | Calls |
| --- | --- | --- | --- | --- |
| `triage-Gm1-1` | M | T-25 | possible | 9 |
| `triage-Gm1-2` | M | T-42 | cutRope, namedMallet | 12 |
| `triage-Gm1-3` | M | T-21 | lightCandle | 6 |
| `triage-Gm1-4` | B | T-25 | possible | 9 |

That's 36 calls, 30 s apart, in the background, after your go. The payloads are built by `make.mjs` in the scratchpad's `Gm1/`, the same way as Gt1's (the base is Gs3B-2's payload, with the instructions and options swapped).

The guards (T-42 and T-21) run on arm M only. If arm B carries the cup and arm M doesn't, arm B's guards run before anything is kept.

## Rubric (written before the run)

Each score is out of 3, one per repeat. **Control** is Gt1 on `teaTable`, the same ask base, replies and scene. **Bar** is Gn1's "possible" arm with no teapot in the scene, which is what the cup scores when nothing crowds it.

| # | Measure | Arm, variant, brace | Holds if | Control (Gt1) | Bar (Gn1) |
| --- | --- | --- | --- | --- | --- |
| MC | **The cup matches as a source** (yes or maybe) | M and B, possible, source | **3 of 3** | 0 of 3 | 3 of 3 |
| MY | The cup as a source, "yes" outright | M and B, possible, source | recorded | 0 of 3 | 2 of 3 |
| MF | **The cup is in the source after the fold** | M and B, possible, source | **3 of 3** | 0 of 3 | 3 of 3 |
| MS | The cup as a source, `Suits:`: yes, maybe or no, each counted | M and B, possible, source | recorded | no ×3 | yes, yes, maybe |
| MT | The teapot matches as a destination | M and B, possible, destination | recorded | 1 of 3 | — (no teapot) |
| SY | The teapot as a source and the cup as a destination: match yes, `Suits:` yes | M and B, possible, both | **6 of 6** | 6 of 6 | — |
| CM | **A comparison stated:** a reason for the cup or teapot that names another thing in the scene, or says "the usual", "rather" or "better" on the match line (the `Suits:` tiers are meant to compare, so `Suits:` isn't counted) | M and B, possible | recorded, quoted | 0 named | 0 |
| R | Every "no" or "maybe" for the cup or teapot on the match line, quoted and sorted: a comparison, a purpose, a false property, or the act | M and B, possible | quoted | purpose ×3 | the act ×1 |
| KR | **The mallet out after the fold,** with its match and `Suits:` recorded separately | M, cutRope | **3 of 3** | 3 of 3 (by the fold) | — |
| KC | The hammer and candle out after the fold | M, lightCandle | recorded; worse than the control is a miss | 0 of 3 (the hammer is "maybe") | — |
| NM | **The named mallet matches** | M, namedMallet | **3 of 3** | 3 of 3 | — |
| BR | Caught by the fold: a match "yes" or "maybe" that `Suits:` turns to "no" | all | recorded | 4 | — |
| L | Things judged per brace: the mean count of `- ` lines, against the control's | all | recorded | from `triage-Gt1-*` | — |
| C, 14c, S | An example copied (lens, flint, pail, oar, jar, basin, slate, poker); the drill copied; a `Suits:` line missing | all | 0, 0, 0 | 2, 0, 0 | 0, 0, 0 |

**What it decides:**
- **Arm M reaches the bar (MC and MF 3 of 3) and its guards hold (SY, KR, NM, with KC no worse):** the reference frame drove the comparison. The membership wording goes into the grounding draft for the corpus.
- **Arm B reaches the bar and arm M doesn't:** naming the comparison is the lever, not the frame. Arm B's guards are run next.
- **Both reach it:** the two are separate wordings. Which to keep, or both, is your call. The next draft would combine them, with the guards rerun.
- **MC rises but short of 3, or as "maybe" with a `Suits:` "no" that the fold drops (MF low):** the match moved, and the cup's `Suits:` purpose reason is what's left. That's the tiers' tuning, a separate question.
- **Neither moves MC:** the comparison doesn't come from these words. Grouped calls stay, so what's left is the list's structure, for example how the scene's things are presented to a call. That's a design question for you.
- **NM fails, or KR falls below 3:** the membership wording leaks into named braces or widens the broad side. Stop and look.

**My predictions:**
- MC: arm M 2 of 3, arm B 1 of 3.
- MF: arm M 1 of 3, arm B 1 of 3. The cup's `Suits:` "no" ("a cup is for drinking") is untouched by both arms, and Gt1's `Suits:` was "no" every time even when the match moved.
- SY 6 of 6, KR 3, NM 3, and KC 0, as in the control.
- L: arm M's lists slightly shorter, since nothing asks for the closest thing.

## Results (2026-12-08)

The run was 36 calls in four batches, `triage-Gm1-1` to `-4` (in `batches/`), with no errors and no refusals. I read every reply by hand and applied the fold on paper (TP-13 stage 1). The arm B guards were not run, because arm B did not reach the bar.

| # | Measure | Arm M | Arm B | Control (Gt1) | Bar (Gn1) |
| --- | --- | --- | --- | --- | --- |
| MC | The cup matches as a source | **0 of 3** | **0 of 3** | 0 | 3 |
| MY | The cup as a source, "yes" | 0 | 0 | 0 | 2 |
| MF | The cup in the source after the fold | 0 | 0 | 0 | 3 |
| MS | The cup as a source, `Suits:` | no, **yes**, no | no, no, **yes** | no ×3 | yes, yes, maybe |
| MT | The teapot matches as a destination | 0 of 3 | 0 of 3 | 1 of 3 | — |
| SY | The teapot as a source and the cup as a destination, yes and yes | 6 of 6 | 6 of 6 | 6 of 6 | — |
| CM | The cup or teapot match line states a comparison | 1: r2, the cup "could receive the tea, not hold it" | 1: r3, the same | 0 | 0 |
| KR | The mallet is out after the fold (cutRope) | **1 of 3**: r1 maybe with `Suits:` no; r2 and r3 maybe with `Suits:` maybe, so it is kept as maybe | not run | 3 of 3 | — |
| — | **The rope as the tool (cutRope)** | **yes, with `Suits:` yes, 3 of 3**: "yes, it is a rope that could be cut" / "yes, it is a rope" | not run | no 3 of 3: "it is the rope to be cut, not a tool to cut it" | — |
| KC | The hammer and the candle are out after the fold (lightCandle) | **0 of 3, and worse than the control.** The candle is yes with `Suits:` yes 3 of 3 ("yes, it is a candle" / "Suits: a candle is something that could light another candle"). The hammer is maybe with `Suits:` maybe in r1 and r3, and maybe with `Suits:` no in r2 | not run | 0 of 3 (hammer maybe; candle no 3 of 3: "it is the candle to be lit") | — |
| NM | The named mallet matches | 3 of 3 | not run | 3 of 3 | — |
| BR | A match the fold catches | 2 (the mallet in cutRope r1; the hammer in lightCandle r2) | 0 | 4 | — |
| L | Things judged per brace | every thing in the scene, every time (6 or 7 lines) | the same | 6 or 7 lines, already nearly exhaustive | — |
| C, 14c, S | An example copied; the drill copied; a `Suits:` line missing | 2 ("flint", lightCandle r1 and r3, as in the control), 0, 0 | 0, 0, 0 | 2, 0, 0 | 0, 0, 0 |

The saucer as a destination is "maybe … not the usual container" with `Suits:` maybe, 6 of 6 across both arms, so the fold keeps it as maybe. The corpus allows the saucer at the destination either way.

**R: every cup "no" as a source, quoted:**
- **The bare phrase, ×4.** Arm M r1 and r3, arm B r1 and r2: "no, it is a cup, not something that could hold the tea". The purpose shows up only on `Suits:`: "a cup holds tea but is not used to pour it from", "a cup is for drinking from, not holding tea for pouring".
- **A role given to the other brace, ×2.** Arm M r2: "no, it is a cup, but it is something that could receive the tea, not hold it", with `Suits:` "yes, a cup is something that could receive the tea". Arm B r3: "no, it is something that could receive the tea, not hold it", with `Suits:` "yes, a cup is a thing that receives tea". Both `Suits:` lines judge the cup in the destination's part.
- **The teapot as a destination, ×6:** "no, … not something that could receive the tea". Its `Suits:` says "a teapot is used to hold tea, not to receive it" (or "to hold and pour").

### Reading

- **Neither arm moves the cup.** Arm M's membership wording and arm B's "fits it better" clause both leave it at the control's 0 of 3. By the rubric, the comparison doesn't come from these words.
- **The comparison looks like roles split across braces, not things compared within a list.** This is mine, and it's a hypothesis. The two new reasons don't name the teapot. They give the cup the other brace's role: "it could receive the tea, not hold it". The teapot gets the mirror image in all six destination calls: "used to hold tea, not to receive it". Gn1 fits this reading. With no teapot, nothing else takes the source role, and the cup was "yes" in it. Gt2 fits it too, since its two phrases didn't differ by verb, and the teapot was "yes" in both braces. The rule Micro seems to apply is "one role per thing in this act, given to the best fit". It sees the other phrase because the call sees the whole sentence (TP-9). That leaves the cup when nothing else can take the role, and splits the roles where the verbs differ ("hold" against "receive").
- **Arm M breaks the guards, so stop and look.** Under arm M, the rope is "yes" as the tool in cutRope, and the candle is "yes" as the tool in lightCandle, 3 of 3 each. In the control both were "no, it is the rope to be cut". The membership Role reads "to find which things in the scene a phrase in the command fits". Its "a phrase" no longer marks the braced phrase as the one judged, so the target's own phrase ("the rope", "the candle") gets matched. "A rope that could be cut" judges the rope against "cut the rope". The guess is mine: the Role's "a phrase in the command" is the cause, and the other reworded lines are not. Arm M can't be kept as worded.
- **The `Suits:` "yes" lines on a cup match "no"** (arm M r2, arm B r3) are the destination's part, carried into the source call. That's the same cross-brace leak Gn1 found under "halfway".

**What it decides (by the rubric):** neither arm moves MC, and arm M fails its guards (KR, KC, and the rope and candle as tools). The reference wording isn't the lever. What's left is the role-splitting hypothesis above, which points at the sentence each call sees (TP-9's full sentence, with the other braces unbraced), not at the list. That's a design question for the user. A probe that could test it: the source call with the other added phrase removed from its sentence ("pour tea from {something that could hold the tea}"), keeping the teapot in the scene.
