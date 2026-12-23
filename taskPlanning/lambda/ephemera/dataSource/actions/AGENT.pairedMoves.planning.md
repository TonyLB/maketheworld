# Paired moves: each scene change says which plan entries it carries out

**Status (2026-12-23): Slice 0 done (PM-1 to PM-6 decided by the user); Slice 1 built, at its review point (the user reviews the build notes, commits and deploys). Next: Slice 2, the smoke run.** This is a sub-plan of [`AGENT.criteriaState.planning.md`](AGENT.criteriaState.planning.md), opened after run 33 (draft 33, the plan as the checklist), which is that plan's base. This plan records the user's **vision** for the architecture, and a much **narrower proof of concept** whose only question is whether the architecture works *at all*. The proof of concept is not asked to beat run 33. A proof of concept that works hands the vision back to the parent plan for a full run against run 33.

An implementation plan under [`taskPlanning/AGENT.md`](../../../../AGENT.md). The vision is the user's (2026-12-23). The proof of concept's scope is mine, for review (Open decisions).

## Getting Started

1. **The framework and the parent.** Skim [`taskPlanning/AGENT.md`](../../../../AGENT.md) once. In the parent, read:
   - "Design: the plan as the checklist" and its Slice 4a section (the tools this plan reshapes);
   - the Slice 4b build notes;
   - CS-2, CS-4, CS-7 and CS-11 in Open decisions, the rows the vision supersedes.
2. **The run this plan answers:** [`33.notes.md`](oracleLoopDrafts/tryToPersist/33.notes.md), Results and "What the next draft inherits" (A) to (D).
3. **The code:**
   - [`pairedMoves.ts`](../../../../../lambda/ephemera/calibration/graphRun/tryToPersist/pairedMoves.ts) (Slice 1): `changePositions` with `marksMet`, `alreadyHolds`, `PAIRED_WORDS`, `tryToPersistPairedMovesNode`; its tests in `pairedMoves.test.ts`.
   - [`planChecklist.ts`](../../../../../lambda/ephemera/calibration/graphRun/tryToPersist/planChecklist.ts): the plan's entries and ids, `PLAN_WORDS`, `markMethodHandlerOf`, `planChecklistRender`, `tryToPersistPlanChecklistNode`.
   - [`criteriaStateTools.ts`](../../../../../lambda/ephemera/calibration/graphRun/tryToPersist/criteriaStateTools.ts): the checklist platform (`ChecklistWords`), `criteriaChangePositionsHandler` (change ids, supersession by written keys, reopening), `metHandlerOf`.
   - [`studyNode.ts`](../../../../../lambda/ephemera/calibration/graphRun/tryToPersist/studyNode.ts): the wording types, `checkedChanges` and `applyChanges`.
   - [`template.ts`](../../../../../lambda/ephemera/calibration/graphRun/tryToPersist/template.ts) and [`graphDrafts.ts`](../../../../../lambda/ephemera/calibration/graphRun/tryToPersist/graphDrafts.ts).
