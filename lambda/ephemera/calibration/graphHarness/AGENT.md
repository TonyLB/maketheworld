# Graph harness records - AGENT

`calibration/graphHarness/` holds the **graph harness's records**: the three layers that a run over the [graph library](../../llm/graph/AGENT.md) reads and writes, and the reports built from them. It is local-side and harness-only. The library never imports it, so the library stays usable in production. It serves the [graph harness plan](../../../../taskPlanning/lambda/ephemera/AGENT.graphHarness.planning.md), and implements the records section of [its model](../../../../taskPlanning/lambda/ephemera/AGENT.graphHarness.model.md#the-three-layers-records).

## Scope (key files)

- [`records.ts`](records.ts): the record types.
- [`store.ts`](store.ts): `recordStore(root)`, the layers tools write, as JSON files.
- [`context.ts`](context.ts): `slotsContext`, the real `SlotsContext` over a study's records.
- [`coverage.ts`](coverage.ts): `codeEntryStanding`, which judges whether a code entry is fresh, and `coverage`, the coverage report.
- [`runGraph.ts`](runGraph.ts): the local side of a run: candidates, batches, recording, warnings.
- [`studies.ts`](studies.ts): the studies the CLIs know.
- [`graphArgs.ts`](graphArgs.ts), [`graphRunCli.ts`](graphRunCli.ts) and [`graphCoverageCli.ts`](graphCoverageCli.ts): the CLIs.
- The lambda side is [`../graphRun/`](../graphRun/): the `GraphRun` event ([calibration AGENT.md](../AGENT.md#graph-run)), the template registry, and the smoke study.
- A study's split of its old corpus sits beside the study. Triage's is [`oraclePieces/triage/graphRecords.ts`](../oraclePieces/triage/graphRecords.ts).

## The three layers

| Layer | Records | Written by | Stability |
| --- | --- | --- | --- |
| **Corpus** | `CorpusElement` (id, kind, version, content) and `Combination` (id, role -> element id) | hand, in TypeScript | most stable |
| **Expectations** | `Golden`, `NamedInput`, `Expectation` (an optional `Matcher`, plus a `RubricRef`) | goldens and named inputs by tools; expectations by hand, in TypeScript | middle |
| **Results** | `Entry` (one per slot), `Measurement` | tools | most dynamic |

### Corpus

- **The harness never looks inside an element.** Element kinds are open-ended (`scene`, `command`, …).
- **A combination is the full set of root inputs** for one case.

### Expectations

- **A golden** is one current version per node and combination; older versions are kept as history.
  - **Contract:** a code node's golden records the code version it was written under (`contract.codeVersion`).
  - **`over`:** a list node's golden records the list it was written over, for the pairing check.
- **A named input** is kept on purpose but makes no claim to be right. It is never graded against.
- **An expectation** names a rubric, which is code, and carries that rubric's data. On a list node, a matcher reads the output element alone (`'of.part'`). An expectation with no node is a note on the whole combination, read by hand (`byHand`).

### Results

- **An entry's output** is what its node gave: `{ value }` or `{ problems }`. A refusal is recorded as an output.
- **`consumed`** names what the entry read: an upstream entry by its `observedAt`, a golden by version, a named input by name, an element by version.

### Measurements

- **A measurement** keeps grades and references to the entries graded, not copies of the outputs.

## On disk (GH-7)

A study's root holds what tools write. The hand-written layers are TypeScript modules belonging to the study.

```
expectations/goldens/<node>/<combination>/v<n>.json         committed; the highest n is current
expectations/named/<node>/<combination>/<name>.json         committed
arms/<arm>/config/<node>.json                               committed: the node's base and variants (NodeConfigurations)
arms/<arm>/workingSet/<node>[@variant]/<combination>/<shape hash>.json   ignored: one entry per slot
arms/<arm>/measurements/<id>.json                           committed
```

- The root `.gitignore` line `workingSet/` ignores every arm's working set, at any depth.
- `writeEntry` replaces the entry already in its slot. A slot holds one entry.

## The real context

`slotsContext({ corpus, pins, config })` answers the walk's questions from a study's records:
- a combination's roles, from the corpus;
- a pin's version and `over`, from the current goldens and the named inputs (`recordStore(root).pinIndex()`);
- the arm's variants, from its `config/`.

## Freshness and the coverage report

**A code entry's freshness is a lookup** (`codeEntryStanding`):
- **Stale by contract:** its code version or its configuration hash differs from the current one.
- **Stale by shape:** something it consumed no longer holds. An upstream slot holds a newer entry, a golden is at a new version, or an element was edited.
- Otherwise it is **fresh**.

**A prompt entry's freshness is the render check**, which runs in the lambda with the deployed code. Given a dry run's findings (`runGraph` with `dryRun`), a prompt entry is `fresh` or `staleByRender`. Without them it is `unchecked`, and so is one whose upstream is stale, since its render can't be checked.

**`coverage(template, request, records, workingSet, promptStanding?)`**: for each combination, it reports the standing of each pin and each planned slot, with counts. A pin or slot of each status, with its reasons, is also in the detail.
- **Pins:** `valid`, `staleByContract`, `neverProvided`, or `unpaired` (the pairing check's warning; the row is refused only by the nodes' data check, in the library).
  - Missing and unpaired pins are reported, not refused. That is how the report answers "a third done, a third invalidated, a third never provided".
- **Slots:** `noEntry`, `fresh`, `staleByContract`, `staleByShape`, `staleByRender`, or `unchecked`.
- It is also the sensor for when a prune of stale entries is due.

## Running (GH-6)

**`runGraph`** is the local side of a run to the request's terminals. It runs:
- to B from what is recorded and valid;
- from A, with A's outputs pinned;
- again after a failure, which resumes from what was recorded.

**Steps:**
1. **Plan:** `slotsFor` locally, with the real context. Refusals stop the run before anything is invoked; `unpaired` is reported.
2. **Build each batch's payload:**
   - the roots, from the study's corpus, with element ids and versions;
   - the pins, from the expectations, with golden versions;
   - **candidates:** each planned prompt slot's recorded entry, unless it is a refusal;
   - the configurations, from the arm's `config/`.
3. **Split by combination:** batches of `perCall` combinations (default 4), invoked one after another, with no wait between them by default. Micro allows 4000 requests a minute and has no tokens-a-minute quota, and a call is about 1,200 to 2,100 tokens in. `--gap <seconds>` adds a wait, for the day throttling shows up.
4. **Record after each batch:**
   - Each slot that ran becomes an entry, written into its slot: a new call's, or a code node's, done or refused (a refusal is an output).
   - A reused prompt slot's entry is left as it was.
   - A blocked slot writes nothing.
   - A failed batch (a timeout, a refusal) is reported, and the batches before it stay recorded.
5. **Warnings:**
   - **The deploy is behind or ahead:** the lambda's code versions differ from the working tree's.
   - **A missed bump (GH-9):** the arm's `workingSet/.build.json` holds the last build recorded from. A new build with no code version changed warns that a code node whose output could differ needs a bump. It warns only; nothing is marked stale.

**Two runs record nothing:**
- **A probe run** (`probe`): its configurations override the arm's, which is the GH-9 experiment.
- **A dry run** (`dryRun`): it gives `promptStanding` for the coverage report.

## Studies

A study is its records root (relative to `lambda/ephemera/`), its corpus, and the templates its arms run ([`studies.ts`](studies.ts)).
- **`smoke`** ([`../graphRun/smoke/`](../graphRun/smoke/)): one prompt node and its reader, over two words. It exists so the `GraphRun` event is run on the function before anything relies on it, and so reuse can be seen end to end. Its records go in `calibration/graphRun/smoke/records/`.
- Triage joins in the plan's step 7.

## The CLIs

From `lambda/ephemera/`, under the calibration profile:

```
AWS_PROFILE=<profile> CALIBRATION_FUNCTION=<function name> npm run graph-run -- <study> <arm> --terminals <node,…> \
  [--template <id>] [--combinations <id,…>] [--pins <node=golden|node=named:name,…>] [--variants <node=variant,…>] \
  [--per-call <n>] [--gap <seconds>] [--probe <configurations.json> --out <file.json>] [--dry-run]
npm run graph-coverage -- <study> <arm> --terminals <node,…> […] [--dry-run]
```

- `graph-run` prints each batch (its calls, and its slots counted by what became of them), then any `unpaired` pins and warnings. It exits 1 on a refusal or a failed batch. `--out` writes the responses.
- `graph-coverage` prints the counts, then every pin and slot that is not valid or fresh, with its reasons. It invokes the lambda only for `--dry-run`.

## Not yet here

- **Step 5:** applying matchers and rubrics (grading); producing measurements; the archive and the keep command.

## Tests

From `lambda/ephemera/`: `npm run test -- --watchAll=false calibration/graphHarness calibration/graphRun calibration/oraclePieces/triage/graphRecords </dev/null`. The store tests write to a temporary directory. The `runGraph` tests route `send` through `handleGraphRun` in process, with a fake model call.

## Navigation

- Parent: [`../AGENT.md`](../AGENT.md) (calibration).
- The library: [`../../llm/graph/AGENT.md`](../../llm/graph/AGENT.md).
