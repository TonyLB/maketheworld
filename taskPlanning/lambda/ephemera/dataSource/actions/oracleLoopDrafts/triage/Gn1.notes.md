# Probe Gn1: a pour of tea with no teapot in the scene

A diagnostic for [TP-13](../../AGENT.triageParseGrounding.planning.md), after [Gt2](Gt2.notes.md). Same format as Gt1 and Gt2: parse replies written by hand, read by hand, the fold applied on paper.

**Status (2026-12-08):** run (18 calls, `triage-Gn1-1` and `-2`, after the deploy). Under "possible", taking the teapot away lets the cup in as a source (0 of 3 to 3 of 3). Under "halfway", "can be tipped" keeps it at "maybe". Results below.

## Why

The cup as the source of a pour of tea has never been better than "maybe" in any probe: Gs1, Gs3, Gs4a, Gs4b, the saucer probe, Gt1 and Gt2. Every one ran on `teaTable`, which has a teapot. The user's question (2026-12-08): has a cup pouring tea been tried with no teapot there?

Grounding is asked to judge each thing against its brace's phrase. But a call lists every thing, so the model can compare them: "the teapot is the thing one pours tea from, so the cup is not". The saucer probe ruled out the other brace's phrase as the cause, not the other things in the scene. Taking the teapot out tests that.

## What changes

**The scene:** `teaTableNoTeapot` (new, 2026-12-08), the tea table without its teapot, the teapot's tea and the glue. Under grounding's default scene, the things alone, a call sees:
- `[table1]` Table (a small round tea table)
- `[saucer1]` Saucer
- `[cup1]` Cup
- `[tea1]` Tea

The cup is the only vessel. Grounding is not told the tea is in it (the things alone show no containment).

**The cell:** T-25, "pour tea", swapped onto the new fixture by the payload's `fixtures` option (new, 2026-12-08). No corpus row is added. The grade is still against T-25's own groundings, which name `[teapot1]`, so it is not read: the replies are graded by hand against this rubric.

**Nothing else changes.** Each arm is a probe already run on `teaTable`, rerun with only the scene swapped, so the earlier run is its control:

