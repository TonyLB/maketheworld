# Criteria state: the persist loop keeps a checklist beside the scene

**Status (2026-12-22): the gate passed; Slice 1 next.** A sub-plan of [`AGENT.thingOnAThing.planning.md`](AGENT.thingOnAThing.planning.md), booked to follow its "Design: tool ends with criteria" (TC-1 to TC-6). Nothing is built. The TC control ran 2026-12-22 (run 27): 14 of 18, TP-8 no worse; the loop right on 16, and the two ending failures (TP-3, TP-7) are the loop stopping without `finish` once the claims look met. **The gate passed** (the user, 2026-12-22: rolling back to terminal tool calls, even untuned, regained the ground the evaluation tangent lost, and TC's framing prepares for the criteria-state tools). Run 27 is kept as `20261222T152022Z-draft-27-tool-ends-primed` (`openQuestion`), and this plan's arm `criteriaState` is branched from it. Next: Slice 1, CS-1 to CS-5 with the user.

An implementation plan under [`taskPlanning/AGENT.md`](../../../../AGENT.md). The design is the user's (2026-12-22); the open rows are mine, for review.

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

- **A round's calls run in order** (`runToolLoop`, [`llm/toolLoop.ts`](../../../../../lambda/ephemera/llm/toolLoop.ts)). Each handler is given the state the previous one left, and all the results go back in one user message at the end of the round. A `criteriaMet` call placed before the move it depends on, in the same round, would run first and find the action unrecorded.
- **The loop stops at the model's turn end** (`end_turn`, the same function). TC-3's reminder round adds a way to answer it once more; this plan's phase instructions may use the same path.
- **The changes tool** is the study's `changePositions` (`changePositionsToolsFor`, [`studyNode.ts`](../../../../../lambda/ephemera/calibration/graphRun/tryToPersist/studyNode.ts)), wrapping production's move handler. Its entries have no `id` today. `guardedFinish` (same file) is the double entry: it refuses `finish` while the latest changes left refusals unanswered.
- **The criteria** come from `persistCriteria` ([`persistCriteria.ts`](../../../../../lambda/ephemera/calibration/graphRun/tryToPersist/persistCriteria.ts)) as claims with the handles they name. They have no identity but their position.

## Open decisions (implementation --- plan only)

| ID | Decision | Blocks | Status |
| --- | --- | --- | --- |
| CS-1 | **The order within a round.** Calls run in order (above), so a forward reference finds nothing. Mine: settle dependencies at the end of the round, not in call order. Either a round-end hook in the tool loop answers the round's settled checklist, or `criteriaMet` keeps a pending mark that the change handler settles when the action is recorded, with the last result in the round carrying the checklist | Slice 1 | Open |
| CS-2 | **Criteria already true** (TP-3: the cup already on the saucer): `dependsUpon: []`, which code can't check. Mine: allowed; claiming them honestly is the loop's job, and they are rare | Slice 1 | Open |
| CS-3 | **Criteria identities:** names minted by the criteria call (`cup-on-table`), or numbers given by code (1, 2, …). Numbers can't be misspelled; names may read better to Micro | Slice 1 | Open |
| CS-4 | **Action identities are minted by the model:** a rule for an unknown or duplicate `id`. Mine: a refusal in the result, as an unknown handle is answered today. Micro copies example identities (B-1), so the tool description's example needs care | Slice 1 | Open |
| CS-5 | **`cannotMeet` and wrong criteria.** A criterion the command doesn't call for (run 24: TP-8's spill required; TP-16's contents required to stay on the tray) becomes a target the loop meets or gives up on. Is there a reason "this criterion doesn't follow from the command", routed differently from "this can't be shown"? | Slice 1 | Open |

## Recommended order

Pending work is `[ ]` and done work `[X]`; mark each nested line as it lands.

- [X] **Slice 0: the gate.** Read the TC control's result (thingOnAThing plan). If it is passably well, branch this plan's arm from TC's keep; if not, record why and wait. *Done 2026-12-22: run 27, 14 of 18, passed (the user); kept, and arm `criteriaState` branched from the keep. The two failures it carries in (TP-3, TP-7: no `finish` once the claims look met) are this plan's first look-fors.*
- [ ] **Slice 1: the design settled.** CS-1 to CS-5 decided with the user, and the tools' shapes and wording written here for review.
- [ ] **Slice 2: built for one deploy.** The checklist in state, the identities, `criteriaMet` and `cannotMeet`, the outcome in code, the phase instructions; tests; the first draft.
- [ ] **Slice 3: the first run** against TC's base, read case by case: the loop's moves, the checklist's settling, the rounds.

## Progress

| Slice | Done |
| --- | --- |
| Slice 0 | 2026-12-22: TC (run 27) 14/18 passed the gate; kept; arm `criteriaState` branched |

## Verification

Per slice with code: the touched tests, then the full suite and `npx tsc --noEmit` from `lambda/ephemera/`. Runs follow the thingOnAThing plan's commands (calibration profile `mtw-dev-agent`; the user deploys).
