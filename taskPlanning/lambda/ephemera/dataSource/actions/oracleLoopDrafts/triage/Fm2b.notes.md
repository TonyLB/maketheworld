# Fm2b: match, the holds sentence deleted (Slice 4)

**Status (2026-12-09):** run on the corpus ([results](#the-corpus-run-2026-12-09)). Built from Fm1 by [a script](#how-it-was-made); one sentence of the ask deleted is the one change.

## What changes from Fm1

**Deleted from the ask (my reading of the user's request, 2026-12-09; a misreading):** the user meant to delete my proposed second sentence and keep this one's first clause, which is [Fm2c](Fm2c.notes.md). The whole sentence: "A phrase describes each thing it fits, wherever that thing is and whatever it holds or is held by."

**Why (the user's reading):** the sentence parses two ways.
- (each thing it fits) modified by (wherever that thing is and whatever it holds or is held by). This was the intent: Gs1's notes give it "so a vessel isn't judged by its contents".
- ((each thing it fits) modified by (wherever that thing is)) and (whatever it holds or is held by). Here the phrase "describes" whatever holds the thing. On the phrase "the cup" alone, that's the saucer, "maybe, it might contain a cup", and on "the coffee", the box.

**Why a deletion, not a rewrite (the user, 2026-12-09):** match's scene no longer shows what holds what. Each thing is a bare line, with no "on", "in" or "holds". So a sentence about holding raises the topic where nothing else in the call does, and any rewording of it would still prompt that reasoning. The Role already says each thing "is judged by what it is, as a thing of its kind".

**Unchanged:** the rest of the ask and all of Fm1's texts (the jar lesson as Fm1 has it, not Fm2a's). Fm2b is an arm from Fm1, the common base, beside Fm2a, not after it.

**Kept, and watched (mine):** each thing's scene line ends "In everything the scene doesn't say, [saucer1] is as an ordinary saucer is", and the ask's next sentence says the same in general. An ordinary saucer holds a cup, so that line could prompt the same guess. If the saucer is still "maybe" without the deleted sentence, that line is the next to read.

## The run

As Fm2a's: Fm1c's corpus payloads (Pa7's parse replies, all 42 rows) with Fm2b's ask swapped in, about 81 calls in 4 batches; then Fs2b2 on Fm2b's replies by `replay-upstream`, about 75 calls in 4 batches; joined with B17d and R6. About 156 calls, 30 s between batches. No code change, so no deploy.

## Rubric (written before any run)

**First, the failure it's aimed at:** a holder judged "maybe" for the thing it might hold. In Fm1c (scratchpad `Fc/maybes-tagged.txt`):
- [saucer1] for "the cup": T-1, T-4, T-5, T-10, T-31, T-35 (brace 3), 6 lines.
- [box1] for "the coffee": T-28, T-29, T-39, 3 lines.
- the containers for "the drink": T-38, 5 lines.
- **Each read by hand.** How many are now "no", and what reason do the rest give? A reason citing "an ordinary saucer" points at the scene line (above).

**The other "might be there" guesses:** Fm2a's T-14 ("a cloth could cover a saucer", 3 lines), which Fm1c didn't have. Any guess of that kind, anywhere, is counted.

**Guards: the sentence's intended job, no worse than Fm1c:**
- **A thing still fits wherever it is, and whatever it holds:** "the cup" still "yes" for [cup1] where it's on the saucer and holds tea (T-1, T-4, T-5, T-31, T-35); "tea" still "yes" for both teas (T-10, T-11, T-25, T-31).
- **Phrases that fit several things:** T-24 (both cups), T-36 (lamp and candle), T-37 (fork, knife, spoon), each thing still at least "maybe".
- **Match's refusals:** T-37 refused under Fm1c ("[nothing else here]"); any new refusal.

**The join, against Fm1c with Fs2b2** (today's fold: grounding 24 of 42, route 32 of 40; Fm2a's was the same). With the (b) what-if beside it (31 and 34), read as the pipeline's distance to Gs3 (30 and 36), never as the bar, since (b) removes the very "maybe"s this arm aims at.
- Under today's fold, the rows the holder "maybe"s cost: T-1, T-4, T-5, T-28 and T-31 among them.
- **Noise:** T-40's fork moved on Fm2a's run with its text unchanged, so a single row's move on one run is within noise. Read row moves by their reasons, not their count.

**Bounds I add (mine, read beside the items above, never as the bar):**
- **At most 1 of the 6 saucer rows still "maybe".**
- **No row's grounding lost** against Fm1c with Fs2b2 for a reason the deletion could cause (a fitting thing dropped for where it is or what it holds).

## The corpus run (2026-12-09)

Batches `triage-Fm2b-1..4` (match, 81 calls) and `triage-Fs2b2-Fm2b-1, 2, 3x, 4` (Fs2b2 on Fm2b's replies). **Batch 3 was refused whole** (status 400): T-33's match reply judged "[spoon2] maybe, there might be another spoon", a thing not in the scene. Match's fan-in refuses that row, but `replay-upstream` copied the replies, and suitability's render threw on the unknown handle, a cell-data error that refuses the batch. Rerun as `3x` without T-33 (11 rows, 19 calls), and T-33 counted as refused. The gap is booked on the plan. Joined with B17d and R6. Output and scripts are in the scratchpad's `F2mb/`.

**"Maybe" lines:** 43 (Fm1c 44, Fm2a 33): named 32 (26), class 3 (7), added 8 (11).

**The holder "maybe"s: mostly still there, and moved.**
- **[saucer1] for "the cup":** still "maybe" in 5 of the 6 rows (T-1, T-4, T-5, T-10, T-35; gone in T-31), with the same reasons ("the scene does not specify what is on the saucer, it could be a cup"). New in T-17.
- **"The coffee":** [box1] is gone from T-28, T-29 and T-39, but [mug1] took its place in each: "it might be in the mug".
- **"The drink":** all five containers still "maybe" (T-38), as in Fm1c.

**New "maybe"s on things that fit the phrase, where Fm1c said "yes":**
- **"tea"** for both teas, "maybe, it could be this tea": T-10, T-11, T-25.
- **T-23, "the china cup":** [cup1], the tin cup, "maybe, its material isn't specified" (as in Fm2a).
- **T-24, "the cup":** both cups "maybe, its specific type isn't given" (as in Fm1c).
- **T-33, "the spoon":** an invented [spoon2], "there might be another spoon".

**Refusals at match: 3** (Fm1c 1): T-37 as before, and T-36 newly, each with a bracketed "[nothing else here]"; T-33's invented spoon.

**Suitability (Fs2b2):** 34 right, 3 wrong, over fewer rows (T-10's teapot, T-20, T-34).

**The join, today's fold: grounding 23 of 42, route 28 of 40** (Fm1c with Fs2b2: 24 and 32). No wrong "Yes" or "No".
- **Gained:** T-31 (the saucer gone).
- **Lost:** T-17 (the saucer new) and T-23 (the tin cup) on grounding and route; T-33 and T-36 on route (refused).

**Under (b): 30 and 32** (31 and 34). T-10 lost on grounding; T-33 and T-36 on route.

**Against my bounds:** saucer rows still "maybe" 5 of 6, against at most 1: not met. Rows lost for a reason the deletion could cause: T-17 (the saucer) and the teas' "yes" turned "maybe": not met.

**My reading:**
- **The sentence wasn't the holder "maybe"s' main cause.** Without it, the saucer held in five rows and the box's guess moved to the mug. The cause lies elsewhere: the "ordinary saucer" scene line (the watch item above), the named instruction's own "might be calling by its name, or might not, is maybe", or Micro's habit.
- **Its first clause was doing work.** "A phrase describes each thing it fits" told match to say "yes" to every thing that fits. Without it, "maybe" spread to things that do fit: both teas for "tea", both cups for "the cup". So the deletion took out the half of the sentence that worked along with the half that misled.
- **This points at a rewrite that keeps the first clause alone,** "A phrase describes each thing it fits.", with the holding qualifiers gone. That's a proposal (mine), not run.

## How it was made

`scratchpad/S5/makeFm2b.mjs`: Fm1's ask with the sentence matched exactly once and removed, with its leading space; Fm1's texts copied unchanged. The drafts test reads every example (`taughtDrafts.test.ts`), and each passes. A T-25 render is in the scratchpad, at `S5/Fm2b-T-25.txt`.
