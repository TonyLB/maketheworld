# Triage: parse, then grounding

**Status (2026-12-07):** opened. Next: the open decisions with the user (TP-1 to TP-8), then Slice 1, the parse piece. Nothing built.

A sub-plan of the [grounding reader plan](AGENT.triageGroundingReader.planning.md), which is blocked on this prototype and its results (the user, 2026-12-07: its gate "The parse and grounding split"). That plan's grounding call (`triageGrounding`) does two jobs in one prompt:
- **Bracketing:** `Mentions:` and `In full:`, the player's command with each thing braced and what the act needs added.
- **Grounding:** `Considered:`, each brace judged against the scene's things.

This plan prototypes the two as separate prompts run in sequence:
- **`parse`:** the bracketing, from the player's words and the plan alone, with no scene.
- **`grounding`:** the verdicts, given parse's sentence and the scene, with a suitability verdict beside each description verdict.

Code then builds the step from them, as today.

**Why** ([split.notes.md](oracleLoopDrafts/triage/split.notes.md)):
- `In full:` keeps reading the scene whatever it is told: G60 adds "where it is" to takes, and G61 and G62's `Implicit:` outlet didn't drain it. Leaving the scene out removes the cause, where instructions haven't.
- **G60's 37 misses, sorted by step:** parse alone 15, grounding alone 12, both 10. The scene-driven ones, which the split fixes by its design, are 10 (T-17, T-18, T-37 in every run, T-33 once): about 3 cells a run, taking G60's 29, 30, 30 to about 33, against the high-water mark of 32 (my estimate). More than that depends on the shorter prompts helping, which is untested.
- **Each step measured on its own:** parse by its bracketing, grounding fed a fixed parse. Today every draft is judged on the whole, and its noise hides which line moved.

**What the prototype must answer:** does the split beat G60 on grounding and the route at the join, while keeping G60's gains (the pours' sources 12 of 12, destinations 6 of 6, tools 12 of 12)? The answer lifts the reader plan's gate, one way or the other. Choosing what follows is the user's.

**Out of scope:**
- **Production wiring.** The prototype lives on the calibration probe, as every triage piece does.
- **What reads the suitability verdict.** It is recorded and graded only (the user, 2026-12-06).
- **A third, suitability-only call.** Only if a run shows suitability leaking into the description verdicts (the user, 2026-12-06).
- **Improvisation,** as in the reader plan.

## Getting Started

1. Skim [`taskPlanning/AGENT.md`](../../../../AGENT.md) for how task plans work.
2. Read [split.notes.md](oracleLoopDrafts/triage/split.notes.md): the case, G60's misses by step, the corpus questions, and the talk's decisions.
3. Read the reader plan's [Status](AGENT.triageGroundingReader.planning.md) and these items under its Slice 4b:
   - its GR-6 row (Open decisions);
   - "Draft G60", the prompt to beat;
   - "Rebuilt as its own line" (the `Implicit:` line);
   - "Draft G62";
   - "Booked: talk with the user about scene renders and `In full:`";
   - "T-22 and T-41: the wick braced", including the grade's blind spot.
4. Read the drafts:
   - [G60.ask.txt](oracleLoopDrafts/triage/G60.ask.txt) and [its notes](oracleLoopDrafts/triage/G60.notes.md): both new prompts start from it, its rubric's measures (PA, 6b, the take places) are this plan's guards, and its stage runs are the template;
   - [G62.notes.md](oracleLoopDrafts/triage/G62.notes.md): the `Implicit:` line's last run;
   - [considered.notes.md](oracleLoopDrafts/triage/considered.notes.md): GR-6, each thing judged by the brace's words alone, and why (T-24, T-11, T-5, T-8).
5. Read calibration [AGENT.md](../../../../../lambda/ephemera/calibration/AGENT.md):
   - "Piece probe": registering a piece, its view, options and cells;
   - "Piece views" and "Scene renders": `shows: 'none'`, and the `show` option `knowledgeOf` reads;
   - "Triage's grounding alone", with "The lines";
   - "The join of the three".
