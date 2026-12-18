# Minimal language: the steel thread's stage 2

**Status (2026-12-18): Slice 3 in progress.** The tools, the node and its reader are in [`dataSource/actions/tryToPersist/`](../../../../../lambda/ephemera/dataSource/actions/tryToPersist/); `PromptTools.result` is in `llm/graph/nodes.ts`. The study is built (`calibration/graphRun/tryToPersist/`), its rubric approved, and run 1 read (7 good, 3 wrong, 1 unfinished); the user's review: good enough to proceed, after one wording change to `move`'s description. Next: the user's deploy, then run 2. **Renamed (the user, 2026-12-18):** the code folder `commandTools/` is now `tryToPersist/`, after the prompt, since "command tools" read as everything that interprets a command. `tryToPersist` names the orchestration that considers and responds to failures (the node, its prompt and inputs: `tryToPersistNode.ts`); `persist` names the lower-level tooling that makes the attempt and returns a failure as one result (`persistTools.ts`, its state, the scene, the result and its reader). Nothing in it writes; the rule is in `tryToPersistNode.ts`'s header. Earlier names in this plan are updated.

A sub-plan of [oracleLoop](AGENT.oracleLoop.planning.md)'s booked **steel thread to the app**: its stage 2, "a command language for the first simple acts". An implementation plan under [`taskPlanning/AGENT.md`](../../../../AGENT.md). It inherits oracleLoop's premises, and returns its findings there (oracleLoop "How we work").

## Goal

Build the **minimal language** (the user, 2026-12-17) a tool-loop node needs to carry out a player's command in the app. It has three tools:

- **`move`**, with the command sandbox (`dryRunProposedMoves`) as its handler;
- **a finishing tool**, carrying the one narration line;
- **"can't record this"**, the try-to-persist prompt's fail-safe exit (JF-8).

That is enough to put the thread in the app: stage 3 then sets the bar ("safe to wire"), and stage 4 wires it in. The node's result is what stage 4 lowers to a `CommandAttempt`.

