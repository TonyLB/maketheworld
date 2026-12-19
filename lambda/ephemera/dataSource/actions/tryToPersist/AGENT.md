# `dataSource/actions/tryToPersist/`: the try-to-persist prompt

**Status:** Prototype on the steel thread (oracleLoop's Slice 4.5 bookings, stages 2 to 4; built 2026-12-17 to 18). Production-safe code, run in production since 2026-12-18 by the [try-to-persist rung](../AGENT.contract.md#the-try-to-persist-rung) ([`../persistRung.ts`](../persistRung.ts)), in Coyote Game rooms behind a flag: the tools read a stored world, and a reading lowers to what the shared stage takes ([below](#lowering-persistloweringts)). Its study is `tryToPersist` on the graph harness ([calibration/graphHarness/AGENT.md](../../../calibration/graphHarness/AGENT.md#studies)), which grades a run on where it left things, against the mark `persist1`: a change to the tools or the prompt is measured there before it ships.

**What it is.** JF-8's direction, "finding out by trying": Micro carries out a player's command by attempting moves in the command sandbox, and what it can't record is passed on. The input is a command triage has routed "Yes". The output is the moves and one narration line, which stage 4 lowers to a `CommandAttempt` for the shared stage to commit and deliver (`commitAttempt`, which dry-runs it again against live state; expansion and Adjudicate are the fast path's, and the rung skips them).

**Nothing here writes.** Every attempt is a dry run (`dryRunProposedMoves`, [`positions/manipulation/proposedMoves.ts`](../../positions/manipulation/proposedMoves.ts)) over in-memory graphs; the commit is the caller's, after lowering.

## Naming

(The user, 2026-12-18.) `tryToPersist` names the orchestration that considers and responds to failures: the node, its prompt, its inputs ([`tryToPersistNode.ts`](tryToPersistNode.ts)). `persist` names the lower-level tooling that makes the attempt and returns a failure as one possible result: the tools, their state, the scene they start from, the node's result and its reader ([`persistTools.ts`](persistTools.ts)). A new file here takes the prefix of its job.

## The executor's scope

**It records the act it is handed; it does not judge it** (the user, 2026-12-18). Whether an act makes sense (pouring from a glued teapot, say) is triage's and trial's to judge, upstream. The tools' refusals are only what cannot be recorded:

