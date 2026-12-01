# Triage: code builds the grounding's step

**Status (2026-12-01):** opened; nothing built. Next: the open decisions below with the user, then Slice 1.

A sub-plan of the [triage plan](AGENT.triage.planning.md)'s step 5, its box "Code builds `says` and `matched`; draft G15 for it", and the proposed row in its [departures table](AGENT.triage.planning.md#the-second-piece-on-the-platform). The grounding arm (`triageGrounding`) keeps Micro on the judgments: which things the player's words could mean, and what the act needs. Code takes the mechanical step that drafts G11 to G14 showed Micro doesn't do reliably: writing the step with each thing replaced by its handle.

**Why** (drafts G11 to G14, 2026-12-01; the user's direction):
- **Micro lists candidates reliably only as "[a] or [b]":** G11's `Named:` line gave `"the cup": [cup1] or [cup2]` 4 of 4. Asked for an entry in final form (`[cup1 | cup2]`), it picked one, 0 of 11 written (G13b, G14a, G14b).
- **The translation into `[a | b]` fails:** as a prose rule in the Task (G12: "one entry" read as one handle; the join spread to improvised pairs), and as a copy through a `Final:` line (G14b: `says` differed from it on 14 replies).
- **The braced sentence works:** G11's `Mentions:` line broke the "pour tea" attractor (T-31 4 of 4), and G14a's `In full:` line, each need a braced description, carried the teas 4 of 4 on T-10, T-11, T-25 and T-31.

So the reply gives the braced sentence and the "or" listing, and code builds `says` and `matched` from them.

**Out of scope:** improvisation (a future branch, the user, 2026-12-01). "Or improvised" is handled within E7 only as far as the route needs. The booked improvised-side form (`[hammer1 | improvised(something sharp)]`) is the [triage plan](AGENT.triage.planning.md)'s, for that branch.

## Getting Started

1. Skim [`taskPlanning/AGENT.md`](../../../../AGENT.md) for how task plans work.
2. Read the triage plan's step 5 boxes from "Grounding banked on G10" to "Code builds `says` and `matched`", and the booked improvisation entry after them; its [departures table](AGENT.triage.planning.md#the-second-piece-on-the-platform); and E7, an ambiguous reference ([The second piece on the platform](AGENT.triage.planning.md#the-second-piece-on-the-platform)).
3. Read the drafts' notes, for the replies this reader must read:
   - [G11](oracleLoopDrafts/triage/G11.notes.md), the `Mentions:` line and the "or" listing;
   - [G13](oracleLoopDrafts/triage/G13.notes.md) and [G14](oracleLoopDrafts/triage/G14.notes.md), the `In full:` line, and the forms the lines took (`### Named:`, a value on the next line, bold around it, run-on replies).

   The prompts: [G11.ask.txt](oracleLoopDrafts/triage/G11.ask.txt), [G14a.ask.txt](oracleLoopDrafts/triage/G14a.ask.txt).
4. Read calibration [AGENT.md](../../../../../lambda/ephemera/calibration/AGENT.md): "Triage's grounding alone" (its prompt to beat, G10, and the block's one shape) and "The join of the three".
5. Read the code it changes or builds on:
   - [`oraclePieces/triage/grounding.ts`](../../../../../lambda/ephemera/calibration/oraclePieces/triage/grounding.ts): `triageGroundingContract`, `gradeTriageGrounding`;
   - [`oraclePieces/triage/triage.ts`](../../../../../lambda/ephemera/calibration/oraclePieces/triage/triage.ts): `mergeWithMatch`, `readMatch`, `inSceneProblems`, `groundingOf`, the contract's E7 checks;
   - [`llm/splitMarkdownReasoningAndJson.ts`](../../../../../lambda/ephemera/llm/splitMarkdownReasoningAndJson.ts): its `reasoningMarkdown`, the prose the reader reads;
   - [`oraclePieces/triage/combine.ts`](../../../../../lambda/ephemera/calibration/oraclePieces/triage/combine.ts): it re-parses every grounding reply with the current contract (`triageGroundingContract.parse`), so saved batches must still read (GR-3).
   - [`oraclePieces/triage/batches/`](../../../../../lambda/ephemera/calibration/oraclePieces/triage/batches/): the saved batches (2026-12-01): the join's fixed arms (B17d, G10, R6); G11 (full and repeats), G15's benchmark; and the reader's fixtures, G11's, G13b's batch 1 (the messy forms) and G14a's repeats (clean `In full:`, the run-on). Tests may read them: Slice 1's reader tests, and GR-3's check that G10 and G11 read the same, as a Jest test
6. Testing doc: [`lambda/ephemera/AGENT.md`](../../../../../lambda/ephemera/AGENT.md); if commands conflict, follow it. From `lambda/ephemera/`: `npm run test -- --watchAll=false </dev/null` and `npx tsc --noEmit </dev/null`. Baseline: both pass before the first edit.

## The design (proposed; the direction the user's, 2026-12-01)

**The reply's lines** (G15's shape), from G14a with G11's listing:
```
Mentions: pour {tea} into {the cup}.
In full: pour {tea} from {something to pour it from} into {the cup}.
Named: "tea": [tea1] or [tea2]; "something to pour it from": [teapot1]; "the cup": [cup1].
```
`Named:` gives each brace of `In full:` its words, quoted, and then:
- its handle;
- several handles joined by "or";
- a handle and "or improvised";
- or "improvised".

**What code builds:**

| From `Named:` | `says` (in `In full:`, at the brace) | `matched` | `improvised` |
| --- | --- | --- | --- |
| `[cup1]` | `[cup1]` | `[cup1]` | |
| `[cup1] or [cup2]` | `[cup1 \| cup2]` | `[cup1 \| cup2]` | |
| `[hammer1] or improvised` | the improvised handle | | a handle minted by code; gloss the brace's words, with "perhaps [hammer1]" (GR-1) |
| `improvised` | the improvised handle | | as above, without "perhaps" |

**Unchanged:** the step record the parse produces, so the merge, the guard, the join, the grade (`groundingOf`) and the contract's checks all run on it as today. E7 holds: a joined reference never has an improvised side, since code never builds one.

## Recommended order

Pending work is `[ ]`, done is `[X]`; nested lines are a slice's parts, each checked as it lands.

1. [ ] **Open decisions with the user** (below): GR-1 to GR-4, before any code
2. [ ] **Slice 1, the reader** (pure, no LLM call): reads `In full:` and `Named:` out of a reply's prose
   - [ ] Tolerant of the forms replies have used: a `### ` heading, the value on the next line, `**` around a label or value, a trailing period, a line wrapped inside a value
   - [ ] What it returns: the `In full:` sentence and its braces, in order; and per brace, its quoted words and its entry (handles, "or improvised", "improvised")
   - [ ] A brace with no `Named:` entry, an entry for no brace, or a line missing: a problem, named
   - [ ] Tests from real replies (G11, G13b batch 1, G14a repeats, loaded from `batches/`), including the run-on and the bold forms
3. [ ] **Slice 2, the builder** (pure): from the reader's result to `says`, `matched` and `improvised`, as the table
   - [ ] The handle code mints for an improvised brace, and its gloss (GR-1)
   - [ ] Tests: T-24's G11 line gives `pick up [cup1 | cup2]`; T-10's and T-25's teas join; T-22's "or improvised" gives an improvised handle and no join; a handle the scene lacks is left for the contract to refuse
4. [ ] **Slice 3, the contract:** `triageGroundingContract` reads the reply's prose and the block (GR-2, GR-3), builds the record, and hands it to `mergeWithMatch` as today
   - [ ] Every check the contract makes today still runs on the built record (E7's refusals, a handle neither in the scene nor improvised)
   - [ ] Saved batches still read (GR-3): G10's (the join's fixed grounding arm) and G11's give the same groundings as before, as a Jest test over `batches/`
   - [ ] `read-batch` shows the built `says` beside the reply
   - [ ] Calibration AGENT.md's "Triage's grounding alone" entry: what the reply gives and what code builds
5. [ ] **Slice 4, draft G15:** G14a's lines with G11's "or" listing (GR-4), the block as GR-2 settles it; rubric written first; all 35 cells once and the teas, T-24 and T-11 at three repeats; joined with B17d and R6; graded on the route against G11 (28, 29)
6. [ ] **Slice 5, docs and close:** the triage plan's box and departure row settled; calibration AGENT.md's grounding entry (the prompt to beat, if G15 holds); memory; this file deleted after a sweep for links into it

## Open decisions (implementation --- plan only)

Plan-only: decisions made in order to implement the next slices. When one ships, its rule goes to calibration AGENT.md and the row is removed.

| ID | Decision | Blocks | Status |
| --- | --- | --- | --- |
| GR-1 | **The improvised handle and gloss.** Code mints the handle (from the brace's words, e.g. `[something-sharp1]`, or a plain `[improvised1]`), and the gloss is the brace's words, with "perhaps [x]" for a thing `Named:` doubted. Or `Named:` names a handle (`or improvised [sharp1]`). Mine: code mints, so the line keeps G11's shape | Slice 2 | Open |
| GR-2 | **What the JSON block holds.** With `says` and `matched` built, the block may hold only `improvised` (made redundant by GR-1 if code mints), `intent` or `steps` if ever given, or nothing. Mine: keep a short block, since it ends the reply, and run-ons came after the four-line examples; its content decided with GR-1 | Slices 3, 4 | Open |
| GR-3 | **One reply shape or two.** Saved batches (G10, G11) carry `says` in the block and no `In full:`. The contract can read both: build from the lines where they are there, else read the block as today. Or read one shape and retire the others' re-reading, as `block: 'flat'` was retired (the user, 2026-11-27: one shape). Mine: both, because G10's batch is the join's fixed arm, until G15 replaces it | Slice 3 | Open |
| GR-4 | **G15's base.** G14a (its teas 4 of 4) with `Named:` back to G11's "or" listing, and `says`/`matched` dropped from the examples' blocks. Mine: as stated, with the run-ons watched | Slice 4 | Open |

## Verification

From `lambda/ephemera/`:
- `npm run test -- --watchAll=false </dev/null` and `npx tsc --noEmit </dev/null`, both passing.
- `npm run combine-triage` on B17d (both repeats) with G10 and with G11 gives the same groundings and routes as before Slice 3.
- G15's batch, joined with B17d and R6, graded on the route.

## Progress

| Slice | Status |
| --- | --- |
| Open decisions | Not started |
| 1. The reader | Not started |
| 2. The builder | Not started |
| 3. The contract | Not started |
| 4. Draft G15 | Not started |
| 5. Docs and close | Not started |

## When it finishes

The reader and builder's rules live in calibration AGENT.md's grounding entry, and G15's results on the triage plan. This file is deleted after a sweep for links into it.