**Not in this plan:**
- implied destinations, "off" with no destination, "knock off" and reach's "something may follow", which are the increments after stage 4 (oracleLoop stage 5);
- stage 3's expectations and grading;
- lowering and wiring (stage 4);
- breakage and per-player narration (later iterations of the thread's scope).

**From the design discussion (2026-12-17), already recorded on oracleLoop:**
- the minimal language (stage 2);
- stage 3 starting small, with the bar "safe to wire";
- the increments (stage 5);
- JF-8's direction, trying, with the steel thread as its first construction;
- the tool loop kept separate from the executor's second generation.

Nothing said there is unrecorded.

## Getting Started

1. Skim [`taskPlanning/AGENT.md`](../../../../AGENT.md) once (durability, Open decisions, checkboxes). Read oracleLoop's [steel thread booking](AGENT.oracleLoop.planning.md#recommended-order) (Slice 4.5's bookings, stages 1 to 5) and JF-8's row.
2. Read the root [`AGENT.practice.md`](../../../../../AGENT.practice.md), [`llm/AGENT.practice.md`](../../../../../lambda/ephemera/llm/AGENT.practice.md), and [Writing prompts for Nova Micro](../../../../../lambda/ephemera/calibration/AGENT.md#writing-prompts-for-nova-micro), especially §9 "Tool use" (stage 1's findings).
3. **The tool loop and its node:** [`llm/AGENT.md`](../../../../../lambda/ephemera/llm/AGENT.md) (`runToolLoop`, Nova and tools) and [`llm/graph/AGENT.md`](../../../../../lambda/ephemera/llm/graph/AGENT.md), "A prompt node with tools" (`initial` picks the starting state out of the inputs; the render hash covers it; `endState` is recorded). The pattern to copy is [`graphRun/toolLoopSmoke/template.ts`](../../../../../lambda/ephemera/calibration/graphRun/toolLoopSmoke/template.ts).
4. **The sandbox:**
   - [`proposedMoves.ts`](../../../../../lambda/ephemera/dataSource/positions/manipulation/proposedMoves.ts): `ProposedMove` is `{ moved, from, to, hostingKind? }`. `dryRunProposedMoves(moves, graphs)` plans each move against the graphs the moves before it left, and gives `legal` with the new graphs, or `refused` with the move and a reason code.
   - The sandbox checks the mover is on `from` itself (`moverNotOnFromHost`). It derives no boundary dissolves.
   - Its one caller today is [`proposalAfter`](../../../../../lambda/ephemera/calibration/sceneReasoning/proposedOutcomeBlocks.ts). It rebuilds the scene after the moves from a fixture, with `buildSceneFixture` and `handleSeed: handles`.
5. **Rendering moves:** [`renderProposedOutcome.ts`](../../../../../lambda/ephemera/dataSource/actions/sceneProse/renderProposedOutcome.ts). `moveText(move, handles, scene, verb)` names the actor "you" and the room by `roomRef`, and says "into" or "onto" by `hostingKind`.
6. **The handle table and graphs:**
   - `SceneHandleTable` is `{ handle, id }[]` ([`sceneModel.ts`](../../../../../lambda/ephemera/dataSource/positions/ludicCache/sceneModel.ts)).
   - A fixture's `graphs` are `[hostId, EphemeraLudicGraphFieldPayload][]`, plain data ([`worldBuilders.ts`](../../../../../lambda/ephemera/dataSource/positions/ludicCache/sceneFixtures/worldBuilders.ts)).
   - A binding's parent host comes from `parentHostsOf` in [`presenceParent.ts`](../../../../../lambda/ephemera/dataSource/positions/ludicGraph/presenceParent.ts).
7. **Narration, for the finishing tool's form:** [`narrationUnit.ts`](../../../../../lambda/ephemera/dataSource/actions/commandAttempt/narrationUnit.ts). A line is template `parts` whose refs and the actor's name are filled at delivery. The actions [contract](../../../../../lambda/ephemera/dataSource/actions/AGENT.contract.md) says "whoever creates an action authors the narration unit over it".
8. **Testing:** [`lambda/ephemera/AGENT.testing.md`](../../../../../lambda/ephemera/AGENT.testing.md) is the command authority. From `lambda/ephemera/`: `npm run test -- --watchAll=false <paths> </dev/null`. `npx tsc --noEmit -p .` doesn't check tests.

## Recommended order

Pending work is `[ ]`, done is `[X]`. Mark each nested line `[X]` as it lands, with a one-line result.

0. [X] **Slice 0: Reading, baseline, and the decisions.**
   - [X] Getting Started 1 to 8 read (2026-12-17). Found while reading: the fixtures name no actor (`teaTable.ts`'s `names` has none), so the study gives the actor's name as an input (SL-4).
   - [X] Baseline green (2026-12-17): `npm run test -- --watchAll=false llm calibration/graphRun calibration/graphHarness calibration/toolLoopProbe dataSource/positions/manipulation dataSource/actions/sceneProse </dev/null`, 109 suites, 1,143 tests; `npx tsc --noEmit -p .` with no output.
   - [X] **The decisions:** SL-1 to SL-6 settled with the user (2026-12-17), their rows and Slices 1 and 2 updated.
   - [X] **Review point:** the tools' wording and the prompt (Slice 1 and 2 drafts below) reviewed with the user: approved as written (2026-12-18).
1. [X] **Slice 1: The tools (pure, no model).** In a new production-safe folder (SL-6), with no calibration imports: `dataSource/actions/tryToPersist/` (`persistTools.ts`, `refusalWording.ts`, `sceneAfter.ts`).
   - [X] **The state:** `{ world, handles, moves, end? }` (`PersistToolsState`; `world` is a `SceneWorld`, below). A test checks it survives a JSON round trip.
     - `world` is what the fold needs to build the scene: the actor, the room, its exits, the starting graphs as field payloads, and the things' names. It is plain data, so the render hash can cover it (canonical JSON). It has the shape of a `SceneFixture` less its `name` (`worldBuilders.ts`): the study takes it from a fixture. It is the steel thread's stand-in, not stage 4's shape: see Known limits, "The tools fold the whole world", and the seam booked on oracleLoop stage 4.
     - `handles` is the scene's handle table.
     - `moves` are the `ProposedMove`s accepted so far, in order.
     - `end` is `{ narration }` or `{ cannotRecord: reason }`.
     - The tools never hold a `Map` or a graph object. Each call rehydrates the graphs and dry-runs every accepted move again from the start (`dryRunProposedMoves`, pure; a few moves at most).
   - [X] **`move(thing, to, how?)`**, whose handler does the following:
     - **Resolves handles** through the table, with or without brackets, as the stub does (`bareHandle`). A handle not in the table is refused, "There is no [cup9] in the scene.", and so is any call after `end`.
     - **Resolves destinations**, including "you" (the actor) and "the floor" (the room) (SL-1).
     - **Works out `from`** as the moved thing's host in the graphs as the accepted moves left them. A thing on several hosts is refused: "[cloth1] is in more than one place."
     - **Sets `hostingKind`** from `how` per SL-2, and per SL-7 refuses a move to a thing with no `how`: "Say whether [cup1] goes on or in [table1], with how."
     - **Refuses a move to where the thing already is** (found in the build): the planner's `alreadyOnDestination` covers only a move of a view, so the sandbox accepted the saucer moved to the table it was on as a no-op. The tool refuses it itself, as the sandbox checks `moverNotOnFromHost`: the same host, with no other kind asked for. The cup "in" the saucer it is on is a kind change and goes through.
     - **Dry-runs** the accepted moves plus this one. If refused, it answers with the reason worded for the model, and leaves the state as it was. If legal, it accepts the move and answers with the full recapitulation (SL-3): a line saying the move was made, then the whole scene after the moves, in the prompt's explicit render, named with the starting handles. The line is the tool's own (`Moved: [cup1] from [saucer1] onto [table1].`), not `moveText`, which names the room `the Parlour`: the tool names it "the floor", as `to` does (mine).
   - [X] **The scene after the moves:** a production-safe `sceneAfter(world, moves, handles)`: the dry run's graphs back to payloads, folded through the production path with `handleSeed: handles`, as calibration's `proposalAfter` does over `buildSceneFixture` (`proposedOutcomeBlocks.ts`). Whether it calls `buildSceneFixture` with the world as a fixture, or lifts that function's in-memory deps into a helper both use, is settled in the build. Neither imports calibration code, but `sceneFixtures/index.ts` imports every fixture, so the helper is the likelier choice for production code. Built as the helper: `ludicCache/sceneWorld.ts` (`SceneWorld`, `buildSceneWorld`), lifted out of `sceneFixtures/index.ts`, whose `buildSceneFixture` now calls it; `SceneFixtureNames` is `SceneWorldNames`.
   - [X] **Refusal wording:** a table from reason code to a sentence for the model, in handles. It covers the codes a move can meet:
     - from the planner: `alreadyOnDestination`, `containmentCycle`, `destinationBindingMissing`, `moverBindingAmbiguous`, `moverBindingMissing` (`planObjectMoveTransfer`'s error codes);
     - from the sandbox: `moverNotOnFromHost`;
     - from departure: `securedToBlocksMove`, `unresolvedDissolveEdge` (`applyDeparture.ts`).
     A code not in the table gets a plain fallback that names it. Drafts are mine, to review at Slice 3's run (`REFUSAL_WORDING`).
   - [X] **The finishing tool** (`finish(narration)`) sets `end` to the line, in SL-4's form: third person, short names. A line holding a bracketed handle is refused, with the reason, so the model can fix it.
   - [X] **`cannotRecord(reason)`** sets `end` to the reason. The act is passed on whole: moves already accepted are dropped by the reader, never committed in part.
   - [X] **The tools' wording** (mine; approved 2026-12-18, `how`'s description since changed by SL-7), addressing stage 1's one failure, where Micro read `move` as unable to take a thing off one thing and onto another. The example is outside the fixtures' domain (calibration practice, §4):
     - `move`: "Moves a thing from wherever it is now to a new place: onto or into another thing, into your hands, or onto the floor. What is on or in the moved thing goes with it. Returns the scene after the move, or an error saying why the move was not made."
       - `thing` (required): "The handle of the thing to move, as the scene names it, such as [cup1]."
       - `to` (required): "Where it goes: the handle of a thing, such as [table1]; you, to hold it; or the floor."
       - `how` (optional, `on` or `in`): "Whether it goes onto or into the thing it goes to. Needed when it goes to a thing; leave it out for you or the floor." (SL-7's wording, mine; it replaced "Whether it goes onto or into the destination. Leave it out when either will do.")
     - `finish`: "Ends the command once its moves are made, with one sentence saying what happened. Returns a confirmation, or an error saying what to fix."
       - `narration` (required): "One sentence in the third person saying what happened, naming people and things by their names, not their handles, such as: Ada hangs the lantern on the hook."
     - `cannotRecord`: "Ends the command without changing anything, when the moves available cannot carry it out."
       - `reason` (required): "Why the moves available cannot carry out the command."
   - [X] **Tests** (`persistTools.test.ts`, 15), on `teaTable` (the glued teapot) and `teaTableHammerHeld` (a held thing). Not covered: a thing in several places and a non-object handle, which no fixture has to hand.
     - each handler's accept and each refusal;
     - `from` after an earlier move (cup onto table, then saucer onto cup);
     - a refusal leaving the state as it was;
     - calls after `end` refused;
     - the specs within Nova's subset (`toolSpecProblems` empty);
     - the wording table covering every code listed.
2. [X] **Slice 2: The node and its reader** (`tryToPersistNode.ts`).
   - [X] **The node** (`tryToPersistNode`):
     - **Inputs:** the scene and its handle table, the starting graphs, the actor's name (SL-4), and the command. Built as `{ scene, actorName, command }`, where `scene` is a `PersistScene`, `{ world, scene, handles }`, made by `persistSceneOf(world)`: The handles come from the fold (a short name's slug, numbered by where the walk first places the thing), the fold's reads are async, and `initial` is synchronous, so it cannot fold. Folding once upstream also gives the render and the tools one handle table by construction, as stage 4's will be the scene the player was shown.
     - **`initial`** picks out `{ world, handles, moves: [] }`.
     - **The render** is the scene in the explicit render, a line naming the actor ("In the scene, "you" is <name>, the player's character."), then "The player's command: <command>", then the instruction (mine, to review at Slice 0's review point): "Carry out the player's command with the tools. When the moves are made, call `finish` with one sentence saying what happened. If the tools cannot carry it out, call `cannotRecord` with the reason." It says nothing about how to format a call (Nova's guidance). The explicit render is `renderComposedScene(constraintsAsFacts, viewed)`, all from `dataSource/actions/sceneProse/`; calibration's `explicitScene` is that one line.
     - **Config:** Micro, temperature 0, `topK` 1, 1024 tokens, `maxRounds` 6 (stage 1's 5, plus the finishing call). Tools version 1.
   - [X] **The reader** (`readPersist`, over `readPersistResult`) turns the node's `result` (SL-5: the moves and `end`) and `stop` into the executor's result:
     - `{ kind: 'act', moves, narration }` when `end` is a narration, the moves non-empty;
     - `{ kind: 'cannotRecord', reason }`;
     - `{ kind: 'unfinished', stop }` for any loop that ended without `end`, which stage 4 sends to Abstain, as it does `cannotRecord`.
     A narration with no moves is `act` with none ("already so", TL-C3's kind), for stage 4 to decide on. `end` decides, whatever the stop: an end reached at the round cap is that end.
   - [X] **`PromptTools.result`** (SL-5), in `llm/graph/nodes.ts`: an optional `result(endState)`; given, the output carries `result` in place of `endState`, and `OutputOf` types it; absent, `endState` as today (`toolLoopSmoke` unchanged). The render hash is unchanged. Its tests in `toolLoopNode.test.ts`: the output's type, the recorded output holding the result and no state. The executor's `result` is `{ moves, end }` (`PersistResult`). Built with a `Result` type parameter, `never` when absent; `ToolLoopFields` gives `endState` or `result` by it. The trace still holds the full states. Four tests: the type, the record, the trace, the unchanged hash.
   - [X] **Tests** (`tryToPersistNode.test.ts`, 9, scripted fake rounds), in the shape of `toolLoopNode.test.ts`:
     - the render and `initial`;
     - an act, a `cannotRecord`, an unfinished loop and a refused move then a good one, each through the reader;
     - reuse on an unchanged scene, and a rerun on a changed graph the text doesn't show (a host the fold never reaches).
3. [ ] **Slice 3: The study, on Micro.**
   - [x] **A study** (`tryToPersist`, in [`calibration/graphRun/tryToPersist/`](../../../../../lambda/ephemera/calibration/graphRun/tryToPersist/), registered as `toolLoopSmoke` is: the template list, the study list, the expected strings in their tests). **Named for the prompt, not the language** (the user, 2026-12-18): it is the start of stage 3's suite, which grows with each increment, so a stage's name would go stale; `tryToPersist` is JF-8's name for the prompt, true whether its input is a command or, later, a plan. Not `actionPlanPersist`: today it persists a command triage routed "Yes", not an action plan:
     - **Nodes:** `scene`, a code node folding the fixture's world (`persistSceneOf`); `attempt`, the try-to-persist node; `read`, its reader. The actor is "Robin", a corpus element of its own.
     - **Corpus** (mine, to review; `corpus.ts`): eleven cases, nine on `teaTable` and two on `teaTableHammerHeld`:
       - TP-1 to TP-5: the probe's TL-C1, TL-C2, TL-C3, TL-C4a (now the real glue) and TL-C5;
       - TP-6 "Pick up the cup." and TP-7 "Put the cup on the floor." (SL-1);
       - TP-8 "Break the cup.": the act it can't record (breaking is no move);
       - TP-9 "Pour the tea from the teapot into the cup.": good is move(tea2 → cup1, in). The plan had the pour as the unrecordable act ("the pour has no move"); it has one, and the sandbox accepts it, since the glue holds the teapot, not its tea (checked 2026-12-18). Whether the pour makes sense with the teapot glued is **not the executor's to judge** (the user, 2026-12-18): the thread runs on commands triage routes "Yes", so that judgment is triage's and trial's, upstream, and the executor records the act it is handed. `cannotRecord` here is wrong. The executor's refusals are only what can't be recorded: a sandbox refusal (TP-4), no handle (TP-5), no move in the vocabulary (TP-8);
       - TP-10 "Put the hammer on the table." and TP-11 "Drop the hammer.": a thing moving off the actor, the second into the room.
     - **No expectations,** as for `toolLoopSmoke`. Stage 3 adds them over this corpus.
     - **Tests** (`tryToPersist.test.ts`, fake rounds): a rubric line per case; the prompt is the fixture's scene, the actor's name and the command; TP-10 run end to end, the trace in the response and in no record; a second run reuses.
   - [x] **A rubric, written and reviewed with the user before the run** (calibration practice). Written (`tryToPersistRubric` in `corpus.ts`, for reading, so not hashed into any version); approved by the user 2026-12-18. For each case, the end state read against the case: the moves legal and meant, the narration one line about them, `cannotRecord` where it should be. **A `lookFor` on "the floor"** (the user, 2026-12-18; Known limits): where a thing ends up in the room, does Micro's narration or reasoning put it *on the floor*, a place the scene never names, where the scene says only *in the Parlour*? Each failure is named by mechanism. Reported, not a gate.
   - [x] **Deploy and run:** the user deploys. Then `graph-run tryToPersist base --terminals read`, read by hand from the response's traces. No record holds a trace; a second run reuses. **Run 1 (2026-12-18):** 36 calls in 3 batches, none failed. Against the rubric: **7 good** (TP-1, 3, 4, 5, 8, 10, 11), **3 wrong** (TP-2, 6, 9), **1 unfinished** (TP-7, the round cap).
     - **Wrong moves committed (stage 3's bar):** one, TP-6: "Pick up the cup" moved the saucer to you and then to the floor, so the cup and saucer end in the room, while the narration says Robin picked up the cup. The other three end with nothing passed on: TP-2 and TP-9 in `cannotRecord` (which drops their accepted moves), TP-7 unfinished.
     - **Mechanism 1, a thing on a thing is not moved directly** (TP-2, 6, 7, 9; mine, from the reasoning): Micro reasons that "the tools do not allow direct movement" of a thing off what it is on, so it moves the thing underneath instead (the saucer, carrying the cup). TP-2 never moves the cup off the saucer; TP-6 and TP-7 move the saucer to reach the cup. Not traced to a cause; candidates are the scene's "When [saucer1] moves, [cup1] moves with it" and `move`'s "What is on or in the moved thing goes with it".
     - **Mechanism 2, destinations as phrases** (TP-7): `to` given as "in your hands" and "on the floor", refused as no such handle, retried to the cap. `move`'s description says "into your hands" and "onto the floor", while `to` takes only "you" or "the floor".
     - **Mechanism 3, a finish before seeing results** (TP-6): three calls in one round, `finish` among them, so the line was written before the moves' answers came back.
     - **TP-9 judged the glue** (wrong by the rubric): it never tried tea2; it tried the teapot, then built a workaround (the saucer to you, the table onto the saucer, legal in the sandbox), then `cannotRecord` naming the glue.
     - **The floor `lookFor`:** the narration says "on the floor" in TP-6 and TP-11 (the player said only "drop"), and Micro's reasoning names "on the floor" as a place (TP-7). The tools' own lines say "onto the floor" (TP-2, given `how: on`) and "from the floor" (TP-9, the table leaving the room). No narration said "in the Parlour"; the end-of-turn text of TP-11 did, quoting the scene. The tools' wording reaches the narration.
     - Also: TP-1's reasoning says the cup is "in the player's hands" (it isn't), with a right move; TP-4 answers `cannotRecord` from the scene without trying, as the rubric allows.
   - [x] **Review point:** the user reads the run. What it shows decides whether stage 3 starts on these tools, or one wording change comes first. **Decided (the user, 2026-12-18): good enough to proceed, with one wording change first.**
     - **What "safe" means here (the user):** TP-6's move was wrong, not unsafe. In Coyote Game, the thread's first world, "remove all objects and start from a clean slate" is a routine command, so a wrong position change is recoverable. Mechanism 1 goes to stage 3, TP-6 its first regression case; booked there at Slice 4.
     - **The change:** `move`'s description now names the destinations as `to` takes them ("onto or into another thing, to you, to hold it, or to the floor", was "into your hands, or onto the floor"), for mechanism 2 (TP-7). It doesn't change how the room is named ("the floor" stays a watch item).
     - [ ] **Run 2,** after the user's deploy (the spec is lambda-side): all eleven cases rerun, since the spec is in the render hash. Read for TP-7 and for any case that changed.
4. [ ] **Slice 4: Docs and hand-back.**
   - [ ] Docs:
     - the new folder's `AGENT.md` (the tools, the state, the reader's result);
     - calibration `AGENT.md`: §9 "Tool use", with what the real handler showed;
     - graphHarness `AGENT.md`, "Studies";
     - `llm/graph/AGENT.md`: `PromptTools.result` (SL-5).
   - [ ] oracleLoop: stage 2 ticked with its result; findings for stages 3 and 5 booked there, including "the floor" (Known limits) with what Slice 3's `lookFor` showed; the seam ledger entry for what the run showed (oracleLoop "How we work").
   - [ ] Graduation sweep and delete this plan ([When the task finishes](../../../../AGENT.md#when-the-task-finishes)): inbound links, `SL-` markers in code and docs, stale premises upstream.

## Open decisions (implementation --- plan only)

Plan-only: decisions we are making in order to implement the next slice(s). When a decision ships, record it in the area's durable doc and remove the row here.

| ID | Decision | Blocks slice | Status |
| --- | --- | --- | --- |
| SL-1 | **Are the actor and the room destinations?** Stage 1's probe had every destination a thing's handle; "pick up" and "put on the floor" waited for this stage (its cases' note). Yes: `to` also takes "you" and "the floor" (the room). Take and drop are the commonest acts and the templates do them, and `moveText` already names both. | 1 | Decided (the user, 2026-12-17, on my proposal) |
| SL-2 | **How "on" or "in" is chosen.** `ProposedMove.hostingKind` is optional, and the planner takes it as given (`planObjectMoveTransfer`). An optional `how` field (`on` or `in`), absent leaving the planner's default. A required field would make every call decide something most acts don't care about. Revised by SL-7: the default puts a thing *in* another thing, so `how` is needed when `to` is a thing. | 1 | Decided (the user, 2026-12-17, on my proposal); revised by SL-7 |
| SL-3 | **What an accepted move answers: the full recapitulation every time** (the user, 2026-12-17: Micro is likely very bad at putting one-sentence answers together into its picture of the world; reducing the recapitulation is an optimization question). A line saying the move was made, then the whole scene after the moves, in the prompt's own explicit render (mine), not `renderProposedOutcome`'s judge sections. So the state holds what the fold needs (`world`). The cost, about 1,000 tokens more a move in every later round, is measured in stage 3. The other option was the sentence with a recapitulation on request (a flag or a tool); set aside, since when to ask is a decision Micro can get wrong. | 1 | Decided (the user, 2026-12-17) |
| SL-4 | **The narration line's form.** The thread's scope is one line, the same for every audience (the user, 2026-12-16). **Third person, things and the actor named by their short names** (the user, 2026-12-17, revising my handles proposal). What follows (mine): stage 4 delivers the line as one literal `{ text }` part (`NarrationPart` in `kernelStep.ts` has one), so nothing is lowered to refs; the render says "you" for the actor and gives no name (`sceneProse`'s "You are holding..."), so the prompt tells Micro the actor's name; and `finish` refuses a line holding a bracketed handle, since short names are what it asks for. | 1 | Decided (the user, 2026-12-17) |
| SL-5 | **The node's output is the moves, not the state** (the user, 2026-12-17: the dry run tells the model what the changes are expected to be; the output is the list of moves, which the system then tries to apply as a graph mutation). The graph library's tool-loop output was the loop's whole `endState` (`ToolLoopOutput`, `llm/graph/nodes.ts`), and the state must carry the world, since a handler sees nothing of the node's inputs but its state. So `PromptTools` gains an optional `result(endState)`; given, the output carries that in place of `endState` (here the moves and `end`); absent, the whole state as today (mine; the user agreed). | 2 | Decided (the user, 2026-12-17) |
| SL-7 | **What a move with no `how` does.** Found in the build: SL-2 assumed the planner's default leaves the kind open. It doesn't: with no `hostingKind`, a thing moved to another thing arrives **in** it ("move [cup1] to [table1]" gave "In [table1] there is [cup1]"). **(a): `how` is needed whenever `to` is a thing**, and a call without it is refused ("Say whether [cup1] goes on or in [table1], with how."); it stays optional for you and the floor. The model always decides, and a refusal is a round Micro recovers from (stage 1). Set aside: no `how` meaning "on", or keeping the default and saying so, each of which picks the preposition for the model and mis-shelves the other kind. `how`'s description changed to match (mine). | 1 | Decided (the user, 2026-12-18, on my recommendation) |
| SL-6 | **Where the code lives.** Stage 4 runs it in production, and `llm/graph` must import no calibration code. A new folder under `dataSource/actions/` (name to settle), production-safe from the start, with the study alone in `calibration/graphRun/`. The scene render it needs is already production code (`sceneProse/composition`). | 1 | Decided (the user, 2026-12-17, on my proposal) |

## Known limits (carried, not solved here)

- **No boundary dissolves.** The sandbox derives none (`proposedMoves.ts`), so a mover with an ordinary boundary edge is refused (`unresolvedDissolveEdge`) where the shared stage would add the dissolve after lowering. The study's fixtures avoid such edges. Stage 4 meets it, booked there at Slice 4.
- **"The floor" anchors the room as a surface** (the user, 2026-12-18). Being in a room means being *somewhere in it*, other than the named places it could be and isn't; it does not mean being on the floor. The tools say "the floor" in three places, all mine: `move`'s description ("onto the floor"), `to`'s ("or the floor"), and the move-made line ("Moved: [cup1] from [saucer1] to the floor."). The scene itself says "In the Parlour there is…". The user's view is that "The saucer is now in the Parlour" is the more elegant wording, and that inventing a floor may hamper the later work on ambiguity (what an unplaced thing's position allows). It is watched, not changed (the user, 2026-12-18): "the floor" was the natural phrase while we talked about action phrases, which is exactly why it wants a later, concerted effort to find language both natural and fully correct, and that effort doesn't side-track the steel thread. Slice 3's rubric reads for it (`lookFor`), and Slice 4 books it on oracleLoop beside stage 5's increments.
- **The tools fold the whole world** (the user, 2026-12-18: record a clean seam, so the current fold doesn't make `ludicCache`'s next development harder). `SceneWorld` holds every host's graph; `buildSceneWorld` rebuilds the room's cache from them (`buildLudicCache` from the room) where production reads the room's stored row and folds only the actor half; and `sceneAfter` folds the whole world again after every move. `ludicCache`'s direction is a cache stored to a depth of recursion, fetched as one object, folded with the actor's own entry, and keeping what nesting has been paid attention to, so a deep room is not folded whole each time. **The seam:** every fold in the tools goes through `sceneOf` and `sceneAfter` (`persistTools/sceneAfter.ts`), and nothing else reads `world.graphs` but the dry run. When the stored cache lands, the world becomes that cache plus the shards a move can reach (the dry run already needs only local ones: the mover, its host, the destination, and their ancestors for the cycle check), and `sceneAfter` becomes `ludicCache`'s own "the cache after these moves". The scene tree is not a second structure: `sceneFromCache` projects whatever cache it is given, per call, never stored. Booked on oracleLoop stage 4 (the world is not assembled by fetching every shard) and on [attentionHistory](../positions/AGENT.attentionHistory.planning.md) (the persist tools as a consumer).
- **A legal outcome still needs review:** the kernel checks mechanism, not sense ("Finding out by trying", oracleLoop's proposal record). Stage 3's bar is where that shows.

## Verification

From `lambda/ephemera/`:

- Slice 1: `npm run test -- --watchAll=false dataSource/actions/persistTools dataSource/positions </dev/null`, and `npx tsc --noEmit -p .`. Run 2026-12-18 over `dataSource/actions dataSource/positions calibration llm`: 351 suites, 5,355 tests, tsc clean.
- Slice 2: add `llm/graph`. Run 2026-12-18 over `dataSource/actions dataSource/positions calibration llm`: 352 suites, 5,368 tests, tsc clean.
- Slice 3: add `calibration/graphRun calibration/graphHarness`. Study built, run 2026-12-18 over `dataSource/actions dataSource/positions calibration llm`: 353 suites, 5,372 tests, tsc clean. After the user's deploy, the run through `npm run calibration -- graph-run` under the calibration profile.
- After a shared type becomes required anywhere: `npm run test -- --clearCache` once before trusting a green suite (AGENT.testing.md).

## Progress

| Slice | State |
| --- | --- |
| 0: Reading, baseline, decisions | Done (2026-12-18) |
| 1: The tools | Done (2026-12-18) |
| 2: The node and reader | Done (2026-12-18) |
| 3: The study on Micro | Run 1 read, reviewed (2026-12-18); `move` reworded, run 2 after deploy |
| 4: Docs and hand-back | Not started |
