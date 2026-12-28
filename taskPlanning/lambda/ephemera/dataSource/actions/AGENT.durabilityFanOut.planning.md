# Durability fan-out: a prototype of the classifier, measured before it is tuned

**Status (2026-12-28): reviewed; DF-1, DF-2 (i), DF-3 (the marker), DF-4 and DF-6 agreed by the user; DF-5 (the corpus) still open. Slice 0 next once DF-5 is settled.** A sub-plan of [`AGENT.lastingSplit.planning.md`](AGENT.lastingSplit.planning.md), its Slice 3 (the classifier's design). It builds the classifier in the shape LS-10 decided (one call per leaf step) and measures two things before any tuning: **(a)** whether its accuracy is worth tuning further, and **(b)** whether its latency and cost, with prompt caching, make the fan-out justifiable. Its findings go back to the parent's LS-5 (the description's wording), LS-7 (where the classification lives) and LS-10. An implementation plan under [`taskPlanning/AGENT.md`](../../../../AGENT.md).

## Getting Started

1. **The framework and the parent.** Skim [`taskPlanning/AGENT.md`](../../../../AGENT.md) once. In the parent, read LS-1 (each step on its own merits), LS-5 (what the classification is told: what the scene render encodes, judged by the kind of change, not the current scene), LS-7 and LS-10.
2. **Practice before any prompt wording:** [`llm/AGENT.practice.md`](../../../../../lambda/ephemera/llm/AGENT.practice.md) and [calibration `AGENT.practice.md`](../../../../../lambda/ephemera/calibration/AGENT.practice.md); calibration [`AGENT.md`](../../../../../lambda/ephemera/calibration/AGENT.md) §7, "One judgment per call, with loops and joins in code".
3. **The graph library:** [`llm/graph/AGENT.md`](../../../../../lambda/ephemera/llm/graph/AGENT.md) (the list node, `Listed`, the render hash); [`nodes.ts`](../../../../../lambda/ephemera/llm/graph/nodes.ts) (`ConverseCall`, `ConverseCost`, `renderedCall`, `list`); [`run.ts`](../../../../../lambda/ephemera/llm/graph/run.ts) (`bedrockConverse`, a list's run and `sumCost`).
4. **Caching on Bedrock, as the repo already does it:** [`invokeBedrockHypothesis.ts`](../../../../../lambda/ephemera/dataSource/coyoteGame/generators/pipelines/hypothesis/invokeBedrockHypothesis.ts) (`coyoteUserContent`: text, a `cachePoint`, text) and the cache-token readout in `runCoyoteEngineTestHarness.ts`.
5. **The study:** graphHarness [`AGENT.md`](../../../../../lambda/ephemera/calibration/graphHarness/AGENT.md) (Versions; the coverage report; `graph-grade --sample`); the try-to-persist study's [`template.ts`](../../../../../lambda/ephemera/calibration/graphRun/tryToPersist/template.ts) (`classify`, `ClassifyConfig`), [`corpusPlans.ts`](../../../../../lambda/ephemera/calibration/graphRun/tryToPersist/corpusPlans.ts) (`tryToPersistPlans`, `tryToPersistEffects`), [`classifyBinder.ts`](../../../../../lambda/ephemera/calibration/graphRun/tryToPersist/classifyBinder.ts). The user deploys; the agent never runs `sam deploy`.
6. **Testing:** [`lambda/ephemera/AGENT.testing.md`](../../../../../lambda/ephemera/AGENT.testing.md). From `lambda/ephemera/`: `npm run test -- --watchAll=false <paths> </dev/null` and `npx tsc --noEmit </dev/null`. **Baseline (2026-12-26, after the action plan classes plan):** 587 suites passed, 1 skipped; 7,230 tests passed, 42 skipped; 111 snapshots; tsc clean.

## Goal

A classifier that, given one leaf step, answers whether it leaves something the scene render keeps (`lasting`) or not (`passing`), run once per leaf in parallel, with a prompt laid out for caching (the user's shape, 2026-12-27):

1. the instructions and the examples;
2. a cache point;
3. the action plan's render, for context (perhaps not needed at all: a variant without it);
4. a cache point;
5. the one leaf being judged, restated (under about 20 input tokens);
6. the reply: the classification, two or three output tokens.

If it works, the bulk of the input is written to the cache once and read for every other leaf, so each further leaf costs a few new input tokens and a few output tokens. **The study measures that rather than assuming it**, and measures accuracy beside it, before any tuning.

## What the code does today (read from)

- **A prompt node's render is text, with no cache points.** A render is a string (user delivery) or `{ system, user }` (system delivery) (`renderedCall`, [`nodes.ts`](../../../../../lambda/ephemera/llm/graph/nodes.ts)); `bedrockConverse` ([`run.ts`](../../../../../lambda/ephemera/llm/graph/run.ts)) sends the user part as one text block and `system` as a string (`SendBedrockConverseParams.system`, [`sendBedrockConverse.ts`](../../../../../lambda/ephemera/llm/sendBedrockConverse.ts)). Converse's `messages` already take content blocks, so a `cachePoint` between text blocks is what the Coyote pipeline sends (`coyoteUserContent`).
- **A call's recorded cost has no cache tokens.** `ConverseCost` is `{ ms, latencyMs?, inputTokens?, outputTokens? }`; `bedrockConverse` copies `inputTokens` and `outputTokens` from the response's `usage`, which also carries cache read and write counts where Bedrock reports them (read by the Coyote harness as `cacheReadInputTokens`, `cacheWriteInputTokens`).
- **A list node runs its elements in parallel and sums their costs.** Its body runs once per element under `Promise.all`, and its cost is `sumCost` of theirs: wall time, latency and tokens each summed. A summed wall time over parallel calls is not the list's latency, so the list's own wall time isn't recorded anywhere.
- **Parallel calls defeat a cold cache.** With every leaf's call fired at once, each misses and writes. The one-time write the shape relies on needs one call first, then the rest.
- **A run's combinations run in parallel too,** within one lambda invocation (`runTemplate`, `Promise.all` over combinations); the harness's batches of `perCall` combinations run one after another. So a cache shared across combinations (segment 1, the same for every plan) races within a batch.
- **The corpus has 27 leaves, 11 with hand verdicts** (`tryToPersistPlans`, `tryToPersistEffects`, read 2026-12-27): 9 `lasting` and 2 `passing`, all but the break and the pours position moves; the other 16 leaves (TP-2, TP-6, TP-7, TP-9 to TP-19, `TP-8.deferred`, `TP-9.deferred`) have none, and are moves or pours. Too few, and too one-sided, to say much about accuracy on passing steps.
- **The classification needs no scene.** LS-5 judges by the kind of change, not the current scene, so a call is given the step (and, in one variant, its plan), never the scene; a leaf case needs no fixture.

**Supplied by the user (2026-12-27), from their own research:** on Nova Micro, a cache checkpoint caches only when the **total** prompt up to it is over 1,024 tokens; a later checkpoint has no minimum of its own for the tokens it adds. So checkpoint (2) needs segment (1) alone over 1,024 tokens (and is the one whose cache could serve every plan); checkpoint (4) then caches whatever the plan render's size. If segment (1) comes in under it, (2) caches nothing, and (4) caches only if (1) and (3) together exceed it. Each draft records segment (1)'s token count, so a cache miss can be told from a prefix too short to cache.

## Open decisions (implementation --- plan only)

Plan-only: decisions made in order to build the next slice. When one ships, its rule goes to the area's `AGENT.md` (`llm/graph/AGENT.md`, graphHarness `AGENT.md`, calibration `AGENT.md`) and the row is removed.

| ID | Decision | Blocks | Status |
| --- | --- | --- | --- |
| DF-1 | **How a render says where its cache points go, and whether they are hashed.** **Proposal (mine):** a render may give its user part as segments with cache points between them (as `coyoteUserContent` does), sent as text and `cachePoint` blocks; the render's text is the segments joined, so what the model reads is unchanged, and the placement is in the render hash, so a variant with cache points and one without never share entries (their costs are what is compared). The system part stays a string. Agreed (the user, 2026-12-28) | Slice 1 | Decided |
| DF-2 | **How a fan-out warms its cache: one element first, then the rest.** Both orders must be measurable, cold-parallel against warm-first. **Options seen (mine):** (i) a list node property in the template (`order: 'parallel' \| 'firstThenRest'`), one template per order; (ii) read from the body's configuration, so a variant chooses it, at the cost of the engine reading a body's configuration. Lean (i): an engine property stays the template's. **(i) agreed** (the user, 2026-12-28) | Slice 1 | Decided |
| DF-3 | **Measuring a cold start under the cache's lifetime.** A sample's later runs hit the cache the first wrote, so "cold" is measured once per lifetime. **Options seen (mine):** wait out the lifetime between cold trials; or a per-trial marker at the head of segment (1), so each trial writes afresh. Lean: the marker, in samples only (they record nothing), its few tokens noted. **The marker agreed** (the user, 2026-12-28) | Slice 3 | Decided |
| DF-4 | **The sweep as a comparison point only.** "Justifiable" needs the one-call shape on the same cases (the same instructions, every leaf in one call, a verdict per leaf): LS-10 stands as the design, and the sweep is measured beside it; if (b) comes out badly, LS-10 is revisited on that evidence. Agreed (the user, 2026-12-28) | Slice 2 | Decided |
| DF-5 | **The corpus: leaf cases, passing-rich, labelled by the user.** The 27 leaves are nearly all moves. **Proposal (mine):** new cases as small plans (a step and its sub-steps, play-by-play shaped, so the plan-context variant has a plan), their verdicts in the `effects` role as today; I draft steps across LS-5's kinds (where a thing is, how things are joined, what a thing is; and passing states: a tilt, a wave, a hot cup, a look, a lean), the user decides each verdict. The existing 16 unlabelled leaves are labelled the same way | Slice 0 | Proposed |
| DF-6 | **What the fan-in does in the prototype.** **Proposal (mine):** it collects one verdict per path and the study grades each against its hand verdict; writing the verdicts onto `PersistPlan` through a binder that reads replies, and placing the classifier in a pipeline (LS-7), are the parent's Slice 3 design after this study, not built here. Agreed (the user, 2026-12-28) | Slice 2 | Decided |

## Recommended order

- [ ] **Slice 0: the corpus** (DF-5). Leaf cases drafted across LS-5's kinds, lasting and passing about evenly; the 16 unlabelled leaves listed beside them. **Review point:** the user decides each verdict (the classification is the user's call, as the hand verdicts were); recorded as corpus content (`effects`), each new case's plan in `tryToPersistPlans` or a corpus file of its own (settled with the cases).
- [ ] **Slice 1: the harness can measure the shape** (DF-1, DF-2). In the graph library, each with its tests:
  1. a render's user part as segments with cache points (DF-1), sent as content blocks; renders without them unchanged byte for byte;
  2. `ConverseCost` gains `cacheReadInputTokens` and `cacheWriteInputTokens` from the response's `usage`, summed by `sumCost`;
  3. a list node's cost gains its own wall time beside the sum (`wallMs`, from the list's start to its last element's end);
  4. the warm-first order (DF-2).

  **Review point:** you review, commit and deploy; **dry run:** nothing moves (no existing render gains cache points; cost fields are not hashed).
- [ ] **Slice 2: the classifier and its template.** A template of its own on the try-to-persist study (`classifyDurability`, its name for review): the plan root; a code node listing the plan's leaves, keyed by path; the list node over them, its body the classifier prompt node; a fan-in code node giving the verdicts by path; a rubric grading each verdict against `effects`. Beside it, the sweep (DF-4): one prompt node judging every leaf, its reply a verdict per path, through the same fan-in's grading. **Draft 1's wording** in `oracleLoopDrafts/durability/` (its folder, for review): segment (1) is LS-5's description of what the render encodes (where things are, how they are joined, what each thing is; the render keeps what a thing *is*, not its passing states), the one question ("will the scene render change because of this step?"), and examples, enough to put segment (1) over 1,024 tokens (counted and recorded); the reply one word of a closed pair. Two variants: with the plan's render (segment 3) and without it. **Review point:** you review the wording, commit and deploy.
- [ ] **Slice 3: the runs.** **(a) Accuracy:** each variant over the corpus, repeated (`graph-grade --sample`), right per leaf and per kind, passing and lasting apart (a passing step wrongly called lasting is caught downstream; a lasting one called passing is dropped silently, so the second count matters most). **(b) Latency and cost,** per plan: the classification's wall time (`wallMs`), and input tokens uncached, written and read, and output tokens, for cold-parallel, warm-first (DF-2) and the sweep; cold and warm starts apart (DF-3); and per leaf, the marginal cost of one more. Prices from AWS's published Nova Micro rates at the time of reading, cited there, not assumed here. Read by mechanism into notes and a ledger row. **Review point:** the user reads (a) and (b) and decides: tune the fan-out, rework it, or revisit LS-10.
- [ ] **Slice 4: hand back and close.** Findings to the parent (LS-5's wording, LS-7, LS-10) and to calibration `AGENT.md`; the harness's new rules (cache points, cache tokens, a list's wall time, the warm-first order) into `llm/graph/AGENT.md` and graphHarness `AGENT.md`; links swept; this plan deleted, the drafts folder kept as the record.

## Progress

| Slice | Done |
| --- | --- |
| (drafted) | 2026-12-27: drafted at the user's ask, from their prompt shape and their checkpoint fact (Nova Micro: a checkpoint's total over 1,024 tokens, no minimum for a later one's own tokens); the code read for what the harness can measure today (no cache points, no cache tokens, a list's costs summed, its elements and a batch's combinations run in parallel) and for the corpus (27 leaves, 11 labelled, 2 passing) |
| (reviewed) | 2026-12-28: the user agreed DF-1, DF-2 (i, a list node property), DF-3 (a per-trial marker, samples only), DF-4 (the sweep a comparison point, LS-10 standing) and DF-6 (the fan-in grades only); DF-5 not yet answered |

## Verification

- Tests and tsc as Getting Started 6, against its baseline.
- Slice 1: renders without cache points byte-identical (their render hashes unchanged on every study, by the deployed `graph-coverage --dry-run`); a scripted call with cache points sends text and `cachePoint` blocks in order; cache tokens and a list's wall time recorded.
- Slice 3: every figure read from the run's own record (calibration `AGENT.practice.md`, "A run's facts come from its record").
