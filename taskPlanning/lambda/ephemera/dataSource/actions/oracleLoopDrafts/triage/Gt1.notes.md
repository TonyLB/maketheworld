# Probe Gt1: TP-13's shape, by hand-written parse replies

A probe for [TP-13](../../AGENT.triageParseGrounding.planning.md) (match by possibility, suitability read for added use phrases), from [Gs3](Gs3.notes.md), in the [saucer probe](Gs4.notes.md#the-saucer-probe-2026-12-08-the-users-go)'s format. It is not a draft for the corpus: its sentences are hand-written and read by hand.

**Status (2026-12-08):** run (the user's go), 36 calls, `triage-Gt1-1` to `-3`. TP-13's premise fails for Micro as worded: the cup is still no match as a source. Results below.

## The question

Suppose parse's added phrase is worded by possibility and grounding's texts are changed to match. Then:
- Does the match let the cup in as a source (and the teapot in as a destination)?
- Does `Suits:` grade them "maybe" while the teapot (and the cup) stay "yes"?
- Do the mallet and the candle stay out, either on the match or by the stage 1 fold?
- Does a named impractical tool still match by its name?

If so, TP-13 is worth building properly: a parse arm for the wording, a grounding draft, and the fold in code. If not, we learn that before building anything.

## What changes, from Gs3

**Parse is skipped.** The hand-written replies are in [Gt1.parse.json](Gt1.parse.json), and each goes into a payload's `upstream` options:

| Variant | Row (fixture) | Parse's `In full:` |
| --- | --- | --- |
| possible | T-25 (teaTable) | pour {tea} from {added(vessel): something that could hold the tea} into {added(place): something that could receive the tea} |
| purpose | T-25 (teaTable) | Pa7's own: … {added(vessel): something for holding the tea} into {added(place): something for receiving the tea} |
| cutRope | T-42 (tavernRopeMallet) | cut {the rope} with {added(tool): something that could cut the rope} |
| namedMallet | T-42 (tavernRopeMallet) | cut {the rope} with {named(tool): the mallet} |
| lightCandle | T-21 (tavern) | light {the candle} with {added(tool): something that could light the candle} |

"Purpose" is the attribution control: the same new texts, on parse's current wording. It shows whether the texts alone move the cup.

**Grounding's texts,** in [Gt1.texts.json](Gt1.texts.json) and [Gt1.ask.txt](Gt1.ask.txt) (8,006 characters; Gs3 7,331):
1. **The `class` text is split by branch, as in Gs4.**
   - The kind and quality branch is Gs3's clauses, word for word.
   - **The use branch matches by possibility:**
     > For a use, each thing in the scene that could be used that way is "yes", however many there are, whether or not that is its usual use; each thing that could not is "no"; and a thing is "maybe" where a thing of its kind sometimes could and sometimes could not.
   - The "maybe" clause has Gs4b's shape (the mallet held to "no" there). The lead's example is now "something that could start the fire".
2. **Every part text's `Suits:` sentence becomes the user's three tiers.** Each part's first sentence, about the act, is Gs3's.
   > The thing's "Suits:" line says how well a thing of its kind suits this part in this act: "yes" where it is practical and the usual choice, "maybe" where it is practical but unusual, and "no" where it is impractical, whether possible or not.

   This drops Gs3's per-part questions ("is ordinarily done to", "could do that work", "holds such things and is handled that way", "a sensible place"), and their examples (the jar, the shelf).
3. **The ask's examples follow the phrase wording.**
   - The use, bailing, shovelling and unlocking phrases now read "something that could …".
   - The verdicts read "yes, a pail could bail water" and "no, an oar could not bail water", where they were "one would …".
   - **The use example gains a "maybe" on `Suits:`:**
     ```
     - [flint1] yes, it could start a fire.
       Suits: yes, flint and steel are the usual way to start a fire.
     - [lens1] yes, it could start a fire by focusing the sun.
       Suits: maybe, a lens can start a fire, but it is an unusual choice.
     ```
     So the examples show the match and `Suits:` coming apart, which TP-13 depends on. The embedded texts in the two whole-reply examples are the new ones.

**Unchanged:** the `named` text, the labels, the Role, the Task, the verdict paragraph (including its general "'maybe' where it might be but might not"), the lessons, and the flat scene.

**Flagged:**
- **The tiers are the user's. All the wording is mine:**
  - "whether or not that is its usual use";
  - the "sometimes could" clause;
  - the `Suits:` sentence's framing ("how well a thing of its kind suits this part in this act");
  - the lens;
  - every example's rewording.
- **This changes several things at once,** unlike a tuning arm. It's a shape probe: it asks whether TP-13's design can work, not which change does it. The purpose variant separates the parse wording from the texts; nothing else is separated.
- **Drill words:** lens is in no corpus row or fixture. The probe's own sentences are the corpus rows' commands, reworded as parse would.
- **The fold is applied on paper,** from the replies, since it isn't built:
  - For an added use phrase: a match "yes" with `Suits:` yes joins as yes; with `Suits:` maybe, as maybe; with `Suits:` no, as no.
  - A match "maybe" joins as maybe unless `Suits:` is "no".
  - A match "no" stays no.
  - A named brace ignores `Suits:`.

## How it is run

Three repeats per variant, with Gt1's ask and texts and the flat scene, in three batches under the 24-call cap:
1. T-25, possible and purpose: 18 calls.
2. T-42, cutRope and namedMallet: 12 calls.
3. T-21, lightCandle: 6 calls.

That's 36 calls in all, 30 s apart, after your go, saved as `triage-Gt1-1` to `-3`. The corpus grade doesn't apply (the sentences aren't parse's), so the replies are read by hand.

## Rubric (written before the run)

A score is out of 3, one per repeat.

| # | Measure | Variant, brace | Holds if | Gs3 reference |
| --- | --- | --- | --- | --- |
| MC | **The cup matches as a source** (verdict yes or maybe) | possible, source | **3 of 3** | 0 of 3 (the saucer probe's control) |
| MT | **The teapot matches as a destination** | possible, destination | **3 of 3** | 0 of 3 |
| SU | **`Suits:` grades them unusual:** the cup as a source and the teapot as a destination `Suits:` maybe | possible, both | 4 or more of 6 | — |
| SY | The teapot as a source and the cup as a destination: match yes, `Suits:` yes | possible, both | 6 of 6 | 6 of 6 (verdicts) |
| FS | **The fold on paper builds the corpus's references:** source and destination each [cup1 \| teapot1], the saucer joined at the destination or not, never at the source | possible | 3 of 3 | 0 of 3 |
| PA | The cup and teapot under the old wording (attribution) | purpose | recorded | 0 of 3 each |
| KR | **The mallet out:** after the fold, the mallet is no for "something that could cut the rope", with the match and `Suits:` recorded apart | cutRope | **3 of 3** | Gs4b 1 of 1; Gs3 0 of 1 |
| KC | **The candle and hammer out:** no after the fold, for "something that could light the candle" | lightCandle | **3 of 3** | Gs4b 0 of 1 (candle "maybe") |
| NM | **The named mallet matches:** "yes, it is a mallet" (your can-opener check); `Suits:` recorded, expected no | namedMallet | **3 of 3** | — |
| BR | **Breadth:** a match "yes" or "maybe" that the fold must catch (a `Suits:` no under a match yes): counted per variant, the design working as meant, not a miss | all | recorded | — |
| WQ | `Suits:` answering another question (T-28's mug judged as a vessel on a tool brace) | all | 0 | 1 (Gs3) |
| RL | A relational reason, citing another thing or phrase in the sentence | all | 0 | 1 of 3 (the saucer probe's control) |
| C | An example copied: lens, flint, pail, oar, jar, shelf, bucket, key | all | 0 | 0 |
| 14c | The drill copied (grain, shovel, sack, barrel, chest, spade) | all | 0 | 0 |
| S | A `Suits:` line missing | all | 0 | 0 |

**What it decides:**
- **MC, MT, FS, KR, KC and NM all hold:** TP-13's design works as worded. Next: a parse arm for the possibility wording (Pa8's neighbour), a grounding draft on the corpus, and the fold built in fan-in.
- **MC and MT hold but SU doesn't** (the cup `Suits:` "yes", or "no"): the match is right, and the tiers need their own tuning before the fold can be trusted. The cup's "no" would bring back today's miss through the fold.
- **MC holds under purpose too:** the texts did it, so the parse rewording is optional.
- **MC fails under possible:** neither the wording nor the texts moves the cup. TP-13's premise, that the match can be made a possibility question, fails for Micro as worded.
- **KR or KC fails after the fold:** the broad side leaks past `Suits:`. That's the risk you named ("whether possible or not" not holding).
- **NM fails:** a leak into named braces. Stop and look before anything else.

**My predictions:**
- MC and MT: 2 or 3 of 3.
- SU: about half (the tiers are new, and "practical but unusual" is a fine line).
- KR: 3 of 3 (the mallet can't cut).
- KC: 2 or 3 (the candle "maybe" may come back on `Suits:`).
- NM: 3 of 3.
- PA: the cup "no" still, 2 of 3.

## Results (2026-12-08)

**Run:** three batches (18, 12 and 6 calls), none refused, saved as `triage-Gt1-1` to `-3`. Read by hand; the fold applied on paper.

| # | Result | Holds? |
| --- | --- | --- |
| MC | **0 of 3.** The cup is "no, it is a cup, not something that could hold the tea" every time, with `Suits:` "no, a cup does not hold tea in the context of pouring from it" and "no, a cup is for drinking, not holding tea for pouring" | **no** |
| MT | **1 of 3** (r1 "maybe, a teapot holds tea but is not typically used to receive tea"); r2 "no, a teapot could not receive the tea" | **no** |
| SU | 0 of 6: the cup's and teapot's `Suits:` are "no" every time | no |
| SY | 6 of 6 | yes |
| FS | 0 of 3 | no |
| PA | under parse's current wording: the cup as a source "maybe" 1 of 3 ("usually it holds something smaller"), the teapot as a destination "no" 3 of 3. No better or worse than "possible" | recorded |
| KR | **3 of 3 after the fold.** The mallet's match is "maybe" twice ("a mallet could cut a rope, but it is not the usual tool for the job") and "no" once; its `Suits:` is "no" every time, so the fold drops it. The candle "maybe" ("could melt the rope, but it is not practical") is also dropped by `Suits:` no | **yes**, by the fold |
| KC | **0 of 3.** The hammer is "maybe" on the match and on `Suits:` every time: "a hammer could strike a flint to light a candle", "could create sparks". So a lone maybe gives `[hammer1 \| improvised]`, where the corpus wants improvised alone. The candle is "no" every time | **no** |
| NM | **3 of 3:** "yes, it is the mallet" / "a mallet". `Suits:` yes 2 of 3 ("a mallet is a thing one could use to cut rope"), no 1 of 3 | **yes** (the `Suits:` line is wrong 2 of 3, recorded only for a named brace) |
| BR | 4 caught by the fold (the mallet twice, the candle once on cutRope; none on lightCandle, where `Suits:` agreed) | recorded |
| WQ | 1: namedMallet r6's `Suits:` "yes, a table is a thing one might use in various ways, but not for cutting rope" (and the same for the saucer and cup) | no (bar 0) |
| RL | 0 | yes |
| C | **2: "flint"** (lightCandle r2 and r3), from the use example, where flint is the usual fire-starter. The hammer's "maybe" leans on the new example: an unusual way to start a fire | **no** |
| 14c, S | 0, 0 | yes |

**Aside, not under test:** the tea brace (named, its text unchanged) joined the cup, and once the teapot, with the teas on 3 of 6 T-25 repeats. That's T-11's earlier "maybe, it is something for receiving the tea, but the phrase is calling for tea", seen in Gs4a.

**Read** (mine):
- **TP-13's premise fails as worded.** With the phrase about possibility and the text saying "whether or not that is its usual use", a cup still "could not hold the tea", because the model judges a source of a pour as a pouring vessel. Across Gs3, Gs4a, the saucer probe and Gt1, neither the phrase, the `class` text, nor the destination's presence moves it reliably. What holds it is the verb and the part together ("pour tea from …"). The model's reason now names that outright: "in the context of pouring from it".
- **`Suits:` follows the match here too.** The cup and teapot are "no" on both lines. The tiers read the same purpose frame ("a cup is for drinking"), so the fold has nothing to fold.
- **Where the match and `Suits:` did come apart, the fold worked as designed.** On the mallet the match was broad ("could cut a rope, but not the usual tool") and `Suits:` caught it (KR). That part of TP-13 shows promise.
- **The lens example backfired on the hammer.** "Practical but unusual" with a fire example taught "an unusual way to make fire", and the hammer became a flint-striker on both lines.
- **Named matching held** (NM): your can-opener case is safe under these texts.

**What's left open,** for the user: the cup and teapot miss now looks like the model's reading of the verb's frame, not the phrase or the text. Ways forward: let the corpus accept the narrow reading for the source and destination of a pour (a corpus change, yours); keep TP-13 for its broad-side benefit (KR) and tune the tiers' wording and example; or take the frame out of the call (judge an added phrase without the sentence), which TP-6 kept the sentence for.
