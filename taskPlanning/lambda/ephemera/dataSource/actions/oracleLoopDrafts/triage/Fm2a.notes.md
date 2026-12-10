# Fm2a: match, the jar lesson scoped (Slice 4)

**Status (2026-12-09):** run on the corpus ([results](#the-corpus-run-2026-12-09)). Built from Fm1 by [a script](#how-it-was-made); the jar lesson's second sentence is the one change.

## What changes from Fm1

**The user (2026-12-09), booked after the format question:** the jar lesson. In Fm1's corpus run, "maybe" for a detail the scene leaves open spread past the lesson that teaches it ([Fm1's notes](Fm1.notes.md)): Micro read it as "anything not ruled out is maybe".

**The lesson, on the jar example (the first `named` example):**

- Fm1: "A thing of the phrase's kind is judged by the phrase's describing words, against what the scene says of it, whatever the scene calls it. **Where the scene leaves a described detail open, the thing is "maybe".**"
- Fm2a: "A thing of the phrase's kind is judged by the phrase's describing words, against what the scene says of it, whatever the scene calls it. **Where the scene leaves open the detail a describing word gives, that thing is "maybe".**"

**The wording is mine.** It scopes "maybe" twice:
- "that thing" points back to "a thing of the phrase's kind";
- "the detail a describing word gives" ties it to a word the phrase holds, such as "blue" in "the blue jar".

The plan booked "A thing of the phrase's kind, where the scene leaves open the detail the phrase describes, is maybe". I merged that into the lesson's first sentence so "a thing of the phrase's kind" isn't said twice, and named the describing word, since "the detail the phrase describes" could still be read as any detail.

**Unchanged:** the ask, the jar example itself (the user's), the other five examples, and every lesson but this one, so the arm is the one sentence. Two other lines that may feed the same spread are left alone, and are read in the results as possible second sources:
- the grain lesson's last sentence, "When something in the scene might be what the phrase describes but might not, that thing is "maybe"", which has no scope at all;
- the `named` instruction's "a thing the phrase might be calling by its name, or might not, is "maybe"".

**Who sees it:** only named braces. The class text doesn't hold the jar lesson, so class "maybe"s such as T-39's "empty" (five things, "can be empty or full") and T-40's fork as "something sharp" shouldn't move. That's a check that the arm is the cause.

## Fm1's "maybe"s, recounted by hand (before the run)

Fm1's corpus run has 44 "maybe" lines: 26 on named braces, 7 on class, 11 on added (scratchpad `Fc/maybes-tagged.txt`). The named ones this lesson should reach, in two groups (my grouping; the Fm1 notes counted 17 by a looser reading):

- **Contents the scene doesn't show, 14:** a holder judged "maybe" because the named thing might be in or on it.
  - [saucer1] for "the cup": T-1, T-4, T-5, T-10, T-31, T-35 (brace 3), 6 lines ("it might contain a cup");
  - [box1] for "the coffee": T-28, T-29, T-39, 3 lines ("its contents aren't given");
  - [jug1], [tray1], [mug1], [cup1], [teapot1] for "the drink": T-38, 5 lines.
- **The phrase's silence read as the scene's, 4:** [cup1] and [cup2] for "the cup" (T-24, "the phrase does not specify if it is a red tin cup"), and [tea1] and [coffee1] for "the drink" (T-38, "its name isn't specified").

The other named "maybe"s fall outside both groups, and are read as guards (below): T-35's brace 2 ("under the cup", [table1] and [saucer1]), T-36 ("the light", lamp and candle), T-37 ("a piece of cutlery", three "maybe"s), T-41 ("the wick", the candle).

## The run

**Match:** Fm1c's corpus payloads (Pa7's parse replies, all 42 rows) with Fm2a's texts swapped in. About 81 calls in 4 batches, as Fm1c's were.

**Suitability:** Fs2b2, the prompt to beat, on Fm2a's replies, copied in by `replay-upstream`. About 74 calls in 4 batches.

**The join:** with B17d and R6, as every Slice 4 arm. About 155 calls in all, in 8 batches, 30 s apart. No code change, so no deploy.

## Rubric (written before any run)

**First, the failure it's aimed at:**
- **The 14 contents "maybe"s:** each read by hand. How many are now "no"?
- **The 4 silence "maybe"s:** T-24's two cups and T-38's tea and coffee. Each should now be "yes": the phrase names a cup, or a drink, and each is one.
- **Any new "maybe" on a named brace** with a reason of the same kind, wherever it falls.

**Guards, no worse than Fm1:**
- **A phrase that fits several things:** T-24 (both cups), T-36 (lamp and candle), T-37 (fork, knife, spoon): each thing still at least "maybe", none dropped to "no". These are the corpus's ambiguous references (the user's, 2026-12-01).
- **The jar's own case** has no corpus row (no named phrase with a describing word the scene leaves open), so this guard is read off the replies, not graded: any named "maybe" that does cite a describing word.
- **Class "maybe"s unchanged in kind:** T-39's "empty" and T-40's fork.
- **Match's refusals:** T-37 refused under Fm1c+Fs2b2 at match; any new refusal.

