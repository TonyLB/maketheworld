# Fm2d: match, jar3's "maybe" given its kind half (Slice 4)

**Status (2026-12-10):** run on the corpus ([results](#the-corpus-run-2026-12-10)). Built from Fm1 by [a script](#how-it-was-made); one reply line is the one change.

## What changes from Fm1

**In the named text's jar example (the user, 2026-12-10):**
- Fm1: "- [jar3] maybe, its colour isn't given."
- Fm2d: "- [jar3] maybe, it is a jar, and its colour isn't given."

**Why:** the user's design for jar3 was a thing of the phrase's kind with a described detail left open. The written line kept only the second half. "It is a jar" is the slot that limits the template to things of the phrase's kind. For "the cup", a saucer can't fill it truthfully, which leaves the kind-denial "no" as the template that fits. Without the slot, "X isn't given" fits any thing, which matches how "maybe" spread in [Fm2c](Fm2c.notes.md#why-maybe-moves-the-four-match-runs-read-together-2026-12-09): the saucer's "the scene does not specify what is on the saucer", and T-8's hammer.

**Unchanged:** the ask and everything else in both texts. It's an arm from Fm1, the common base, beside [Fm2e](Fm2e.notes.md), which labels every line and includes this change.

## The run

As Fm2c's: Fm1c's corpus payloads (all 42 rows) with Fm2d's texts swapped in, about 81 calls in 4 batches. Then Fs2b2 on Fm2d's replies by `replay-upstream`, about 75 calls in 4 batches, joined with B17d and R6. That's about 156 calls, 30 s between batches. No code change, so no deploy.

## Rubric (written before any run)

**First, what it should show, read against Fm1c:**
- **The saucer for "the cup"** (T-1, T-4, T-5, T-10, T-31, T-35; "maybe" in all 6 in Fm1c): fewer "maybe"s, and the ones that remain read by their shape. A "maybe" that claims the kind ("it is a cup, and …") is the template followed. One with only "… isn't given" or "the scene doesn't specify" is the old shape.
- **Spreads of T-8's kind:** "maybe" on things the phrase plainly isn't ("the scene doesn't specify if it's a table"). None expected.

**Guards, no worse than Fm1c:**
- **Things that fit stay "yes":** both teas for "tea" (T-10, T-11, T-25, T-31), [cup1] for "the cup".
- **The steady "maybe"s,** not targeted by this line: T-36 ("the light"), T-37 ("a piece of cutlery"), T-38 ("the drink"). They're read only for movement.
- **T-23, "the china cup":** [cup1], the tin cup, "no".
- **Things not in the scene:** none judged. **Match's refusals:** Fm1c had 1 (T-37).

**The join, against Fm1c with Fs2b2** (today's fold: 24 of 42, 32 of 40), with (b) beside it (31 and 34) and Gs3 (30 and 36). Neither is the bar. A single row's move is read by its reason.

**Bounds I add (mine, read beside the items above, never as the bar):**
- **The saucer "maybe" in at most 3 of the 6 rows.**
- **No "maybe" on a thing outside the phrase's kind** whose reason is only an unsaid detail.

## The corpus run (2026-12-10)

Batches `triage-Fm2d-1..4` (match) and `triage-Fs2b2-Fm2d-1..4` (Fs2b2 on Fm2d's replies) had no errors and judged no thing outside the scene. They were joined with B17d and R6. Output is in the scratchpad's `F2md/`, and the line tally is `maybe/lines2.mjs`.

**Named "maybe"s:** 24 (Fm1c 26).

**The saucer for "the cup":** "maybe" in T-1, T-8, T-10, T-31 and T-35, so 5 rows (Fm1c 6). Every reason is still the old shape: "the scene does not specify what the saucer holds, so it might be holding a cup". T-8's is "it is a vessel, but it is not a cup", with a "maybe" verdict anyway.

**The template was followed where it didn't apply.** T-23, "the china cup": "[cup1] maybe, it is a cup, but its material isn't specified as china". The scene calls [cup1] a red tin cup. This is jar3's line, both halves, used on a thing whose detail the scene does give.

**Other moves:**
- T-24's two cups are "yes" (Fm1c "maybe").
- "The coffee"'s guess moved from the box to the mug (T-28, T-29).
- T-29's mug is "maybe" for "the cup" ("similar to a cup").
- The T-8 spread to the hammer and the candle didn't recur.

**The steady "maybe"s are unchanged:** T-36, T-37 ("[fork1] maybe, it is a piece of cutlery") and T-38.

**Refusals:**
- At match: T-37 and T-38, each with a closing "- [nothing else here]" in brackets (Fm1c: T-37, the same slip).
- At suitability: T-39 and T-41, a reply with no thing judged.

**Match grade:** 24 right, 16 wrong. **Suitability (Fs2b2):** 28 right, 3 wrong, 4 malformed.

**The join, today's fold: grounding 25 of 42, route 30 of 40** (Fm1c with Fs2b2: 24 and 32). No wrong "Yes" or "No".
- Grounding gained T-4, T-5 and T-24, and lost T-8 and T-23.
- Route gained T-4, and lost T-23, T-38 and T-39 (two of those three are refusals).

**Under (b): 31 and 32** (31 and 34).

**Against my bounds:**
- The saucer in at most 3 of 6 rows: 5, not met.
- No "maybe" outside the phrase's kind with only an unsaid detail: not met (the saucer).

**My reading:** the kind half alone doesn't limit the template. Micro took the shape, "it is a …, and its … isn't given", where it fits the shape (T-23), and kept the saucer's old reason where it doesn't. Nothing in the call makes it settle the kind first.

## How it was made

`scratchpad/S5/makeFm2de.mjs`: Fm1's ask copied, and Fm1's texts with jar3's reply line matched exactly once and replaced. The drafts test reads every example (`taughtDrafts.test.ts`), including the corpus-word check, and each passes. A T-25 render is in the scratchpad, at `S5/Fm2d-T-25.txt`.
