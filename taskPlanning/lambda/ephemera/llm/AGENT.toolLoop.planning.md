# Tool loop: Converse tool use for Micro, and a graph node over it

**Status (2026-12-17): Slices 0 and 1 done** (Slice 1 built and green, awaiting the user's review). Next: Slice 2, the Micro probe, starting with the toy world and the cases for review.

A sub-plan of [oracleLoop](../dataSource/actions/AGENT.oracleLoop.planning.md)'s booked **steel thread to the app**, its stage 1 (the user, 2026-12-16). It folds in oracleLoop's Slice 6 tool-call check. An implementation plan under [`taskPlanning/AGENT.md`](../../../AGENT.md).

## Goal

A model call that can be given tools: Micro asks for a tool, our code runs it and answers, and the loop goes on until Micro ends its turn. Two layers (the user's):

- **1a, a tool-loop utility in [`llm/`](../../../../lambda/ephemera/llm/AGENT.md)**, beside [`invokeBedrockConverseText`](../../../../lambda/ephemera/llm/invokeBedrockConverseText.ts), production-safe (no calibration imports). It is tested on Micro with a stub tool, which checks the protocol (well-formed calls, results read, a stop) and not the steel thread's command language (stage 2). **The probe's result gates 1b.**
- **1b, a graph node that uses it**, in [`llm/graph/`](../../../../lambda/ephemera/llm/graph/AGENT.md), so the harness can tune it (stage 3) and production can run it (stage 4) on the one executor.

**Not in this plan:** the steel thread's move tools and narration (stage 2), the calibration suite and how its end state is graded (stage 3), anything in the command pipeline (stage 4).

## Getting Started

1. Skim [`taskPlanning/AGENT.md`](../../../AGENT.md) once (durability, Open decisions, checkboxes).
2. Read the root [`AGENT.practice.md`](../../../../AGENT.practice.md) and [`llm/AGENT.practice.md`](../../../../lambda/ephemera/llm/AGENT.practice.md).
3. **The transport:** [`llm/AGENT.md`](../../../../lambda/ephemera/llm/AGENT.md) and [`invokeBedrockConverseText.ts`](../../../../lambda/ephemera/llm/invokeBedrockConverseText.ts). It already sends `ConverseCommand`, but makes one round and keeps only text and reasoning blocks: a `toolUse` block would be dropped. Nothing in the repo sends `toolConfig` yet (searched 2026-12-16 for `toolConfig` and `toolUse` over `lambda/ephemera`).
4. **The graph library:** [`llm/graph/AGENT.md`](../../../../lambda/ephemera/llm/graph/AGENT.md), especially "Node types", "`runTemplate`: the executor" (candidates, the render check, the dry run, the call cap) and the cost rule. In [`run.ts`](../../../../lambda/ephemera/llm/graph/run.ts): `bedrockConverse`, the `capped(...)` wrapper that enforces `maxCalls`. In [`nodes.ts`](../../../../lambda/ephemera/llm/graph/nodes.ts): the single-call `Converse` type, `ConverseCost`, `callPrompt`, `promptOutputMatches`.
5. **Calibration:** [calibration `AGENT.md`](../../../../lambda/ephemera/calibration/AGENT.md), sections Access (a new event type gets its own run on the calibration function before it is relied on), Running a probe, Commands, Graph run, and Writing prompts for Nova Micro (repeats: at least 3 when comparing).
6. **Testing:** [`lambda/ephemera/AGENT.testing.md`](../../../../lambda/ephemera/AGENT.testing.md) is the command authority. From `lambda/ephemera/`, Jest through `npm run test` (not `npm test`). Baseline before edits: `npm run test -- --watchAll=false llm calibration/routeCalibrationEvent </dev/null`.
7. **Bedrock's tool-use shapes** (Converse API): a request's `toolConfig: { tools: [{ toolSpec: { name, description, inputSchema: { json } } }], toolChoice? }`; a reply with `stopReason: 'tool_use'` holds `toolUse: { toolUseId, name, input }` blocks; the next message is a `user` turn of `toolResult: { toolUseId, content: [{ text } | { json }], status? }` blocks, one per `toolUse`. Nova's own guidance, read 2026-12-17: [Nova's tool-use guidance](#novas-tool-use-guidance-read-2026-12-17) below.

## Nova's tool-use guidance (read 2026-12-17)

From the [Nova 1 user guide](https://docs.aws.amazon.com/nova/latest/userguide/tool-use.html) and its sub-pages. **It does not say which Nova models support tool use**; the user reports Micro claims it, and Slice 2 tests it.

- **Greedy decoding:** temperature 0 in `inferenceConfig`, and `topK: 1` in `additionalModelRequestFields: { inferenceConfig: { topK: 1 } }` (troubleshooting page). A `maxTokens` too small for the tool call raises an error.
- **`toolChoice`:** `auto` (the default; the model may call several tools), `any` and `tool`. Under `any` or `tool` its chain of thought is off. The pages disagree on whether `any` calls exactly one tool or at least one.
- **Several calls in one turn are possible,** with `<thinking>` text blocks among them; the caller handles every `toolUse` block.
- **Results** go back in a `user` message with the same `toolConfig`: `toolResult` with the matching `toolUseId`, content a single `json` or text, and `status: "error"` with the message for a failure, which lets the model retry its call. Ordering and one result per `toolUse` aren't stated; we send one per `toolUse`, in order.
- **Schema:** only a subset of JSON Schema; the top level must be `type: "object"`, with only `type`, `properties` and `required` there (`$schema`, `description`, `title`, `additionalProperties` are the usual offenders).
- **Descriptions** say exactly what the tool does and returns, with its boundary conditions. **The system prompt must not say how to format a tool call.** Don't tell it to skip `<thinking>` (a call may then silently not happen); drop the text in code if unused.
- **Failures:** `ModelErrorException` ("invalid sequence as part of ToolUse": greedy decoding and a larger `maxTokens` are the fixes); hallucinated tool calls (validate names and inputs); tools ignored (check the schema subset). Only `tool_use` is documented as a stop reason.
- These pages cover Nova 1 (Micro, Lite, Pro); Nova 2 Lite has its own guide.

## Recommended order

Pending work is `[ ]`, done is `[X]`; mark each nested line `[X]` as it lands, with a one-line result.

0. [X] **Slice 0: Reading and baseline.** (2026-12-17)
   - [X] Getting Started 1-6 read (llm docs and practice, the graph library doc, `run.ts`'s `bedrockConverse` and `capped`, `nodes.ts`'s `Converse` and `callPrompt`, calibration's Access, Running a probe, Commands, Graph run and Writing prompts for Nova Micro).
   - [X] Baseline green: `npm run test -- --watchAll=false llm calibration/routeCalibrationEvent </dev/null`, 12 suites, 116 tests.
   - [X] Nova's tool-use guidance read (step 7): [below](#novas-tool-use-guidance-read-2026-12-17), with what it changes in Slices 1 and 2.
1. [X] **Slice 1: The tool-loop utility (1a).** (2026-12-17) `llm/sendBedrockConverse.ts`, `llm/toolLoop.ts`, `llm/bedrockToolLoopRound.ts`; tests 14 suites, 135 tests (`llm` and `calibration/routeCalibrationEvent`).
   - [X] Built as [`sendBedrockConverse`](../../../../lambda/ephemera/llm/sendBedrockConverse.ts), the raw response or the error; [`invokeBedrockConverseText`](../../../../lambda/ephemera/llm/invokeBedrockConverseText.ts) reads text from it, its params the core's without `toolConfig` and `topK`, its tests untouched and green.
   - **One shared Converse core.** Factor the request building, timeout, abort and error mapping out of `invokeBedrockConverseText` into a core that returns the raw response; `invokeBedrockConverseText` becomes a wrapper over it, behaviour unchanged (its tests pass untouched). The core takes optional `toolConfig` and an optional `topK`, sent as `additionalModelRequestFields: { inferenceConfig: { topK } }` and merged with the extended-thinking fields where both are set (Nova's greedy decoding, below).
   - [X] Built as [`runToolLoop`](../../../../lambda/ephemera/llm/toolLoop.ts) over a `ToolLoopRound` (`{ messages, tools } => reply | { error }`), with [`bedrockToolLoopRound`](../../../../lambda/ephemera/llm/bedrockToolLoopRound.ts) the Bedrock round (tools sent as `toolConfig`, `toolChoice` only where set). Choices of mine, for review: at the round cap the last round's calls are still answered, so the trace and the handlers' state include them; handlers run one at a time, in the reply's order; a `tool_use` reply with no calls, or a call without a `toolUseId`, fails the loop before any of that reply's handlers run; `malformed_tool_use` (in the SDK's stop reasons, not Nova's docs) is an `otherStop`.
   - **The loop over an injected round** (TL-2, decided: every round goes through the run's one shared call budget). A round is one Converse call: messages in, the reply's content blocks, stop reason, usage and latency out. The loop: send; on `tool_use`, run each `toolUse` through its handler, append the assistant turn and one `user` turn of `toolResult`s in the same order, and send again; stop on `end_turn` (or any stop reason but `tool_use`, such as `max_tokens`, named in the result), on the round cap, or on a failed round (a `ModelErrorException`, Nova's "invalid sequence as part of ToolUse", is a failed round, kept in the trace and counted by the probe). Bedrock's round is the default; tests inject a fake.
   - [X] Built: `toolSpecProblems` refuses a schema outside the subset, and the loop also refuses repeated tool names and a round cap under 1; a handler's throw is answered as an error.
   - **Tools and handlers.** A tool is its spec (name, description, JSON schema; a spec whose schema's top level is not `type: "object"` or holds keys beyond `type`, `properties` and `required` is refused before any call, since Nova reads only that subset) and a handler `(input) => { text } | { json } | { error }`; an error goes back as `status: 'error'`, never thrown out of the loop. An unknown tool name, or input that fails a cheap check of the schema's required fields, is answered as an error result without calling a handler, so the model can recover (TL-3; Nova's docs: the model may hallucinate a tool call, and the caller validates names and inputs).
   - [X] Built as `ToolLoopResult`: `text` and `reasoning` are the last answered round's; `stop` is `endTurn`, `otherStop`, `roundCap`, `failed` or `refused`; the cost is `ToolLoopCost`, the same fields as the graph's `ConverseCost` but declared in `llm/` (which must not import `llm/graph/`), its `ms` the loop's whole wall time, handlers included.
   - **What it returns.** The final assistant text (and reasoning, if any), unedited: Nova writes a `<thinking>` text block before its tool calls, kept as the round's text, and reading it or dropping it is a downstream code node's job; how it stopped (`endTurn`, `roundCap`, `failed` with the message, or another stop reason named); and the **trace**: per round, the tool requests (`toolUseId`, name, input), the results sent back (with status), the round's text, its usage and latency, and the wall time. Summed cost as `ConverseCost` (input and output tokens, latency, ms), so the graph can report it as it does for one call.
   - [X] Tests: [`toolLoop.test.ts`](../../../../lambda/ephemera/llm/toolLoop.test.ts) (each case below, plus a JSON answer, a throwing handler, a non-object input, reasoning kept apart, the refusals) and [`bedrockToolLoopRound.test.ts`](../../../../lambda/ephemera/llm/bedrockToolLoopRound.test.ts) (the request's `toolConfig`, `toolChoice`, top-k merged with extended thinking, a `ModelErrorException` as an error).
   - **Tests** (fake rounds, no Bedrock): no tool call (one round, ends); one call then end; two calls in one turn (results in order, one `user` turn); a handler error answered with `status: 'error'` and the loop continuing; an unknown tool; the round cap; a round failing mid-loop (the trace up to it kept); the messages the round sees on each call, exactly.
2. [ ] **Slice 2: The Micro probe, and the gate.**
   - [ ] **The toy world** (mine): a few things in a few places, named in bracket handles as the scene render names them (`[cup1]`, `[shelf1]`), shown as a short text listing. One tool, `move(thing, to)`, whose handler checks both handles, moves the thing and returns the new listing, or an error ("[cup9] is not here"). A pure, tested module, in `calibration/toolLoopProbe/`.
   - [ ] **Cases** (mine, to review): one move; two moves where order matters (something on the thing to move); a goal already met (should end with no call); a goal whose first obvious move is refused (should read the error and recover); a goal that names a thing not in the world (should say so, not invent a handle).
   - [ ] **The event `ToolLoopProbe`**: a case (or the set), a model (default `NovaMicro`), repeats, the round cap, temperature (default 0) and `topK` (default 1), per Nova's greedy-decoding advice, not the library's 0.1 convention; `toolChoice` left to Nova's default, `auto`, since `any` and `tool` turn its chain of thought off (an arm only if `auto` fails); the system prompt says nothing about how to format a tool call (Nova's docs: such instructions conflict with its own); returns each run's final text, stop, trace and cost. Added to `CALIBRATION_EVENT_TYPES` and the router's test; read-only like every probe (Bedrock only). Run with `npm run calibration -- invoke-probe`.
   - [ ] **The rubric, written and reviewed with the user before the batch** (calibration practice): per run, every call well-formed (a known tool, both fields, handles from the listing), the goal state reached, a stop on its own before the cap, the error case recovered, the absent-thing case declined, and the rounds used. The bar for "the protocol holds" is the user's call at review (TL-4).
   - [ ] **Deploy and access run:** the user deploys; `ToolLoopProbe` runs once on the calibration function with no `AccessDenied` (calibration Access).
   - [ ] **The batch:** every case, 3 repeats, on Micro; Nova 2 Lite beside it where Micro fails, to separate prompt from model (as oracleLoop's Slice 2.5 did). Results in `oracleLoopDrafts/toolLoop/` notes (TL-5).
   - [ ] **The gate (the user's):** the protocol holds, so 1b as planned; or it doesn't, so this plan stops after Slice 1 and the steel thread's fallback is a loop in code (a fresh call per round, moves written as lines we read, the render fed back), recorded on oracleLoop's stage 1 before anything else is built.
3. [ ] **Slice 3: The graph node (1b).** Only after the gate.
   - [ ] **The design rows first:** TL-1 and TL-2 decided (2026-12-17), TL-6's direction decided and its carrier still open; the node's types written into this plan before code.
   - [ ] **`toolLoopNode`**: a prompt node's render and configuration (model, temperature, maxTokens, the round cap), plus its tools, whose handlers are built from the node's inputs, so what a handler reads is on a port and in the slot's shape. Its output: the final reply raw, never edited, and the end state the handlers built; the trace lives only during the run (TL-6); no reader inside it (reading stays a code node, the library's rule).
   - [ ] **The executor:** a tool-loop counterpart of `Converse` on `RunOptions` (Bedrock's round by default, a fake in tests); each round counted against `maxCalls`, so a runaway loop refuses its slot at the same limit as any call; cost summed over rounds into the slot's `cost`; reuse and dry run per TL-1.
   - [ ] **Tests** (fake rounds): the node in a small template with a reader downstream; reuse on a matching render, a call on a changed one; the dry run's `stale`; the cap mid-loop; a handler's error in the trace and the loop going on; the trace readable downstream and in the response, absent from the recorded output (TL-6).
   - [ ] **On the harness:** a `toolLoopSmoke` template in [`graphRun/templates.ts`](../../../../lambda/ephemera/calibration/graphRun/templates.ts) over the toy world, one study run on Micro after the user's deploy, matching the probe's results in kind; its records checked to hold no trace (TL-6).
4. [ ] **Slice 4: Docs and hand-back.**
   - [ ] [`llm/AGENT.md`](../../../../lambda/ephemera/llm/AGENT.md) (the utility), [`llm/graph/AGENT.md`](../../../../lambda/ephemera/llm/graph/AGENT.md) (the node, its reuse and its cap), calibration `AGENT.md` (`ToolLoopProbe`, and the Micro tool-use findings under Writing prompts for Nova Micro).
   - [ ] oracleLoop: stage 1's checkboxes, Slice 6's tool-call check marked done with its result, and the findings stage 2 needs (how Micro used tools, what broke).
   - [ ] Graduation sweep and delete this plan ([When the task finishes](../../../AGENT.md#when-the-task-finishes)).

## Open decisions (implementation --- plan only)

Plan-only: decisions we are making in order to implement the next slice(s).
Do not copy into package `AGENT.concepts.md`. When a decision ships, record it
in `AGENT.contract.md` / `AGENT.implementation.md` and remove the row here.

| ID | Decision | Blocks slice | Status |
| --- | --- | --- | --- |
| TL-1 | **What makes a recorded tool loop reusable.** The render check compares one reply's render hash; a loop's later rounds depend on the handlers' answers. The hash covers the render, the instructions and the tool specs; the handlers are code, so their code version goes into the node's configuration hash, and whatever they read comes in on ports (already in the shape). On a match the recorded output (final reply and end state) is reused, with no call and no trace, as a reused prompt has no render of its own (TL-6); a dry run without a fresh candidate is `stale`, as for a prompt. | 3 | Decided (the user, 2026-12-17, agreeing with my proposal) |
| TL-2 | **The loop's rounds draw on the run's one shared call budget, and the graph executor handles the back-and-forth.** `capped` ([`run.ts`](../../../../lambda/ephemera/llm/graph/run.ts)) is one counter for the whole run, and combinations and list elements run in parallel, so a loop handed a snapshot of "calls remaining" could overspend; the loop takes the per-round call instead, which the executor wraps in `capped` and tests fake. A loop given a budget and reporting its calls was weighed and set aside: to be safe in parallel it needs the shared counter itself, which is what the capped call already is (the user, 2026-12-17). | 1 | Decided (the user, 2026-12-17) |
| TL-3 | **How much input checking the loop does.** Name known, required fields present, nothing more; deeper checks are the handler's. Every failure, the loop's or a handler's, goes back as a `toolResult` with `status: "error"` and the reason, never a throw, so a hallucinated tool call (which Nova's docs say happens) gets a graceful answer the model can recover from. Stray fields can't be refused by the schema (no top-level `additionalProperties` in Nova's subset), so they are the handler's to ignore or refuse. | 1 | Decided (the user, 2026-12-17) |
| TL-4 | **The probe's bar for "the protocol holds".** Set with the rubric, before the batch. | 2 (gate) | Open (the user's) |
| TL-5 | **Where the probe's notes live.** Mine: `oracleLoopDrafts/toolLoop/`, beside the other drafts, since the findings feed oracleLoop's stage 2. | 2 | Open (mine, to confirm) |
| TL-6 | **What of the trace is recorded.** The user (2026-12-17): each round counts against `maxCalls` (TL-2); its results are visible for immediate analysis and diagnosis; they are not persisted in the working state. So the trace lives only during the run, as a prompt's render does: downstream nodes read it, and the run's response carries it; the arm's records hold the node's output without it. The recorded output is the final reply and the end state the handlers built (for the steel thread, the final moves), which stage 3 grades. A past failure's trace is not kept, so diagnosing it means rerunning (which may not reproduce it); a `--scratch`-style file, read then deleted, is the precedent if a real case needs one. To settle: how the trace reaches the response (beside `outcomes`, or on the slot as a dry run's `renders` are). | 3 | Direction decided (the user, 2026-12-17); the carrier open |
| TL-7 | **Is stage 1 booked under oracleLoop's "executor's second generation"?** This node is a first concrete "node that chooses". Changes where the plan is filed and cited, not what is built. | none | Open (the user's) |

## Verification

From `lambda/ephemera/`:

- Slice 1: `npm run test -- --watchAll=false llm </dev/null` (the existing `invokeBedrockConverseText.test.ts` unchanged and green, the loop's new tests green).
- Slice 2: `npm run test -- --watchAll=false calibration/toolLoopProbe calibration/routeCalibrationEvent </dev/null`; after the user's deploy, the access run and the batch through `npm run calibration -- invoke-probe` under the calibration profile.
- Slice 3: `npm run test -- --watchAll=false llm/graph calibration/graphRun </dev/null`; after deploy, the smoke study's run through `npm run calibration -- graph-run`.
- After a shared type becomes required anywhere: `npm run test -- --clearCache` once before trusting a green suite (AGENT.testing.md).

## Progress

| Slice | State |
| --- | --- |
| 0: Reading and baseline | Done 2026-12-17: baseline 12 suites, 116 tests; Nova's guidance read and folded in |
| 1: Tool-loop utility | Done 2026-12-17, awaiting review: core, loop, Bedrock round; 14 suites, 135 tests |
| 2: Micro probe and gate | Not started |
| 3: Graph node | Not started; waits on the gate |
| 4: Docs and hand-back | Not started |
