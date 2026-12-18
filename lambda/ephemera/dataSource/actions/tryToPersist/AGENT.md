# `dataSource/actions/tryToPersist/`: the try-to-persist prompt

**Status:** Prototype on the steel thread (oracleLoop's Slice 4.5 bookings, stages 2 and 3; built 2026-12-17 to 18). Production-safe code, imported by no production path yet: stage 4 wires it in. Its study is `tryToPersist` on the graph harness ([calibration/graphHarness/AGENT.md](../../../calibration/graphHarness/AGENT.md#studies)), which grades a run on where it left things, against the mark `persist1`: a change to the tools or the prompt is measured there before it ships.

**What it is.** JF-8's direction, "finding out by trying": Micro carries out a player's command by attempting moves in the command sandbox, and what it can't record is passed on. The input is a command triage has routed "Yes". The output is the moves and one narration line, which stage 4 lowers to a `CommandAttempt` for the shared stage to expand, dry-run again, commit and deliver.

**Nothing here writes.** Every attempt is a dry run (`dryRunProposedMoves`, [`positions/manipulation/proposedMoves.ts`](../../positions/manipulation/proposedMoves.ts)) over in-memory graphs; the commit is the caller's, after lowering.

## Naming

(The user, 2026-12-18.) `tryToPersist` names the orchestration that considers and responds to failures: the node, its prompt, its inputs ([`tryToPersistNode.ts`](tryToPersistNode.ts)). `persist` names the lower-level tooling that makes the attempt and returns a failure as one possible result: the tools, their state, the scene they start from, the node's result and its reader ([`persistTools.ts`](persistTools.ts)). A new file here takes the prefix of its job.

## The executor's scope

**It records the act it is handed; it does not judge it** (the user, 2026-12-18). Whether an act makes sense (pouring from a glued teapot, say) is triage's and trial's to judge, upstream. The tools' refusals are only what cannot be recorded:

- a move the sandbox refuses (the glued teapot itself, `securedToBlocksMove`);
- a thing the scene has no handle for (a spoon that isn't there);
- an act with no move in the vocabulary (breaking a cup).

A legal move can still be the wrong one: the kernel checks mechanism, not sense. That is stage 3's measure.

## The tools ([`persistTools.ts`](persistTools.ts))

Three, each a pure handler on the loop's state (`runToolLoop`, [`llm/AGENT.md`](../../../llm/AGENT.md)). Their descriptions are the model's only account of them; the wording is in the specs.

- **`move(thing, to, how?)`**:
  - **Handles** resolve through the handle table, with or without brackets (`bareHandle`). A handle not in the table is refused ("There is no [cup9] in the scene."), and so is any call after the command has ended.
  - **Destinations** are a thing's handle, "you" (the actor) or "the floor" (the room).
  - **`from`** is worked out as the thing's host in the graphs as the accepted moves left them. A thing in more than one place is refused.
  - **`how`** (`on` or `in`) is required when `to` is a thing, and a call without it is refused ("Say whether [cup1] goes on or in [table1], with how."). It is optional for you and the floor. The reason: with no `hostingKind`, the planner puts a thing moved to another thing *in* it, so a missing `how` would pick the preposition for the model (decided 2026-12-18).
  - **A move to where the thing already is** is refused by the tool itself, since the planner's `alreadyOnDestination` covers only a move of a view: the same host, with no other kind asked for. The cup "in" the saucer it is on is a kind change, and goes through.
  - **The dry run** is of every accepted move plus this one. A refusal answers with the reason worded for the model ([`refusalWording.ts`](refusalWording.ts), `REFUSAL_WORDING`, one sentence per reason code, in handles; a code not in the table gets a fallback naming it) and leaves the state as it was. A legal move is accepted and answered with **the full recapitulation**: a line saying the move was made ("Moved: [cup1] from [saucer1] onto [table1].") and the whole scene after the moves in the prompt's explicit render, named with the starting handles. The whole scene every time is the user's call (2026-12-17): Micro is unlikely to assemble one-line answers into its picture of the world; trimming it is an optimisation question.
- **`finish(narration)`** ends the command with one line: third person, the actor and things named by their short names (the user, 2026-12-17). A line holding a bracketed handle is refused, so the model can fix it. The line is the same for every audience, as the thread's scope has it.
- **`cannotRecord(reason)`** ends the command with nothing changed. Moves already accepted are dropped: an act is passed on whole or not at all.

**The state** (`PersistToolsState`) is plain data, so the render hash covers it: `{ world, handles, moves, end? }`. `world` is a `SceneWorld` ([`positions/ludicCache/sceneWorld.ts`](../../positions/ludicCache/sceneWorld.ts)): the room, the actor, its exits, every host's graph as a field payload, and the names. No handler holds a graph between calls: each rehydrates the graphs and dry-runs the accepted moves again.

**The scene after the moves** ([`sceneAfter.ts`](sceneAfter.ts)): `sceneOf(world, handleSeed?)` folds the world into the scene and its handle table; `sceneAfter(world, moves, handles)` dry-runs the moves and folds the graphs they leave, named with the starting handles so a thing keeps its handle; `explicitSceneText` is the explicit render (`renderComposedScene(constraintsAsFacts, …)`, [`sceneProse/`](../sceneProse/index.ts)).

## The node and its reader ([`tryToPersistNode.ts`](tryToPersistNode.ts))

- **`tryToPersistNode`** is a prompt node with tools ([graph library](../../../llm/graph/AGENT.md)). Its inputs are `{ scene, actorName, command }`, where `scene` is a `PersistScene`, `{ world, scene, handles }`, made upstream by `persistSceneOf(world)`. It is folded upstream because the fold's reads are async and `initial` is not, and so that the render and the tools share one handle table by construction.
- **The prompt**: the scene in the explicit render, then `In the scene, "you" is <name>, the player's character.` (the render says "you" and names no actor), then `The player's command: <command>`, then the instruction (`TRY_TO_PERSIST_INSTRUCTION`). Nothing on how to format a call, per Nova's tool-use guidance.
- **Its configuration**: Micro, temperature 0, `topK` 1, 1024 tokens, 6 rounds.
- **Its output** is `PersistResult`, `{ moves, end? }`, through `PromptTools.result`, never the whole state, which carries the world.
- **The reader** (`readPersist`, over `readPersistResult`) gives a `PersistReading`. The command's `end` decides, whatever the stop:
  - `act { moves, narration }`: it finished. A finish with no moves is an act with none ("already so"), for stage 4 to decide on;
  - `cannotRecord { reason }`;
  - `unfinished { stop }`: the loop stopped without either. Stage 4 sends it, like `cannotRecord`, to Abstain.

## Known limits

- **No boundary dissolves.** The sandbox derives none, so a mover with an ordinary boundary edge is refused (`unresolvedDissolveEdge`), where the shared stage would add the dissolve after lowering. The study's fixtures have no such edges. Booked on oracleLoop stage 4.
- **The tools fold the whole world.** A `SceneWorld` holds every host's graph, and the tools fold it whole for the scene and again after each move, where production reads the room's stored cache row and folds only the actor's half. **The seam** (the user, 2026-12-18): every fold goes through `sceneOf` and `sceneAfter`, and nothing but the dry run reads `world.graphs`. When `ludicCache` is stored to a depth and keeps what attention has kept, the world becomes that cache plus the shards a move can reach (the dry run needs only the mover, its host, the destination and their ancestors), and `sceneAfter` becomes the cache's own "the cache after these moves". The scene is not a second structure: `sceneFromCache` projects whatever cache it is given, per call. Booked on oracleLoop stage 4 and on [attentionHistory](../../../../../taskPlanning/lambda/ephemera/dataSource/positions/AGENT.attentionHistory.planning.md), whose direction is that a non-exhaustive cache gives prompts tools to dig deeper.
- **"The floor" is a watch item** (the user, 2026-12-18). Being in a room means being somewhere in it, other than the named places it could be and isn't; it does not mean being on the floor. The tools say "the floor": `move`'s and `to`'s descriptions, and the move-made line. The scene says "In the Parlour there is…". The study's first run showed the tools' wording reaching Micro's narration ("Robin drops the hammer on the floor."; [calibration, Tool use](../../../calibration/AGENT.md#9-tool-use)). It is not changed: a later, concerted effort finds wording both natural and correct, booked on oracleLoop beside stage 5's increments.
