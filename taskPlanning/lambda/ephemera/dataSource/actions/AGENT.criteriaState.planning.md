# Criteria state: the persist loop keeps a checklist beside the scene

**Status (2026-12-22): Slice 3 run (run 30, 14 of 18); the base is now run 30p, draft 31 next.** The sub-plan persistPlanInput (the user, 2026-12-22: the try-to-persist node takes an action plan in place of the command) shipped and was retired 2026-12-22. Its control, run 30p (draft 30 on each case's plan, `c29` made afresh on the new render; [notes](oracleLoopDrafts/tryToPersist/30p.notes.md)), is this plan's base: 13 of 18, the loop's own errors 4 as in run 30, kept as `20261223T001255Z-draft-30p-the-control-on-plans` (`openQuestion`, the user). Draft 31 runs on it, starting with criteria tuning aimed at its regressions (the user, 2026-12-22). A sub-plan of [`AGENT.thingOnAThing.planning.md`](AGENT.thingOnAThing.planning.md), booked to follow its "Design: tool ends with criteria" (TC-1 to TC-6). The TC control ran 2026-12-22 (run 27): 14 of 18, TP-8 no worse; the loop right on 16, and the two ending failures (TP-3, TP-7) are the loop stopping without `finish` once the claims look met. **The gate passed** (the user, 2026-12-22: rolling back to terminal tool calls, even untuned, regained the ground the evaluation tangent lost, and TC's framing prepares for the criteria-state tools). Run 27 is kept as `20261222T152022Z-draft-27-tool-ends-primed` (`openQuestion`), and this plan's arm `criteriaState` is branched from it. Slice 1 done (the user, 2026-12-22): CS-1 to CS-7 decided, and the tools' shapes and wording written ("Design: the tools' shapes and wording"). Slice 1b done (2026-12-22): the criteria call names its claims, `c29` (runs 28 and 29, `oracleLoopDrafts/tryToPersist/`), merged as arm `criteriaState`'s criteria base. Slice 2 built, committed and deployed (2026-12-22): `"studyTools": "criteriaState"` on the primed node (`criteriaStateTools.ts`), `rank` and `done` in the tool loop, and draft `30` with its notes. Slice 3 run (2026-12-22): run 30, 14 of 18, at its review point.

An implementation plan under [`taskPlanning/AGENT.md`](../../../../AGENT.md). The design is the user's (2026-12-22); the open rows are mine, for review.

## Getting Started

This plan's work is in four places: the criteria call (Slice 1b), the tool loop's round order (CS-1), the study's loop tools and end (Slice 2), and a run (Slice 3). Read for the slice in hand; items 1 to 3 and 7 always.

1. **The framework and the parent.** Skim [`taskPlanning/AGENT.md`](../../../../AGENT.md) once. In the parent [`AGENT.thingOnAThing.planning.md`](AGENT.thingOnAThing.planning.md), read "Review across runs 14 to 26": the grid, and B-1 and B-2, which this plan's Why cites. Then read "Design: tool ends with criteria" (TC-1 to TC-6): the base this plan builds on. The parent's earlier designs (the reply end, `persistEvaluate`, the per-claim checks) are history; their code was deleted 2026-12-22.
2. **The executor:** [`tryToPersist/AGENT.md`](../../../../../lambda/ephemera/dataSource/actions/tryToPersist/AGENT.md), "The tools" and "The node and its reader". These cover the state the handlers share (where the checklist goes), and how the command's end is read (what CS-6 changes).
3. **The study's loop, in code.**
   - [`studyNode.ts`](../../../../../lambda/ephemera/calibration/graphRun/tryToPersist/studyNode.ts): `changePositionsToolsFor` (where the action `id`s go), `guardedFinish` and `cannotRecord` (both removed in Slice 2).
   - [`persistCriteria.ts`](../../../../../lambda/ephemera/calibration/graphRun/tryToPersist/persistCriteria.ts): the criteria call and its reader (Slice 1b), `claimsText`, `tryToPersistPrimedNode` and `PRIMED_REMINDER` (the reminder CS-6 rewrites).
   - The harness's [`tryToPersist` study](../../../../../lambda/ephemera/calibration/graphHarness/AGENT.md#studies), the `tryToPersistPrimed` template: its nodes, its drafts (`<draft>.criteria.json`), arm `primed`. Handler changes leave a variant's recorded loops as they ran, so a run after Slice 2 is a new variant.