**The join, against Fm1c with Fs2b2** (today's fold: grounding 24 of 42, route 32 of 40). With the (b) what-if beside it (31 and 34), read as the whole pipeline's distance to Gs3 (30 and 36), never as the bar: (b) removes exactly the "maybe"s this arm aims at, so it would hide the arm's effect.
- Under today's fold, the rows the contents "maybe"s cost: T-1, T-4, T-5, T-28 and T-31 among them.

**Bounds I add (mine, read beside the items above, never as the bar):**
- **At most 4 of the 14 contents "maybe"s left.**
- **No row's grounding lost** against Fm1c with Fs2b2.

## The corpus run (2026-12-09)

Batches `triage-Fm2a-1..4` (match, 81 calls) and `triage-Fs2b2-Fm2a-1..4` (Fs2b2 on Fm2a's replies, by `replay-upstream`, 75 calls): no errors. Joined with B17d and R6. Output and scripts are in the scratchpad's `F2m/` (`maybes.txt`, `rows.mjs`, `replies.txt`, `join-base.txt`, `join-b.txt`).

**"Maybe" lines:** 33 (Fm1c 44): named 20 (26), class 6 (7), added 7 (11).

**The 14 contents "maybe"s: 7 closed, 7 left.**
- **Closed:** [box1] for "the coffee" in T-28, T-29 and T-39 (now "no, it is a box, not coffee"), and four of T-38's five containers for "the drink".
- **Left:** [saucer1] for "the cup" in all six rows (T-1, T-4, T-5, T-10, T-31, T-35), and T-38's [jug1]. The saucer's reasons shifted ("it is a saucer instead", "a cup or a saucer"), but the verdict held. My reading: the saucer is judged by what it holds, a relation between things (TP-11), which no lesson on describing words reaches.

**The 4 silence "maybe"s: 2 closed, 2 left.** T-24's two cups are now "yes, it is the cup", each. T-38's [tea1] and [coffee1] are still "maybe, … its name isn't given".

**New "maybe"s on named braces, 4:**
- **T-23, "the china cup":** [cup1] "maybe, it is a cup but not specified as china". Its gloss is a red tin cup, so the scene does give the detail. The jar's own case, misread: the describing word was matched against the words of the gloss, not what it says.
- **T-14, "a cloth"** (no cloth in the scene): [saucer1], [cup1] and [teapot1] "maybe, a cloth could cover a … but it isn't specified here". The same kind of guess as the contents "maybe"s, newly here. Fm1c judged nothing "yes" or "maybe" on this brace.

**Guards:**
- **Several-thing phrases:** T-24 now both "yes"; T-36 (lamp, candle) and T-37 (fork, knife, spoon) still "maybe" each, none dropped.
- **Class:** T-39's five "empty" "maybe"s and T-22's hammer as they were. T-40's fork, "maybe" in Fm1c, is now "no". The class text didn't change, so that one is run-to-run variance: a single row's move on one run is within noise.
- **Refusals:** T-37 refused at match as before (a bracketed "[nothing else here]"); T-41's second brace refused at suitability, as in Fs2b2's run.

**Suitability (Fs2b2):** 38 right, 4 wrong (on Fm1c's replies, 38 and 4). The wrong ones: T-20, T-25 and T-34, as before, and T-39's teapot as a place, new; T-10's teapot is right this time.

**The join, today's fold: grounding 24 of 42, route 32 of 40, the same totals** (Fm1c with Fs2b2: 24, 32). No wrong "Yes" or "No".
- **Gained:** T-24 (grounding: the improvised third option is gone) and T-28 (grounding and route: the box is gone, the row is "Yes").
- **Lost:** T-23 (grounding and route: [cup1] "maybe" kept by the named fold, so the row defers) and T-14 (grounding: [cup1], [saucer1] and [teapot1] kept beside the improvised cloth, though suitability called the cup and teapot "no" for wiping).

**Under the (b) what-if: 31 and 34, the same totals** as Fm1c with Fs2b2 under (b). T-24 gained, T-14 lost. (b) already drops T-28's box and T-23's cup1, as expected.

**Against my bounds:** contents "maybe"s left 7, against at most 4: not met. Rows lost 2 (T-14, T-23), against none: not met.

**My reading:** the lesson reaches what it names. Where the "maybe" rode on the lesson, the box and the drink's containers, it closed, and the phrase's silence on T-24 closed with it. But the saucer, the largest group, didn't move, and the lesson's case was misread on T-23 and the guess turned up on T-14. The net is zero, and the saucer looks like FG-8's question (what a phrase refers to, and the relations between things), not this text's.


## How it was made

`scratchpad/S5/makeFm2a.mjs`: Fm1's texts with the jar lesson's text checked against Fm1's, then replaced; Fm1's ask copied unchanged. The drafts test reads every example (`taughtDrafts.test.ts`), and each passes, the corpus-word check included. A T-25 render is in the scratchpad, at `S5/Fm2a-T-25.txt`: the lesson shows on the named brace's call ("the tea") only.
