# A thing on a thing: tuning the try-to-persist executor

**Status (2026-12-18): drafted; the harness's preparation folded in (the user, 2026-12-18).** TT-1 to TT-4 decided (the user, 2026-12-18). **Slice 0 done (2026-12-18):** arm `onThing`, `graph-run --fresh`, the traced baseline (run 0). **Slice 1 done (2026-12-18):** the wording is configuration, the study has drafts; deployed by the user. **Slice 2 done (2026-12-18):** TP-12 to TP-16 approved and added; run 1 baseline 11 of 16 (10 by hand). **Slice 3 under way:** draft 2 (L-8) and draft 3 (L-9) each 13 of 18 (`persist1` 12; TP-17, TP-18 added 2026-12-19, the host named, the user's balance); neither a whole fix; then the record framing (the user, 2026-12-19): **draft 4 15 of 18**, the base; draft 5 (its tools too) 13. Four of five drafts spent; TP-2, TP-9 and TP-14 left. **Draft 4 kept as the high-water mark `persist2`** (the user, 2026-12-19; keep `20261219T160739Z-draft-4-record-framing`). **The budget extended by five** (the user, 2026-12-19) for the systemic issues the fix surfaced, first whether `move`'s `to` and `how` need more specific names. **Configurable argument names built (2026-12-19):** `renamedTool` in `llm/toolLoop.ts` (a translation layer: the schema shows the new names, a call's input mapped back), the wording's optional `names`, the tools' messages naming the shown argument; no `names` renders `persist1`'s and `persist2`'s recorded hashes. The two ways of tuning a tool node (its language by configuration, its code by a study variant) documented in the graph library's AGENT.md. Awaiting the user's deploy, then the naming drafts on draft 4.

An implementation plan under [`taskPlanning/AGENT.md`](../../../../AGENT.md) for one entry on the oracle loop's [tuning list](AGENT.oracleLoop.tuning.planning.md) (the try-to-persist executor, "A thing on a thing is not moved directly"), chosen by the user (2026-12-18) for its likely knock-on effects: the first play's containment misreadings may share its cause. It is a drafting series, so its loop takes the exploratory shape oracleLoop's pilot trialled: problems, a library of one-change entries and a ledger of batches, kept with the drafts in [`oracleLoopDrafts/tryToPersist/`](oracleLoopDrafts/) (created by Slice 0).

## Goal

Asked to move a thing that sits on another thing, the executor moves that thing directly, rather than moving what it sits on or deciding the tools can't do it, without worsening the `tryToPersist` study's other cases. Measured against the mark `persist1`; a draft that fixes it is kept as the next mark and goes into production code.

**Not in this plan:** the other executor entries on the tuning list (implied destinations, "knock off", "already so", the round cap), except where a draft for this one moves them, which the ledger records; triage; the scene render's wording for other pieces.

## What `persist1` shows