4. **The tool loop (CS-1):** [`llm/AGENT.md`](../../../../../lambda/ephemera/llm/AGENT.md), the `toolLoop.ts` entry (calls answered in the order made, the loop owns the state, `remind`). Also [`llm/graph/AGENT.md`](../../../../../lambda/ephemera/llm/graph/AGENT.md), "Node types", the prompt node with tools: `version` is bumped by hand whenever a handler's answers could differ; `remind` and `result`. The round ordering is library code, production-safe: it has no calibration imports, and does nothing where it isn't given.
5. **What Micro does with tools:** [calibration `AGENT.md`, "9. Tool use"](../../../../../lambda/ephemera/calibration/AGENT.md#9-tool-use). Read it before writing the tools' descriptions and examples (Micro copies examples: B-1, CS-3, CS-4).
6. **Practice before any prompt, tool wording or run:** [`llm/AGENT.practice.md`](../../../../../lambda/ephemera/llm/AGENT.practice.md) and [`calibration/AGENT.practice.md`](../../../../../lambda/ephemera/calibration/AGENT.practice.md). Running a draft: the parent's Getting Started 3 (the CLIs; the user deploys, the agent never runs `sam deploy`; a reused tool loop has no trace).
7. **Testing:** [`lambda/ephemera/AGENT.testing.md`](../../../../../lambda/ephemera/AGENT.testing.md) is the authority if commands conflict. Run from `lambda/ephemera/`: `npm run test -- --watchAll=false <paths> </dev/null` and `npx tsc --noEmit </dev/null`. The tests these slices touch: `calibration/graphRun/tryToPersist/persistCriteria.test.ts`, `persistPrimed.test.ts` and `studyNode.test.ts` (same folder), and `llm/toolLoop.test.ts`. **Baseline (2026-12-22, before any edit):** 573 suites passed, 1 skipped; 7,048 tests passed, 42 skipped; tsc clean.

## Goal

The try-to-persist loop ends a command by settling a checklist of criteria, not by one judgment over the whole action. Each criterion from `persistCriteria` has a status kept in the loop's state, beside the dry-run scene. The loop settles criteria with tools that take lists:
- `criteriaMet`, each entry naming the recorded actions it depends upon;
- `cannotMeet`, each entry with its reason.

Code derives the command's outcome from the checklist:
- every criterion met: an act;
- any criterion that can't be met: `cannotRecord`, with those criteria's reasons.

The tool results carry instructions that change with the checklist's state. For instance, once every criterion is met, the loop is told it has completed the persistence and should write the narration as its final step.

**Why** (from the thingOnAThing plan's "Review across runs 14 to 26"):
- the loop's moves have been steady (13 to 16 of 18 right in every run) while every ending layer cost cases;
- the per-claim checks (run 25) made the replies reliably readable, but they judged a scene they hadn't made, so its words didn't match the claims' (B-2);
- a checklist settled where the moves were made keeps the per-claim split without that seam;
- a checklist kept by code doesn't depend on the model carrying a list (B-1).

**The gate:** the TC control (run 14's loop with the criteria shown) works passably well: at or near run 14's 15 of 18, with TP-8 no worse. If it does, it is this plan's base. If not, TC is tuned first and this plan waits.

## The design (the user's, 2026-12-22)

- **The checklist is state.** Each criterion has an identity and a status (open, met, cannot be met), kept in the loop's state with the world and the moves, so a handler reads and changes it as it reads and changes the scene.
- **Actions carry identities.** Each change given to the scene-changing tool has an `id` the model chooses, so a later entry can refer to it.
- **`criteriaMet` names its dependencies.** Each entry is `{ criterion, dependsUpon: [action ids] }`. Code settles the criterion as met only where every action it depends upon was recorded. A criterion depending on a refused action stays open, and the result says which action failed and why.
- **One round where possible** (against the "more rounds" risk): Micro has made several tool calls in one round (run 9: `finish` issued in the same round as the moves). The moves and the marks can then go in one round, and code resolves which marks stand:

  ```
  newPosition([{ id: 'cup-to-table', thing: '[cup1]', to: '[table1]', how: 'on' }])
  criteriaMet([{ criterion: 'cup-on-table', dependsUpon: ['cup-to-table'] }])
  ```

- **The results instruct by phase.** Open criteria are listed in each result. Once every criterion is settled, the result tells the loop what remains: the narration where all are met, the end where any can't be.

## What the code does today

- **A round's calls run in order** (`runToolLoop`, [`llm/toolLoop.ts`](../../../../../lambda/ephemera/llm/toolLoop.ts)). Each handler is given the state the previous one left, and all the results go back in one user message at the end of the round. A `criteriaMet` call placed before the move it depends on, in the same round, would run first and find the action unrecorded. The order is the library's choice, not the API's (CS-1 reorders it).
- **The loop stops at the model's turn end** (`end_turn`, the same function). TC-3's reminder round adds a way to answer it once more; this plan's phase instructions may use the same path.
- **The changes tool** is the study's `changePositions` (`changePositionsToolsFor`, [`studyNode.ts`](../../../../../lambda/ephemera/calibration/graphRun/tryToPersist/studyNode.ts)), wrapping production's move handler. Its entries have no `id` today. `guardedFinish` (same file) is the double entry: it refuses `finish` while the latest changes left refusals unanswered.
- **The criteria** come from `persistCriteria` ([`persistCriteria.ts`](../../../../../lambda/ephemera/calibration/graphRun/tryToPersist/persistCriteria.ts)) as claims with the handles they name. They have no identity but their position.

## Open decisions (implementation --- plan only)

| ID | Decision | Blocks | Status |
| --- | --- | --- | --- |
| CS-1 | **The order within a round.** **Decided (the user, 2026-12-22): the checklist calls run after the scene changes.** Within a round, the loop runs every scene-changing call first and then `criteriaMet` and `cannotMeet`, so a `dependsUpon` is always checked against actions already recorded or refused. Calls run in the model's order today only by the library's choice (`runToolLoop`), not by Converse's, which returns a round's calls together and runs none itself. The answers go back in the model's own call order. **A refused dependency leaves the criterion open** (the design above; the user's reason, 2026-12-22): not recorded in one round is not the same as cannot be recorded, and the loop lets Micro read the refusal and meet the criterion another way. The result says which action was refused and why; only `cannotMeet` settles a criterion as unmeetable | Slice 1 | Decided |
| CS-2 | **Criteria already true** (TP-3: the cup already on the saucer). **Decided (the user, 2026-12-22): a `criteriaMet` entry may have an empty `dependsUpon`**, and it means **true in the scene as it stands when the call runs** (the user's reading, 2026-12-22). A criterion met before any action (TP-3) is the first case. The other is a criterion met by an earlier round's moves, whose results Micro has read: the mark then depends on nothing still pending, so `[]` is true. Only a mark in the same round as its moves needs their `id`s, since their results don't exist yet when it is written (CS-4). Code can't check an empty entry: claiming it honestly is the loop's job. An earlier round's `id`s may still be named, and code checks them against what was recorded. A look-for in Slice 3: entries with empty `dependsUpon` on criteria the scene before doesn't already show (a shortcut past the moves) | Slice 1 | Decided |
| CS-3 | **Criteria identities.** **Decided (the user, 2026-12-22): names minted by the criteria call** (`cup-on-table`), not numbers given by code. This changes the criteria call: today its reply is a list of claim strings (`{"criteria": ["[lantern1] is on [hook1].", …]}`, `DEFAULT_PERSIST_CRITERIA_WORDING`) and the reader checks only that each is a non-empty string (`readPersistCriteriaReply`). So the instruction's examples, the reply shape and the reader all change, as their own slice (Slice 1b). **Its three points, approved as proposed (the user, 2026-12-22):** the shape `{ "claim": …, "name": … }`, claim first; the reader refuses the slot for a mix of strings and named claims, a named claim missing a field or with one empty, and a name used twice; and the example names stay on the lantern (`lantern-on-hook`, `lantern-lit`), which no corpus case has, so a copied name shows. Built as draft `c28`, the built-in wording kept (Slice 1b) | Slice 1b | Decided |
| CS-4 | **Action identities are minted by the model:** a rule for an unknown or duplicate `id`. **Decided (the user, 2026-12-22):** (a) entries sharing an `id` within one call are *both* refused, and the call's other entries go on; (b) an `id` is checked for duplicates only against actions already recorded, never against refused ones, so an `id` refused earlier (for any reason) may be used again; (c) an unknown `id` can only appear in `dependsUpon`, and leaves its criterion open with an error, as a refused dependency does (CS-1). Follows from these: two calls in one round are checked in turn (CS-1 runs scene calls first, in order); a `dependsUpon` names the latest action with that `id`, so the state keeps each refused `id`'s latest reason beside the recorded actions. (d) **`id` is optional** (the user, 2026-12-22): an action without one is recorded as usual and can't be referenced, and an empty string counts as none. Not an error: some moves serve no criterion (a thing moved out of the way), and refusing a legal move over a missing label costs the loop's steady part. A missing `id` matters only to a mark in the same round (CS-2), and there it surfaces as (c)'s unknown-`id` error. The answer line names each recorded action's `id`, so Micro sees what it can cite. Mine, for review: a change counted as already so (the handler's existing rule) is recorded and can be depended upon. Micro copies example identities (B-1), so the tool description's example needs care | Slice 1 | Decided (one point mine) |
| CS-5 | **`cannotMeet` and wrong criteria.** A criterion the command doesn't call for (run 24: TP-8's spill required; TP-16's contents required to stay on the tray) becomes a target the loop meets or gives up on. Is there a reason "this criterion doesn't follow from the command", routed differently from "this can't be shown"? In other words: does the loop have authority to dispute the criteria it is given? **Decided (the user, 2026-12-22): no authority, for this iteration.** The criteria are given: the loop meets each or marks it `cannotMeet`. A wrong criterion is a fault in the criteria call, fixed by tuning that call, and until then it costs its case. Mine, for review: Slice 1b's run and Slice 3's reading count wrong criteria apart from the loop's own errors. A disputing settling (the loop says a criterion doesn't follow from the command, with a reason) is a possible later direction for error correction, not booked: too much machinery for now | Slice 1 | Decided |
| CS-6 | **The ending, once the outcome is code's.** **Decided (the user, 2026-12-22):** neither `finish` nor `cannotRecord` is a judgment the model makes any more. Any criterion marked by `cannotMeet` decides `cannotRecord`, with those criteria's reasons, and code ends the loop then, with no further call. Every criterion met is answered with the instruction to narrate, and the line goes to a **narration-only tool** (`finish` without its judgment), accepted only when every criterion is met and otherwise refused with the open criteria listed. A tool, not the reply, because tool ends regained the ground the reply ends lost (run 17: 7 cases lost to reply form). **A turn ended with criteria still open is `unfinished`** (the user), after the reminder, which now names what the checklist still needs. **Removed in Slice 2:** `guardedFinish`'s double entry (an open criterion does its job) and the `cannotRecord` tool (`cannotMeet` replaces it) | Slice 1 | Decided |
| CS-7 | **A met criterion undone by a later move** (booked by the user, 2026-12-22). `dependsUpon` checks that an action was recorded, not that its effect still holds. A criterion marked met on `cup-to-table` stays met if a later round moves the cup to the floor. Should a later recorded change to a thing reopen the criteria that depend on its earlier actions? Whatever the rule, reopening can only reach criteria marked with `id`s: a mark with an empty `dependsUpon` (CS-2) records no link to any action. **Decided (the user, 2026-12-22): yes, a superseding action reopens the criteria resting on the action it supersedes**, by a rule general across tools rather than hard-coded to `changePositions` (the user: a later `dissolveRelation` may undo an earlier `establishRelation`). The user's reason: double moves are rare, but the action history makes un-meeting deterministic, and a partial safeguard beats none. The rubric (the agent's, agreed): (1) **Each recorded action carries the facts it writes, as keys,** set by its tool's handler. A move writes its thing's place (`placeOf:[cup1]`); establishing and dissolving one relation write the same key. (2) **A later recorded action writing a key an earlier one wrote supersedes it there.** The criteria whose `dependsUpon` names the superseded action reopen, and the answer names them and the action that superseded it. Micro re-marks them, by the new action's `id` or by `[]` where the criterion still holds. (3) **The rule compares keys and never knows tool kinds:** a new tool joins by declaring what it writes. A change counted as already so writes nothing, and a refused one isn't recorded, so neither supersedes anything. (4) **In the scene handler,** so under CS-1 a same-round `criteriaMet` sees the reopened state. (5) **Declared keys, not a world diff per action:** the state keeps moves, not a world, and every handler re-runs them (`PersistToolsState`, `tryToPersist/AGENT.md` "The tools"). A diff would cost a dry run per action and would catch no more.. Known limits: it reopens some criteria that still hold (the cup moved onto a saucer that is on the table, under "the cup is on the table"), at the cost of a re-mark; it misses indirect effects (the saucer carrying the cup moved off the table: the cup's own key is untouched), criteria not about a written fact ("the lantern is lit", until a tool writes it), and marks with `[]` or a missing link. Slice 3 look-for: **oscillation**, where contradictory criteria on one thing (wrong criteria, which CS-5 lets through) reopen each other until the round cap (`unfinished`). That outcome is better than the act both would wrongly have recorded without reopening | Slice 1 | Decided |

## Design: the tools' shapes and wording (Slice 1; done 2026-12-22)

**Standing:** written by the agent. The user kept `narrate` and marked Slice 1 done (2026-12-22). The other points marked mine below weren't reviewed one by one; they are the basis Slice 2 builds from.

Written from CS-1 to CS-7, run 14's wording (`14.wording.json`, the loop run 27 ran) and the current handlers (`changePositionsHandler`, `guardedFinish`, `studyNode.ts`). **The rule for the words:** keep run 14's sentences where the job is unchanged, since about four cases flip with any small rewording (calibration practice), and add a sentence only for an error a run has shown (`llm/AGENT.practice.md`). The criteria's names and their example names are Slice 1b's (CS-3); `lantern-on-hook` and `lantern-lit` below are placeholders following the criteria call's lantern example.

### The tools

```
changePositions({ changes: [{ id?, thing, newPlace, placement }] })
criteriaMet({ met: [{ criterion, dependsUpon: [id] }] })
cannotMeet({ criteria: [{ criterion, reason }] })
narrate({ narration })
```

- **`changePositions`** is run 14's, with an optional `id` on each change (CS-4 (d)). Its words:
  - description: "Records where things are once the command is done: only the things that end somewhere new, each once. Records every change it can, in an order that works, and counts one already so as done. Returns each change's result, which were not recorded and why, the scene after, and the criteria still open. Does not end the command." (Run 14's, with "and the criteria still open".)
  - `id` (new): "A short name you choose for this change, from its thing and where it goes, so `criteriaMet` can name it." **No literal example**, because Micro copies examples (B-1), and a copied `id` used twice in one call refuses both changes (CS-4 (a)).
  - `thing`, `newPlace`, `placement`, `changes`: run 14's.
- **`criteriaMet`** (new):
  - description: "Marks criteria met, each with the changes that make it true. A criterion resting on a change that was not recorded stays open. Returns which are met, which are still open and why, and what remains."
  - `criterion`: "The criterion's name, as the list above gives it."
  - `dependsUpon`: "The names of the changes that make it true; an empty list where the scene already shows it." (CS-2's meaning: true in the scene as it stands.)
- **`cannotMeet`** (new; replaces `cannotRecord`, CS-6). Its words are run 14's `cannotRecord`'s, moved from the command to a criterion:
  - description: "Ends the command with nothing changed, when the record cannot show a criterion: it needs something no position can show (such as breaking a cup), the record refuses a change it needs (such as moving a thing fastened to another), or a thing it needs is not in the scene."
  - `reason`: "Which of these it is, and why." (Run 14's.)
  - The old "Not for a command that is already so" sentence is dropped: an already-true criterion now has its own tool (`criteriaMet` with `[]`).
- **`narrate`** (new name; `finish` without its judgment, CS-6):
  - description: "Gives the narration once every criterion is met: one sentence saying what happens. Ends the command."
  - `narration`: run 14's `finish`'s.
  - **A new name, not `finish`:** run 27's TP-3 and TP-7 ended with "no need to call `finish`", and a name for a step rather than a verdict may not carry that habit. If you'd rather keep `finish`, only the name changes.

### The loop's instruction

Run 14's, with its two ending sentences replaced:

> Update the scene's record for the player's command; the story tells what happens in its narration. Call `changePositions` with every thing the command leaves somewhere new, each with where it is once the command is done. It records the changes it can, says which it cannot and why, and shows the scene after. A thing left where it was is not a change, and what is on or in a thing stays with it, so it needs no change of its own. **Settle each criterion above: call `criteriaMet` once the scene shows it, naming the changes that make it true, or `cannotMeet` if the record cannot show it. When every criterion is met, call `narrate` with the narration.**

The two sentences "what is on or in a thing stays with it…" and "A thing left where it was…" stay because they are what held off TP-15's and TP-16's procedural habit (calibration's Tool use: lost at drafts 15 to 18, right again under run 14's wording in run 27). The criteria are shown above the instruction, each by name, as `claimsText` lists them after Slice 1b: `- lantern-on-hook: [lantern1] is on [hook1].`

### The answers

Each change's line names its `id` where it has one, in production's forms:
- `Moved (lantern-to-hook): [lantern1] from [table1] onto [hook1].`
- `Already so (lantern-to-hook): [lantern1] on [hook1].`
- `Not recorded (lantern-to-hook): <the refusal, as today>`
- A duplicate within the call (CS-4 (a)): `Not recorded (lantern-to-hook): two changes are named lantern-to-hook; give each its own name.`
- An `id` that already names a recorded change (CS-4 (b)): `Not recorded (lantern-to-hook): lantern-to-hook already names a recorded change; give this one a new name.`
- Reopened (CS-7): `Reopened: lantern-on-hook, which rested on lantern-to-hook; [lantern1] has moved since.`

`criteriaMet` answers each entry:
- `Met: lantern-on-hook.`
- `Still open: lantern-on-hook: lantern-to-hook was not recorded (<its reason>).`
- `Still open: lantern-on-hook: no change is named lantern-to-hok.` (CS-4 (c))
- `No criterion is named lantern-on-hok.` An unknown criterion name settles nothing.
- `Already met: lantern-on-hook.` Marking a criterion met again isn't an error.

**The phase line** ends every answer from `changePositions` and `criteriaMet`, last, after the scene, so it is the nearest text to the next call:
- criteria open: `Still open: lantern-on-hook, lantern-lit.`
- all met: `Every criterion is met, so the record is complete. Call narrate with one sentence saying what happens.`

**`narrate`** before every criterion is met is refused, and nothing ends: `Not ended. Still open: lantern-lit. Settle each with criteriaMet or cannotMeet first.` The handle check on the line stays as `finish` has it. **`cannotMeet`** with an unknown criterion name is refused, and nothing ends. Otherwise either tool ends the command and **code stops the loop after that round**, with no further model call (CS-6), so the model reads no answer to it.

**The reminder** (one, at a turn ended with the command not ended, as `PRIMED_REMINDER` today):
- criteria open: `Still open: lantern-lit. Settle each with criteriaMet or cannotMeet.`
- all met: `Every criterion is met. Call narrate with one sentence saying what happens.`

### The state and the end

- **State** gains three things beside `world`, `handles` and `moves`:
  - the checklist: each criterion's name, claim, status, and its `dependsUpon` when met;
  - the recorded actions by `id`: the move each made and the keys it writes (CS-7: a move writes `placeOf:<thing>`; an already-so change writes nothing);
  - each refused `id`'s latest reason (CS-4).
- **The end keeps `PersistEnd`'s shape** (`persistTools.ts`): `{ narration }` from `narrate`, or `{ cannotRecord }` with the `cannotMeet` entries' reasons joined (`lantern-lit: <reason>`). So `readStudyPersist`, the `placed` readout and `persistEnd` read it unchanged.
- **A command with no criteria** (the criteria call's empty list) starts with every criterion met, so `narrate` is accepted at once.

### Beyond what CS-1 to CS-7 decided (mine; `narrate` kept by the user)

- **The round order extends CS-1:** scene calls, then `criteriaMet`, then `cannotMeet`, then `narrate`. A `narrate` in the same round as the marks that complete the checklist is then accepted.
- **Both ends stop the loop** in code, `narrate` as well as `cannotMeet`. That saves the round today's `finish` spends to be answered "Recorded.". `runToolLoop` stops only at the model's turn end (`toolLoop.ts`) and has no stop on state, so this is a library addition (Slice 2): an optional `done(state)`, asked after a round is answered.
- **`narrate`** as the tool's name, and no literal example for `id`.
- **The phase line goes last,** after the scene.

### Slice 2 build notes (2026-12-22; read while planning the slice, the decided points mine, for review)

- **(a) The scene wrapper cuts what follows the scene.** `withSceneAnswers` (`studyNode.ts`) keeps an answer's text up to `The scene now:` and replaces everything after it with the scene in the draft's render. A phase line appended inside the handler would be lost under the executor scene, so the phase line is a wrapper applied after the scene wrapper.
- **(b) The loop stopped by code reports a stop of its own, `done`** (mine). `ToolLoopStop` has `endTurn`, `otherStop`, `roundCap`, `failed` and `refused`. Reusing `endTurn` would say the model ended its turn, which it didn't. `readPersistResult` reads `stop` only where there is no end, and `done` is reached only once the command has ended, so the reader is unchanged.
- **(c) A superseded action named in `dependsUpon` leaves its criterion open** (mine): `Still open: c: x was superseded by y.` The superseded action's write no longer holds, so a mark resting on it would be stale. CS-7 reopens the criteria marked before the supersession; this covers a mark made after it.
- **(d) A recorded `id` is never shadowed by a refused one** (mine). CS-4 has a `dependsUpon` name the latest action with that `id`. A change refused because its `id` already names a recorded change is not a later action under that `id`: it stores no refusal, and recording an `id` clears any refusal kept for it.
- **Smaller choices (mine):** a `criteriaMet` entry missing `dependsUpon` is an error, not an empty list; `criteriaMet` answers without the scene, since it records no move; `cannotMeet`'s reasons are joined with `; `; the selected set is `"studyTools": "criteriaState"` on the primed node, whose version stays (every older configuration's `initial`, specs, reminder and answers are unchanged, as the study node's sets have kept it).

## Recommended order

Pending work is `[ ]` and done work `[X]`; mark each nested line as it lands.

- [X] **Slice 0: the gate.** Read the TC control's result (thingOnAThing plan). If it is passably well, branch this plan's arm from TC's keep; if not, record why and wait. *Done 2026-12-22: run 27, 14 of 18, passed (the user); kept, and arm `criteriaState` branched from the keep. The two failures it carries in (TP-3, TP-7: no `finish` once the claims look met) are this plan's first look-fors.*
- [X] **Slice 1: the design settled.** CS-1 to CS-7 decided with the user, and the tools' shapes and wording written here for review. *Done 2026-12-22: "Design: the tools' shapes and wording"; `narrate` kept (the user).*
- [X] **Slice 1b: the criteria named (CS-3).** The criteria call mints a name for each claim: its instruction and examples, the reply shape, `readPersistCriteriaReply` and `PersistCriteria`, and the loop's shown claims (`claimsText`) carrying the names; tests. Mine, for review: a small run of the criteria call alone against run 27's cases before Slice 2, so a change in the claims isn't read as the checklist's effect.
  - [X] The type and the reader (`persistCriteria.ts`): `Criterion` (`claim`, `name?`), `PersistCriteria<C>` (`criteria`, `handles`), the refined `NamedCriterion` and its guard `isNamed` for Slice 2. The reader is `readPersistCriteria` v4 and reads both shapes: the built-in's strings, unnamed, and `{ claim, name }`, named. It refuses a mix, a named claim missing a field or with one empty, and a name used twice. **The built-in wording is unchanged and the named wording is draft `c28`:** prompt entries are reused by render hash, and run 27's criteria are the built-in's, so changing the built-in would stop keep 27 reproducing.
  - [X] The loop's shown claims (`claimsText`): `- name: claim` where named, and byte for byte as before where not, so run 27's loop renders are unchanged.
  - [X] The draft `28.criteria.json`, and the look-fors in `28.notes.md` written before the run.
  - [X] Tests (`persistCriteria.test.ts`, `persistPrimed.test.ts`); full suite 573 suites passed, 1 skipped; 7,052 tests passed, 42 skipped; tsc clean (2026-12-22). *Review point 1 passed (the user, 2026-12-22): committed and deployed; CS-3's three points approved as proposed.*
  - [X] The run (after the user deploys): `graph-arm tryToPersist criteriaState draft criteria 28 --variant c28`, then `graph-run tryToPersist criteriaState --template tryToPersistPrimed --terminals readCriteria --variants criteria=c28 --out <file>`; read against run 27's claims by the look-fors. *Done 2026-12-22 (run 28, `28.notes.md`): 18 of 18 read, names unique and none copied; claims changed in 14, TP-5's in name form (traced to the naming sentence), new wrong criteria on TP-8, TP-14 (contradictory) and TP-16. Proposed: `c29` without the naming sentence.* *Run 29 (2026-12-22, `29.notes.md`, the user: `c29` first, the framing draft discussed after): 18 of 18 read and named, TP-5 fixed (traced), run 28's wrong criteria gone (rotation), one new risk on TP-9 ("mixed"). Proposed: `c29` as Slice 2's base.*
  - [X] Review point 2: the user decides which draft is Slice 2's criteria base. Then the Progress row, the status line, and the graphHarness Studies paragraph (the reader's named shape). *Done 2026-12-22 (the user): `c29` is Slice 2's criteria base, merged into arm `criteriaState`'s base for `criteria` (36 entries moved; variants `c27` and `c28` and run 27's loop entries swept, run 27's lineage being in its keep's archive). The framing draft for wrong criteria is held until Slice 3 shows one costing a case.*
- [X] **Slice 2: built for one deploy.** The checklist in state, the identities, `criteriaMet` and `cannotMeet`, the outcome in code, the phase instructions; tests; the first draft.
  - [X] The checklist calls ordered after the scene changes within a round (CS-1): an optional ordering step in `runToolLoop`, none where it isn't given, the answers in the model's call order. *Done: `rank(call)`, a stable sort; each result keeps the state its call left.*
  - [X] The loop stopped by code once the command ends: an optional `done(state)` in `runToolLoop`, asked after a round is answered (CS-6; "Design: the tools' shapes and wording"). *Done: stop kind `done` (build note (b)); `PromptTools` carries `rank` and `done` to the loop.*
  - [X] The narration-only tool (CS-6); `guardedFinish`'s double entry and the `cannotRecord` tool removed from this loop; the reminder naming the open criteria. *Done: `narrate` is production's `finish`, refused while a criterion is open; the set offers no `finish` or `cannotRecord`.*
  - [X] The checklist and the identities in state (`criteriaStateTools.ts`): `changePositions` with `id`s (CS-4 (a) to (d), build note (d)), what each recorded action writes and supersession (CS-7), the answers naming `id`s. *Done: `changePositionsHandler` split into a shared core (`checkedChanges`, `applyChanges`), its own answers unchanged (every earlier test unchanged).*
  - [X] `criteriaMet` and `cannotMeet` (CS-2, CS-4 (c), CS-6, build note (c)); the phase line after the scene wrapper (build note (a)).
  - [X] The wiring: `"studyTools": "criteriaState"` (`studyNode.ts`, `graphDrafts.ts`), the primed node's starting checklist, `rank`, `done` and the reminder (`persistCriteria.ts`). *Done: unnamed criteria throw in the starting state; on the plain study template the set throws; other configurations' starting state, specs and reminder unchanged, the version kept.*
  - [X] Tests: `llm/toolLoop.test.ts`, `llm/graph/toolLoopNode.test.ts`, `criteriaStateTools.test.ts`, `studyNode.test.ts`, `persistPrimed.test.ts`, the drafts reader; full suite and tsc against Slice 1b's baseline. *Done 2026-12-22: 574 suites passed, 1 skipped; 7,075 tests passed, 42 skipped; tsc clean. Among them a template run ending in one round (moves, marks and `narrate` given in reverse order), `stop: 'done'`.*
  - [X] Docs: `llm/AGENT.md` (`toolLoop.ts`), `llm/graph/AGENT.md` ("Its tools"), `graphHarness/AGENT.md` (Studies, `tryToPersist`).
  - [X] The first draft, `30.wording.json`, and `30.notes.md` with the look-fors written before the run. *Done: `d14` with the Design section's words; three field descriptions the Design section left unwritten are mine, for review (`criteriaMet.met`, `cannotMeet.criteria`, `cannotMeet.criterion`, the last as `criteriaMet`'s).*
  - [ ] Review point: the user reviews, commits and deploys; the build notes' points marked mine approved one by one. *Committed and deployed (the user, 2026-12-22). The points marked mine are not yet answered one by one, so they stay open.*
- [ ] **Slice 3: the first run** (after the user deploys: `graph-arm tryToPersist criteriaState draft attempt 30 --variant d30`, then `graph-run tryToPersist criteriaState --template tryToPersistPrimed --variants attempt=d30 --out <file>`, read by `30.notes.md`'s look-fors) against TC's base, read case by case: the loop's moves, the checklist's settling, the rounds. **Rounds per case, and how many cases end in one round** (moves, marks and `narrate` together; the user, 2026-12-22: a large latency saving for simple cases). Code keeps that safe: a refused change leaves its criterion open, so `narrate` is refused. Today's floor is two model calls and the usual case three; one round plus `done(state)` is one. The first draft doesn't ask for it (run 9 shows Micro batching unasked); if Slice 3 shows it rare, inviting it is a later one-change draft. **TP-9's "mixed" criterion** (run 29: "[tea1] in [cup1] is now mixed with [tea2] from [teapot1]."): a claim no position shows that the pour makes true in the fiction. Does the loop mark it met by the pour, or `cannotMeet` it and refuse the act TP-9 accepts? *Run 30, 2026-12-22 ([notes](oracleLoopDrafts/tryToPersist/30.notes.md)): **14 of 18**, equal to run 27 (wrong TP-2, TP-3, TP-8, TP-11), and moves right on 16, as in run 27. TP-7 is fixed, and every act whose criteria were marked ended with `narrate`. TP-3 gave its already-true criterion up with `cannotMeet` and never used `[]`. TP-11 called `narrate` before marking, was refused, disputed the refusal and ended its turn; TP-10 recovered from the same refusal. TP-8 marked "broken" met by the floor move. No act ended in one round: one tool a round (move, mark, `narrate`), and only TP-10 batched a move and its mark. TP-9 marked "mixed" met by the pour (right). At its review point: the user reads the run and picks the next draft.* *Rebased 2026-12-22 on persistPlanInput's control, run 30p ([notes](oracleLoopDrafts/tryToPersist/30p.notes.md)), 13 of 18 (wrong TP-2, TP-8, TP-9, TP-11, TP-14): TP-3 fixed ("Already so", a `[]` mark, `narrate`). **What draft 31 inherits:** (1) **a wrong criterion disputed, not settled**: TP-9's "[teapot1] remains glued to [table1].", which the loop called "a fixed rule" and stalled on until the round cap (the criteria call's fault, CS-5; TP-8's "pieces no longer in the Parlour" too); (2) **CS-2's `[]` shortcut, first seen**: TP-14 after a call refused whole, TP-8 on its pieces claim; (3) **"no criteria to check"**: turns ended with criteria open on TP-2, TP-4, TP-5 (after a refusal) and TP-11 (after its move), the reminder recovering all but TP-11; (4) **an already-so dependency** (the plan variants on 30p, TP-8.deferred): "cup-broken" marked met by a change counted as already so, the point marked mine under CS-4 and still open at Slice 2's review point. (1) is the criteria call's; (2) to (4) are the loop's, so a criteria draft and a loop draft run apart. The plan variants: `TP-2.expanded` and `TP-9.deferred` right, `TP-8.deferred` wrong (by (4)).*

## Progress

| Slice | Done |
| --- | --- |
| Slice 0 | 2026-12-22: TC (run 27) 14/18 passed the gate; kept; arm `criteriaState` branched |
| Slice 1 | 2026-12-22: CS-1 to CS-7 decided; tools' shapes and wording written; `narrate` kept |
| Slice 1b | 2026-12-22: named criteria built (`readPersistCriteria` v4, both shapes); run 28 (`c28`) failed TP-5's form; run 29 (`c29`, no naming sentence) 18/18 named, TP-5 fixed; `c29` merged as the criteria base |
| Slice 2 | 2026-12-22: built, committed and deployed (the points marked mine still open): `criteriaState` set (`criteriaStateTools.ts`), `rank` and `done` in the tool loop (stop `done`), draft `30` and its notes; 574 suites, 7,075 tests, tsc clean |
| Slice 3 | 2026-12-22: run 30 (`d30`) 14/18, equal to run 27; TP-7 fixed; TP-3 (`cannotMeet` on a met criterion) and TP-11 (`narrate` refusal disputed) lost; no act in one round; at its review point. Rebased on persistPlanInput's control, run 30p (13/18, kept `openQuestion`); draft 31 next |

## Verification

Per slice with code, from `lambda/ephemera/`: the touched tests (Getting Started 7), then the full suite, `npm run test -- --watchAll=false </dev/null`, and `npx tsc --noEmit </dev/null`, against the baseline there. Runs follow the thingOnAThing plan's commands (calibration profile `mtw-dev-agent`; the user deploys).