4. **The study and running it:** the parent's Getting Started items 3 to 6, and the thingOnAThing plan's Getting Started 3 (the CLIs; the user deploys, the agent never runs `sam deploy`). `graph-run`'s `--combinations` runs a subset (`graphArgs.ts`), and `graph-keep … branch <keep>` starts an arm from a keep (graphHarness `AGENT.md`, "The archive").
5. **Practice before any prompt or tool wording:** [`llm/AGENT.practice.md`](../../../../../lambda/ephemera/llm/AGENT.practice.md), and [calibration `AGENT.md`](../../../../../lambda/ephemera/calibration/AGENT.md) sections 5 ("Words keep their plain sense") to 7.
6. **Testing:** [`lambda/ephemera/AGENT.testing.md`](../../../../../lambda/ephemera/AGENT.testing.md) is the authority if commands conflict. Run from `lambda/ephemera/`: `npm run test -- --watchAll=false <paths> </dev/null` and `npx tsc --noEmit </dev/null`. **Baseline (2026-12-23, after this plan's Slice 1):** 576 suites passed, 1 skipped; 7,109 tests passed, 42 skipped; tsc clean.

## Goal

Persist's loop works as **a series of two-answer moves**: what, if anything, it changes in the scene record, and which plan entries, if any, that change justifies checking off. This replaces run 33's single pass: every change first, then a second sweep of marks with `[]` (20 of the 21 marked cases).

**Why** (the user's reading, 2026-12-23, with run 33's traces):
- The instruction opens on "Update the scene's record for the plan", so there is one record being updated, and the marks are derived from it. Run 33 recorded every change, then marked every entry with nothing to justify the marks.
- Its terms ("record", "story", "change", "mark", "met", "method", "id") are ours, left undefined, and read in their plain sense:
  - TP-2: "mark the step as met since it was planned but not executed";
  - TP-5: "mark the step `s1` as not met using the `markMet` tool";
  - `TP-8.deferred` and `TP-19.pbp`: entries named as dependencies of other entries.
- With the claim carried on the change itself, the half-finished and incoherent outcomes have no tool left to be expressed with.

## The vision (the user's, 2026-12-23)

- **Each scene-changing call names the entries it serves,** on every change. There are two fields:
  - `requiredFor`: this change is needed to eventually mark these entries, but isn't the last step needed;
  - `marksMet`: this change is the last modification needed, so it justifies marking these entries complete.
- **Every future scene-mutating tool takes the same two fields** (a `dissolveRelation` beside `changePositions`, for instance), so the pairing is the tool family's, not one tool's.
- **Edge (a), the user's answer:** any change `persist` makes serves at least one entry. A change for no entry has no authority.
- **Checking off with no change** is for entries that need no scene-changing call. There are two modes, each with a required reason in the same shape (the user's, with my renaming, agreed 2026-12-23):
  - `alreadyHolds`, today's `markMet` without `dependsUpon`: the entry's outcome is already true in the scene as it stands. It applies to any entry. The rename is because "met" is read in its plain sense (calibration's "Words keep their plain sense").
  - `markMethod`, rewritten as "these steps happen, but leave nothing the record keeps". It applies to sub-steps only (CS-9). Steps may be **grouped** to show that they net to no change (pick up the mug with set it back; tilt it with turn it upright), with one reason for the group.
- **`cannotMeet` and `narrate`** stay as they are.
- **The instruction is written for the two-track process,** with its terms anchored to literal places on the page: "the plan" is the lines under `The plan:`, an entry is a line with an id after its kind, and "the record" is the positions under `Fiction:`.

**What it removes** (mine, for review):
- change `id`s and `dependsUpon`, and with them CS-4's id rules and run 33's entry-id/change-id confusion (B);
- CS-2's second reading of `[]` (met by an earlier round's changes): earlier changes now mark through their own fields.

**Rules the vision needs** (mine, for review; settled before the full build, not all in the proof of concept):
1. **When `marksMet` counts:** an entry is marked met when the change carrying it is recorded, and every change that named it in `requiredFor` was recorded and not superseded. A refused change marks nothing, and its entries stay open with the reason (CS-1's rule).
2. **`requiredFor` needs its own test,** or `marksMet` becomes the default (calibration: "give each category its own test"). That is mostly harmless: an entry needing more than one change is rare (`TP-2.expanded`'s `s1`).
3. **`alreadyHolds` is refused on an entry a refused change claimed:** "s1 was claimed by a change that was not recorded; mark it with `cannotMeet`." This aims at TP-2's and TP-5's misuse.
4. **Supersession** (CS-7) carries over, keyed by change rather than by `id`. A mug picked up (`marksMet` s1.1) and set back (`marksMet` s1.4) reopens s1.1, which is pressure toward method.

**Decisions on the parent's decided rows** (the user's to make; open, deferred to Slice 3 by Slice 0: the proof of concept keeps the parent's rows as they are):
- **An already-so change marking an entry.** The parent's Slice 2 point 1 approved depending on an already-so change. Under the vision, an already-so change isn't a mutation, so it could be answered "already so; mark it with `alreadyHolds`" (TP-4's substitution then becomes a visible refusal, and TP-3 stays right by `alreadyHolds`). That would reverse point 1.
- **CS-4 (d)'s reason for an optional `id`** ("some moves serve no criterion") is reversed by edge (a).
- **CS-2 and CS-11** narrow to `alreadyHolds`: true without any change of persist's.

**What it doesn't fix** (mine): TP-8's placeholder move. "The floor, `marksMet` s1" for a break passes any check code can make; it stays the loop's honesty, as the parent's Slice 2 point 1 has it.

## The proof of concept (mine, for review)

The narrowest build that shows whether Micro uses paired moves at all: a few cases, the fewest tools that make the pairing the only way to check off a changed entry, and a bar read by mechanism, not by grade. Everything not needed for that question is deferred to the vision (rows PM-1 to PM-6).

## What the code does today

- **Changes carry an optional `id`**, and marks name them in `dependsUpon` (`criteriaChangePositionsHandler`, `metHandlerOf`, `criteriaStateTools.ts`). Code checks a mark's named changes (recorded, not superseded) and can't check `[]`.
- **A recorded change cited by no mark is allowed silently.** Nothing checks that a change serves an entry. In run 33, TP-4, TP-6 and `TP-19.pbp` lost to such changes.
- **`markMethod` takes `{ steps: [{ entry, why }] }`**, sub-steps only (`markMethodHandler`, `planChecklist.ts`). `markMet` with `[]` needs no reason.
- **Supersession** compares the keys a recorded change writes (`placeOf:<thing>`) and reopens met entries resting on the superseded change's `id` (`recorded`, `criteriaStateTools.ts`).
- **Each study set has its own node and template** (`tryToPersistPlanChecklist`, the parent's Slice 4b build note 9), selected by `studyTools`, and the drafts reader checks each set's words (`graphDrafts.ts`).

## Slice 1 build notes (mine, for review)

Gaps PM-1 and PM-2 leave open, found while building. Each is mine, for the user's review at Slice 1's review point.

1. **`marksMet`'s shape:** a list of entry ids, required on every change in the schema. A change with no `marksMet`, an empty list, a non-string or an id no entry has refuses the **whole call**, with nothing changed, as a malformed change does today ("Change 2: marksMet must name the steps or consequences this change carries out, by their ids."; "Change 1: No entry is s9."). That is edge (a) by the schema and by code.
2. **A recorded change's answer** (moved or already so) names what it marked, after its own line: `Moved: [cup1] from [saucer1] onto [table1]. Met: s1.` An entry already settled is answered `Already checked off: s1.` and stays as it was. A refused change's line ends `Still open: s1.`. The phase line follows as in the plan checklist.
3. **Rule 3's claims** count only changes the record refused (a change's own `Not recorded:` outcome), not a call refused whole for its shape. A later recorded change that marks the entry clears its claim. The refusal names both ways on: "Not checked off: s1 was claimed by a change that was not recorded (<reason>); record a change that carries it out, or mark it with cannotMeet." Rule 3's text names `cannotMeet` alone; I added the retry because a refused change is often a fixable one (TP-2's first move).
4. **Supersession keyed by change:** code numbers each recorded change that writes a key, and an entry marked by a change rests on that number, never shown. A later recorded change writing the same key (`placeOf:<thing>`) reopens the entries resting on the earlier one, before it marks its own: "Reopened: s1.1; [mug1] has moved since." Entries checked off by `alreadyHolds` or `markMethod` rest on no change and are never reopened. An already-so change writes nothing (PM-2: it may mark), so it is never superseded.
5. **`alreadyHolds`:** `{ entries: [{ entry, why }] }`, any entry, each `why` kept on its entry for the trace. It answers `Holds: s1.`; an unknown id `No entry is s9.`; a settled entry `Already checked off: s1.`. A missing or empty `entry` or `why` refuses the call, and nothing is checked off. Its status is `met`, so `narrate` and the phase line read it as the plan checklist's.
6. **`markMethod`** is the plan checklist's handler, with its redirect for the plan's own step and a consequence worded per set: under `pairedMoves`, "mark it with a change's marksMet, alreadyHolds or cannotMeet". The plan checklist's words are unchanged.
7. **The platform:** `ChecklistWords`' `met` part moves to its own `MetWords`, which only the met tool takes, since `pairedMoves` has no met tool. `CRITERIA_WORDS` and `PLAN_WORDS` keep every string.
8. **Rank:** `alreadyHolds` and `markMethod` run at rank 1, after the round's changes, so rule 3 sees the round's refusals.
9. **The wording:** `ChangePositionsWording` gains `marksMet` (the field's words), and `changes.marksMet` joins the renameable paths. `StudyWording` gains `alreadyHolds: { description, entries, entry, why }`. The drafts reader requires, under `pairedMoves`: `changePositions` with `marksMet` and without `id`, `alreadyHolds`, `markMethod`, `cannotMeet` over entries, `narrate`, and the executor scene; `studyActor` is allowed.
10. **The pieces:** `pairedMoves.ts` holds the handler, `alreadyHolds`, the tools and `tryToPersistPairedMovesNode`, whose render is the plan checklist's (shared, so the prompt differs only by the draft's words). `pairedMoves` throws on the study, primed and plan-checklist nodes, and other sets throw on the new node. The template is `tryToPersistPairedMoves`.
11. **The draft:** 34, variant `d34`, on arm `pairedMoves` branched from run 33's keep. The run commands are in `34.notes.md`.
12. **"Checked off", the instruction's term,** in every answer and line of the set's own (`PAIRED_WORDS`): the phase line ("Every step and consequence is checked off, so the record is complete."), the reminder and a refused `narrate` ("Check off each with a change's marksMet, alreadyHolds, markMethod or cannotMeet"), and `narrate`'s words. `markMethod`'s own answers (`Method: s1.1.`, `Not marked: …`) are the plan checklist's.
13. **Draft 34's words** (mine, for review; PM-6):
    - The instruction: "The scene's record is under `Fiction:`: where each thing is. The plan is under `The plan:`, and each of its steps and consequences has an id after its kind (`s1`, `s1.2`, `s1.2.c1`). Check off every step and consequence, each in one of these ways. Where the plan, once done, leaves a thing somewhere new, call `changePositions` with that thing and where it ends up, and give in its `marksMet` the ids of the steps and consequences that change carries out. It records the changes it can, says which it cannot and why, and shows the scene after. A thing left where it was is not a change, and what is on or in a thing stays with it, so it needs no change of its own. Where a step or consequence needs no change, check it off with why: `alreadyHolds` if the scene already shows it; `markMethod` if it is a step under another step that leaves nothing the record keeps, such as one a later step undoes. Where the record cannot show a step or consequence, call `cannotMeet`. When every step and consequence is checked off, call `narrate` with the narration."
    - Each way has its own test, by calibration's "Give each category its own test": the thing ends somewhere new; the scene already shows it; a sub-step leaves nothing the record keeps; the record cannot show it.
    - "Once done" keeps the record's end-state reading, so a sub-step's passing hold is method, not a change.
    - `changePositions`'s description gains "each checking off the steps and consequences it carries out" and "and what it checked off". `marksMet` is "The ids of the steps and consequences this change carries out, as the plan shows them."
    - `alreadyHolds` is worded new. `narrate` says "checked off". `markMethod` and `cannotMeet` are draft 33's.

## Open decisions (implementation --- plan only)

| ID | Decision | Blocks | Status |
| --- | --- | --- | --- |
| PM-1 | **The proof of concept's tools.** Mine, for review: `changePositions` with **`marksMet` required and non-empty** on every change (edge (a) by the schema) and no `id`; `alreadyHolds` (`{ entries: [{ entry, why }] }`); `markMethod` as today, one step per entry with its `why`; `cannotMeet` and `narrate` as today. **Deferred to the vision:** `requiredFor` (an entry needing two changes is `TP-2.expanded`'s `s1` alone, and the proof of concept can mark `s1` on the second change), grouped `markMethod`, and the fields on any other tool | Slice 1 | Decided (the user, 2026-12-23) |
| PM-2 | **The rules in the proof of concept.** Mine, for review: a change's `marksMet` marks its entries when it is recorded, and a refused change leaves them open with its reason (rule 1 without `requiredFor`); supersession reopens as CS-7 does, keyed by change (rule 4); `alreadyHolds` is refused on an entry a refused change claimed (rule 3), since it targets run 33's commonest misuse and is a few lines. **Kept as the parent has it:** an already-so change may mark (Slice 2 point 1), until the user decides the vision's row on it | Slice 1 | Decided (the user, 2026-12-23) |
| PM-3 | **Where it runs.** Mine, for review: a new study set (`"studyTools": "pairedMoves"`) on its own node and template (`tryToPersistPairedMoves`), beside the plan checklist's, sharing its entries, ids and render (`planChecklist.ts`) and the checklist platform; on a new arm, `pairedMoves`, branched from run 33's keep, so the proof of concept's variants and entries stay apart from `criteriaState`'s. Not a new harness study: the corpus, rows and readout are the same | Slice 1 | Decided (the user, 2026-12-23) |
| PM-4 | **The cases.** Mine, for review: six, each exercising one mechanism, run by `--combinations`. **TP-1** (one change, one entry); **TP-3** (`alreadyHolds`); **TP-5** (a refused change, then `cannotMeet`; run 33 lost it to `[]`); **TP-4** (the glued teapot: `cannotMeet`, or the substitution claiming `s1`); **`TP-2.expanded`** (two sub-steps and the top step, with no `requiredFor`); **`TP-19.pbp`** (`markMethod`, and supersession if the mug is moved and set back) | Slice 2 | Decided (the user, 2026-12-23) |
| PM-5 | **"Works at all": the bar.** Mine, for review: read by mechanism, not by grade. (1) Every call is well formed: no refusals for the new fields' shape after round 1. (2) Changes name the entries they carry out, by the plan's ids. (3) `alreadyHolds` and `markMethod` are used where their cases call for them (TP-3; `TP-19.pbp`). (4) Each case ends by `narrate` or `cannotMeet`, not the round cap. (5) No new failure dominates the six, as `[]` did in run 33. The grade is read and reported, but it is not the bar. **Passing** hands the vision to the parent for the full corpus against run 33; **failing** is read for whether the architecture or the proof of concept's wording failed | Slice 2 | Decided (the user, 2026-12-23) |
| PM-6 | **The instruction.** Mine, for review: written new around the two-track process ("each change you record names the entries it carries out; an entry that needs no change is checked off with `alreadyHolds` or `markMethod`, with why"), its terms anchored to literal places on the page. Draft 33's two sentences against the host-moving habit kept word for word ("A thing left where it was is not a change, and what is on or in a thing stays with it, so it needs no change of its own."), since TP-6, TP-15 and TP-16 rest on them. One draft, number 34 | Slice 1 | Decided (the user, 2026-12-23) |

## Recommended order

Pending work is `[ ]` and done work `[X]`; mark each nested line as it lands.

- [X] **Slice 0: the proof of concept's scope.** PM-1 to PM-6 decided with the user, and the vision's row decisions marked as deferred or decided.
- [ ] **Slice 1: built for one deploy.** The `pairedMoves` set, node and template; `changePositions` with `marksMet`; `alreadyHolds`; the rules PM-2 keeps; the drafts reader; tests; draft 34 and its notes, the look-fors written before the run. Review point: the user reviews, commits and deploys.
  - [X] Build notes recorded (below, "Slice 1 build notes").
  - [X] The platform's `met` words split out, and `markMethod`'s redirect worded per set (`criteriaStateTools.ts`, `planChecklist.ts`).
  - [X] `pairedMoves.ts`: `changePositions` with `marksMet`, `alreadyHolds`, the tools, node and template.
  - [X] The wiring: wording types, the drafts reader, the throws, the template's registration.
  - [X] Tests, then the full suite and tsc against the baseline.
  - [X] Draft 34 and its notes, the look-fors written before the run.
  - [X] Docs, and this plan's governance.
  - [ ] Review point: the user reviews the build notes, commits and deploys.
- [ ] **Slice 2: the smoke run.** Arm `pairedMoves` branched from run 33's keep; draft 34 on PM-4's six cases; read by PM-5's bar, case by case from the traces; notes and a ledger row. Review point: the user decides between proceed (Slice 3), rework (a new draft or rule here), or abandon (the record kept, the parent tunes run 33's tools).
- [ ] **Slice 3: hand back and close.** The vision's remaining rules and row decisions, and the full run against run 33, booked on the parent. This plan's findings go to calibration's Tool use and the parent's design section. Links into this plan are swept, and the plan is deleted; the drafts folder stays as the record.

## Progress

| Slice | Done |
| --- | --- |
| (opened) | 2026-12-23: the user's vision recorded; the proof of concept's scope proposed (PM-1 to PM-6) |
| Slice 0 | 2026-12-23: PM-1 to PM-6 decided by the user as proposed; the vision's decisions on the parent's rows deferred to Slice 3 |
| Slice 1 | 2026-12-23: built (`pairedMoves.ts`, `pairedMoves.test.ts` with 10 tests, the `pairedMoves` drafts-reader case), draft 34 and its notes written. Full suite 576 suites passed, 1 skipped; 7,109 tests passed, 42 skipped; tsc clean. At its review point |

## Verification

Per slice with code, from `lambda/ephemera/`: the touched tests, then the full suite, `npm run test -- --watchAll=false </dev/null`, and `npx tsc --noEmit </dev/null`, against the baseline in Getting Started 6. Runs use the parent's commands, under the calibration profile `mtw-dev-agent`; the user deploys.
