# Durability fan-out: a prototype of the classifier, measured before it is tuned

**Status (2026-12-28): reviewed; DF-1 to DF-6 agreed by the user (DF-2 (i), DF-3 the marker). Slice 0 done (the corpus, `durabilityCorpus.ts`; its cases and rulings in [`oracleLoopDrafts/durability/corpus.md`](oracleLoopDrafts/durability/corpus.md)); the durability values renamed `durable` and `transient` (the user). Slice 1, the harness, done (committed and deployed; the dry run moved nothing of its own). Slice 2, the classifier and its templates, done (2026-12-29). Slice 3's runs done (2026-12-29); the classifier moved in-region and warm-first retired (the user); the rest of Slice 3's review point, tune, rework or revisit LS-10, open.** A sub-plan of [`AGENT.lastingSplit.planning.md`](AGENT.lastingSplit.planning.md), its Slice 3 (the classifier's design). It builds the classifier in the shape LS-10 decided (one call per leaf step) and measures two things before any tuning: **(a)** whether its accuracy is worth tuning further, and **(b)** whether its latency and cost, with prompt caching, make the fan-out justifiable. Its findings go back to the parent's LS-5 (the description's wording), LS-7 (where the classification lives) and LS-10. An implementation plan under [`taskPlanning/AGENT.md`](../../../../AGENT.md).

## Getting Started

1. **The framework and the parent.** Skim [`taskPlanning/AGENT.md`](../../../../AGENT.md) once. In the parent, read LS-1 (each step on its own merits), LS-5 (what the classification is told: what the scene render encodes, judged by the kind of change, not the current scene), LS-7 and LS-10.
2. **Practice before any prompt wording:** [`llm/AGENT.practice.md`](../../../../../lambda/ephemera/llm/AGENT.practice.md) and [calibration `AGENT.practice.md`](../../../../../lambda/ephemera/calibration/AGENT.practice.md); calibration [`AGENT.md`](../../../../../lambda/ephemera/calibration/AGENT.md) §7, "One judgment per call, with loops and joins in code".
3. **The graph library:** [`llm/graph/AGENT.md`](../../../../../lambda/ephemera/llm/graph/AGENT.md) (the list node, `Listed`, the render hash); [`nodes.ts`](../../../../../lambda/ephemera/llm/graph/nodes.ts) (`ConverseCall`, `ConverseCost`, `renderedCall`, `list`); [`run.ts`](../../../../../lambda/ephemera/llm/graph/run.ts) (`bedrockConverse`, a list's run and `sumCost`).
4. **Caching on Bedrock, as the repo already does it:** [`invokeBedrockHypothesis.ts`](../../../../../lambda/ephemera/dataSource/coyoteGame/generators/pipelines/hypothesis/invokeBedrockHypothesis.ts) (`coyoteUserContent`: text, a `cachePoint`, text) and the cache-token readout in `runCoyoteEngineTestHarness.ts`.
5. **The study:** graphHarness [`AGENT.md`](../../../../../lambda/ephemera/calibration/graphHarness/AGENT.md) (Versions; the coverage report; `graph-grade --sample`); the try-to-persist study's [`template.ts`](../../../../../lambda/ephemera/calibration/graphRun/tryToPersist/template.ts) (`classify`, `ClassifyConfig`), [`corpusPlans.ts`](../../../../../lambda/ephemera/calibration/graphRun/tryToPersist/corpusPlans.ts) (`tryToPersistPlans`, `tryToPersistEffects`), [`classifyBinder.ts`](../../../../../lambda/ephemera/calibration/graphRun/tryToPersist/classifyBinder.ts). The user deploys; the agent never runs `sam deploy`.
6. **Testing:** [`lambda/ephemera/AGENT.testing.md`](../../../../../lambda/ephemera/AGENT.testing.md). From `lambda/ephemera/`: `npm run test -- --watchAll=false <paths> </dev/null` and `npx tsc --noEmit </dev/null`. **Baseline (2026-12-26, after the action plan classes plan):** 587 suites passed, 1 skipped; 7,230 tests passed, 42 skipped; 111 snapshots; tsc clean.

## Goal

A classifier that, given one leaf step, answers whether it leaves something the scene render keeps (`durable`) or not (`transient`; the values renamed from `lasting` and `passing` by the user, 2026-12-28), run once per leaf in parallel, with a prompt laid out for caching (the user's shape, 2026-12-27):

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
- **The corpus has 27 leaves, 11 with hand verdicts** (`tryToPersistPlans`, `tryToPersistEffects`, read 2026-12-27): 9 `lasting` and 2 `passing` (now `durable` and `transient`), all but the break and the pours position moves; the other 16 leaves (TP-2, TP-6, TP-7, TP-9 to TP-19, `TP-8.deferred`, `TP-9.deferred`) have none, and are moves or pours. Too few, and too one-sided, to say much about accuracy on passing steps.
- **The classification needs no scene.** LS-5 judges by the kind of change, not the current scene, so a call is given the step (and, in one variant, its plan), never the scene; a leaf case needs no fixture.

**Supplied by the user (2026-12-27), from their own research:** on Nova Micro, a cache checkpoint caches only when the **total** prompt up to it is over 1,024 tokens; a later checkpoint has no minimum of its own for the tokens it adds. So checkpoint (2) needs segment (1) alone over 1,024 tokens (and is the one whose cache could serve every plan); checkpoint (4) then caches whatever the plan render's size. If segment (1) comes in under it, (2) caches nothing, and (4) caches only if (1) and (3) together exceed it. Each draft records segment (1)'s token count, so a cache miss can be told from a prefix too short to cache.

## Open decisions (implementation --- plan only)

Plan-only: decisions made in order to build the next slice. When one ships, its rule goes to the area's `AGENT.md` (`llm/graph/AGENT.md`, graphHarness `AGENT.md`, calibration `AGENT.md`) and the row is removed.

| ID | Decision | Blocks | Status |
| --- | --- | --- | --- |
| DF-1 | **How a render says where its cache points go, and whether they are hashed.** **Proposal (mine):** a render may give its user part as segments with cache points between them (as `coyoteUserContent` does), sent as text and `cachePoint` blocks; the render's text is the segments joined, so what the model reads is unchanged, and the placement is in the render hash, so a variant with cache points and one without never share entries (their costs are what is compared). The system part stays a string. Agreed (the user, 2026-12-28) | Slice 1 | Decided |
| DF-2 | **How a fan-out warms its cache: one element first, then the rest.** Both orders must be measurable, cold-parallel against warm-first. **Options seen (mine):** (i) a list node property in the template (`order: 'parallel' \| 'firstThenRest'`), one template per order; (ii) read from the body's configuration, so a variant chooses it, at the cost of the engine reading a body's configuration. Lean (i): an engine property stays the template's. **(i) agreed** (the user, 2026-12-28). **Measured and retired** (Slice 3; the user, 2026-12-29): through the cross-region profile warm-first wrote as many cache tokens as parallel (1,755 against 1,753 a plan) and cost a serial round trip (757 against 502 ms on the multi-leaf plans); in-region, parallel already wrote once a plan (39 writes, 31 reads). The template and the library's `order: 'firstThenRest'` are removed; the measurements stay as the record | Slice 1 | Decided |
| DF-3 | **Measuring a cold start under the cache's lifetime.** A sample's later runs hit the cache the first wrote, so "cold" is measured once per lifetime. **Options seen (mine):** wait out the lifetime between cold trials; or a per-trial marker at the head of segment (1), so each trial writes afresh. Lean: the marker, in samples only (they record nothing), its few tokens noted. **The marker agreed** (the user, 2026-12-28) | Slice 3 | Decided |
| DF-4 | **The sweep as a comparison point only.** "Justifiable" needs the one-call shape on the same cases (the same instructions, every leaf in one call, a verdict per leaf): LS-10 stands as the design, and the sweep is measured beside it; if (b) comes out badly, LS-10 is revisited on that evidence. Agreed (the user, 2026-12-28) | Slice 2 | Decided |
| DF-5 | **The corpus: leaf cases, passing-rich, labelled by the user.** The 27 leaves are nearly all moves. **Proposal (mine):** new cases as small plans (a step and its sub-steps, play-by-play shaped, so the plan-context variant has a plan), their verdicts in the `effects` role as today; I draft steps across LS-5's kinds (where a thing is, how things are joined, what a thing is; and passing states: a tilt, a wave, a hot cup, a look, a lean), the user decides each verdict. The existing 16 unlabelled leaves are labelled the same way. Agreed (the user, 2026-12-28). **Amended at Slice 2** (mine, agreed by the user, 2026-12-29): the verdicts are the durability study's expectations, one per leaf, not an `effects` role, since no node reads them | Slice 0 | Decided |
| DF-6 | **What the fan-in does in the prototype.** **Proposal (mine):** it collects one verdict per path and the study grades each against its hand verdict; writing the verdicts onto `PersistPlan` through a binder that reads replies, and placing the classifier in a pipeline (LS-7), are the parent's Slice 3 design after this study, not built here. Agreed (the user, 2026-12-28) | Slice 2 | Decided |

## Recommended order

- [X] **Slice 0: the corpus** (DF-5). Leaf cases drafted across LS-5's kinds, lasting and passing about evenly; the 16 unlabelled leaves listed beside them. **Review point:** the user decides each verdict (the classification is the user's call, as the hand verdicts were); recorded as corpus content (`effects`), each new case's plan in `tryToPersistPlans` or a corpus file of its own (settled with the cases). *Done (2026-12-28): the user's verdicts on every row, the hard ones ruled (on LS-5's row in the parent); in [`durabilityCorpus.ts`](../../../../../lambda/ephemera/calibration/graphRun/tryToPersist/durabilityCorpus.ts), apart from `tryToPersistEffects` so the lasting split's runs don't grow: 16 new cases (43 leaves), the 16 unclassified try-to-persist plans and the lasting split's 11 verdicts by reference, 70 leaves, 50 durable and 20 transient, pinned by `durabilityCorpus.test.ts`. Nothing reads it until Slice 2.*
- [X] **Slice 1: the harness can measure the shape** (DF-1, DF-2). In the graph library, each with its tests:
  1. a render's user part as segments with cache points (DF-1), sent as content blocks; renders without them unchanged byte for byte. A third render form, `{ segments }`, user delivery; its text the segments joined **with no separator** (mine, for review: each segment carries its own blank lines, so the recorded render is the blocks' text exactly); a draft's instructions at the head of the first segment; hashed with its segments only where they are present; a tool loop refuses it;
  2. `ConverseCost` gains `cacheReadInputTokens` and `cacheWriteInputTokens` from the response's `usage`, summed by `sumCost`;
  3. a list node's cost gains its own wall time beside the sum (`wallMs`, from the list's start to its last element's end), set only where an element made a call;
  4. the warm-first order (DF-2 (i)): `order: 'firstThenRest'` on the list node, **the first element present** running alone (mine, for review: not "the first that will call", which needs each element's freshness first; in the cold trials every element calls), then the rest in parallel. Noted for Slice 3: combinations in one batch still run in parallel, so their warm-up calls race on segment (1).

  **Review point:** you review, commit and deploy; **dry run:** nothing moves (no existing render gains cache points; cost fields are not hashed). *Done (2026-12-28): in `llm/graph` (`nodes.ts`, `run.ts`), tested in `cachedCalls.test.ts` (13); documented in `llm/graph/AGENT.md`. The deployed dry run (35 requests, all exit 0) matched the previous run's on every line except `classify`'s 14 staleByContract lines in the two lastingSplit requests, which now read code version 4 and their `effects` elements no longer holding: the rename's, as expected. Every slot count is unchanged, and no entry is newly stale by render.*
- [X] **Slice 2: the classifier and its templates.** A study of its own, `durability` ([`graphRun/durability/`](../../../../../lambda/ephemera/calibration/graphRun/durability/); calibration graphHarness `AGENT.md`, Studies), each build with its tests (`durability.test.ts`, 17):
  1. **its corpus:** the cases of `durabilityCorpus.ts`, one combination each (39), its one role `plan`;
  2. **the fan-out:**
     - `leaves`, a code node listing the plan's leaves by path (`leavesOf`, moved here from the corpus file);
     - `judge`, a list of the classifier prompt (Micro, temperature 0, 8 tokens), rendered in segments: the instruction and its reply form; the plan (`persistPlanText`) where the draft asks for it; then `Step: <says>\nAnswer:`. **The leaf is given as its words alone** (mine, agreed by the user, 2026-12-29): a consequence shows only in the plan's render;
     - `durability`, the fan-in (DF-6), reading each reply's first line as one word of the pair, or `{ unread }` (v2, the user, 2026-12-29, after the smoke; v1 read the whole reply);
     - two templates, `durabilityFanOut` and `durabilityFanOutWarm` (`firstThenRest`; DF-2 (i));
  3. **the sweep** (DF-4), `durabilitySweep`: one call, the same instruction, the steps numbered, a line `<n>: <word>` each, read onto the same list, a missing or doubled line unread;
  4. **drafts:**
     - `<draft>.durability.json` in [`oracleLoopDrafts/durability/`](oracleLoopDrafts/durability/), a whole wording (`instruction`, `leafReply`, `sweepReply`) and `planContext`, optional. One draft configures `judge` and `judgeAll` alike, so the fan-out and the sweep share the instruction word for word;
     - the plan's render is a draft setting, not a template (mine, agreed by the user, 2026-12-29): drafts `1` and `1p`;
  5. **expectations:**
     - the user's verdicts as the study's expectations, **not an `effects` role** (mine, agreed by the user, 2026-12-29, amending DF-5: no node reads them, so as a role an edit would only move element versions);
     - one per leaf, found by `of.path`, graded by the generic `oneOf`, 70 in all;
     - two named totals, `durable` and `transient`.

  **Draft 1's wording** is in [`1.notes.md`](oracleLoopDrafts/durability/1.notes.md):
  - LS-5's question;
  - the four kinds of fact the record keeps and the three it doesn't, after the user's rulings;
  - "judged as written";
  - 62 fresh examples (35 durable, 27 transient), none a corpus leaf (pinned).

  Segment (1) is 5,086 characters, about 1,270 tokens by estimate, to be confirmed by the smoke run.

  **Review point:**
  - you review the wording and the three choices marked for review, then commit and deploy;
  - **dry run:** the 35 existing requests unchanged against `coverageDF1.log`, and the new study's slots all `noEntry`;
  - **smoke:** one recorded `graph-run` of DU-10 under each template with drafts 1 and 1p (about 24 calls), reading segment (1)'s real token count (`cacheWriteInputTokens`) and whether later calls read the cache, into `1.notes.md`. Under 1,024 tokens, draft 1 grows its examples before Slice 3. No accuracy is read from it.

  *Done (2026-12-29): reviewed, committed and deployed by the user, the three choices agreed and the reader moved to the first line (`durability` v2); dry run and smoke as in Progress; whole suite at build 590 suites, 7,264 tests, 111 snapshots; tsc clean.* **Noted for Slice 3:**
  - DF-3's marker is a draft setting at the head of segment (1);
  - whether a sample's scratch carries each slot's `cost` is to be checked first; if not, the cost figures come from recorded runs;
  - the two fan-out orders share slots, since the order isn't hashed: a recorded run of one is reused by the other, so the orders are compared by samples, or in separate arms;
  - a reply running past its one word (2 of 8 under 1p in the smoke) is read by its first line (the user, 2026-12-29; `durability` v2).
- [ ] **Slice 3: the runs** (agreed with the user, 2026-12-29). Slice 1's instruments give a list's totals and wall time, enough to show that hits happen (the smoke) but not which calls hit, whether a hit is faster than a miss, or how the calls overlapped. **Three instruments first** (built 2026-12-29, each with its tests):
  1. **each call recorded in a list's cost** (`calls`: its `of`, `startMs` and `endMs` from the list's start, and its own cost, Bedrock's latency and the cache tokens among it; `llm/graph`, not hashed);
  2. **costs kept in a sample's scratch**, beside each output (they were dropped);
  3. **the cold-start marker** (DF-3): `graph-grade … --sample <n> --cold` sends a trial id, and each segmented call carries `[trial <id>.<sample>:<combination>]` at the head of its first segment, in the call only (never the render or its hash). `runGraph` refuses it without a sample, so every sample and every combination writes its cache afresh.

  Beside them:
  - **a no-cache baseline:** draft `1pn`, `1p` with `"cachePoints": false`, the same text in one block, hashed apart (DF-1);
  - **an in-region model:** `NovaMicroInRegion` in `llm/novaModel.ts`, chosen by a draft's `"model": "NovaMicroInRegion"` (draft `1pr`). The stack's grant already covers the model in any region;
  - **a reader:** `npm run calibration -- durability-cost <arm> <measurement id>` (`costReport.ts`) gives, from a scratch:
    - each plan's wall time and tokens;
    - Bedrock's latency for each class of call (a cache read, a write, uncached);
    - a list's first call against the rest.

  **The limit:** Bedrock doesn't report how much of a call's time went to reading the prompt, so the cache's effect on speed is read from differences in latency between conditions, over enough calls.

  **Runs**, all on arm `fanOut`, over all 39 cases, with `--terminals durability --extent chain --scratch`:
  - **(a) Accuracy:** `--sample 3`, no marker (the cache doesn't change a reply), on `durabilityFanOut` under drafts 1 and 1p and `durabilitySweep` under 1 and 1p, about 650 calls. One fan-out order covers both, since they give the same replies.
    - Read: right per leaf (the sample's cells) and per kind (`durable` and `transient` apart). A durable step called transient is dropped silently downstream, so that count matters most.
  - **(b) Latency and cost,** on draft 1p only (the user's whole shape; mine, agreed), `--sample 1 --per-call 1`, so cases don't contend. About 300 calls:
    - cold, parallel: `durabilityFanOut --cold`;
    - cold, warm-first: `durabilityFanOutWarm --cold`;
    - warm, parallel: `durabilityFanOut` with no marker, more than the cache's lifetime after (a), straight after a one-case warm-up, so segment (1) is cached and each plan's segment is not, as in the pipeline under traffic;
    - no cache points: draft `1pn`;
    - **in-region** (the user, 2026-12-29): draft `1pr`, `1p` under `NovaMicroInRegion`, Micro by its plain id (`amazon.nova-micro-v1:0`) in the lambda's own region, cold, warm-first. Every other condition goes through the US cross-region inference profile (`us.amazon.nova-micro-v1:0`; `llm/novaModel.ts`, `template.yaml`'s grant), which may serve a call in another US region. This condition shows whether the profile costs latency, and whether a plan's calls read the cache more reliably in one region. Before reading (b), check AWS's docs on prompt caching under cross-region inference;
    - the sweep.

    Prices from AWS's published Nova Micro rates, cited as read on the day, not assumed here.

  **Read by mechanism** into `1.notes.md` and a ledger row.

  **Review point:** the user reads (a) and (b) and decides: tune the fan-out, rework it, or revisit LS-10.
- [ ] **Slice 4: hand back and close.** Findings to the parent (LS-5's wording, LS-7, LS-10) and to calibration `AGENT.md`; the harness's new rules (cache points, cache tokens, a list's wall time, the warm-first order) into `llm/graph/AGENT.md` and graphHarness `AGENT.md`; links swept; this plan deleted, the drafts folder kept as the record.

## Progress

| Slice | Done |
| --- | --- |
| (drafted) | 2026-12-27: drafted at the user's ask, from their prompt shape and their checkpoint fact (Nova Micro: a checkpoint's total over 1,024 tokens, no minimum for a later one's own tokens); the code read for what the harness can measure today (no cache points, no cache tokens, a list's costs summed, its elements and a batch's combinations run in parallel) and for the corpus (27 leaves, 11 labelled, 2 passing) |
| (reviewed) | 2026-12-28: the user agreed DF-1, DF-2 (i, a list node property), DF-3 (a per-trial marker, samples only), DF-4 (the sweep a comparison point, LS-10 standing) and DF-6 (the fan-in grades only); DF-5 agreed the same day |
| (rename) | 2026-12-28: the durability values renamed `durable` and `transient` (the user: "passing" read as a grade); `classify` v4; persist's render line `- in passing,` kept (draft 39's wording); whole suite at baseline, snapshots unchanged; the user's rulings on the corpus's hard rows recorded in `oracleLoopDrafts/durability/corpus.md` and on LS-5 |
| Slice 0 | 2026-12-28: the user's verdicts (their rulings on the hard rows; my other readings standing); `durabilityCorpus.ts` and its test written; tsc clean |
| Slice 1 (built) | 2026-12-28: segmented renders with cache points (`RenderedSegments`, `converseContent`), cache tokens in `ConverseCost` (`converseCost`, `sumCost`), a list's `wallMs`, and `order: 'firstThenRest'`; whole suite 589 suites, 7,247 tests, 111 snapshots, tsc clean; review, commit, deploy and the dry run next |
| Slice 1 (done) | 2026-12-28: committed and deployed by the user; dry run unchanged but for the rename's `classify` v4 lines (14, staleByContract already); no render moved |
| Slice 2 (built) | 2026-12-29: the `durability` study (corpus, the fan-out's two templates and the sweep, drafts, a per-leaf expectation each); draft 1 and 1p written (segment (1) about 1,270 tokens by estimate); whole suite 590 suites, 7,264 tests, 111 snapshots, tsc clean; review, commit, deploy, the dry run and the smoke next |
| Slice 2 (smoke) | 2026-12-29: committed and deployed by the user; the 35 existing dry-run requests identical to `coverageDF1.log`; the new study's three templates 117 slots `noEntry` each. **The smoke** (DU-10, arm `fanOut`, recorded; [`1.notes.md`](oracleLoopDrafts/durability/1.notes.md)): segment (1) is 1,477 tokens, so it caches (written once, read by the other three leaves); the plan segment (99 tokens) caches too; each further leaf about 14 uncached input and 2 output tokens; warm-first `wallMs` 1,263 for four leaves, against a 665 ms sweep that writes no cache and explains its lines (162 output tokens); 2 of 8 per-leaf replies under 1p ran past the word to the 8-token cap and read as unread. The two fan-out orders share slots (the order isn't hashed), so a recorded run of one is reused by the other: Slice 3 measures the orders by samples. |
| Slice 2 (done) | 2026-12-29: the user agreed the three choices and chose to read a leaf's reply by its first line (`durability` v2); after the deploy the smoke's four requests reran with 0 calls, and DU-10 under 1p now reads all four leaves (the two run-on replies `transient` and `durable`) |
| Slice 3 (instruments built) | 2026-12-29: each call recorded in a list's cost (`calls`), costs kept in a sample's scratch, the cold-start marker (`--cold`), draft `1pn`, and the `durability-cost` reader; whole suite 591 suites, 7,273 tests, 111 snapshots, tsc clean; review, commit and deploy, then the runs |
| Slice 3 (in-region added) | 2026-12-29: at the user's ask, the in-region condition (`NovaMicroInRegion`, draft `1pr`) added to (b); whole suite unchanged at 591 suites, 7,273 tests, tsc clean |
| Slice 3 (runs) | 2026-12-29: (a) accuracy, 3 samples each: fan-out d1 194/210 (durable 141/150, transient 53/60), d1p 182/210 (143, 39), sweep d1 181/210 (124, 57), sweep d1p 166/210 (119, 47). (b) cost on 1p: a cache hit is no faster than a miss (the per-request floor dominates); in-region about 100 ms a call faster and the only condition with no stray writes; warm-first bought no tokens through the profile and cost a serial round trip; warm-state parallel writes 98 tokens a plan and reads 2,674; parallel fan-out beats the sweep's latency. Priced at the user's rates (2026-12-29: $0.035 input, $0.14 output, $0.00875 cached read per million, writes at the input price): warm-state parallel $0.029 per 1,000 plans, cold $0.072, sweep $0.064, no cache points $0.099. In [`1.notes.md`](oracleLoopDrafts/durability/1.notes.md); the user reads and decides |
| Slice 3 (in-region, warm-first retired) | 2026-12-29: the user chose in-region for the classifier only: `judge`'s built-in model is `NovaMicroInRegion` (the sweep and every other study still use the profile). The confirming sample (`b-inregion-par-d1`: cold, parallel, draft 1, in-region) wrote once a plan (39 writes, 31 reads), multi-leaf wall median 316 ms (against 517 warm-first in-region), $0.064 per 1,000 cold plans, 66/70 right. Warm-first retired (DF-2): `durabilityFanOutWarm` and the library's `firstThenRest` removed; whole suite 591 suites, 7,270 tests, 111 snapshots, tsc clean |

## Verification

- Tests and tsc as Getting Started 6, against its baseline.
- Slice 1: renders without cache points byte-identical (their render hashes unchanged on every study, by the deployed `graph-coverage --dry-run`); a scripted call with cache points sends text and `cachePoint` blocks in order; cache tokens and a list's wall time recorded.
- Slice 3: every figure read from the run's own record (calibration `AGENT.practice.md`, "A run's facts come from its record").
