# Triage: the join of the three

**Status (2026-11-30):** Slices 1 to 5 done: the corpus's `route`, the join's rules (`triage/join.ts`), `combine-triage --reach`, the data's gaps, and the first joined reading ([J1](oracleLoopDrafts/triage/J1.notes.md): route right 26 and 27 of 33; both wrong Yeses the grounding's). Next: Slice 6, docs.

A sub-plan of the [triage plan](AGENT.triage.planning.md)'s step 5, its box "The join of the three". [The three-way split](AGENT.triage.planning.md#the-three-way-split-2026-11-26) fans a command out to three calls, the branch, the grounding and reach, and code joins them into a route: **No**, **Defer**, **Consequences** or **Yes**. Today `combine-triage` joins two of them (branch and grounding, through the guard). This plan joins all three, grades the route against the corpus, and reads the bar on the route.

**Why a join before more tuning** (the user, 2026-11-30, parking the branch on B17d): the next techniques, a prose prelude on one question or the carry wording, cut across the three arms and act differently in each. The join is the yardstick: each arm's saved batch held fixed while one arm varies, so a change has one cause and is graded on the route. It reads saved batches only, so no call is made again.

## Getting Started

1. Skim [`taskPlanning/AGENT.md`](../../../../AGENT.md) for how task plans work.
2. Read the triage plan's [three-way split](AGENT.triage.planning.md#the-three-way-split-2026-11-26), [the bar](AGENT.triage.planning.md#the-bar) and [the corpus](AGENT.triage.planning.md#the-corpus), and its step 5 boxes "The branch, without reach's part" (its **Parked** entry) and "The join of the three".
3. Read calibration [AGENT.md](../../../../../lambda/ephemera/calibration/AGENT.md): "Triage's branch alone" (its "Parked on B17d" and "The split, graded" entries), triage's reach and grounding entries, and "The tools" (`combine-triage`, `read-batch`).
4. Read the code it builds on:
   - [`oraclePieces/triage/combine.ts`](../../../../../lambda/ephemera/calibration/oraclePieces/triage/combine.ts) and [`triage/combineCli.ts`](../../../../../lambda/ephemera/calibration/oraclePieces/triage/combineCli.ts), the two-way join this extends;
   - [`oraclePieces/triage/guard.ts`](../../../../../lambda/ephemera/calibration/oraclePieces/triage/guard.ts), the guard's three rules, which the join's table reuses: `securedEnds`, the improvised and the ambiguity checks;
   - [`oraclePieces/triage/corpus.ts`](../../../../../lambda/ephemera/calibration/oraclePieces/triage/corpus.ts), each row's branch (`shown`, `after`, `alone`) and `reach`;
   - [`oraclePieces/triage/reach.ts`](../../../../../lambda/ephemera/calibration/oraclePieces/triage/reach.ts), reach's contract and grade (`gradeTriageReach`: "may" or "nothing");
   - [`oraclePieces/triage/branch.ts`](../../../../../lambda/ephemera/calibration/oraclePieces/triage/branch.ts), the branch's contract (`spreadKind`, the kind code reads from the endings).
5. Testing doc: [`lambda/ephemera/AGENT.md`](../../../../../lambda/ephemera/AGENT.md); if commands conflict, follow it. From `lambda/ephemera/`: `npm run test -- --watchAll=false </dev/null` and `npx tsc --noEmit </dev/null`. Baseline: both pass before the first edit.

## The design (the user's, 2026-11-30)

**One join over all three arms,** not the guard and then reach: the route is the first rule that applies, and every rule that applies is recorded beside it, so a wrong route names its arm and rule.

| Rule, in precedence | Route | Recorded as |
| --- | --- | --- |
| a secured thing is named (by the grounding's step or `matched`) | Defer | `securing` |
| the branch says "No" | No | `branch` |
| the branch says "Defer" | Defer | `branch` |
| the grounding improvised a thing, or left a reference ambiguous | Defer | `improvised`, `ambiguous` |
| reach says "may" | Consequences | `reach` |
| otherwise | Yes | |

- **The guard's rules, reused, not called:** `guarded` stays as it is for the single-call `triage` piece's `afterGuard`; the join tests the same conditions in its own table.
- **TI-2 is the order of the top two rows:** today a named securing outranks the branch's "No" (the guard's "No too" clause). Whether it should stays the triage plan's TI-2; deciding it otherwise is swapping two rows.
- **A missing or refused arm:** no route where that arm would decide it, and counted; reach's absence doesn't matter on a row an earlier rule settles.

