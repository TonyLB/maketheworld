# Triage: parse, then grounding

**Status (2026-12-07):** opened. All open decisions settled (TP-1 to TP-8, 2026-12-07). The corpus questions closed (2026-12-07: T-31 answered; T-38 and T-11 withdrawn, the rows already right). Slice 1 built (2026-12-07): `triageParse`. Next: the user deploys, then Slice 2 (`Pa1`), its rubric first to the user.

A sub-plan of the [grounding reader plan](AGENT.triageGroundingReader.planning.md), which is blocked on this prototype and its results (the user, 2026-12-07: its gate "The parse and grounding split"). That plan's grounding call (`triageGrounding`) does two jobs in one prompt:
- **Bracketing:** `Mentions:` and `In full:`, the player's command with each thing braced and what the act needs added.
- **Grounding:** `Considered:`, each brace judged against the scene's things.

This plan prototypes the two as separate prompts run in sequence:
- **`parse`:** the bracketing, from the player's words and the plan alone, with no scene.
- **`grounding`:** the verdicts, given parse's sentence and the scene, with a suitability verdict beside each description verdict.

Code then builds the step from them, as today.

**Why** ([split.notes.md](oracleLoopDrafts/triage/split.notes.md)):
- `In full:` keeps reading the scene whatever it is told: G60 adds "where it is" to takes, and G61 and G62's `Implicit:` outlet didn't drain it. Leaving the scene out removes the cause, where instructions haven't.
- **G60's 36 misses, sorted by step** (corrected 2026-12-07): parse alone 12, grounding alone 17, both 7. The scene-driven ones, which the split fixes by its design, are 10 (T-17, T-18, T-37 in every run, T-33 once): about 3 cells a run, taking G60's 30, 30, 30 to about 33, level with the high-water mark of 33 (G41, G61b; both restated 2026-12-07 when T-31 came to accept both teas; my estimate). More than that depends on the shorter prompts helping, which is untested.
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
- **Is graded by its bracketing:** braces by tag and part, places added to takes, the pours' sources and destinations, tools, the player's braces kept, copy faults. Each is a measure from the G-draft rubrics (TP-3).

**`grounding`** (new piece, beside `triageGrounding`):
- **Sees:** the scene, as `triageGrounding` sees it (explicit, without securing); the plan; and parse's `In full:` sentence, its `added` tags written as `class` (the user). Code keeps each brace's provenance for the builder and the grade.
- **Gets each entry's heading from code:** the reply fills in an entry, it never copies a heading (`"class(tool): for cutting the wick":`, tag and part kept).
- **Under each heading, the reply gives:** each thing one might reach for, with its description verdict (yes, no or maybe, with a reason, as today) and a suitability verdict on its own labelled line (TP-5).
- **Its instructions:** none on choosing `named`, `class` or `added`.
- **Its result:** code reads the description verdicts into entries (GR-6's count) and builds the step with today's builder, the sentence taken from parse. The result is `triageGrounding`'s, so the join and its route grading run unchanged.

**`Implicit:`** never reaches grounding (mine), and `Pa1` doesn't write it (TP-7).

## Recommended order

Pending work is `[ ]`, done is `[X]`; nested lines are a slice's parts, each checked as it lands.

1. [X] **Open decisions with the user** (below): TP-1 to TP-8, before any code. Settled 2026-12-07.
2. [ ] **Slice 1, the parse piece** (code, no calls; built 2026-12-07, awaiting the deploy):
   - [X] Registered under TP-1's name, with its view `shows: 'none'`: a render of the plan alone, with no scene section. On the platform's holdouts as `change language` (it merges nothing); rows sharing a command share a pin.
   - [X] Its contract reads `Mentions:` and `In full:` with the reader's line reading (`labelledValue`, the first line wins, GR-2) and needs no `Considered:` block. Its result, `TriageParse`, keeps `In full:`'s braces with tag, part, words and span, for Slice 3's edge. Refused: a line missing (requiring `Mentions:` is my reading), and a brace with no tag or one other than named, class or added.
   - [X] Its grade: the bracketing aspects (TP-3), tallied; no reference list. The sentence is the answer; `added`, `notCarried`, `dropped`, and where any `parts` and `runOns`. A re-tag of the player's words (T-35) shows under `added`, not `notCarried`.
   - [X] Tests: the render holds no scene; G60's saved replies, cut before `Considered:`, read and grade as their bracketing does by hand (T-17's added place, T-10's source, T-29's dropped cup). Every G60 base reply reads, with the grounding reader's `In full:` (`parse.test.ts`).
   - [X] Calibration AGENT.md: the piece's entry ("Triage's parse alone").
   - [ ] The user deploys.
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
   - [ ] **The reference bracketings** (TP-3): one per row, written as parse replies, proposed from G60's right replies and the rest written; listed for the user's approval before arm A runs.
   - [ ] **Arm A, a fixed parse** (the reference bracketings): grounding measured alone.
   - [ ] **Arm B, `Pa1`'s saved replies:** the pipeline.
   - [ ] **Joined with B17d and R6:** grounding right and the route, against G60 (30, 30, 30) and the high-water mark (33).
   - [ ] **The GR-6 rows:** T-24, T-11, T-5, T-8. A description verdict that narrows or strikes because of the act is suitability leaking; if it does, the next arm is TP-6's fallback (the old rule word for word, `Suits:` kept).
   - [ ] **T-22 and T-41 read by hand** (TP-8): a handle in the wrong role counts right in the grade.
   - [ ] **Results:** in its notes, the iterations table, and here.
