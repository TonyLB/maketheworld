# Fs2b2: suitability, arm B's candidate variant (Slice 4)

**Status (2026-12-09):** run on the corpus input ([results](#the-corpus-run-2026-12-09)). Built from Fs2b by [a script](#how-it-was-made); "candidate" language is the one change.

## What changes from Fs2b

**The user (2026-12-09), after arms B and C:** `<candidate>` and "candidate" language throughout may do better than `<item>` and "thing". The aim is B's main failure: in six place calls, `<item>` held the moved thing's word, such as "saucer" for "slide the saucer across [table1]", instead of [table1]. B is the form the user and I both read as having the most promise: it's clean in form, and its gap to A sits mostly in that one failure.

**The form:**

```
<reply>
<thing>
<candidate>pail1</candidate>
<reasoning>a pail holds water and is lifted and turned out.</reasoning>
<verdict>yes</verdict>
</thing>
</reply>
```

**What "candidate" replaces:** "thing", wherever it means the thing being judged, the one written into an act. That covers the Role, the Task, the verdict and "on its own" paragraphs, the "judges exactly" sentence, the closing paragraph, the part label ("The candidate's part in the act"), each part's instruction, and each lesson. The script lists every replacement.

**Where "thing" stays (mine):**
- **The scene's things,** including the "The things:" lists, which code renders. Not every thing in the scene is a candidate, and "The scene can show more things, such as what holds them" now says so more plainly.
- **"Things of its kind" and "the usual thing for it":** kinds in general, not the candidate.
- **The reasoning in the examples** ("a pail is a usual thing to …"): plain speech, left as Fs2b's.
- **The `<thing>` wrapper.** I've kept the name so `<candidate>` is the only tag that changes. That leaves a "thing" in the reply's form ("a <thing> for each act"). The alternative is a wrapper name that isn't "thing" or "candidate", such as `<judgment>`. That would be a second change, mine, so I haven't made it.
- **"The lines judge …" and "each gets its own line"** in two lessons are carried over from Fs1, through Fs2b, as they were. They're stale under the tagged form, but changing them would be another change.

**The code (built, tested, deployed 2026-12-09):**
- `texts.form: 'candidateTags'`: Fs2b's reader, with the handle read from `<candidate>`. `readThingTags` takes the handle's tag, `item` by default, and a missing one is named by its tag ("a <thing> with no <candidate>").
- It's bounded by `<reply>` as Fs2b's form is.

## The run

The same as the other arms': Fs1's corpus input, **(c)** Fm1's corpus replies (`triage-Fm1c-1..4`, 42 rows), with the join. That's 74 calls in 4 batches, 30 s apart.

## Rubric (written before any run)

**First, the failure it's aimed at:**
- **B's five place calls** (brace 2 of T-3, T-4, T-13, T-19 and T-32): does `<candidate>` hold [table1]? Each one is read.
  - If most of them close, the name was the cause.
  - If several still name the moved thing, the cause is more likely the place call itself: the act shows the other thing as plain words (`others: 'words'`). That would point the next arm there, not at the wording.
- **Any other `<candidate>` holding a word, not a handle,** wherever it falls (C's "something sharp" on the candle).

**Form, no worse than Fs2b's:**
- refusals (Fs2b 8, Fs2a 3);
- runaway blocks (Fs2b 0);
- missing tags (Fs2b 0);
- hosts judged (Fs2b 1).

**Verdicts and the join, against Fs2b and Fs2a:**
- suitability's grade (Fs2b: 33 right, 5 wrong);
- grounding and route (Fs2b 18 and 28; Fs2a, re-read, 22 and 31).

**Watch items:**
- **Hosts:** "candidate" may set what's listed apart from the scene's other things more clearly. T-8's host is the one to read.
- **Reasoning length** against Fs2b's median of 134 characters, and whether the reasoning starts calling things "candidates".

**Bounds I add (mine, read beside the items above, never as the bar):**
- **At most one of the five place calls still names the moved thing.**
- **Refusals no more than Fs2a's 3.**

## The corpus run (2026-12-09)

Batches `triage-Fs2b2-1..4`, Fs1c's payloads with Fs2b2's ask and texts: 74 calls, no errors. Joined as the other arms were (B17d, R6). Output and scripts are in the scratchpad's `F2b2/` (`replies.txt`, `join.txt`).

**The aimed-at failure, closed:**
- **B's five place calls** (brace 2 of T-3, T-4, T-13, T-19, T-32) all hold [table1] in `<candidate>`, each judged "yes". So the tag's name was the cause, not `others: 'words'`.
- **No `<candidate>` holds a plain word** (Fs2b 6). The one word-handle left is the candle's, below, and it's outside the tags.

**Form:**
- **Refusals: 2 rows** (Fs2b 8, Fs2a 3).
  - **T-37:** refused at match, as before.
  - **T-41 (the candle):** brace 2 wrote its fields as bold lines, `**[candidate]: sharpblade**`, judging a tool that isn't in the scene. Brace 1 kept the form.
- **Runaway blocks: none** (Fs2b 0). After `</reply>`, a stray extra `</reply>` again, and one call with prose after it. Neither is read.
- **Missing tags: none.**
- **Hosts judged: none.** T-8 now grounds right (cup1, table1), where Fs1, Fs2a and Fs2b all judged its host.

**Verdicts:** 38 right, 4 wrong (Fs2b 33 and 5; Fs2a 30 and 5). The wrong ones are T-10's teapot, T-20's table, T-25's cup and T-34's teapot, all as in earlier arms. Fs2b's new miss, T-2's table, is right again.

**The join:** grounding 24 of 42, route 32 of 40, no wrong "Yes" (Fs2b 18 and 28; Fs2a, re-read, 22 and 31). Every arm so far has the same four rows wrong "Yes" after the guard (T-16, T-20, T-26, T-30), but the branch catches them.
- **The route misses:** T-37 and T-41 are unrouted (refused). Five rows defer needlessly (T-1, T-3, T-4, T-28, T-40), as in Fs2a. T-3 and T-4 now ground their place call right, but they defer on brace 1's two candidates (cup1|saucer1).

**Watch items:**
- **Reasoning length:** median 145 characters, longest 350 (Fs2b 134, 309).
- **"Candidate" in the reasoning:** 2 reasons use the word (Fs2b 1). It didn't leak into the reasoning.
- **Unlisted things judged:** 13 judgments over 8 rows (Fs2b 12 over 7), such as [saucer1] judged "no" beside [table1] on the place calls of T-5, T-10 and T-31. The grade sets them aside.

**Against my bounds:** none of the five place calls still names the moved thing (bound: at most one), met. Refusals 2 against 3, met.


## What-if: the named fold (2026-12-09)

Raised by the user from T-28 (FG-8 on the plan): the player's naming should weigh in whether a match's "maybe" changes the route. Fs2b2's saved batches, joined again with the fold swapped for named braces only (class and added unchanged), no calls. The rules are mine.

- **(a) A named "yes" stands, a named "maybe" takes the lower of match and suitability:** grounding 28 of 42, route 33 of 40. Grounding gains T-5, T-10, T-28 and T-31; route gains T-28. Nothing lost.
  - T-1 and T-4 keep cup1|saucer1: suitability called the saucer "yes" for picking up and putting down.
- **(b) A named brace with a "yes" match drops its "maybe"s:** grounding 31 of 42, route 34 of 40 (Gs3 30, 36). Grounding gains T-1, T-4, T-5, T-10, T-28, T-31 and T-35; route gains T-4 and T-28. Nothing lost.
  - The route still misses T-37 (refused at match) and T-41 (the candle's form), and T-1, T-3 and T-40 defer by the branch, as they do under Gs3.
- **Neither moves a wrong "Yes" or a wrong "No"** (0 and 0; the guard's 4 wrong "Yes" are the same rows).
- **The limit:** (b) ignores suitability on a named brace. It would get wrong a named phrase that's truly split between a sure thing and an unsure one, and the corpus may not hold such a row.

The method: `combineCli.ts` bundled in the scratchpad (`fold/`), `foldEntry` and `FOLD_BY_TAG` swapped in the bundle; the unswapped bundle gives today's 24 and 32. The source is unchanged.

## How it was made

`scratchpad/S4/makeFs2b2.mjs`: Fs2b's texts and ask, with each replacement of "thing" by "candidate" listed one by one, each matched exactly once. `<item>` becomes `<candidate>` in every example reply, and `form: 'candidateTags'` is set. The drafts test reads every example by its form, and each passes, the corpus-word check included. A T-25 render is in the scratchpad, at `S4/Fs2b2-T-25.txt`.