**The corpus's `route`, explicit on every row** (the user, 2026-11-30): it can't be derived, since T-16 and T-9 have the same values (`shown` "Defer", `after` "Defer", `alone` "Yes", reach "may"): T-16's "Defer" was reach's in the single call, so its route is Consequences; T-9's is the guard's, so Defer. A test keeps `route` consistent with the other fields: No iff `after` No; Yes implies `after` Yes and reach "nothing"; Consequences implies reach "may"; Defer implies `after` Defer.

| Route | Rows |
| --- | --- |
| No | T-5 to T-8 |
| Defer | T-9 to T-14, T-20, T-22, T-24, T-25, T-27, T-31, T-33 to T-35 |
| Consequences | T-16, T-26, T-30 (reach's defers in the single call); T-29, T-32 (shown "Yes", reach "may") |
| Yes | T-1 to T-4, T-17 to T-19, T-23, T-28 |
| open | T-15, T-21 |

**The counts,** with reach given: route right; wrong "Yes" (and within it, Consequences routed to Yes, named); wrong "No"; needless "Defer" (on a Yes, No or Consequences row); needless Consequences (on a Yes row); per wrong route, the rules that applied, beside each arm's own grade (the branch against `alone`, the grounding against its accepted groundings, reach against the row's `reach`). **Latency:** each cell's route waits on its slowest call, so the median of each cell's slowest `latencyMs`, and each arm's own median, against the single call's 0.88 s (recorded at G5; the user, 2026-11-30: no fresh single-call batch).

