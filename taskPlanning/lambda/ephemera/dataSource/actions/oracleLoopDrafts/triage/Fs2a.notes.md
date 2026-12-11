# Fs2a: suitability, arm A of the output format (Slice 4)

**Status (2026-12-09):** run on the corpus input ([results](#the-corpus-run-2026-12-09)). Built from Fs1 by [a script](#how-it-was-made); the reply's form is the one change.

## What changes from Fs1

The user's frame (2026-12-09): a list format Micro gets right, **taught, not enforced** (no stop sequences), with **the reasoning before the verdict in every format**. Arm A keeps Fs1's lines, and bounds the reply as its examples' replies are bounded.

**The form (the layout within that frame is mine):**

```
<reply>
- [carpet1] a carpet can be folded,
  but it is usually rolled.
  Verdict: maybe
</reply>
```

- **The reasoning comes first**, on the `- [handle]` line and on as many lines after it as it takes.
- **The verdict is on a line of its own,** labelled `Verdict:`. The precedent is Gs3's indented `Suits:` line, which Micro wrote well-formed.
- **The reply is bounded:** the examples' replies sit between `<reply>` and `</reply>` in the render, and the call's reply is asked to as well.
- **What the corpus run's failures become:**
  - An overflowing reason, such as Fs1's indented `  - Saucers are …` line, is now part of the reasoning, not a refusal.
  - Text after `</reply>` is never read.

**Departures, in the text (mine):**
- **The Task:** "For each act, a "- " line gives the thing written into it by its handle, then why it does or does not suit its part, on as many lines as that takes. Then a line of its own gives "Verdict: " and the verdict."
- **The last paragraph's last sentence:** "Your reply is written as each example's reply is: from <reply> to </reply>, and it ends at </reply>."
- **"One line for each" became "one "- " line for each",** since a thing now takes several lines.
- **Each example reply:** Fs1's reason, then `Verdict:` with Fs1's verdict. The carpet's reason runs to two lines, so one example shows reasoning that takes more than a line. No verdict or reason changed.

**The code (built, tested, not deployed):**
- `texts.form: 'reasonFirst'` in the options. It bounds the examples' replies in the render, and reads the calls' replies by `readReasonFirst` ([reasonFirst.ts](../../../../../../../lambda/ephemera/calibration/oraclePieces/triage/reasonFirst.ts)).
- **The reader reads only delimiters:**
  - It reads from `<reply>` to `</reply>`, or, where no `</reply>` follows, to the first stray line after a closed item.
  - An item starts at `- [handle]`, and every line until its `Verdict:` is its reasoning.
- **Refused, each named:** no `<reply>`; no item; an item with no verdict; a verdict with none open; no yes, maybe or no; a thing judged twice; several handles in one item.
- Fs1's form is the default, unchanged.

## The run

Fs1's corpus input only (the user, 2026-12-09: a directional read on the form, and 74 outputs are plenty): **(c)** Fm1's corpus replies (`triage-Fm1c-1..4`, 42 rows), with the join, so each figure is set beside Fs1's on identical match replies.

74 calls in 4 batches, 30 s apart. Fs1's targeted inputs, (a) and (b), aren't rerun.

## Rubric (written before any run)

**Form first (the arm's question):**
- **Refusals,** against Fs1's 9. Each is named by cause.
- **Runaway text after `</reply>`,** counted per call: new `<lesson>`/`<example>` blocks, and prose. Fs1 had blocks in 20 of 74 calls. It is never read, so it costs only latency, but the arm's question is whether the bound teaches the reply to end.
- **Replies with no `</reply>`,** counted.
- **Hosts judged that weren't listed** (Fs1: 2).

**Verdicts, no worse than Fs1's on the same inputs:**
- suitability's grade (verdicts and rows; Fs1: 29 right, 6 wrong);
- the join: grounding and route (Fs1: 21 of 42, 27 of 40).

**Watch items:**
- **The vessel brace's stray line** (the targeted run's leak, "something that could receive the tea" judged as a thing). Under this form it isn't refused: it doesn't start `- [`, so it's read as reasoning. It is looked for in the reasons and counted.
- **Reasoning first moves verdicts:** the user's choice, pushed across the formats. So a verdict that differs from Fs1's is read for whether its reasoning got there, not only counted.
- **Reasoning length:** lines per item, and whether a long reasoning drifts into judging another thing.

**Bounds I add (mine, read beside the items above, never as the bar):**
- **Zero form refusals on the 9 rows Fs1 refused.** That's the small problem this arm is aimed at (a whole fix, kept even if other totals tie).
- **No more runaway blocks than Fs1.**

## The corpus run (2026-12-09)

Batches `triage-Fs2a-1..4` (`phrase: 'acts'`, `others: 'words'`), Fs1c's payloads with Fs2a's ask and texts: 74 calls, no errors. Joined as Fs1c was (B17d, R6). Output and scripts in the scratchpad's `F2a/` (`replies.txt`, `tally.mjs`, `join.txt`).

**Form:**
- **Refusals: 11 rows** (Fs1 9). Of Fs1's 9, five are now clean (T-1, T-11, T-28, T-33, T-35: Fs1's indented reason lines, and one host). Still refused: T-8 (a host judged), T-37 (at match, as before), T-41 (the candle: "- Verdict: yes" written as an item, under a reason that opens with the thing's name and gloss).
- **New: 8 replies with no `<reply>`** (T-3, T-4, T-13, T-19, T-26, T-29, T-30, T-32), 7 of them brace 2. Each is otherwise a clean reply: the items, the `Verdict:` lines, `</reply>`. The reader's demand for the opener is mine, not the user's design.
- **Runaway text: blocks in 9 of 74 calls** (Fs1 20). Prose after `</reply>` in 1, a second reply in 1. A bare extra `</reply>` after the reply in 40: never read, and harmless to the reader.
- **No reply lacked `</reply>`.**
- **Hosts judged: 1** (T-8; Fs1 2).

**Verdicts:** 30 right, 5 wrong (Fs1 29, 6) over the rows each graded. The wrong ones are Fs1's less T-12: T-10, T-20, T-25's cup, and T-34 and T-39's teapot as destination. Reasoning first moved almost no verdict.

**The join:** grounding 16 of 42, route 25 of 40 (Fs1 21, 27), no wrong "Yes". The drop is the 8 missing openers: six of them were rows Fs1 grounded right.

**A what-if (mine, no calls):** the same saved replies with `<reply>` put before the 8 that lack it, joined again: grounding 22 of 42, route 31 of 40, no wrong "Yes"; unrouted only T-8, T-37, T-41. It's what a reader that starts at the first item when the opener is missing would give.

**The reader changed (the user, 2026-12-09):** a reply with no `<reply>` is now read from its start. The saved batches, joined again under it: **grounding 22 of 42, route 31 of 40** (Fs1 21, 27; Gs3 30, 36), no wrong "Yes"; refused rows 3 (T-8, T-37, T-41). Output in the scratchpad's `F2a/join-reread.txt`. Deploy before the next run reads replies live.

**Watch items:**
- **The vessel brace's stray line:** none seen in the reasons.
- **Reasoning length:** every reason took one line; the carpet's two-line example wasn't followed once. The reasons are short ("a cup is a usual thing to pour coffee into").

**Against my bounds:** zero refusals on Fs1's 9 isn't met (3 remain, one at match); the runaway bound is met (9 against 20).

## How it was made

`scratchpad/S3/makeFs2a.mjs`: Fs1's texts with each reply line `- [h] verdict, reason` rewritten as `- [h] reason` and `  Verdict: verdict` (the carpet's reason split in two), `form: 'reasonFirst'` added; Fs1's ask with the Task and the closing sentence replaced. Then "one line for each" edited by hand. The drafts test reads every example by the form (`taughtDrafts.test.ts`): each passes.