- a move the sandbox refuses (the glued teapot itself, `securedToBlocksMove`);
- a thing the scene has no handle for (a spoon that isn't there);
- an act with no move in the vocabulary (breaking a cup).

A legal move can still be the wrong one: the kernel checks mechanism, not sense. That is stage 3's measure.

**The action happens in the fiction, told by the narration; `move` keeps the record in step with it** (the user, 2026-12-19). The executor doesn't enact the command: it records how the command's own action repositioned the thing the command acts on, and what is on or in that thing stays with it in the record, which the scene after the move shows. It neither clears a host before moving it ("pick up the saucer" moves the saucer, the cup on it) nor moves a host to fetch what it holds ("pick up the cup" moves the cup). It is not "bring about the end state by any moves", which licenses both. The study measures both sides: the contents named (TP-6, TP-12 to TP-15) and the host named (TP-16 to TP-18).

## The tools ([`persistTools.ts`](persistTools.ts))

Three, each a pure handler on the loop's state (`runToolLoop`, [`llm/AGENT.md`](../../../llm/AGENT.md)). Their descriptions are the model's only account of them; the words are the wording's ([`persistWording.ts`](persistWording.ts), below), and the specs (`persistToolsFor`) put them around names, schemas and handlers that are code.

- **`move(thing, to, how?)`**:
  - **Handles** resolve through the handle table, with or without brackets (`bareHandle`). A handle not in the table is refused ("There is no [cup9] in the scene."), and so is any call after the command has ended.
  - **Destinations** are a thing's handle, "you" (the actor) or "the floor" (the room).
  - **`from`** is worked out as the thing's host in the graphs as the accepted moves left them. A thing in more than one place is refused.
  - **`how`** (`on` or `in`) is required when `to` is a thing, and a call without it is refused ("Say whether [cup1] goes on or in [table1], with how."). It is optional for you and the floor. The reason: with no `hostingKind`, the planner puts a thing moved to another thing *in* it, so a missing `how` would pick the preposition for the model (decided 2026-12-18).
  - **A move to where the thing already is** is refused by the tool itself, since the planner's `alreadyOnDestination` covers only a move of a view: the same host, with no other kind asked for. The cup "in" the saucer it is on is a kind change, and goes through.
  - **The dry run** is of every accepted move plus this one. A refusal answers with the reason worded for the model ([`refusalWording.ts`](refusalWording.ts), `REFUSAL_WORDING`, one sentence per reason code, in handles; a code not in the table gets a fallback naming it) and leaves the state as it was. A legal move is accepted and answered with **the full recapitulation**: a line saying the move was made ("Moved: [cup1] from [saucer1] onto [table1].") and the whole scene after the moves in the prompt's explicit render, named with the starting handles. The whole scene every time is the user's call (2026-12-17): Micro is unlikely to assemble one-line answers into its picture of the world; trimming it is an optimisation question.
- **`finish(narration)`** ends the command with one line: third person, the actor and things named by their short names (the user, 2026-12-17). A line holding a bracketed handle is refused, so the model can fix it. The line is the same for every audience, as the thread's scope has it.
- **`cannotRecord(reason)`** ends the command with nothing changed. Moves already accepted are dropped: an act is passed on whole or not at all.

**The state** (`PersistToolsState`) is plain data, so the render hash covers it: `{ world, handles, moves, end? }`. No handler holds a graph between calls: each one dry-runs the accepted moves again.

**The world** ([`persistWorld.ts`](persistWorld.ts)) comes in two kinds, told apart by whether it has `graphs`:
- **A `SceneWorld`** ([`positions/ludicCache/sceneWorld.ts`](../../positions/ludicCache/sceneWorld.ts)) carries the room, the actor, its exits, every host's graph as a field payload, and the names. The fixtures and the `tryToPersist` study use it.
- **A `StoredSceneWorld`** carries only the room, the actor and the exits; production uses it, and everything else is read from storage:
  - the dry run's `ludicGraph` shards, one host at a time (`internalCache.Positions.getLudicGraph`);
  - the scene before any move, from the actor's `ludicCache` (the room's stored row and the actor's fold);
  - the names, from the component aggregate.

**The dry run reads only the shards a move reaches, for either kind** (`dryRunInWorld`, over `dryRunProposedMoves` with a reader). Those are the hosts the planner asks for (the mover, `from`, `to`, `to`'s presence ancestors, the cascade below the mover) and the footprint commit would lock.

**The scene after the moves** ([`sceneAfter.ts`](sceneAfter.ts)):
- **`sceneOf(world, handleSeed?)`** gives the scene and its handle table. A `SceneWorld` is folded whole. A stored world is read as a command reads its actor's cache (`buildActorLudicCache`).
- **`sceneAfter(world, moves, handles)`** dry-runs the moves, then folds the room walk and the actor half fresh over the graphs they leave, laid over the world's reads (`actorCacheOfWorld`). It names things with the starting handles, so a thing keeps its handle.
- **`explicitSceneText`** is the explicit render (`renderComposedScene(constraintsAsFacts, …)`, [`sceneProse/`](../sceneProse/index.ts)).

**Two ways to make the node's scene** ([`tryToPersistNode.ts`](tryToPersistNode.ts)): `persistSceneOf(world)` folds it; `persistSceneFromCache(actorCache, exits?)` takes it from the command's own `ActorLudicCache`, with a stored world for the tools.

## The node and its reader ([`tryToPersistNode.ts`](tryToPersistNode.ts))

- **`tryToPersistNode`** is a prompt node with tools ([graph library](../../../llm/graph/AGENT.md)). Its inputs are `{ scene, actorName, command }`, where `scene` is a `PersistScene`, `{ world, scene, handles }`, made upstream by `persistSceneOf(world)`. It is folded upstream because the fold's reads are async and `initial` is not, and so that the render and the tools share one handle table by construction.
- **The prompt**: the scene in the explicit render, then `In the scene, "you" is <name>, the player's character.` (the render says "you" and names no actor), then `The player's command: <command>`, then the instruction. Nothing on how to format a call, per Nova's tool-use guidance.
- **Its configuration** (`TryToPersistConfig`): Micro, temperature 0, `topK` 1, 1024 tokens, 6 rounds, and an optional `wording`.
- **The wording is configuration** (2026-12-18, the thing-on-a-thing plan's TT-1): `PersistWording` is the instruction and each tool's description and its inputs' ([`persistWording.ts`](persistWording.ts)). The built-in configuration has no `wording`, so the node runs `DEFAULT_PERSIST_WORDING`, which is what production runs; a configuration with one (a harness draft, `<draft>.wording.json`) changes the prompt and the specs and nothing else. The node's tools are a function of its configuration (the graph library's `toolsFor`), so the render hash covers the configured specs. A draft goes into production by becoming the default. **The arguments' names are wording too** (`names`, 2026-12-19): each tool's inputs may be shown under other names through the graph library's `renamedTool`, and the tools' messages that name an argument ("Say whether [cup1] goes on or in [table1], with how.") use the shown name; with no `names`, nothing changes. The tools' other answers, refusals included (`refusalText`), are code, not wording. The two ways of tuning a tool node, its language and its code: [graph library](../../../llm/graph/AGENT.md), "Tuning a tool node".
- **Its output** is `PersistResult`, `{ moves, end? }`, through `PromptTools.result`, never the whole state, which carries the world.
- **The reader** (`readPersist`, over `readPersistResult`) gives a `PersistReading`. The command's `end` decides, whatever the stop:
  - `act { moves, narration }`: it finished. A finish with no moves is an act with none ("already so"), for stage 4 to decide on;
  - `cannotRecord { reason }`;
  - `unfinished { stop }`: the loop stopped without either.
- **Production's template** ([`tryToPersistTemplate.ts`](tryToPersistTemplate.ts)) is the node and its reader over a scene the caller built (`persistSceneFromCache`, from the handler's actor cache). `executePersist` runs it once per command and gives the reading or why there is none, with the loop's cost. It takes triage's grounding and doesn't read it, so a later grounding reaches the executor with no rewiring. The study keeps its own template, which folds a fixture ahead of the same two nodes.

## Lowering ([`persistLowering.ts`](persistLowering.ts))

`lowerPersistReading(scene, reading, words)` gives `{ attempt }`, `{ info }` or `{ abstain }`; the rung wraps it into a parse result with its confidence.

- **`act`** becomes a `CommandAttempt` of kind `persist`: a `PositionAttemptAction` with a `transferMembership` per net move, and one narration unit covering them all, its one part the line as a literal `{ text }`, to everyone who can see the actor or a moved thing before the moves. No challenges, so its result is `succeeded`.
- **Referents.** The moves are ids already (the tools resolved the handles); the scene turns them back into what commit takes. A thing is an object span keyed by its handle and named by the scene, since commit reads live hosts only for the spans an attempt lists (`referents()`, `readLiveHosts`). A place, for `to` and `from` alike, is the actor (`actingCharacterRef`), the actor's room (`currentHostRef(actingCharacterRef)`) or a thing's span, so a thing's `from` is the dry run's host and commit's drift check compares live state against it. `containment` is the move's `hostingKind`.
- **Net moves.** Commit checks each move's `from` against live hosts read once, with no carry-forward, so each thing gets one move: its first `from` to its last `to`, with its last kind. A thing that ends where it began is dropped (a kind change on one host too: commit refuses a move to the host a thing is on). Two different things whose moves depend on each other (`persist1`'s TP-6: the saucer, then the cup off it) commit as they are: commit plans each against live graphs and dry-runs the joined steps.
- **Not committed.** An act with no moves (none left once netted) is an `Info`, "There is no action to take." (`NO_ACTION_INFO`); a `cannotRecord` is an `Info` with its reason as the model wrote it; `unfinished` is an Abstain. The `Info` rides the command's bubble (`ParseCommandInfoResult`, reported by the handler).
- **Never kernel steps** (the user, 2026-12-18): steps are made and committed only inside positions' concurrent, retryable commit, behind the attempt.

## Known limits

- **Boundary edges are refused, with no repair.** The sandbox derives none, so a mover with a relational edge to something staying behind is refused: `SecuredTo` blocks, `Custom` and `ConnectedTo` defer (worded for the model only by `refusalWording.ts`'s fallback). No edge kind dissolves today. `tie` is the only command that forms such edges, so repairs (severing a deferred `Custom`, the `untie` a `SecuredTo` needs) come with a command language that forms them, on the oracle loop's [tuning list](../../../../../taskPlanning/lambda/ephemera/dataSource/actions/AGENT.oracleLoop.tuning.planning.md).
- **Commit plans each net move alone against live graphs,** so an order the executor's dry run relied on (a cup taken off a saucer, then the saucer put on the cup) may be refused at commit, silently, where the executor saw it legal. `persist1`'s TP-6, the only such case recorded, commits.
- **Six rounds may not be enough.** `persist1`'s TP-1 used all six (`maxRounds`); a command needing more moves ends `unfinished`, which the player sees as Abstain. Tuning, on the oracle loop's [tuning list](../../../../../taskPlanning/lambda/ephemera/dataSource/actions/AGENT.oracleLoop.tuning.planning.md).
- **The scene after a move refolds the room walk.** For a stored world, `sceneAfter` folds the room and the actor fresh from `ludicGraph` shards, with the dry run's graphs laid over them. That reads the room's shards once per invocation (the memo), then refolds in memory after each accepted move. The dry run itself reads only the shards a move reaches (above). **The seam** (the user, 2026-12-18): every fold goes through `sceneOf` and `sceneAfter`. When `ludicCache` is stored to a depth and can answer "the cache after these moves" itself, that answer replaces the refold there (the refold settled for now by the user, 2026-12-18). The scene is not a second structure: `sceneFromCache` projects whatever cache it is given, per call. Owed by [attentionHistory](../../../../../taskPlanning/lambda/ephemera/dataSource/positions/AGENT.attentionHistory.planning.md), whose direction is that a non-exhaustive cache gives prompts tools to dig deeper.
- **"The floor" is a watch item** (the user, 2026-12-18). Being in a room means being somewhere in it, other than the named places it could be and isn't; it does not mean being on the floor. The tools say "the floor": `move`'s and `to`'s descriptions, and the move-made line. The scene says "In the Parlour there is…". The study's first run showed the tools' wording reaching Micro's narration ("Robin drops the hammer on the floor."; [calibration, Tool use](../../../calibration/AGENT.md#9-tool-use)). It is not changed: a later, concerted effort finds wording both natural and correct, on the oracle loop's [tuning list](../../../../../taskPlanning/lambda/ephemera/dataSource/actions/AGENT.oracleLoop.tuning.planning.md).
