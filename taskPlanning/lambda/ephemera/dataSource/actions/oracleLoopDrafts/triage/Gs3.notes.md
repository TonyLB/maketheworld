# Grounding draft Gs3: the labels lifted out

Slice 4 of the [parse and grounding plan](../../AGENT.triageParseGrounding.planning.md), from [Gs2](Gs2.notes.md) (arm B 28 of 42 restated under TP-12; G60 29). The user's proposal (2026-12-08): lift the tag and part out of the brace, since code already chose the brace's texts by them. One arm, from Gs2, per the independent-arms rule; the `named` and `class` text rewordings are a separate arm from the same base.

**Status (2026-12-08):** drafted, with this rubric, for the user's review. The code (`braceTexts.labels`) is built and needs the user's deploy. Not run.

## Why

In Gs2's 81 calls, 82 verdict lines (the "- " lines, not `Suits:`) use a part's word: "a tool" 42 times, "a place" 28, "a vessel" 11 and "a container" once. The model judges each thing against the label as if it were part of the phrase:
- **The part read as a description:** "no, it is a cup, not a place" (T-8), and "maybe, … the phrase specifies a place, not a container" (T-11).
- **A "maybe" on the broad class:** "a hammer is a tool, but it is not typically used for lighting candles" (T-21, whose phrase parse added, so the word "tool" can only have come from the label), and the same for T-41 and T-42.

The labels did two jobs, and code now does both: they pointed the model at the right rules, which code now delivers, and they told several braces apart, which TP-9's one brace per call did away with.

## The change, from Gs2

**[Gs3](Gs3.ask.txt)** (7,331 characters, from 6,173) and **[its texts](Gs3.texts.json)**:
1. **No code word reaches the call.** The judged brace is bare in the sentence (`{the cup}`), and the block reads:
   ```
   The phrase: the cup
   How the phrase names a thing: <the named or class text>
   Its part in the act: <the part's text>
   ```
2. **The part texts open on the act, not the thing** (mine): "This act is done to the thing", "This act is done with the thing, …", "This act works on what the thing holds, …", "This act puts, pours or moves something to the thing, …". Gs2's opened "The thing is …", which reads as one more description to match. The tool text loses "the target", a code word. Each `Suits:` sentence is Gs2's.
3. **The two whole-reply examples show the full block,** with the real texts. With the labels gone, an example without its texts would show nothing about the part. The five short examples keep "the texts … are left out".
4. **Following from those:** the Role and Task drop "labelled" and "its tag", and the examples' sentences are bare.

**Unchanged:** the `named` and `class` texts word for word (their "maybe" clauses are the other arm), every verdict and `Suits:` line, and the lessons.

**Flagged:**
- **All the new wording is mine:** the labels, the act-first part texts, and the Role's "with how the phrase names a thing and the thing's part in the act".
- **Items 2 and 3 go beyond the lift itself.** I count them as part of it: item 2 carries what the label meant, and item 3 shows what a call actually sees. If you want the lift strictly alone, the arm is item 1 with Gs2's part texts and examples, and I'd expect the examples to then teach nothing about the part.
- **Drill words:** none new from the corpus. "Pours" in the place text was already in Gs2's ("poured"), from Pa7's part definitions.

**The risks:**
- **Longer:** 1,158 characters more, all in the examples' texts. My dilution note applies: extra text spreads Micro's attention thin.
- **Copying the texts:** with the texts in the examples, `Suits:` lines may echo them ("as a jar is a thing one carries"). That was Gs2's C measure; it was 0 there, when the examples carried no texts.
- **The part still leaks:** "Its part in the act" may still be read as a description; then the verdicts would say "not done to" or "not a thing the act is done with".

## How it is run

Arm B, as Gs2's: Pa7's stage 1 replies through `replay-upstream`, Gs3's instructions, and `braceTexts` from `Gs3.texts.json` (its `labels` included) in each payload's options; four batches, 81 calls, 30 s apart, after your deploy and your go. Joined with B17d and R6.

## Rubric (written before the run)

Gs2's figures are its arm B restated under TP-12 (the mixed reference); G60's are restated the same way (unchanged).

| # | Measure | Rows | Holds if | G60 | Gs2 (B, restated) |
| --- | --- | --- | --- | --- | --- |
| GB | **Grounding right, arm B** | every row | **30 or more** (33, the high-water mark, G41) | 29, 29, 29 | 28 |
| RB | Route right; wrong "Yes" | every row | 34 or more; **none** | 33, 32, 31; none | 34; T-27 |
| L | **A label's word borrowed:** a verdict line saying "place", "tool", "vessel", "container" or "target" where the phrase doesn't, counted by script, then read | every reply | **near 0** (mine: 5 or fewer) | — | 82 uses of the word (counted without the phrase check) |
| PD | The part read as a description: a thing judged "no" or "maybe" for not being its part | T-8, T-11, T-35 | **0**, by hand | — | 3 |
| CM | "Maybe" on the broad class: the thing allowed as "a tool" and doubted on the use | T-21, T-41, T-42 | 0, by hand | — | 3 |
| T27 | The claw hammer "yes" | T-27 | not "yes" | — | "yes" |
| N | A lone "maybe" because the command doesn't spell out the fit | T-25, T-11, T-34, T-36 | recorded only (the other arm's target) | — | 4 |
| P | The wrong phrase judged | every row | 2 or fewer, by hand | — | about 2 |
| GT | Each tea or drink "yes" | T-10, T-11, T-25, T-31, T-38 | every one | — | 5 of 5 |
| C | A text copied: a `Suits:` or verdict line repeating a text's own example (the jar, the shelf, the bucket, the key) | every reply | 0 | — | 0 |
| S | `suitsMissing` | every row | 0 | — | 0 |
| X | Rows refused | every row | 1 or fewer | T-38 | T-33 |
| 14c | The drill copied (grain, shovel, pail, oar, slate, lantern, …) | every reply | 0 | 0 | 0 |

