# `dataSource/actions/triage/`: triage, the first screen on a command

**Status:** Production-safe code on the steel thread (2026-12-18), run in production by the [try-to-persist rung](../AGENT.contract.md#the-try-to-persist-rung) ([`../persistRung.ts`](../persistRung.ts)), the ladder's top in Coyote Game rooms behind a flag. Its study is `triage` on the graph harness ([calibration/graphHarness/AGENT.md](../../../calibration/graphHarness/AGENT.md#studies)), whose templates run these nodes, so a change here is measured there before it ships. Its mark on this code is `triage-prod1` (`rollback`, arm `g41`).

**What it is.** A command no deterministic rung reads is screened in three calls and a join: the branch (how could the attempt end), the grounding (which things the command means, said in full), and reach (does anything beyond the step follow). The join gives the route: "No" with the branch's reason, "Defer", "Yes", or no kind where an arm is missing. Its reasoning, drafts and corpus are calibration's ([calibration AGENT.md](../../../calibration/AGENT.md), "The join of the three"; the [triage plan](../../../../../taskPlanning/lambda/ephemera/dataSource/actions/AGENT.triage.planning.md)).

**Nothing here imports calibration** ([`productionSafety.test.ts`](productionSafety.test.ts), which also covers `actionPlan/` and `sceneProse/sceneView.ts`). The study imports this code, never the other way round.

## The graph ([`nodes.ts`](nodes.ts), [`template.ts`](template.ts))

- **Inputs:** `{ scene: SceneModel; command: string }`. The scene is the actor's cache's projection (`ActorLudicCache.scene()`, `positions/ludicCache/`), the model whole: each prompt filters it to what its view may know (`viewScene`, [`sceneProse/sceneView.ts`](../sceneProse/sceneView.ts)) and renders it. No handle table rides beside it: the grounding's handles are the scene's things (`sceneHandlesOf`). The command becomes a one-step plan (`triageStepOf`).
- **Nodes:** `branchNode`, `groundingNode` and `reachNode`, prompt nodes, each with its reader (`readBranchNode`, `buildGroundingNode`, `readReachNode`), and `joinNode`. `triageNodesOn(sceneWire)` wires them with the node ids the study's readouts use (`branch`, `readBranch`, `grounding`, `buildGrounding`, `reach`, `readReach`, `join`); `triageTemplate` is that wiring with the scene a role. The study wires the same nodes to a `sceneModel` code node that builds a fixture, so both run one graph.
- **Built-in configuration is G41's** (the user's choice, 2026-12-18; Fm3h's richer grounding is focusedGrounding's return): Micro at 0.1; 192, 1,024 and 320 tokens; the branch on the `consequencesSuppressed` scene, reach on `withoutCarry`; the instructions in [`instructions.ts`](instructions.ts). A calibration test holds each configuration equal to the g41 arm's (`productionConfig.test.ts`), and the parity test holds every corpus row's three renders byte-identical along the study's path and production's (`productionParity.test.ts`). **A draft kept in the study** is copied into `instructions.ts` and `nodes.ts`, and the two tests say where they part.
- **Reach is read on the live grounding** ([`reach.ts`](reach.ts); production has no corpus row's expected groundings to judge against): a thing the reply lists as moving is "beyond the step" when the grounding's plan doesn't name it (`readReach`, on `reachKindOn`, the rule the study's grade shares). `readReachNode` takes the grounding on an optional port and refuses without one, so the join leaves reach out.
- **The join** ([`join.ts`](join.ts)) leaves out an arm that refused or wasn't asked, and records every rule that applied beside its verdict; the guard's conditions are [`guard.ts`](guard.ts)'s.

## The other files

- [`triage.ts`](triage.ts): the step, the views, the two-layer render (`triageRenderOn` checks the step and filters the scene; `triageRenderOnViewed` formats an already-viewed one, which the study's harness wraps), the verdict and the merge of a reply into the plan.
- [`branch.ts`](branch.ts), [`grounding.ts`](grounding.ts), [`reach.ts`](reach.ts): each call's contract, scene wordings (every arm the study runs, not only G41's) and render.
- [`groundingLines.ts`](groundingLines.ts), [`groundingStep.ts`](groundingStep.ts): the grounding reply's lines read, and the step built from them.
- The plan model is [`../actionPlan/`](../actionPlan/), the bracketed references in `references.ts`.

## Known limits

- **The grounding's plan is the executor's input** (the user, 2026-12-22, persistPlanInput PI-3): on "Yes" the rung hands `buildGrounding`'s plan to the try-to-persist executor ([`../tryToPersist/AGENT.md`](../tryToPersist/AGENT.md)), so a grounding error reaches what is recorded.
- **A confident grounding miss can reach "Yes"** (`triage-prod1`, T-22 and T-29): a grounding with no ambiguous reference and nothing improvised gives the guard and the join nothing to defer on. Booked on [focusedGrounding](../../../../../taskPlanning/lambda/ephemera/dataSource/actions/AGENT.focusedGrounding.planning.md)'s return.
- **No grounding, no reach:** a refused grounding leaves the join two arms short (T-34 in `triage-prod1`), so the rung's route is Abstain.
- **A "No" reason is the branch's endings,** standing in for a sentence a later call writes (`branch.ts`); the player sees it as it stands, and its wording for players is a refinement on the oracle loop's [tuning list](../../../../../taskPlanning/lambda/ephemera/dataSource/actions/AGENT.oracleLoop.tuning.planning.md).
- **The three calls run one after another,** not in parallel as designed (`runTemplate` runs one combination's slots in turn); booked as the [triage plan](../../../../../taskPlanning/lambda/ephemera/dataSource/actions/AGENT.triage.planning.md)'s step 8.
