# promptMachine: the try-to-persist loop as a machine of fresh calls

**Status (2026-12-31): opened; the design is the user's, the rows below mine, all open. Next: Slice 0, the probes.** A sub-plan of [`AGENT.criteriaState.planning.md`](AGENT.criteriaState.planning.md), its Slice 4h; it hands back there.

An implementation plan under [`taskPlanning/AGENT.md`](../../../../AGENT.md), a prototype: study code first, and the library code it needs kept production-safe.

## Getting Started

1. **The framework and the parent.** Skim [`taskPlanning/AGENT.md`](../../../../AGENT.md) once. In the parent, read its Slice 4g (the stubs and the gate) and run 43's [notes](oracleLoopDrafts/tryToPersist/43.notes.md), "Results": the evidence this plan's Why cites.
2. **The lasting split, whose tools the machine keeps:** [`tryToPersist/AGENT.md`](../../../../../lambda/ephemera/dataSource/actions/tryToPersist/AGENT.md), "The loop's language and commit's" and "The lasting split". In code, [`lastingSplit.ts`](../../../../../lambda/ephemera/calibration/graphRun/tryToPersist/lastingSplit.ts): the handlers, `LastingSplitState`, `lastingSplitReminder`, `lastingSplitRank` and `tryToPersistLastingSplitNode`. Also [`criteriaStateTools.ts`](../../../../../lambda/ephemera/calibration/graphRun/tryToPersist/criteriaStateTools.ts): the checklist platform (`ChecklistWords`, `phaseLineOf`, `withPhaseLineOf`, `criteriaStateDone`).
3. **The loop it replaces:** [`llm/toolLoop.ts`](../../../../../lambda/ephemera/llm/toolLoop.ts), `runToolLoop`. It builds the spec list once and resends the whole conversation every round: the reply and the tool results are appended to `messages`. Converse itself is stateless. Also [`llm/bedrockToolLoopRound.ts`](../../../../../lambda/ephemera/llm/bedrockToolLoopRound.ts): a round's `toolConfig`, with an optional `toolChoice`.
4. **The graph library:** [`llm/graph/AGENT.md`](../../../../../lambda/ephemera/llm/graph/AGENT.md), "Node types".
   - A prompt node may render **segments** with a cache point between each two; `graph/run.ts` sends them.
   - A tool-loop node may not: `renderPrompt` in `graph/nodes.ts` throws on segments.
   - A tool-loop node's render hash covers its specs, its tools' version and its starting state. Its trace rides on the outcome and is never recorded.
5. **What Micro does with tools, and caching:**
   - [calibration `AGENT.md`](../../../../../lambda/ephemera/calibration/AGENT.md), "9. Tool use", and "7. Decomposition" (one judgment per call).
   - Section 10, "Prompt caching and latency": a checkpoint caches only above 1,024 tokens of prompt up to it; a hit is no faster than a miss; the cache is per server.