**What it decides:**
- **L falls to near 0, and PD and CM with it:** the labels were the cause. Gs3 becomes the base for the `named`/`class` arm.
- **L falls but CM holds:** the "maybe" comes from the `class` text's "might fit, or might not", which is the other arm's target, made sooner.
- **L holds:** the words come from the texts themselves ("This act is done with the thing" read as "a tool"), so the part texts get reworded next, or the part text is dropped from the call as an arm.
- **C shows:** the examples' texts come out again, and only the labels stay lifted.

**My predictions:** L about 10; PD 0 or 1; CM 1 or 2 (the class text's clause stays); T-27 still "yes" or now "maybe"; GB 30 or 31; no new wrong "Yes".

## Stage 1 results, arm B (2026-12-08)

**Run:** arm B, Pa7's stage 1 replies, Gs3's instructions and texts (with `labels`), the flat scene; four batches, 42 rows, 81 calls, saved as `triage-Gs3B-1` to `-4`. No row refused.

**Joined with B17d and R6:** grounding right **30 of 42** (Gs2 28 restated, G60 29; the high-water mark 33); route right **36 of 40**, the best yet (G60 33, Gs2 34); **no wrong "Yes"**.

Against Gs2: gained T-8, T-21, T-27, T-34; lost T-10, T-22.

| # | Result | Holds? |
| --- | --- | --- |
| GB | 30 | yes (30 or more) |
| RB | 36 of 40; no wrong "Yes" | yes |
| L | 11 uses in 2 calls, every one a "no" that changed nothing: T-7's added tool phrase ("not a tool for hammering", 6; "tool" is in no text now, so the model's own word), T-35's place brace from parse's "under the cup" ("not a place under a cup", 5; "place" is in the place text) | near (bar 5); from 82 |
| PD | 0 on T-8 and T-11; T-35's 5 lines are parse's reading | yes |
| CM | 2: T-41's and T-42's mallet "maybe" ("could be sharp if it has a sharp end", "could potentially be used to cut rope"). T-21's hammer now "no" | no |
| T27 | the claw hammer "no, … not something for cutting the rope" (accepted: improvised alone) | yes |
| N | T-36 (the lamp and candle "maybe"); T-34 now right; T-11 and T-25 now "no", below | recorded |
| P | 1: T-22's wick brace gives [hammer1] "maybe, it is sharp and could trim the wick" | yes |
| GT | 5 of 5 | yes |
| C | 0 | yes |
| S | 0 missing | yes |
| X | 0 | yes |
| 14c | 0 | yes |

**The misses, by mechanism** (mine):
1. **The use phrase read as the kind's usual role** (new as the main grounding miss; T-10, T-11, T-25): the source call for "something for holding the tea" gives [cup1] "no, … a cup is not something that holds tea for pouring" and [teapot1] "yes"; the destination call for "something for receiving the tea" gives [teapot1] "no, a teapot is not a place for receiving tea" and [cup1] "yes". Teapots are poured from, cups poured into. **Corrected (2026-12-08, re-reading the replies):** first recorded here as relational, a thing excluded for filling another role in the sentence. It isn't: no reason cites the other role, and T-25, where neither phrase names a thing, splits the same way. It is unary, a judgment of kind and verb, too narrow against the corpus ("every thing one ordinarily pours tea from, [cup1] and [teapot1]", TP-11). Under Gs2 the same calls gave a "maybe" (T-10's cup "implies a larger container"), which joined. The mallet "maybe" (CM) is the same question of a kind's breadth, the other way. **Ruled errors (the user, 2026-12-08):** the corpus stands; "you normally pour tea into a cup" is a wrong reason, so a verdict it reaches is right only by coincidence. (A one-brace call ruling out the teapot because the sentence pours from it would have been worth investigating; nothing here shows that.)
2. **"Maybe" on a plainly unsuitable tool** (CM; T-41, T-42): the mallet, with the reply's own reason arguing "no". The `class` text's "might fit, or might not" clause, the other arm's target.
3. **A lone "maybe" for a phrase that fits loosely** (N; T-36): the lamp and candle for "the light".
4. **The wrong phrase judged** (P; T-22): the hammer judged against the wick's phrase, as a tool.
5. **Parse's** (attribution): T-29 and T-38 (no source), T-33 (the added vessel; its call joins the mug and box beside the tray), T-35 ("under the cup"), T-39 (the "empty" split).

**Read:** the lift did what it was for: the labels' words left the verdicts (82 → 11, none from a label), the part-as-description misses went (T-8), the claw and T-21's hammer went to "no", and the route is the best yet with no wrong "Yes". What's left on grounding is the use phrase read as the kind's usual role (T-10, T-11, T-25; first misread as relational), the mallet "maybe" (T-41, T-42) and T-36. Gs3 is the base for the next arm.
