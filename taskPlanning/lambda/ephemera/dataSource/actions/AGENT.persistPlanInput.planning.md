# Persist plan input: the try-to-persist node takes an action plan

**Status (2026-12-22): drafted; Slice 0 (the open rows) next.** A sub-plan of [`AGENT.criteriaState.planning.md`](AGENT.criteriaState.planning.md), which waits on it: criteriaState's next draft (31) runs on this plan's control. It also serves the [oracle loop plan](AGENT.oracleLoop.planning.md)'s booking "the persist loop asks `playByPlay` for detail", whose case (1) is this plan's Slice 3.

An implementation plan under [`taskPlanning/AGENT.md`](../../../../AGENT.md). The decisions in "The design" are the user's (2026-12-22); the open rows are mine, for review.

## Getting Started

1. **The framework and the parents.** Skim [`taskPlanning/AGENT.md`](../../../../AGENT.md) once. In [`AGENT.oracleLoop.planning.md`](AGENT.oracleLoop.planning.md), read the booking "the persist loop asks `playByPlay` for detail" (its TP-2 framing, case (1), and "the executor's input"). In [`AGENT.criteriaState.planning.md`](AGENT.criteriaState.planning.md), read the Status line and the Slice 3 item: run 30 is the run this plan's control is read against.
2. **The action plan:** [`actionPlan/actionPlan.ts`](../../../../../lambda/ephemera/dataSource/actions/actionPlan/actionPlan.ts): `ActionPlan`, `PlannedStep` and `SubStep` (a sub-step is `suppliedBy: 'system'`, under the player's step), `renderPlanForGenerator` and `PlanRenderOptions` (`restatedIntents`), `viewPlan` and `PlanView`. Its rules: [calibration `AGENT.md`, "The action plan" and "Piece views"](../../../../../lambda/ephemera/calibration/AGENT.md).
3. **Where the plan is made today:** [`triage/triage.ts`](../../../../../lambda/ephemera/dataSource/actions/triage/triage.ts): `planFromCommand` (the command as a plan's one step, its intent its own text), `TRIAGE_SCENE_VIEW`, and the render `The plan:\n${renderPlanForGenerator(viewPlan(plan, view.plan), planRender)}`. Triage's contract: [`triage/AGENT.md`](../../../../../lambda/ephemera/dataSource/actions/triage/AGENT.md).
4. **The executor and its rung:** [`tryToPersist/AGENT.md`](../../../../../lambda/ephemera/dataSource/actions/tryToPersist/AGENT.md) ("The node and its reader"); [`tryToPersistNode.ts`](../../../../../lambda/ephemera/dataSource/actions/tryToPersist/tryToPersistNode.ts) (`TryToPersistInputs`, `tryToPersistPrompt`); [`tryToPersistTemplate.ts`](../../../../../lambda/ephemera/dataSource/actions/tryToPersist/tryToPersistTemplate.ts) (`executePersist`); [`persistRung.ts`](../../../../../lambda/ephemera/dataSource/actions/persistRung.ts); the actions contract's ["The try-to-persist rung"](../../../../../lambda/ephemera/dataSource/actions/AGENT.contract.md).
5. **The study:** the harness's [`tryToPersist` study](../../../../../lambda/ephemera/calibration/graphHarness/AGENT.md#studies): [`template.ts`](../../../../../lambda/ephemera/calibration/graphRun/tryToPersist/template.ts) (`TryToPersistRoles`, both templates), [`corpus.ts`](../../../../../lambda/ephemera/calibration/graphRun/tryToPersist/corpus.ts) (cases as `command` elements), [`studyNode.ts`](../../../../../lambda/ephemera/calibration/graphRun/tryToPersist/studyNode.ts) (its render, through `tryToPersistPrompt`), [`persistCriteria.ts`](../../../../../lambda/ephemera/calibration/graphRun/tryToPersist/persistCriteria.ts) (`persistCriteriaRender`, and the primed loop's render).
6. **Practice before any prompt or run:** [`llm/AGENT.practice.md`](../../../../../lambda/ephemera/llm/AGENT.practice.md) and [`calibration/AGENT.practice.md`](../../../../../lambda/ephemera/calibration/AGENT.practice.md). The user deploys; the agent never runs `sam deploy`. A run's `--out` holds each new tool loop's trace (`.traces`).
7. **Testing:** [`lambda/ephemera/AGENT.testing.md`](../../../../../lambda/ephemera/AGENT.testing.md) is the authority if commands conflict. Run from `lambda/ephemera/`: `npm run test -- --watchAll=false <paths> </dev/null` and `npx tsc --noEmit </dev/null`. **Baseline (2026-12-22, criteriaState Slice 2):** 574 suites passed, 1 skipped; 7,075 tests passed, 42 skipped; tsc clean. Rerun it before the first edit.

## Goal

The try-to-persist node takes an `ActionPlan` in place of the command string, and renders it with the shared plan renderer. Production hands it the command's plan (today `planFromCommand`'s one step; later a deferred judgment's expanded plan); the study builds each case's plan the same way, and a case may give its own plan.

**Why** (the user, 2026-12-22): the action plan is meant to be the common language of these prompts, so the change is made early and later revisions are built on it, rather than put off until its broader capabilities are needed. Without it, a complex command is flattened back into one string to avoid the refactor, which the oracleLoop booking's hand-expanded probe already did.

## The design (the user's, 2026-12-22)

- **The plan replaces `command`.** The player's words are not lost: they are the plan's step 1 (`suppliedBy: 'player'`), and an expansion is sub-steps under it (`SubStep`, `suppliedBy: 'system'`, `actionPlan.ts`).
- **A small sub-plan, switched to at once,** with criteriaState waiting on it.

## What the code does today

- **The node takes a string.** `TryToPersistInputs` is `{ scene, actorName, command: string }`, and `tryToPersistPrompt` renders `The player's command: ${command}` between the "you" line and the instruction (`tryToPersistNode.ts`, lines 38 to 53). Tools `version: 1`.
- **Production's template** takes `command` from the graph's root (`tryToPersistTemplate.ts`, line 11). `executePersist` takes `{ scene, actorName, command, grounding? }`; the grounding is "taken and not read".
- **The rung** runs triage on `{ scene, command: input.command }`, then `executePersist({ scene, actorName, command: input.command, grounding })`, then `lowerPersistReading(persistScene, reading, input.command)` (`persistRung.ts`, lines 102 to 141). Lowering's third argument is the command's words for the attempt record, not the node's input.
- **Triage makes a plan internally:** `planFromCommand(command)` (`triage.ts`, line 68). Whether triage's template outputs a plan the rung could hand on is unread (Slice 0).
- **The study:** `TryToPersistRoles` is `{ fixture, actorName, command }` (`template.ts`, line 17); the corpus makes each case's command a `command` element (`corpus.ts`, line 44). In both templates the `attempt` node and, in `tryToPersistPrimed`, `criteria` and the primed loop read `command` from the root (`template.ts`, lines 61, 73 and 77). The study node renders through `tryToPersistPrompt` (`studyNode.ts`, line 579), as does the primed loop (`persistCriteria.ts`, line 154); `persistCriteriaRender` has its own `The player's command: ${command}` line (`persistCriteria.ts`, line 54).
- **The shared render of a one-step plan** (`renderPlanForGenerator(planFromCommand('Put the saucer on top of the cup.'))`, run 2026-12-22):
  ```
  Step put-saucer-on (unchecked): Put the saucer on top of the cup.
    - intent put-saucer-on.intent (unchecked): Put the saucer on top of the cup.
  ```
  `restatedIntents: 'omitted'` drops the intent line where it repeats its step's words. The path and the `(unchecked)` tag have no option.

## Open decisions (implementation --- plan only)

| ID | Question | Raised | Status |
| --- | --- | --- | --- |
| PI-1 | **Persist's view and render of the plan.** Mine, for review: steps and sub-steps and their intents (`{ step: 'all', intent: 'all' }`), under `restatedIntents: 'omitted'`, so today's commands render as one `Step` line. Open: the path and the `(unchecked)` tag, which persist's prompt has never shown. Keep them (the shared render as it is; triage shows them), or add a render option that leaves them out (production code, shared)? Consequences, possibilities and concerns are not read for now | Slice 0 | Open |
| PI-2 | **The prompt's label.** `The player's command:` becomes `The plan:` (triage's label), or another. One label line, the rest unchanged, so the control measures the input's change | Slice 0 | Open |
| PI-3 | **Where the plan comes from in production.** The rung calls `planFromCommand(input.command)` itself, or triage's template outputs its plan and the rung hands that on (to read in Slice 0). Either way the deferred judgment, when built, hands its own plan through the same input | Slice 0 | Open |
| PI-4 | **Where `planFromCommand` lives.** It is in `triage/triage.ts`; persist importing from triage, or moved to `actionPlan/` (it builds a plan, not a triage step) | Slice 0 | Open |
| PI-5 | **The study's plan.** The `command` role becomes a `plan` role whose element is an `ActionPlan`, the corpus building each case's with `planFromCommand` (element content changes, so every case's version changes), or the role stays `command` and a code node builds the plan, with a separate `plan` element only for cases that give their own (TP-2's plan case). Mine: a `plan` role, one way in for every case | Slice 0 | Open |
| PI-6 | **The criteria call** (`persistCriteriaRender`) reads the same plan render under the same label, so the claims are written against what the loop is shown | Slice 0 | Open |
| PI-7 | **TP-2's plan case** (Slice 3): its plan written by hand in the shape `playByPlay` gives (the player's step, with sub-steps "move the cup to the table" and "move the saucer onto the cup"), or taken from a `playByPlay` hop run (the oracleLoop booking's step (2)). Its id, and its expectation (an act: the cup moved off, the saucer on the cup) | Slice 0 | Open |

## Recommended order

Mark each line `[X]` when done, nested lines included; pending work is `[ ]`.

- [ ] **Slice 0: the open rows.** PI-1 to PI-7 decided by the user; read whether triage's template outputs its plan (PI-3) first.
- [ ] **Slice 1: built for one deploy.**
  - [ ] Production: `TryToPersistInputs.plan: ActionPlan` in place of `command`; `tryToPersistPrompt` renders the plan by PI-1 and PI-2; `executePersist` and the rung hand the plan (PI-3); `planFromCommand` where PI-4 puts it. Lowering keeps the command's words.
  - [ ] The study: the plan role or node (PI-5); both templates; the criteria render (PI-6); the study node's and the primed loop's renders through the new prompt.
  - [ ] Tests: the node's render (one-step plan; a plan with sub-steps), the rung's handing on, the study's renders. Every existing test that builds `TryToPersistInputs` updated. Full suite and tsc against the baseline.
  - [ ] Docs: `tryToPersist/AGENT.md`, the actions contract's "The try-to-persist rung", the graphHarness Studies paragraph, triage's AGENT.md if PI-3 or PI-4 touch it.
  - [ ] Review point: the user reviews, commits and deploys.
- [ ] **Slice 2: the control.** All 18 on arm `criteriaState`, template `tryToPersistPrimed`, draft 30's wording unchanged on the plan render (criteria `c29`'s instruction, re-made on the new render), as a new variant; read against run 30 case by case from the run's traces. Notes in `oracleLoopDrafts/tryToPersist/`, a ledger row. Review point: the user decides whether it is criteriaState's base.
- [ ] **Slice 3: TP-2's plan case** (PI-7): added with its expectation, run on the control's configuration, read.
- [ ] **Hand back:** criteriaState's Status and Slice 3 item point at the control; the oracleLoop booking's case (1) and "the executor's input" updated; this plan's durable rules in their docs, and the plan deleted.

## Progress

| Slice | Done |
| --- | --- |

## Verification

From `lambda/ephemera/`: `npm run test -- --watchAll=false dataSource/actions/tryToPersist dataSource/actions/persistRung calibration/graphRun/tryToPersist </dev/null`, then the full suite `npm run test -- --watchAll=false </dev/null` and `npx tsc --noEmit </dev/null`, against the baseline. After the user's deploy: `graph-run tryToPersist criteriaState --template tryToPersistPrimed --terminals placed --variants attempt=<variant> --dry-run` plans every `attempt` and `criteria` slot new (the render changed), then the run and `graph-grade` as in criteriaState's Slice 3.