6. **Practice before any prompt, tool wording or run:** [`llm/AGENT.practice.md`](../../../../../lambda/ephemera/llm/AGENT.practice.md) and [`calibration/AGENT.practice.md`](../../../../../lambda/ephemera/calibration/AGENT.practice.md). The user deploys; the agent never runs `sam deploy`. Calibration invokes use the `mtw-dev-agent` profile in `us-east-1`, with `CALIBRATION_FUNCTION` set (calibration `AGENT.md`, Access).
7. **Testing:** [`lambda/ephemera/AGENT.testing.md`](../../../../../lambda/ephemera/AGENT.testing.md) is the authority if commands conflict. Run from `lambda/ephemera/`: `npm run test -- --watchAll=false <paths> </dev/null` and `npx tsc --noEmit </dev/null`. **Baseline (2026-12-31, after the parent's Slice 4g):** 591 suites passed, 1 skipped; 7,288 tests passed, 42 skipped; tsc clean.

## Goal

The try-to-persist loop stops being one conversation that grows by every reply and answer. It becomes **a machine of nodes**, each with:
- **a prompt,** in text and cache points, so nodes can share a cached early text and differ only after a cache point;
- **a tool set.**

**Each call is a fresh conversation:** one user turn rendered from the tools' state as it now is, and the node's tools. The model's reply is a tool call. Code runs it with the lasting split's handlers, unchanged, and sends no tool result back: the next call is rendered from the new state, in the node the state now calls for.

What each call sees:
- the scene after the changes recorded so far;
- the plan with its marks and claims;
- the node's instruction and tools;
- at most a note, in code's words, on what the last call did ("You just tried X and it was refused: …").

**Why** (run 43, the parent's Slice 4g): the losses were the loop reading its own history.
- TP-10 and TP-18 sent the same empty-`marksMet` call until the round cap, reasoning each time from what they had said before.
- TP-2 resent refused calls for six rounds; `TP-9.deferred` called `narrate` five times.
- The gate refused `cannotMeet` 11 times, and no refusal was followed by a change tried.

A fresh call per judgment is calibration's standing rule (section 7), and the machine also lets a node offer only the tools that fit its state, which the one conversation can't without leaving earlier calls to a withdrawn tool in its history.

**The question this plan answers:** on run 43's cases, does the machine beat the appending loop, with the same tools, handlers and gate? Proved on four of run 43's losses first, then the 23.

## What the code does today

- **The loop:** `runToolLoop` (toolLoop.ts). `remind`, `rank` and `done` each work out something from the tools' state. The phase line (`withPhaseLineOf`) ends each tool answer with what is still open. The tool list is fixed for the loop.
- **The lasting split's node** is a `toolLoopNode` (`tryToPersistLastingSplitNode`, tools v3). Its render is the instruction, the scene and the plan in persist's view (`checklistRender('leaves')`, studyNode.ts), one user message.
- **The handlers are already state steps:** `(state, input) => { text, state } | { error }` (`LoopTool`, toolLoop.ts). Nothing in them depends on the conversation, so the machine can call them as they are.

## Open decisions (implementation --- plan only)

Plan-only: decisions we are making in order to implement the next slice(s). When a decision ships, record it in the area's `AGENT.md` and remove the row here.

| ID | Decision | Blocks slice | Status |
| --- | --- | --- | --- |
| MA-1 | **The machine's nodes for the lasting split.** Mine, for decision, from the states the hooks already work out (`remind`, `done`, the phase line, the gate):<br>- **answer:** entries open, none claimed. Its tools: `changePositions`, `assertPositions`, `outsideTheRecord` and the four stubs.<br>- **refused:** some open entry claimed. The same tools, plus `cannotMeet`.<br>- **narrate:** every entry answered. `narrate` alone.<br>- **ended:** the command ended; no call.<br>**Chosen by a function of the state, never stored beside it** (mine): the checklist and claims already decide it, and a stored phase could disagree with them. Is a refusal's own node (the last call refused, state unchanged) a node, or the note's job (MA-3)? | Slice 1 | Open |
| MA-2 | **What a node's prompt renders, and where its cache points go.** Mine: a shared first segment, the rules every node keeps (the record's rules and how a step's id is given). Then a cache point, then the node's instruction, the scene as it now is, the plan with its marks and claims, and the note. The scene changes after every recorded change, so it comes after any cache point that is meant to be shared. **Caching saves money, not time** (calibration section 10), and a checkpoint needs 1,024 tokens before it, so the shared segment may be too short to cache at all: measured, not assumed (MA-6). | Slice 1 | Open |
| MA-3 | **The note.** What the last call did, in code's words: which answers go in (every call's, or only refusals and answers that changed nothing), how many calls back, and whether it offers "here are some other options" (the node's tools, named). **It must break the greedy repeat:** at temperature 0 the same prompt gets the same reply, so a call that left the state unchanged must still change the next prompt, or the machine stalls. | Slice 1 | Open |
| MA-4 | **Forcing a tool call.** With `toolChoice` "any" a reply must be a tool call, so "end turn in prose" (TP-4, `TP-19.pbp` in run 43) can't happen. `bedrockToolLoopRound` already takes a `toolChoice`; whether Nova Micro honours it is probe P1. Without it, what a reply with no call does: end `unfinished`, or one re-render with a note. | Slice 1 | Open |
| MA-5 | **Several calls in one reply.** Micro often sends a change and an end in one reply. Either every call runs in `rank`'s order, each a state step, and the next prompt is rendered after all of them; or only the first runs. Mine: all, in `rank`'s order, as the loop does, with the note covering each. | Slice 1 | Open |
| MA-6 | **Caching across nodes.** Whether two nodes with **different tool sets** share a cached prefix. I believe Bedrock puts the tools before the messages in the cache prefix, so they may share nothing, however identical their first segment. Nova's order isn't checked: probe P2. If tools come first, nodes with one tool set share a cache and others don't; the design stands either way, at a cost. | Slice 1 | Open |
| MA-7 | **Where it lives.** Mine:<br>- **A runner** in `llm/`, `runPromptMachine`, beside `runToolLoop` and production-safe. It takes the nodes, a function choosing the node from the state, the handlers, `rank`, a cap on calls, and the round. It reuses the round type, so the Bedrock round and the test fakes serve both.<br>- **A graph node type,** a tool-loop node whose call is the machine. Its render hash covers the first call's render, every node's specs, its tools' version and the starting state, and its trace rides on the outcome as a loop's does.<br>- **The lasting split's machine in study code,** with the handlers unchanged.<br>The harness's keys, staleness and coverage don't change: the slot stays a `prompt` slot. | Slice 1 | Open |
| MA-8 | **The stall guard and the cap.** A call cap in place of `maxRounds`, at the loop's 6 or more, since each call does one step's work. Mine: also stop `unfinished` where a render repeats one already sent (hashed), since at temperature 0 it would get the same reply. | Slice 1 | Open |
| MA-9 | **A draft's form.** Each node's instruction is wording, so a draft words them. Mine: the lasting split's `<draft>.wording.json` gains a `studyMachine` field, one instruction per node, beside the tools' descriptions, which stay one per tool. The first draft (44) is draft 43's words split by node, changed no more than the split needs. | Slice 2 | Open |

## Recommended order

Pending work is `[ ]` and done work `[X]`; mark each nested line as it lands.

- [ ] **Slice 0: the probes.** Each is one invoke through the calibration lambda, recorded in this plan with its request and its answer:
  - [ ] **P1:** does Nova Micro honour `toolChoice` "any" (and "tool", naming one)? (MA-4)
  - [ ] **P2:** do two calls with the same first segment and **different tool sets** share a cache read? Against the same call with the same tool set. (MA-6)
  - [ ] **P3:** one call, one user turn, a tool call in the reply, and no tool result ever sent: accepted, and nothing owed? (the design's premise)
- [ ] **Slice 1: the rows.** MA-1 to MA-8 decided by the user, with the probes' answers.
- [ ] **Slice 2: the build** (one deploy), named when Slice 1 is decided:
  - [ ] the runner in `llm/`, and its tests with a fake round;
  - [ ] the graph node type and its tests;
  - [ ] the lasting split's machine: its nodes, the chooser, the note, the renders in segments;
  - [ ] a template beside `tryToPersistClassified`: the classifier, then the machine;
  - [ ] draft 44 (MA-9) and `44.notes.md`, the commands and look-fors written before the run;
  - [ ] docs: `llm/AGENT.md` and `llm/graph/AGENT.md` for the runner and the node type; graphHarness Studies for the template.

  **Review point R1:** the user reviews the rows' build and draft 44's words, then commits and deploys.
- [ ] **Slice 3: four of run 43's losses.** TP-4 (gated, never tried), TP-10 (empty `marksMet`, repeated), `TP-2.expanded` (c1 left open) and `TP-9.deferred` (consequences, `narrate` five times), with TP-8 as a control (the stub in one call). Read case by case against run 43: did the fresh calls break the loops, and did the stall guard fire? **Review point R2:** on to the 23, a change first, or stop.
- [ ] **Slice 4: the 23,** through the classifier, against run 43 (13), run 40f (15) and run 33 (16, the parent's base). **Review point R3:** whether it is kept as the parent's base.
- [ ] **Slice 5: hand back and close.** The finding to the parent's Slice 4h; lasting rules to `tryToPersist/AGENT.md`, `llm/AGENT.md` and calibration's Tool use; the plan's ID markers swept; the plan deleted, the drafts kept as the record.

## Progress

| Slice | Done |
| --- | --- |
| Opened | 2026-12-31: the user's design (nodes, each a prompt in text and cache points and a tool set; each call a fresh conversation from the state); rows MA-1 to MA-9 drafted, open |

## Verification

From `lambda/ephemera/`:
- `npm run test -- --watchAll=false llm/toolLoop.test.ts calibration/graphRun/tryToPersist </dev/null`, and the runner's and node type's tests once they exist;
- `npx tsc --noEmit </dev/null`;
- the whole suite before each review point, against the baseline in Getting Started 7.

Before a run: `npm run calibration -- graph-coverage tryToPersist lastingSplit --template <the machine's template> --terminals placed,route,durability --variants attempt=<draft> --combinations <cases> --dry-run`, under the calibration profile.
