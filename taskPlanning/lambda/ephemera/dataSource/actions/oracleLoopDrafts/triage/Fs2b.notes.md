# Fs2b: suitability, arm B of the output format (Slice 4)

**Status (2026-12-09):** run on the corpus input ([results](#the-corpus-run-2026-12-09)). Built from Fs1 by [a script](#how-it-was-made); the reply's form is the one change. An independent arm from Fs1, not from Fs2a.

## What changes from Fs1

The user's frame (2026-12-09): a list format Micro gets right, **taught, not enforced** (no stop sequences), with **the reasoning before the verdict in every format**. Arm B is the user's sketch of XML-style entries: `<item>`, `<reasoning>`, `<verdict>`.

**The form:**

```
<reply>
<thing>
<item>kettle1</item>
<reasoning>a kettle holds water and can water the herbs, but it is an unusual choice.</reasoning>
<verdict>maybe</verdict>
</thing>
</reply>
```

- **The fields and their order are the user's:** `<item>` gives the handle bare, as in the user's sketch, then `<reasoning>`, then `<verdict>`.
- **The `<thing>` wrapper is mine.** It holds one thing's three fields, so a field Micro skips can't shift the later fields onto the next thing.
- **The `<reply>` bound is mine for this arm.** It's taken from arm A, so A and B differ only in how an item is written. Arm A's run gave two readings on it: runaway blocks fell to 9 of 74 (Fs1 20), and 8 replies left out the opener. Like A's, B's reader accepts a missing opener.
- **What the corpus run's failures become:**
  - An overflowing reason has `<reasoning>` to run on in.
  - An unlisted thing judged is still refused, by the contract, as in A.
  - Text after `</reply>` is never read.

**Departures, in the text (mine):**
- **The Task:** "Write your reply as in the examples below: a <thing> for each act. In it, <item> gives the thing written into the act by its handle, then <reasoning> gives why it does or does not suit its part, at whatever length that takes, then <verdict> gives the verdict."
- **"The lines judge exactly the things written into the acts, one line for each"** became "The reply judges exactly the things written into the acts, one <thing> for each."
- **The last paragraph's last sentence,** as in Fs2a: "Your reply is written as each example's reply is: from <reply> to </reply>, and it ends at </reply>."
- **Each example reply:** Fs1's reason and verdict, moved into the fields. No verdict or reason changed. Every reason is one line, as in Fs1; Fs2a's two-line carpet wasn't followed once, so I haven't carried it over.

**The code (built, tested, not deployed):**
- `texts.form: 'thingTags'` in the options. Like A's form, it bounds the examples' replies in the render. The calls' replies are read by `readThingTags` ([thingTags.ts](../../../../../../../lambda/ephemera/calibration/oraclePieces/triage/thingTags.ts)).
- **The reader reads only the tags:**
  - It reads from `<reply>` to `</reply>`: from the start where the opener is missing, to the end where the closer is.
  - A thing runs from `<thing>` to `</thing>`, or to the next `<thing>` where one isn't closed.
  - A field runs to its closing tag, or to the next field's tag.
  - Text before the first `<thing>` is read past. With no `</reply>`, the things end at the first text between two of them.
  - The handle may come bracketed or bare.
- **Refused, each named:** no thing; a thing with no `<item>`; no `<verdict>`; a verdict with no yes, maybe or no; a thing judged twice; several handles in one item. Then the contract's own refusals: a thing listed and not judged, a thing judged and not listed.
- `isBounded` and `readSuitsReply` in [suitability.ts](../../../../../../../lambda/ephemera/calibration/oraclePieces/triage/suitability.ts) pick the bound and the reader by form, for the render, the contract and the drafts test alike.

## The run

The same as Fs2a's: Fs1's corpus input, **(c)** Fm1's corpus replies (`triage-Fm1c-1..4`, 42 rows), with the join. That's 74 calls in 4 batches, 30 s apart, set beside Fs1 and Fs2a on identical match replies.

## Rubric (written before any run)

**Form first (the arm's question):**
- **Refusals,** against Fs1's 9 and Fs2a's 3 (after the opener fix), each named by cause.
- **Runaway text after `</reply>`,** counted per call: new `<lesson>`/`<example>` blocks, prose, and a stray extra `</reply>`. Fs1 had blocks in 20 of 74 calls, Fs2a in 9. My earlier worry: a reply built of tags looks more like the prompt's own scaffolding, so carrying on into another `<example>` could get easier.
- **Missing tags,** counted by kind: the `<reply>` opener (Fs2a 8), `</reply>`, `</thing>`, a field's closing tag. They're read past, so the reply isn't refused, but each is counted.
- **Hosts judged that weren't listed** (Fs1 2, Fs2a 1).

**Verdicts, no worse than Fs1's and Fs2a's on the same inputs:**
- suitability's grade (Fs1: 29 right, 6 wrong; Fs2a: 30, 5);
- the join: grounding and route (Fs1: 21 of 42 and 27 of 40; Fs2a, re-read: 22 and 31).

**Watch items:**
- **Reasoning length:** does `<reasoning>` take more than Fs2a's single lines, and does a longer reasoning drift into judging another thing?
- **Reasoning first moves verdicts:** a verdict that differs from Fs1's is read for whether its reasoning got there.
- **The candle (T-41):** under Fs2a, the reason opened with the thing's name and gloss, and the verdict became a list item. Here: does it keep to the fields?

**Bounds I add (mine, read beside the items above, never as the bar):**
- **Refusals no more than Fs2a's 3.**
- **No more runaway blocks than Fs2a's 9.**

## The corpus run (2026-12-09)

Batches `triage-Fs2b-1..4`, Fs1c's payloads with Fs2b's ask and texts: 74 calls, no errors. Joined as Fs1c and Fs2a were (B17d, R6). Output and scripts in the scratchpad's `F2b/` (`replies.txt`, `join.txt`, `len.mjs`).

**Form:**
- **Refusals: 8 rows** (Fs1 9, Fs2a 3 after the opener fix).
  - **Six are one new failure:** a thing judged by its plain word in `<item>`, with no handle: "saucer" (T-3, T-32), "cup" (T-4), "teapot" and "screwdriver" (T-13), "hammer" (T-19). Each is the **other** brace's thing, the one being moved, not the [table1] the act lists.
    - All are brace 2, the place call ("slide the saucer across [table1]"). They're the same calls where Fs2a dropped the opener.
    - In four of them, [table1] isn't judged at all.
    - My reading, unconfirmed: the tag's name `<item>` reads as the act's item, the thing being moved.
  - T-8 judges a host (as in Fs1 and Fs2a), and T-37 is refused at match (as before).
  - **T-41 (the candle)** wrote back the Task's sentence with [candle1] put in place of the tags, then a reasoning without tags: no thing read.
- **Runaway text: no blocks at all** (Fs1 20 calls, Fs2a 9). After `</reply>`: a stray extra `</reply>` in most calls, and a second `<reply>` in 4. Neither is read.
- **Missing tags: none.** Every reply had its opener and its `</reply>`, and every thing its fields.
- **Hosts judged:** 1 (T-8).

**Verdicts:** 33 right, 5 wrong over the rows graded (Fs1 29, 6; Fs2a 30, 5). The wrong ones: T-10, T-20, T-25's cup, and T-34's teapot, as before; new, T-2's table "no" for its target. T-12 and T-39 are now right.

**The join:** grounding 18 of 42, route 28 of 40, no wrong "Yes" (Fs1 21 and 27; Fs2a, re-read, 22 and 31). Unrouted: the 8 refused rows.

**Watch items:**
- **Reasoning length: the field was used.** The median reason was 134 characters (Fs2a 51), and the longest 309. 70 of 113 reasons run past one sentence (Fs2a 14 of 111).
- **The candle:** didn't keep to the fields (above).

**Against my bounds:** refusals 8, over Fs2a's 3, so not met. Runaway blocks 0 against 9: met.


## How it was made

`scratchpad/S4/makeFs2b.mjs`: Fs1's texts with each reply line `- [h] verdict, reason` rewritten as `<thing>`, `<item>h</item>`, `<reasoning>reason</reasoning>`, `<verdict>verdict</verdict>`, `</thing>`, and `form: 'thingTags'` added. Fs1's ask with the Task, the "one line for each" sentence and the closing sentence replaced. The drafts test reads every example by its form (`taughtDrafts.test.ts`), and each passes, the corpus-word check included. A T-25 render is in the scratchpad, at `S4/Fs2b-T-25.txt`.