Read from the keep's records (`calibration/graphRun/tryToPersist/records/archive/20261218T160047Z-persist1/entries.json`, the `attempt` and `placed` slots) and calibration's [Tool use](../../../../../lambda/ephemera/calibration/AGENT.md#9-tool-use) findings. The fixture is `teaTable`: the cup on the saucer, the saucer on the table, the teapot glued to the table.

| Case | Command | Accepted moves, and the end | Graded |
| --- | --- | --- | --- |
| TP-1 | Put the cup on the table. | the cup to the table; finished, in **6 rounds** (the cap). The trace (Tool use): the saucer tried twice, both refused, before the cup | right |
| TP-2 | Put the saucer on top of the cup. | the saucer to the floor; then `cannotRecord`: "The tools do not allow for direct movement of one object onto another, and the current state of the scene does not allow for the saucer to be placed on top of the cup." | wrong |
| TP-6 | Pick up the cup. | the saucer to the actor, then the cup to the actor; "Robin picked up the cup." | wrong |
| TP-7 | Put the cup on the floor. | the cup to the floor (run 1 moved the saucer about to the round cap; the `move` rewording fixed it) | right |

- **The belief stated outright** is TP-2's reason, and the tool-loop probe's stub run's: "the tool 'move' does not directly support moving an object from one object to another" (Tool use). It outlived `move`'s rewording.
- **The candidate causes** (Tool use, untraced): `move`'s description, "What is on or in the moved thing goes with it." ([`persistTools.ts`](../../../../../lambda/ephemera/dataSource/actions/tryToPersist/persistTools.ts)), and the explicit render's consequence line, "When [saucer1] changes its position or orientation, [cup1] moves with it." ([`sceneProse/sceneRules.ts`](../../../../../lambda/ephemera/dataSource/actions/sceneProse/sceneRules.ts)). Both are true, and both say what moving the saucer does, nowhere what moving the cup does. [llm practice](../../../../../lambda/ephemera/llm/AGENT.practice.md): "When a stated rule is steadily violated, look for a stronger competing instruction before rewording it."
- **The instruction** names no method (`TRY_TO_PERSIST_INSTRUCTION`, [`tryToPersistNode.ts`](../../../../../lambda/ephemera/dataSource/actions/tryToPersist/tryToPersistNode.ts)).
- **Greedy decoding** (temperature 0, `topK` 1) gives one reply per prompt, so one run a case shows its behaviour; but any change to the wording is a new prompt for every case (Tool use: "Already so" moved to `cannotRecord` under the `move` rewording). Every draft runs all eleven cases.

## Getting Started

1. Skim [`taskPlanning/AGENT.md`](../../../../AGENT.md) once.
2. **The executor:** [`tryToPersist/AGENT.md`](../../../../../lambda/ephemera/dataSource/actions/tryToPersist/AGENT.md): the tools, the node, the reader, its scope (it records what it is handed).
3. **The study and running it:** the graph harness's [`tryToPersist` study](../../../../../lambda/ephemera/calibration/graphHarness/AGENT.md#studies) (roles, the `placed` readout, the rubric `persistEnd`, `expectations.ts`), and its CLIs (`graph-run`, `graph-arm draft`, `--probe`, `--out`; [`graphRunCli.ts`](../../../../../lambda/ephemera/calibration/graphHarness/graphRunCli.ts), "The CLIs"). The calibration lambda runs the build last deployed: the user deploys; the agent never runs `sam deploy` ([calibration Access](../../../../../lambda/ephemera/calibration/AGENT.md)). A reused tool loop has no trace ([graph library](../../../../../lambda/ephemera/llm/graph/AGENT.md), the render check), so a run read for its traces must make new calls.
4. **Practice before any prompt or batch:** [`llm/AGENT.practice.md`](../../../../../lambda/ephemera/llm/AGENT.practice.md) and [`calibration/AGENT.practice.md`](../../../../../lambda/ephemera/calibration/AGENT.practice.md) (keep runs small; look-fors before the batch; keep a whole fix of a small problem; one keep per configuration).
5. **Testing:** [`lambda/ephemera/AGENT.testing.md`](../../../../../lambda/ephemera/AGENT.testing.md). From `lambda/ephemera/`: `npm run test -- --watchAll=false <paths> </dev/null` and `npx tsc --noEmit </dev/null`. Baseline (2026-12-18): 568 suites passed, 1 skipped; 6,960 tests passed, 42 skipped; tsc clean.

## Recommended order

Pending work is `[ ]`, done is `[X]`. Mark each nested line `[X]` as it lands, with a one-line result.

0. [X] **Slice 0: The arm, fresh traces, and the drafts folder.**
   - [X] **An arm of its own,** branched from `persist1` (`graph-keep branch`; [graph harness, The archive](../../../../../lambda/ephemera/calibration/graphHarness/AGENT.md#the-archive): "a new line of inquiry branches from a high-water mark … rather than from a working set"). Name mine: `onThing`. `persist1`'s `config.json` is `{}`, which branching needs. `base` and its mark stay untouched.
     - Done: `graph-keep tryToPersist onThing branch 20261218T160047Z-persist1`, 44 entries and its configurations.
   - [X] **A probe that makes new calls.** Every run sends the recorded replies as candidates, and a reused tool loop has no trace; a probe with today's wording reuses them, and so does a sample ("A slot a sample reused is graded on its entry", graph harness Grading). `runGraph` has the option (`refresh`, no candidates sent), but not the CLI ("an option of `runGraph`, not of the CLI", graph harness Running). To build: a `graph-run` switch that sends no candidates, allowed only with `--probe`, so nothing is recorded or replaced; `--out` writes the responses, traces included. Tested in `graphArgs.test.ts` and `runGraph.test.ts`. Local only, so no deploy.
     - Done: `--fresh` (`graphArgs.ts`, passed as `refresh` by `graphRunCli.ts`), refused without `--probe`; one test each, harness suite 14 suites, 120 tests; the harness's Running and CLIs updated.
   - [X] **A fresh baseline with traces:** TP-1, TP-2 and TP-6 (and TP-7, as a control) through that probe, on the deployed code, with `--out`. First, `graph-coverage --dry-run` checks the deploy is current. The question for each: what call came first, what answer came back, and where the belief first appears. Read into the drafts folder's first notes.
     - Done (run 0, [notes](oracleLoopDrafts/tryToPersist/0.notes.md)): coverage 16 fresh; 17 calls; all four reproduced `persist1`. **The belief is in round 1's thinking on every case, before any tool answered**, so it comes from the prompt, not a refusal: L-5 moves to a new problem (PR-3, TP-2's refusal not acted on). New PR-2: `how` left out costs TP-1 two of its six rounds, and TT-2's "3 or fewer" leaves no room for any refused call.
   - [X] **`oracleLoopDrafts/tryToPersist/`:** `iterations.md` with the problems (each with what "solved" means), the library (below, as its first entries) and the ledger; a notes file per draft.
     - Done: [`iterations.md`](oracleLoopDrafts/tryToPersist/iterations.md) with PR-1 to PR-3, L-1 to L-7 (L-7 new: `how` asked with `to`), the ledger's run 0.
1. [X] **Slice 1: Drafts as arm variants** (TT-1).
   - [X] **The wording becomes configuration,** today's text its default, so a draft is a variant run with no deploy, and production is unchanged until a draft is kept. Tested: today's configuration renders byte-identical prompts and tool specs (the render hash), and `persist1` regrades to its totals (`keeps.test.ts`).
     - Done, to the shape the user approved (2026-12-18): **a library change**, `PromptTools.tools` may be a function of the configuration (`toolsFor`, `llm/graph/nodes.ts`), the render hash covering the specs it gives; `PersistWording` and `DEFAULT_PERSIST_WORDING` (`tryToPersist/persistWording.ts`), the node's optional `wording` (`TryToPersistConfig`), the specs built by `persistToolsFor`. The built-in configuration has no `wording`, so its hash and production are unchanged; `tools.version` not bumped (no handler changed). Refusal answers stay code (L-5 would need them). Tests: the library's (`toolLoopNode.test.ts`, 2); every one of `persist1`'s eleven recorded render hashes reproduced, with no `wording` and with the default given explicitly; a configured wording sent and hashed as a new prompt (`tryToPersist.test.ts`); `keeps.test.ts` green.
   - [X] **The study's drafts registration:** `graph-arm draft` refuses "a study with no drafts" (graph harness, Arms). `tryToPersist`'s entry in `studies.ts` gains `drafts: { dir, configFor }`, as triage's (`TRIAGE_DRAFTS`, `triageDraftConfig`, `oraclePieces/triage/graphDrafts.ts`) and the oracle study's have: the folder `oracleLoopDrafts/tryToPersist/`, and what a draft file makes of the node's configuration. Tested as triage's is.
     - Done: `calibration/graphRun/tryToPersist/graphDrafts.ts` (`TRY_TO_PERSIST_DRAFTS`, `tryToPersistDraftConfig`), registered in `studies.ts`. A draft is `<draft>.wording.json`, the whole wording, for `attempt` only; on the arm's base, or the built-in configuration where the arm has none (`onThing`'s is `{}`; the departure from triage I flagged, which the oracle study's drafts already make). A draft equal to the default leaves `wording` out, so its entries stay usable. `persist1.wording.json` written as the starting file. Tests: 3, in `tryToPersist.test.ts`.
   - [X] **The user deploys** (the render check needs the deployed code, graph harness Running). After this, drafts are configuration and need no deploy.
     - Done (2026-12-18): coverage 44 fresh on `onThing`; a probe with today's wording given explicitly as configuration reused TP-7's entry, 0 calls, so the deployed render of a configured wording is byte-identical.
2. [X] **Slice 2: The cases** (TT-3), for the user's review before any draft: TP-1, TP-2, TP-6 and TP-7, plus a few new ones aimed at the failure, each with an accepted end state in `expectations.ts`. Candidates (mine): the cup to the actor's hands phrased otherwise ("take the cup"); the cup moved onto another thing (a second saucer or the teapot's lid, where the fixture allows); a thing in a thing (`In`) moved out. The user's own problem commands from play join here or as they come.
   - Done (the user approved, 2026-12-18): TP-12 "Take the cup." (`teaTable`), TP-13 "Put the cup on the tray.", TP-14 "Take the spoon out of the box.", TP-16 "Put the tray on the floor." (the guard the other way: the host moved is right) on `sideboard`, TP-15 "Take the coin." on `deepChain` (coin in bag in box on table); `corpus.ts` and `expectations.ts`. **Run 1** ([notes](oracleLoopDrafts/tryToPersist/1.notes.md)), today's wording on the five: 11 of 16 graded, 10 by hand. TP-14 moves the box first and puts it back, which the readout left out (PR-4: the user chose to grade it, 2026-12-18; `placed` v2, live on the next deploy); TP-15 states PR-1's belief for `In`; TP-12 moves the cup directly where TP-6 doesn't. **The bar (TT-2) now reads "no case worse than run 1"** across sixteen, and PR-1 adds TP-14 and TP-15.
3. [ ] **Slice 3: The draft loop.** One change a draft, from the library, each run over every case, read by hand against look-fors written before the batch, one ledger line each. **Exits:**
   - **(a) a whole fix:** the failure gone on the targeted cases, no case worse (TT-2); kept as `persist2`.
   - **(b) the budget spent** (TT-2: five drafts, mine) with no whole fix: what each draft showed, and a recommendation to the user (go on, change levers, or stop).
   - **(c) a cause outside the executor's wording,** such as the scene render's consequence line (TT-4): back to the user before any draft touches it.
4. [ ] **Slice 4: Into production, and close.** The kept draft's wording as the executor's built-in text (`persistTools.ts`, `tryToPersistNode.ts`, `tools.version` bumped); `persist2` the study's mark; calibration's Tool use updated; the tuning list's entry deleted (with any entry a draft fixed on the way); this plan deleted after a sweep for links into it, the drafts folder kept as the record.

## The library (first entries)

One change each, mine unless marked, to seed `iterations.md`. Stated positively ([llm practice](../../../../../lambda/ephemera/llm/AGENT.practice.md)).

- **L-1, `move`'s carry sentence from the mover's side:** "What is on or in the moved thing goes with it" reworded so it also says the thing on top can be moved alone ("Moves one thing, and whatever is on or in it, from where it is to a new place …").
- **L-2, the carry sentence out of `move`'s description:** the scene already states it; measures whether the description is the competing instruction.
- **L-3, the instruction names the method:** "Move the thing the command names." or "Move each thing to where the command says, starting from where it is now."
- **L-4, an example in `move`'s description:** "such as move [cup1] to [table1] with how on, taking [cup1] off [saucer1]".
- **L-5, the refusal's wording,** if Slice 0 shows a refused saucer move feeding the belief: the answer to a refused move names what to move instead. (Slice 0: it doesn't; now for PR-3.)

The library now lives in [`iterations.md`](oracleLoopDrafts/tryToPersist/iterations.md), which adds to it.
- **L-6, the scene's consequence line** (TT-4): only after (c), through a piece view of the executor's own, never a change to the shared render.

## Open decisions (implementation --- plan only)

Plan-only: decisions we are making in order to implement the next slice(s). When a decision ships, record it in the durable doc and remove the row here.

| ID | Decision | Blocks | Status |
| --- | --- | --- | --- |
| TT-1 | **How a draft is expressed.** The executor's wording is code: `TRY_TO_PERSIST_INSTRUCTION` and the tool specs' descriptions (`persistTools.ts`), with `tools.version` in the render hash; its node configuration holds only the model settings (`ToolLoopConfig`, `llm/graph/nodes.ts`). Triage's drafts are arm configurations instead (its instructions in the g41 arm's `config/*.json`). **Mine: make the wording configuration** (Slice 1), so drafts need no deploy and production can't change by accident. The tool descriptions are part of the tool specs, which the library fixes per node, so this may need the library to take a spec's descriptions from configuration. The alternative is a code change and a user deploy per draft, which the study's first two runs did | Slice 1 | **Decided (the user, 2026-12-18): the wording becomes configuration** (Slice 1), today's text the default. |
| TT-2 | **The bar and the budget.** Mine: the failure fixed where it decides the outcome (TP-2 and TP-6 right) and where it costs rounds (TP-1 in 3 or fewer, no refused move of the saucer); every other case graded as in `persist1` or better; five drafts before exit (b) | Slice 3 | **Decided (the user, 2026-12-18):** as proposed: TP-2 and TP-6 right, TP-1 in 3 rounds or fewer with no refused saucer move, nothing worse than `persist1`, five drafts before exit (b), **extended by five (the user, 2026-12-19)** for systemic issues found on the way, beginning with `to` and `how`. **Extended to Slice 2's cases (the user confirmed, 2026-12-19):** nothing worse than run 1 (regraded under `placed` v2: 10 of 16) across all sixteen, and PR-1 also needs TP-14 and TP-15 with no container moved. |
| TT-3 | **Which cases, and how a keep is confirmed.** Greedy decoding makes one run a case enough to see behaviour, but a draft that fixes the four cases by a wording's accident is fragile. **Departure, flagged:** the harness's rule is to sample a run before keeping it as a mark (calibration [Graph run](../../../../../lambda/ephemera/calibration/AGENT.md#graph-run), decided 2026-12-15). Under greedy decoding a prompt has one reply, and samples reuse recorded replies, so a sample is the same run repeated and confirms nothing. The alternative, samples at a raised temperature, measures a configuration production doesn't run | Slice 2 | **Decided (the user, 2026-12-18): breadth of cases confirms, not samples.** Slice 2's new cases, aimed at the failure, are the guard against a fix that works by accident; no sample is run before a keep |
| TT-4 | **The scene render is shared** (`sceneRules.ts`'s consequence lines reach triage and the judging pieces too). Mine: out of scope unless exit (c), and then only as an executor's view of the scene ([calibration, Piece views](../../../../../lambda/ephemera/calibration/AGENT.md)), so no other piece's prompt changes | Slice 3 | **Decided (the user, 2026-12-18):** out of scope unless exit (c), and then only as the executor's own view of the scene. |

## Verification

- Per slice with code: the touched tests, then the full suite and `npx tsc --noEmit` from `lambda/ephemera/`.
- Slice 0: the no-candidates switch's tests; the traced baseline's responses saved with `--out`.
- Slice 1: `persist1` regrades to its totals and today's renders are byte-identical; the drafts registration's tests.
- Each draft: graded by `persistEnd` and read by hand against its look-fors; the ledger line written before the next draft.

## Progress

| Slice | State |
| --- | --- |
| Plan drafted | 2026-12-18 |
| Slice 0 | 2026-12-18: arm `onThing`; `--fresh`; run 0 traced, PR-1's belief from the prompt |
| Slice 1 | 2026-12-18: wording as configuration (library `toolsFor`), drafts registration; deployed and checked |
| Slice 2 | 2026-12-18: TP-12 to TP-16; run 1, 11/16 graded, 10 by hand (10 under `placed` v2) |
| Slice 3 | 2026-12-19: TP-17, TP-18; drafts 2 (L-8) and 3 (L-9) 13/18, draft 4 (the record framing) 15/18, draft 5 13/18; `persist1` 12; 4 of 5 drafts |
