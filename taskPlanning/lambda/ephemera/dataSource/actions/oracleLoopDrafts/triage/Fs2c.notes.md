# Fs2c: suitability, arm C of the output format (Slice 4)

**Status (2026-12-09):** run on the corpus input ([results](#the-corpus-run-2026-12-09)). Built from Fs1 by [a script](#how-it-was-made); the reply's form is the one change. An independent arm from Fs1, not from Fs2a or Fs2b.

## What changes from Fs1

The user's frame (2026-12-09): a list format Micro gets right, **taught, not enforced** (no stop sequences), with **the reasoning before the verdict in every format**. Arm C is the house precedent the user picked out as worth trying over a list: free reasoning, then a fenced JSON block. The rule cell settled on it at 46 of 48, on single items.

**The form:**

````
A watering can is the usual thing to water from. A kettle holds water and can water the herbs, but it is an unusual choice.
```json
{
  "can1": "yes",
  "kettle1": "maybe"
}
```
````

- **The reasoning comes first,** in plain sentences, and isn't read by code. Each example's reasoning is Fs1's reasons for its things, run together as sentences.
- **The JSON is an object keyed by handle,** each value the verdict (mine). It's the least structure Micro has to get right: no field names, and no list to keep in step. The other shape I weighed was a list of `{"thing": …, "verdict": …}` objects, which is more to write and adds the word "thing" as a key.
- **No `<reply>` bound (mine):** the closing fence is this form's own bound, as in the rule cell's precedent. So C differs from A and B in two ways: the bound, and the item's form.
- **What the corpus run's failures become:**
  - An overflowing reason has the free text to run in.
  - An unlisted thing judged is still refused, by the contract.
  - Text after the first fenced object is never read.

**Departures, in the text (mine):**
- **The Task:** "Write your reply as in the examples below. First, in plain sentences, say why each thing written into an act does or does not suit its part, at whatever length that takes. Then write a json block that gives each thing's handle with its verdict."
- **"The lines judge exactly the things written into the acts, one line for each"** became "The json block judges exactly the things written into the acts, one entry for each."
- **The last sentence:** "Your reply is written as the reply inside an <example> is: the reasons, then the json block, and it ends at the block's closing ```."
- **The examples have no blank line between the reasons and the fence.** A text's reply lines must be non-empty (`isTextList`), and I left that check alone.

**The code (built, tested, not deployed):**
- `texts.form: 'fencedJson'` in the options. The examples' replies render as written, with no bound. The calls' replies are read by `readFencedVerdicts` ([fencedJson.ts](../../../../../../../lambda/ephemera/calibration/oraclePieces/triage/fencedJson.ts)).
- **The reader reads the first fenced block** tagged `json`, or untagged, that holds an object.
  - **A departure from the house splitter (mine):** `splitMarkdownReasoningAndJson` takes the **last** block. Here the known run-on is a new `<example>` carrying its own fence, so the last block could be a run-on's.
  - Keys may come bracketed or bare.
  - Each verdict's `reason` is left empty: the reasoning isn't given per thing.
- **Refused, each named:** no fenced object; JSON that doesn't parse, or isn't an object; no thing; a verdict other than yes, maybe or no; several handles in one key. Then the contract's own refusals.
- **Not caught:** a handle given twice. `JSON.parse` keeps the last value without a word, and I haven't parsed the JSON text by hand to catch it.

## The run

The same as Fs2a's and Fs2b's: Fs1's corpus input, **(c)** Fm1's corpus replies (`triage-Fm1c-1..4`, 42 rows), with the join. That's 74 calls in 4 batches, 30 s apart.

## Rubric (written before any run)

**Form first (the arm's question):**
- **Refusals,** against Fs1's 9, Fs2a's 3 (after the opener fix) and Fs2b's 8, each named by cause.
- **Runaway text after the fence,** counted per call: new `<lesson>`/`<example>` blocks, prose, and a second fence. Fs1 had blocks in 20 of 74 calls, Fs2a in 9, Fs2b in 0.
- **JSON faults,** counted by kind: no fence, an unclosed fence, a trailing comma, the reasoning written inside the block, a list where an object was taught.
- **Hosts judged that weren't listed** (Fs1 2, Fs2a 1, Fs2b 1).
- **The place calls** (brace 2: T-3, T-4, T-13, T-19, T-32): does a key name the moved thing in words, as Fs2b's `<item>` did?

**Verdicts, no worse than the other arms' on the same inputs:**
- suitability's grade (Fs1: 29 right, 6 wrong; Fs2a: 30, 5; Fs2b: 33, 5);
- the join: grounding and route (Fs1 21 and 27; Fs2a, re-read, 22 and 31; Fs2b 18 and 28).

**Watch items:**
- **Reasoning length,** in the free text (Fs2a's median reason was 51 characters, Fs2b's 134).
- **Does the reasoning cover every thing the block judges?** A verdict with no reasoning before it hasn't been reasoned first.
- **Reasoning first moves verdicts:** a verdict that differs from Fs1's is read for whether its reasoning got there.
- **The candle (T-41):** does it keep to the form?

**Bounds I add (mine, read beside the items above, never as the bar):**
- **Refusals no more than Fs2a's 3.**
- **Runaway blocks no more than Fs2a's 9.**

## The corpus run (2026-12-09)

Batches `triage-Fs2c-1..4`, Fs1c's payloads with Fs2c's ask and texts: 74 calls, no errors. Joined as the other arms were (B17d, R6). Output and scripts in the scratchpad's `F2c/` (`replies.txt`, `tally.mjs`, `join.txt`).

**Form:**
- **Refusals: 12 rows** (Fs1 9, Fs2a 3, Fs2b 8).
- **The main failure, 7 rows: the reply opens by writing the prompt again.** It gives the part's text, a `<lesson>` and an `<example>`, whose fenced block is then the first one in the reply. So the example's handles are read: [slate1] and [ball1] in T-4, T-7, T-10, T-33 and T-35; [flint1], [lens1] and [stone1] in T-28. T-11 copied the jug-and-vase example, swapping in [teapot1] for one key. In all, 12 of 74 calls open with the prompt's own text.
  - My reading: with no `<reply>` bound, the reply has no marked start, and Micro continues the text it was shown. A and B, both bounded, never did this.
- **A thing judged by words, as in Fs2b:** "teapot" (T-13, the place call), and "something sharp" (T-41, the candle: the other brace's words, as a key beside [candle1]).
- **Other refusals:** a host judged (T-8, as in every arm), [table1] judged on brace 1 (T-26), and T-37 refused at match (as before).
- **JSON faults: none.** Every call had a fence, and every block parsed.
- **Runaway after the fence:** `<lesson>`/`<example>` blocks in 8 calls (Fs2a 9, Fs2b 0), and some text after the block in 37.
- **Reasoning: long.** The median reasoning before the fence (not counting the 7 copies) was 396 characters, and the longest 1,571 (Fs2b's median reason 134). Some use Markdown headings and bold ("### Plain Sentences", "**Verdict:**"), with verdicts stated in the prose before the block.

**Verdicts:** 21 right, 4 wrong over the rows graded (fewer graded, with 12 refused). The wrong ones: T-2's table "maybe" as a target, T-20, T-25's cup, and T-34's teapot.

**The join:** grounding 19 of 42, route 24 of 40, no wrong "Yes" (Fs1 21 and 27; Fs2a, re-read, 22 and 31; Fs2b 18 and 28). The median call took 1,060 ms (Fs2b's 772).

**Watch items:**
- **Did the reasoning cover every thing judged?** Not counted. The copies aside, the replies I read reason about each thing.
- **The place calls:** T-3, T-4, T-19 and T-32's keys named [table1] (T-4 was refused for the copy); T-13's named "teapot".

**Against my bounds:** refusals 12, over Fs2a's 3, so not met. Runaway blocks 8 against 9: met.


## How it was made

`scratchpad/S4/makeFs2c.mjs`: Fs1's texts with each example's reply lines `- [h] verdict, reason` rewritten as their reasons run together as sentences, then a ```` ```json ```` block of `"h": "verdict"` entries, with `form: 'fencedJson'` added. Fs1's ask with the Task, the "one line for each" sentence and the closing sentence replaced. The drafts test reads every example by its form, and each passes, the corpus-word check included. A T-25 render is in the scratchpad, at `S4/Fs2c-T-25.txt`.