**The bar, read on the route** (the user, 2026-11-30): [the triage plan's bar](AGENT.triage.planning.md#the-bar), its route reading.

**The types: each arm's readout, and one aggregate verdict** (the user, 2026-11-30). Every arm's answer is code's reading of Micro's structured output (the branch's endings through `spreadKind`, reach's classed things through `gradeTriageReach`), so "a verdict against a route" is no distinction: routing acts on the aggregate verdict, and has its shape. The line is between **each arm's readout**, typed by the question it answers (the branch: is the step done; reach: does anything beyond move; the grounding: which things), and **the aggregate verdict**, the join over all three. `TriageKind` does both jobs today: the branch's readout, and an aggregate (the single call's answer, the guard's output). So:
- **The aggregate verdict is `TriageKind`, widened to four values,** No, Defer, Consequences, Yes: what the join returns and what the corpus's `route` holds. `TriageRoute` goes.
- **The branch's readout is a type of its own, `BranchKind`** (No, Yes, Defer): what `spreadKind` returns, and what the corpus's `alone` and the branch's contract hold.
- **The single call and the guard are the verdict without reach,** `Exclude<TriageKind, 'Consequences'>`: aggregates that can't see reach, as are the corpus's `shown` and `after`, the single call's expected answers before and after the guard. The single call's answer set (`TRIAGE_KINDS`) keeps its three values, so its contract and grade are unchanged.
- **The names** (mine, 2026-11-30): `TRIAGE_AGGREGATE_KINDS` (in the table's precedence) and `TriageKind` in `triage/triage.ts`; `TriageKindWithoutReach`, with `TRIAGE_KINDS` its single call's set; `BRANCH_KINDS` and `BranchKind` in `triage/branch.ts`. Not "verdict", since `TriageVerdict` is already an answer without its plan.
- **The branch's endings of what else happens stay unread** by the join: they are an outlet, there so the branch's done-ness stays clean (B17d), never a source for reach's question.

## Recommended order

Pending work is `[ ]`, done is `[X]`; nested lines are a slice's parts, each checked as it lands.

1. [X] **Slice 1, the corpus's `route`:**
   - [X] `route` on every settled row (`TriageRoute`: No, Defer, Consequences, Yes; `TRIAGE_ROUTES` in precedence), the values above
   - [X] The consistency test against `after`, `reach` and the rows the table names (`triage/triage.test.ts`, "the corpus's route")
   - [X] The triage plan's corpus table: a route column; calibration AGENT.md's triage cells entry
2. [X] **Slice 2, the join's rules:**
   - [X] The types (above): `TriageKind` the aggregate verdict, four values; `BranchKind` the branch's readout; the single call and the guard `Exclude<TriageKind, 'Consequences'>`; `TriageRoute` folded into `TriageKind`. Type-only: no rendered text, pin or grade moves
   - [X] One function over the branch's readout, the grounding's plan and match, reach's answer and the fixture's scene: the verdict, and every rule that applied (`joinTriage`, [`triage/join.ts`](../../../../../lambda/ephemera/calibration/oraclePieces/triage/join.ts); the guard's conditions shared as predicates)
   - [X] Tests: each rule; precedence (a securing over "No"; "No" over improvised; Defer over reach); every applying rule recorded; a missing or refused arm; and every settled row, joined from its own arms (`alone`, each accepted grounding, `reach`), gives its `route`: all agree
3. [X] **Slice 3, `combine-triage --reach`:**
   - [X] Reach calls paired by cell and repeat, read by reach's contract and grade on its own render (the batch's `options`, one for all the reach batches)
   - [X] The counts above, with reach given (the summary's `route`: `right`, `wrongYes` with `consequencesAsYes`, `wrongNo`, `needlessDefer`, `needlessConsequences`, `noRoute`, and `wrongRoutes`, each with its rules and each arm's own grade, which explain that miss; an arm's own format and accuracy are its own batch's, not the join's, the user, 2026-11-30); without it, the two-way output unchanged (byte for byte on B17d r1 with G5)
   - [X] Each cell's line with reach and the route and its rules; the latency figures (each arm's median and max, and `slowest`, each cell's slowest call where all three have one, in ms)
   - [X] Tests (`triage/combine.test.ts`, "with reach given"), and the CLI's usage (`--reach` after `--grounding`)
4. [X] **Slice 4, the data's gaps** (11 calls; no deploy):
   - [X] G5 on T-3 and T-30 to T-35 (never run on T-30 to T-35; T-3's and T-35's commands changed 2026-11-30), from its saved payloads, the cells narrowed: run 2026-11-30, 3 of 7 right, none malformed; `{"block": "flat"}` left out, the deployed grounding taking no options (flat its one shape since 2026-11-27) ([G5's notes](oracleLoopDrafts/triage/G5.notes.md#gap-run-2026-11-30-the-triagejoin-plans-slice-4))
   - [X] R6 on T-3 and T-33 to T-35, the same way: run 2026-11-30, 4 of 4 right ([R6's notes](oracleLoopDrafts/triage/R6.notes.md#gap-run-2026-11-30-the-triagejoin-plans-slice-4))
   - [X] `combine-triage`: among one arm's batches, a later batch's call of a cell and repeat supersedes an earlier one's, named on stderr (`latestCalls`), so T-3's stale calls give way to the gap runs. On B17d r1, every settled row has a route but T-28 (G5's own refusal)
5. [X] **Slice 5, the first joined reading:** B17d (both repeats) with G5 and R6, every settled row, graded against the bar on the route; a `read-batch` page per arm; recorded here and on the triage plan, with where the route's misses fall by arm and rule. Read 2026-11-30 ([J1](oracleLoopDrafts/triage/J1.notes.md)): route right 26 and 27 of 33; misses the bar on wrong Yes (T-22, T-24, both the grounding's), on grounding right (19 of 29) and on a No's true reason (4 of 8 stated); holds on wrong No, needless Defer, needless Consequences and an own Defer; slowest call 0.79 s at the median against 0.88. No miss is the join's own. `read-batch` now renders a batch run on a retired option on the defaults, and says so (G5's `block`)
6. [ ] **Slice 6, docs:** calibration AGENT.md's "The split, graded" (`--reach`, the rule table, the counts); the triage plan's join box and TI-2 restated as the order of two rules; memory

## Open decisions (implementation --- plan only)

Plan-only: decisions made in order to implement the next slice(s). When one ships, its rule goes to calibration AGENT.md and the row is removed.

| ID | Decision | Blocks | Status |
| --- | --- | --- | --- |
| (none open) | The route values, the bar on the route, the 0.88 s baseline and the types (each arm's readout, one aggregate verdict) were decided by the user, 2026-11-30 | | |

## Verification

From `lambda/ephemera/`:
- `npm run test -- --watchAll=false </dev/null` and `npx tsc --noEmit </dev/null`, both passing.
- `npm run combine-triage -- <B17d results>... --grounding <G5 results>... <G5 gaps> --reach <R6 results>... <R6 gaps>` on the saved batches gives a route on every settled row, and without `--reach` the same output as before this plan.

## Progress

| Slice | Status |
| --- | --- |
| 1. The corpus's `route` | Done (2026-11-30) |
| 2. The join's rules | Done (2026-11-30) |
| 3. `combine-triage --reach` | Done (2026-11-30) |
| 4. The data's gaps | Done (2026-11-30) |
| 5. The first joined reading | Done (2026-11-30) |
| 6. Docs | Not started |

## When it finishes

The rule table and the counts live in calibration AGENT.md; the reading's results on the triage plan; this file is deleted, after a sweep for links into it.