6. [ ] **Slice 5, the results and the gate:** the outcome written up, with a recommendation: adopt the two prompts, iterate on one, or go back to G60. The reader plan's gate is checked, with the user's choice.
7. [ ] **Slice 6, docs and close:** calibration AGENT.md's entries settled; the iterations table; memory; this file deleted after a sweep for links into it.

## Open decisions (implementation --- plan only)

Plan-only: decisions made in order to implement the next slices. When one ships, its rule goes to calibration AGENT.md and the row is removed. Recommendations are mine.

| ID | Decision | Blocks | Status |
| --- | --- | --- | --- |
| TP-1 | **The pieces and their names.** Recommended: two new registered pieces, `triageParse` and `triageGroundingOnParse` (names mine). `triageGrounding` stays as it is, so its saved batches still read and join, and G60 stays a live baseline. The alternative is options on `triageGrounding` (`show: 'none'`, a parse sentence), but it would then have two reply shapes, which the user has preferred against (GR-3). **Settled (the user, 2026-12-07):** the two new pieces | Slices 1, 3 | Settled |
| TP-2 | **How grounding gets parse's result in the probe.** **Settled (the user, 2026-12-07):**<br>- **The edge is typed:** the grounding piece's inputs are built from parse's *contract result* (the sentence and its braces, with their provenance), never from raw text or a script's output. That is the edge a composition `part` has (inputs built from state, a contract applied to it), so the piece can join a live chain unchanged.<br>- **The harness replays the upstream:** the payload carries parse's saved raw replies, under the upstream piece's name, by cell and repeat. The Lambda reads each with parse's contract, then builds grounding's inputs from the result. A refused parse reply makes no grounding call; the refusal is recorded for its cell and repeat, as the join records a refused arm. A local script only copies replies out of a saved batch and never reads them, so one reader of `In full:` serves the join and the grounding.<br>- **Arm A uses the same path:** each reference bracketing written as a minimal reply (`Mentions:` and `In full:`).<br>- **The replay point is parse's output, never grounding's input** (the user, 2026-12-07). The edge is code: parse's contract, `added` folded into `class`, the headings, grounding's inputs built. It reruns on every call; only what a model wrote is saved and replayed. Replaying a built input would freeze one version of the edge's code into saved data, and a later fix to the fold or the headings would silently not apply. What grounding saw is still recorded: each call's rendered prompt and inputs hash are in its batch.<br>- **Not a composition chain:** a chain mixes the two steps' noise, which the arms keep apart.<br>The user's observation behind it: the system is a DAG of prompt and code nodes whose edges are output and input contracts, and the harness hasn't caught up. Booked on the [oracleLoop plan](AGENT.oracleLoop.planning.md) (Slice 4.5, "A harness for the graph"), not fixed here | Slice 3 | Settled |
| TP-3 | **The reference bracketings.** **Settled (the user, 2026-12-07):** they are **replayable inputs for arm A only**, not legal matches for grading `parse`.<br>- **One per row, right, not complete.** Where a row has two fine bracketings (T-22), either will do, since the row accepts the groundings of both.<br>- **Written as parse replies,** in parse's vocabulary, `added` and `class` apart, as a perfect `Pa1` would write them. Never as grounding's folded view (TP-2's replay point). So both arms pass through the same edge, arm A tests it, and the provenance the builder and the grade need survives.<br>- **Proposed by me** from G60's replies where they are right under the user's rules, the rest written, all listed for the user's approval. Rows that share a command mostly share a bracketing, since parse sees no scene.<br>- **`parse` is graded by aspect tallies**, as every G draft was: places added to takes, the pours' sources and destinations, tools, the player's braces kept, copy faults, against G60's counts, and read by hand. Complete legal-match lists are booked only if the tallies prove too coarse: an incomplete one grades a fine bracketing wrong (the T-22 rows' lesson).<br>The corpus questions it waited on are closed ([split.notes.md](oracleLoopDrafts/triage/split.notes.md)). The list itself is Slice 4's work | Slice 4 | Settled |
| TP-4 | **What grounding sees of each brace.** Settled: `added` is shown as `class` (the user), and headings are code's, keeping tag and part (2026-12-06). **`named` stays its own tag (the user, 2026-12-07):** "The cup" (named) and "something sharp" (class) are judged differently, by name against by description, and the tag tells Micro which | Slice 3 | Settled |
| TP-5 | **The suitability line's form.** **Settled (the user, 2026-12-06 and 2026-12-07):** its own labelled line for each candidate, recorded and never read for the plan. The shape (mine, agreed 2026-12-07):<br>- **An indented line labelled `Suits:` under each candidate's item,** yes, no or maybe with a reason, read by its label alone, never by parsing prose.<br>- **The description verdict first, then `Suits:`,** so the description is written before the act is weighed: GR-6's best chance.<br>- **Every candidate gets one, "no"s included:** a condition ("only for yes or maybe") is where Micro slips; a "no"'s line is noise, only recorded. Longer replies on T-39 and T-40 (about 8 to 10 lines); limiting it is a later change if that matters.<br>For example, T-31:<br>`- [tea1] yes, it is tea.`<br>`  Suits: no, tea is poured from the teapot, and this tea is in the cup.`<br>`- [tea2] yes, it is tea.`<br>`  Suits: yes, it is the tea in the teapot.`<br>Both teas "yes" on the description, so the grounding stays `[tea1 | tea2]`; only `Suits:` tells them apart. The wording is settled in Slice 4's rubric | Slice 3 | Settled |
| TP-6 | **GR-6 with the sentence present.** **Settled (the user, 2026-12-07; the wording mine):**<br>- **The description verdict** is judged "by what the words describe, read in their sentence, never by whether the act would work with it", in place of "by the words in quotes alone" (G21 to G60). The sentence may inform what the words mean ("the wick" beside "of the candle"; what a purpose phrase is about). It may not narrow or strike a candidate because the act suits it better or worse ("not the tea to be poured", T-31, T-11; "the cup is too small to hold the table", T-5, T-8).<br>- **The act goes on `Suits:`** (TP-5), which judges kind ("a sensible thing to pour tea from"), never feasibility, which stays the branch's (it has the sizes and the securing).<br>- **The risk:** "read in their sentence" is a looser boundary than the words alone, and G20 leaked through a loose one. `Suits:` is meant to give the act a legitimate place, so it stops pressing on the description.<br>- **The measure:** a description verdict on T-24, T-11, T-5 or T-8 that narrows or strikes because of the act (Slice 4).<br>- **The fallback, if it leaks:** the old rule word for word, "by the words in quotes alone", keeping `Suits:` | Slice 4 | Settled |
| TP-7 | **Parse's `Implicit:` line.** **Settled (the user, 2026-12-07): `Pa1` drops it,** as G60 had none. The line was an outlet for the place the scene pushed into takes (G61 never filled it; G62 5 of 90, never a take); with no scene, the push should go. If takes stop adding places, the scene was the cause and the line was never needed. If they still add them, the cause is in the prompt's own rules or examples, and the line comes back as an arm. Dropping it keeps `Pa1` G60's bracketing minus the scene, one variable changed | Slice 2 | Settled |
| TP-8 | **The grade's blind spot:** a handle in the wrong role counts right (`groundingText` compares the sorted set of handles; T-41's `trim [candle1] of [candle1]` reads as the whole phrase grounded to [candle1]; raised 2026-12-06). **Settled (the user, 2026-12-07): not blocking.** It is rare and known (T-22, T-41), it inflates G60 and the split alike, and a fix moves every saved run's baseline mid-experiment. T-22 and T-41 are read by hand in both drafts' results; if one or two cells decide the comparison, those reads are the evidence, and the fix is taken up then, as its own decision | Nothing | Settled |

## Verification

From `lambda/ephemera/`:
- `npx tsc --noEmit </dev/null` and `npm run test -- --watchAll=false </dev/null`, both passing.
- **Slice 3's cross-check:** G60's saved replies, split and read by the new grounding piece, build the same steps as `triageGrounding` reads them; G60's three runs rejoin unchanged (30, 30, 30).
- **Each draft's batches:** read with `npm run read-batch`, and the grounding joined with B17d and R6 (`npm run combine-triage`), as for G60.
- `grep -rn "triageParseGrounding" taskPlanning/ lambda/` before this file is deleted.

## Progress

| Slice | Status |
| --- | --- |
| Open decisions | Done (2026-12-07): TP-1 to TP-8 settled |
| 1. The parse piece | Built (2026-12-07); awaiting the deploy |
| 2. The parse draft | Not started |
| 3. The grounding piece | Not started |
| 4. The grounding draft | Not started |
| 5. The results and the gate | Not started |
| 6. Docs and close | Not started |

## When it finishes

The pieces' rules live in calibration AGENT.md, the drafts' results in their notes and the iterations table, and the outcome in the reader plan's gate item. This file is deleted after a sweep for links into it.