6. Read the code this plan builds on, in [`calibration/oraclePieces/triage/`](../../../../../lambda/ephemera/calibration/oraclePieces/triage/):
   - **`grounding.ts`:** `triageGrounding`, its view (`TRIAGE_GROUNDING_VIEW`), `renderTriageGrounding`, `triageGroundingContractOn`, `gradeTriageGrounding`. It takes no options (`parseTriageGroundingOptions`).
   - **`triage.ts`:** `triageRenderOn`, which always renders a scene. [`shownScene`](../../../../../lambda/ephemera/calibration/pieceProbe/viewedRender.ts) throws on `shows: 'none'`, so parse's render must leave the scene out itself.
   - **`groundingLines.ts`:** `readGroundingLines`, which reads the `In full:` sentence and its `Considered:` block from one reply; the `Implicit:` line; the pairing of braces with entries.
   - **`groundingStep.ts`:** `buildGroundingStep`, the builder, from the lines to `says`, `matched` and `improvised`.
   - **`combine.ts` and `combineCli.ts`:** the join. It reads grounding batches by piece (`GroundingPiece`, `'triage' | 'triageGrounding'`), each by its own render and contract.
   - **`corpus.ts`:** the rows (the user's).
7. **Testing doc:** [`lambda/ephemera/AGENT.md`](../../../../../lambda/ephemera/AGENT.md); if commands conflict, follow it. From `lambda/ephemera/`: `npm run test -- --watchAll=false </dev/null` and `npx tsc --noEmit </dev/null`. **Baseline:** both pass before the first edit (calibration 1,668 tests, 2026-12-06).
8. **Probes:** `npm run invoke-probe` with the `mtw-dev-agent` profile (calibration AGENT.md "Access"). The user deploys. Batches run in the background, 30 seconds apart; results go to a scratchpad file read with `jq`; saved batches are copied to `triage/batches/`.

## The design (proposed; the direction the user's)

**`parse`** (new piece):
- **Sees:** the plan (the player's command) and its own instructions only: no scene (`shows: 'none'`), and none of `Considered:`'s instructions.
- **Replies:** `Mentions:` and `In full:`, as G60 writes them.
- **Is graded by its bracketing:** braces by tag and part, places added to takes, the pours' sources and destinations, tools, the player's braces kept, copy faults. Each is a measure from the G-draft rubrics; with reference bracketings (TP-3), it is also graded against them.

**`grounding`** (new piece, beside `triageGrounding`):
- **Sees:** the scene, as `triageGrounding` sees it (explicit, without securing); the plan; and parse's `In full:` sentence, its `added` tags written as `class` (the user). Code keeps each brace's provenance for the builder and the grade.
- **Gets each entry's heading from code:** the reply fills in an entry, it never copies a heading (`"class(tool): for cutting the wick":`, tag and part kept).
- **Under each heading, the reply gives:** each thing one might reach for, with its description verdict (yes, no or maybe, with a reason, as today) and a suitability verdict on its own labelled line (TP-5).
- **Its instructions:** none on choosing `named`, `class` or `added`.
- **Its result:** code reads the description verdicts into entries (GR-6's count) and builds the step with today's builder, the sentence taken from parse. The result is `triageGrounding`'s, so the join and its route grading run unchanged.

**`Implicit:`** never reaches grounding (mine). Whether parse keeps the line is TP-7.

## Recommended order

Pending work is `[ ]`, done is `[X]`; nested lines are a slice's parts, each checked as it lands.

1. [ ] **Open decisions with the user** (below): TP-1 to TP-8, before any code.
2. [ ] **Slice 1, the parse piece** (code, no calls):
   - [ ] Registered under TP-1's name, with its view `shows: 'none'`: a render of the plan alone, with no scene section.
   - [ ] Its contract reads `Mentions:` and `In full:` with the reader's line reading (`labelledValue`, the first line wins, GR-2) and needs no `Considered:` block.
   - [ ] Its grade: the bracketing aspects, plus the reference bracketing where TP-3 gives one.
   - [ ] Tests: the render holds no scene; G60's saved replies, cut to their first two lines, read and grade as their bracketing does by hand (T-17's added place, T-10's source, T-29's dropped cup).
   - [ ] Calibration AGENT.md: the piece's entry. The user deploys.
3. [ ] **Slice 2, the parse draft** (`Pa1`; the series name is mine): from G60's `Mentions:` and `In full:` instructions, lessons and examples. Scene-specific wording goes, and `Considered:` with it. Rubric first, to the user; stage runs as G60's.
   - [ ] Drafted, with its notes and rubric.
   - [ ] **Run. Target:** no place added to a take (T-17, T-18, T-37, T-33).
   - [ ] **Guards:** G60's pours (sources 12 of 12, destinations 6 of 6), tools (12 of 12), "something sharp" clean, and the player's braces kept (T-29's cup).
   - [ ] **Results:** in its notes, the iterations table, and here.
4. [ ] **Slice 3, the grounding piece** (code, no calls):
   - [ ] Registered under TP-1's name, taking parse's sentences by TP-2's way.
   - [ ] **Its render:** the scene, the plan, the `In full:` sentence with `added` shown as `class`, and the code-written headings (TP-4).
   - [ ] **Its contract:** reads each entry's verdicts under its heading, and the suitability lines (TP-5); builds with `buildGroundingStep`, the sentence and its tags from parse; gives `TriageGrounding`.
   - [ ] **The join reads its batches:** `GroundingPiece` and `combineCli.ts`'s allowed pieces gain it.
   - [ ] **The grade:** today's grounding grade, plus suitability tallied (filled, and how it splits). No suitability verdict changes the grade.
   - [ ] **Tests**, including a cross-check. G60's saved replies, split into the sentence (as parse's) and the `Considered:` entries (as grounding's), build the same steps as today. A difference is named.
   - [ ] Calibration AGENT.md: the piece's entry. The user deploys.
5. [ ] **Slice 4, the grounding draft** (`Gs1`; the series name is mine): from G60's `Considered:` instructions, lessons and examples, with the choosing of tags gone, the verdict reworded for the sentence's presence (TP-6), and the suitability line taught. Rubric first, to the user.
   - [ ] Drafted, with its notes and rubric.
   - [ ] **Arm A, a fixed parse** (TP-3's reference bracketings): grounding measured alone.
   - [ ] **Arm B, `Pa1`'s saved replies:** the pipeline.
   - [ ] **Joined with B17d and R6:** grounding right and the route, against G60 (29, 30, 30) and the high-water mark (32).
   - [ ] **The GR-6 rows:** T-24, T-11, T-5, T-8. A description verdict that narrows or strikes because of the act is suitability leaking.
   - [ ] **Results:** in its notes, the iterations table, and here.
6. [ ] **Slice 5, the results and the gate:** the outcome written up, with a recommendation: adopt the two prompts, iterate on one, or go back to G60. The reader plan's gate is checked, with the user's choice.
7. [ ] **Slice 6, docs and close:** calibration AGENT.md's entries settled; the iterations table; memory; this file deleted after a sweep for links into it.

## Open decisions (implementation --- plan only)

Plan-only: decisions made in order to implement the next slices. When one ships, its rule goes to calibration AGENT.md and the row is removed. Recommendations are mine.

| ID | Decision | Blocks | Status |
| --- | --- | --- | --- |
| TP-1 | **The pieces and their names.** Recommended: two new registered pieces, `triageParse` and `triageGroundingOnParse` (names mine). `triageGrounding` stays as it is, so its saved batches still read and join, and G60 stays a live baseline. The alternative is options on `triageGrounding` (`show: 'none'`, a parse sentence), but it would then have two reply shapes, which the user has preferred against (GR-3) | Slices 1, 3 | Open |
| TP-2 | **How grounding gets parse's sentences in the probe.** Recommended: a payload option mapping each cell to its `In full:` sentence (`{ "inFull": { "T-1": "pick up {named(target): the cup}" } }`), written by a local script from a saved parse batch (arm B) or from the reference bracketings (arm A). One parse reply feeds one grounding call, with the repeat recorded. Not a composition chain (calibration AGENT.md "Composition probe"): it needs both pieces' parts, and a chain mixes the two steps' noise, which the arms keep apart | Slice 3 | Open |
| TP-3 | **The reference bracketings** for arm A and parse's grade. The corpus rows are the user's, so this is a new field the user approves. Recommended: one or more accepted bracketings per row (T-22 shows two can both be right; the user: accept all that are fine), proposed by me from G60's replies the user's rules call right, and listed for the user's review. The corpus questions in [split.notes.md](oracleLoopDrafts/triage/split.notes.md) (T-31, T-38, T-11) are settled first, since they decide what is right | Slices 1, 4 | Open |
| TP-4 | **What grounding sees of each brace.** Settled: `added` is shown as `class` (the user), and headings are code's, keeping tag and part (2026-12-06). Open: whether `named` merges too. Recommended: no. "The cup" (named) and "something sharp" (class) are judged differently, by name against by description, and the tag tells Micro which | Slice 3 | Part settled |
| TP-5 | **The suitability line's form.** Settled: its own labelled line for each candidate, recorded and never read for the plan (the user, 2026-12-06). Open: the wording and the label. Proposed (mine): under the verdict item, `  Suits the act: yes, one pours tea from a teapot.`, with yes, no or maybe. Settled in Slice 4's rubric | Slice 3 | Part settled |
| TP-6 | **GR-6 with the sentence present** (mine, for the user's check). The description verdict narrows from "by the words in quotes alone" to "by what the words describe, read in their sentence, never by whether the act would work with it". Suitability judges kind ("a sensible thing to pour tea from"), never feasibility ("the cup is too small to hold the table" stays the branch's). Watched on T-24, T-11, T-5, T-8 | Slice 4 | Open |
| TP-7 | **Parse's `Implicit:` line.** It was an outlet for the place the scene pulled into takes. With no scene, the pull may go. Recommended: `Pa1` without it, as G60 is; it comes back only if takes still add places | Slice 2 | Open |
| TP-8 | **The grade's blind spot:** a handle in the wrong role counts right (`groundingText`; T-41's `trim [candle1] of [candle1]`, raised 2026-12-06). Recommended: not blocking. T-22 and T-41 are read by hand in both drafts' results, and a fix stays a separate decision | Nothing | Open |

## Verification

From `lambda/ephemera/`:
- `npx tsc --noEmit </dev/null` and `npm run test -- --watchAll=false </dev/null`, both passing.
- **Slice 3's cross-check:** G60's saved replies, split and read by the new grounding piece, build the same steps as `triageGrounding` reads them; G60's three runs rejoin unchanged (29, 30, 30).
- **Each draft's batches:** read with `npm run read-batch`, and the grounding joined with B17d and R6 (`npm run combine-triage`), as for G60.
- `grep -rn "triageParseGrounding" taskPlanning/ lambda/` before this file is deleted.

## Progress

| Slice | Status |
| --- | --- |
| Open decisions | Not started |
| 1. The parse piece | Not started |
| 2. The parse draft | Not started |
| 3. The grounding piece | Not started |
| 4. The grounding draft | Not started |
| 5. The results and the gate | Not started |
| 6. Docs and close | Not started |

## When it finishes

The pieces' rules live in calibration AGENT.md, the drafts' results in their notes and the iterations table, and the outcome in the reader plan's gate item. This file is deleted after a sweep for links into it.