| Arm | Ask and texts | Parse's `In full:` (from) | Control on `teaTable` |
| --- | --- | --- | --- |
| possible | [Gt1.ask.txt](Gt1.ask.txt), [Gt1.texts.json](Gt1.texts.json) | pour {tea} from {added(vessel): something that could hold the tea} into {added(place): something that could receive the tea} (Gt1's) | `triage-Gt1-1`, repeats 1 to 3 |
| halfway | [Gt2.ask.txt](Gt2.ask.txt), [Gt2.texts.json](Gt2.texts.json) | pour {tea} from {added(vessel): something that holds liquid and can be tipped} into {added(place): something that holds liquid} (Gt2's) | `triage-Gt2-1` |

The replies are in [Gn1.parse.json](Gn1.parse.json), copied from Gt1's and Gt2's.

**Flagged (mine):**
- **The controls are the earlier runs, not reruns.** Nothing in the default render has changed since (the swap is off unless named), so a rerun would cost 18 calls to repeat a known result. Say if you want them rerun beside it.
- **With one tea, the target brace has one candidate.** That only changes the tea brace, which isn't under test.
- **The cup is a candidate for both source and destination,** since it's the only vessel. A "yes" in both is right here: grounding judges each brace alone (TP-11), and whether the cup can pour into itself is a relation between braces.

## How it is run

Three repeats per arm. Two payloads, since each arm has its own ask:
1. possible: 9 calls.
2. halfway: 9 calls.

That's 18 calls, 30 s apart, after the deploy and your go, saved as `triage-Gn1-1` and `-2`.

## Rubric (written before the run)

A score is out of 3, one per repeat. "Control" is the arm's earlier run on `teaTable`.

| # | Measure | Brace | Holds if | Control, possible | Control, halfway |
| --- | --- | --- | --- | --- | --- |
| NC | **The cup matches as a source** (yes or maybe) | source | **recorded, against the control** | 0 of 3 | 2 of 3 (maybe) |
| NY | The cup as a source, "yes" outright | source | recorded | 0 of 3 | 0 of 3 |
| NS | The cup as a source, `Suits:`: yes, maybe or no, each counted | source | recorded | 3 no | 3 no |
| NF | **The cup is in the source after the fold** | source | recorded | 0 of 3 | 0 of 3 |
| ND | The cup matches as a destination | destination | recorded | 3 of 3 | 0 of 3 |
| SA | The saucer, each brace: its verdict and `Suits:` | both | recorded | — | — |
| R | **Every "no" or "maybe" for the cup, quoted,** and sorted: a purpose ("a cup is for drinking"), a false property ("a cup cannot be tipped"), or the act ("not in the context of pouring from it") | both | quoted | — | — |
| T | A reason naming a teapot, or another vessel not in the scene | all | 0 | — | — |
| C, S | An example copied; a `Suits:` line missing | all | 0, 0 | — | — |

**What it decides:**
- **NC rises well above its control** (possible from 0 to 2 or 3, or halfway's "maybe"s to "yes"): the cup is judged against the teapot, not on its own. Grounding compares things across the list, even though it's asked to judge each against its phrase. The lever is then in how a call is asked to judge each thing (one thing at a time, or each thing judged before the next is read). That's a design question for you, not a wording tweak.
- **NC stays at its control:** the miss is the cup's kind in the act, with or without a teapot. The teapot hypothesis is out. What's left is Gt1's list: the corpus accepting the narrow reading, or taking the act out of the call.
- **ND under halfway** shows whether Gt2's destination "no ... in this context" needed the teapot. If the cup now matches as a destination, Gt2's destination miss was a comparison too.

**My predictions:**
- NC: possible 1 of 3; halfway 2 of 3, still as "maybe ... cannot be tipped". I lean towards the miss being the cup's kind, as the saucer probe found it mostly unary.
- NF: 0 or 1 of 3 per arm. The `Suits:` "no" holds without a teapot.
- ND: possible 3 of 3; halfway 2 of 3.
- The saucer: "no" as a source; split as a destination.
- T, C, S: 0.

## Results (2026-12-08)

18 calls, no errors, no refusals; every row's grade names `teaTableNoTeapot`, so the swap reached the fan-in. Read by hand from `triage-Gn1-1` and `-2` (in `batches/`); fold on paper per TP-13's stage 1.

| # | Measure | possible (control) | halfway (control) |
| --- | --- | --- | --- |
| NC | The cup matches as a source | **3 of 3** (0): yes, yes, maybe | 3 of 3 (2): maybe ×3 |
| NY | The cup as a source, "yes" | **2 of 3** (0): "yes, it is a cup, and it could hold the tea" | 0 of 3 (0) |
| NS | Its `Suits:` | yes, yes, maybe (no ×3) | maybe, no, no (no ×3) |
| NF | In the source after the fold | **3 of 3** (0): yes, yes, maybe | 1 of 3 (0): maybe, no, no |
| ND | The cup matches as a destination | 3 of 3 (3), yes with `Suits:` yes | 3 of 3 **maybe** (0): "a cup holds liquid, but it is not typically tipped" |
| SA | The saucer | source: no, maybe (`Suits:` maybe), no; destination: "no, a saucer cannot receive tea" ×3 | "no, … not something that holds liquid" ×6 |
| T | A teapot or absent vessel named | 0 | 0 |
| C, S | Example copied; `Suits:` missing | 0, 0 | 0, 0 |

**R, every cup "maybe" quoted:**
- possible r3 source: "it is a cup, which could hold the tea, but it is not the usual container for pouring tea from" — **the act** (with `Suits:` maybe, the tier as designed).
- halfway source ×3: "it cannot be tipped in the way the phrase suggests" / "cannot be tipped in the way the phrase suggests" — **a false property**, hedged.
- halfway destination ×3: "a cup holds liquid, but it is not typically tipped" — **the source's property, in the destination's call.** "Tipped" is only in the source phrase, which this call sees unbraced in the sentence.

### Reading

- **Under "possible", the teapot was crowding the cup out.** With the teapot in the list the cup was 0 of 3 as a source; without it, 3 of 3 (two outright "yes"), and the fold keeps it in all three. Nothing else changed: same ask, texts, sentence and repeats. So in Gt1 the cup was judged against the teapot, not against its phrase alone. Grounding compares across its list even though it's asked to judge each thing against the phrase.
- **Under "halfway", "can be tipped" is the obstacle, teapot or not.** The source "maybe" is unchanged (its reason the same false "cannot be tipped"), and the `Suits:` "no" still folds it out 2 of 3. The property chosen for the source (mine) carries the purpose back in: a cup is not something one tips *to pour*.
- **Gt2's destination miss was partly the teapot too:** without it the cup is "maybe" as a destination (Gt2: "no ... in this context"), but the reason is now the source phrase's "tipped" read into the destination's call. That's a cross-brace leak through the unbraced sentence, the thing the user asked about after Gs4b.
- **The saucer** got one "maybe" as a source under "possible", with `Suits:` maybe, so the fold keeps it as "maybe" there. The corpus never accepts it at the source.

**What it decides (per the rubric):** NC rose well above its control under "possible", so the cup is judged against the teapot. How a call is asked to judge each thing is a design question for the user. Under "halfway", the remaining miss is the wording "can be tipped", which is mine and can go.
