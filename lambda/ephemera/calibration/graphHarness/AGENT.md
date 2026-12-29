# Graph harness records - AGENT

`calibration/graphHarness/` holds the **graph harness's records**: the three layers that a run over the [graph library](../../llm/graph/AGENT.md) reads and writes, and the reports built from them. It is local-side and harness-only. The library never imports it, so the library stays usable in production.

## Why the harness

Calibration's pipelines are graphs of prompt nodes and code nodes, and the edges between them are handoffs with contracts. The harness is a multimeter for them (the user, 2026-12-11):
- **A probe from A to B.** A run to B is a target, not a script: the executor works out what B needs upstream, stops wherever an output is recorded under a valid identity, and runs only the rest. Pinning A's outputs, resuming a failed run and rerunning after an edit are one mechanism.
- **Production runs the same graph** ([the library](../../llm/graph/AGENT.md)), not a code path the harness imitates, so what a probe measures is what would run.
- **Recording is tooling, not scripts.** Every node's output is recorded, code nodes' included, so B in A -> B -> C is tuned on real data without rerunning A, and a code change stales only its own node's entries, its downstream finding out by a lookup.
- **Three layers on a ladder of stability:** the corpus, sparse expectations, and results (below). Since the expectations are sparse, coverage is a report, not an assumption.

## Scope (key files)

- [`records.ts`](records.ts): the record types.
- [`versions.ts`](versions.ts): the hand-written layers' versions, by hash.
- [`store.ts`](store.ts): `recordStore(root)`, the layers tools write, as JSON files.
- [`context.ts`](context.ts): `slotsContext`, the real `SlotsContext` over a study's records.
- [`coverage.ts`](coverage.ts): `codeEntryStanding`, which judges whether a code entry is fresh, and `coverage`, the coverage report.
- [`runGraph.ts`](runGraph.ts): the local side of a run: candidates, batches, recording, warnings.
- [`rubrics.ts`](rubrics.ts) and [`grade.ts`](grade.ts): grading into measurements, and sampling.
- [`read.ts`](read.ts): the reading tools (the ledger, comparison, tallies, render previews, and an entry's whole shape).
- [`archive.ts`](archive.ts): keeping, releasing and re-grading.
- [`promote.ts`](promote.ts): promotion to a golden or a named input.
- [`workingSet.ts`](workingSet.ts): edits to an arm: a draft into a node's configuration, the merge of a variant, and prune.
- [`size.ts`](size.ts): the records' size, the sensor for retention.
- [`readouts.ts`](readouts.ts): a study's readouts, the nodes it judges a graph by, and its expectations made from rows keyed by them.
- [`studies.ts`](studies.ts): the studies the CLIs know.
- [`graphArgs.ts`](graphArgs.ts) and the `graph*Cli.ts` files: the CLIs, each a `main(args)` in calibration's [command table](../AGENT.md#commands).
- The lambda side is [`../graphRun/`](../graphRun/): the `GraphRun` event ([calibration AGENT.md](../AGENT.md#graph-run)), the template registry, and the smoke study.
- A study's own files sit beside the study. Triage's are in [`oraclePieces/triage/`](../oraclePieces/triage/): `graphRecords.ts` (its corpus split into records), `graphRubrics.ts`, `graphNodes.ts` and `graphTemplates.ts`, and `graphDrafts.ts`, its drafts as configurations (see Studies). The oracle study's are in [`oracleLoop/`](../oracleLoop/): `graphHop.ts` (its hops' nodes and templates) and `graphStudy.ts` (its corpus of states, readouts and drafts).

## The three layers

| Layer | Records | Written by | Stability |
| --- | --- | --- | --- |
| **Corpus** | `CorpusElement` (id, kind, version, content) and `Combination` (id, role -> element id) | hand, in TypeScript (versioned by the harness) | most stable |
| **Expectations** | `Golden`, `NamedInput`, `Expectation` (an optional `Matcher`, plus a `RubricRef`) | goldens and named inputs by tools; expectations by hand, in TypeScript | middle |
| **Results** | `Entry` (one per slot), `Measurement` | tools | most dynamic |

### Corpus

- **The harness never looks inside an element.** Element kinds are open-ended (`scene`, `command`, …).
- **A combination is the full set of root inputs** for one case.
- **A combination id names a slot and a folder** (`slotId` joins node, combination and shape with `|`; the store files an entry under its combination), so `versionedCorpus` refuses one holding `|`, `/` or `\`, or starting with a dot (`combinationIdProblems`; the oracle study, where `OC-20/proposed` would have nested a folder). A study maps such ids, keeping the original as the row's `from`.

### Versions

An element's or an expectation's version is a hash of what it says ([`versions.ts`](versions.ts); the user, 2026-12-13), as prompt entries and shapes are judged by hash.
- **A study writes its records without versions** (`AuthoredElement`, `AuthoredExpectation`); the harness versions them as the study is registered (`versioned` in [`studies.ts`](studies.ts)).
- **What is hashed:** an element's kind and content; an expectation's node, combination, matcher and rubric. Its `note` and `from` are for reading, so editing them changes no version.
- **Why a hash, not a counter:** these versions are compared only for equality (an entry's consumed element in freshness and the archive, a verdict's expectation in `compare`), so a counter's order bought nothing, and a hash can't be left unbumped: no versions file, check or bump command.
- **Reports show a version after `@`** (`scene teaTable@c7a8e8e44fd817f0`); goldens keep their numbered versions (`v2`), since tools write them and keep their history as files.
- **A tool loop's code is versioned by hand, per node** (the user, 2026-12-26). A handler's behaviour reaches a loop entry's render hash only through its node's `tools.version`, so each loop node writes its own as a literal, never inherited by spread from another node's (the try-to-persist study's: production's, the study node's, the three checklist sets' each 1, the primed loop's 3), and a bump to one stales no other. Code several nodes' tools share (persist's plan class, the checklist platform in `criteriaStateTools.ts`, persist's id schemes) is bumped by hand on every node it reaches; the guard against a missed bump is [`checklistGuards.test.ts`](../graphRun/tryToPersist/checklistGuards.test.ts), scripted call sequences through each checklist node's own tools, snapshotting each answer and a projection of the state (each entry's mark, the claims, the change record, the moves, the end), so a change that alters a node's answers fails its snapshot. A loop's recorded entries keep no calls, so no replay could catch it. A member chosen by name (`studyTools`) is unhashed; its absence has one fixed meaning, production's set, and a set is never swapped under a variant that has entries.
- **The corpus stays in each study's TypeScript** (triage's `corpus.ts`, the user, 2026-12-13): one working set shared by every arm, edited in place. A kept verdict names the expectation version it was graded against, and a keep copies those expectations (see The archive), so an old mark's rows survive an edit. Records written out as files are left for the first piece whose corpus a tool writes.

### Expectations

- **A golden** is one current version per node and combination; older versions are kept as history.
  - **Contract:** a code node's golden records the code version it was written under (`contract.codeVersion`).
  - **`over`:** a list node's golden records the list it was written over, for the pairing check.
- **A named input** is kept on purpose but makes no claim to be right. It is never graded against.
- **An expectation** names a rubric, which is code, and carries that rubric's data. On a list node, a matcher reads the output element alone (`'of.part'`). An expectation with no node is a note on the whole combination, read by hand (`byHand`).
- **Its node is one of the study's readouts** (below): a study's expectations are made from its rows by the readouts, never by a table of its own.

### Readouts

The output side of the interface between a corpus and a graph, as a template's roles (`defineTemplate<Roles>`) are its input side ([`readouts.ts`](readouts.ts); the user's, 2026-12-14). Before them, triage's rows held a field per expectation (`branch`, `route`, …), tied to their nodes only by a table in its `graphRecords.ts`, so a node renamed read as "unreached", as a node a template lacks does.
- **A readout** is a node name, the output type its expectations read, whether a template may lack it (`optional`), and `expect`, which makes a row's value for it into expectations (rubric, `at`, matcher, a suffix where it makes several, and a note for reading: a `byHand` readout's look-for). A study declares them in one object, in the order a row's expectations are listed: triage's in [`oraclePieces/triage/graphReadouts.ts`](../oraclePieces/triage/graphReadouts.ts), smoke's in its `expectations.ts`, the oracle study's in [`oracleLoop/graphStudy.ts`](../oracleLoop/graphStudy.ts).
- **No aliasing:** a readout is the template's node of that name. Its declared type may be narrower than the node's output: what the expectations read (`{ kind: BranchKind }` of the branch's whole verdict).
- **A row** is `{ expect, from?, lookFor? }`: `expect` keyed by readout, each optional, so a row leaves a readout ungraded by leaving it out. `expectationsFrom(readouts, rows)` makes the study's expectations, ids `<row>:<node>[:<suffix>]`, with a `lookFor` as the row's `byHand` note.
- **Checked at compile time:** `Provides<typeof template, typeof readouts>` is `true` where the template has every required readout as a node whose output is the declared type, else the reason as a string (`readout readKind: the template has no node of that name`). A study asserts it for each of its templates beside its readouts, in a module the lambda doesn't bundle.
- **Checked by name,** since the CLIs name templates: `readoutNameProblems` (every node an expectation names is a readout, every required readout a node of each of the study's templates), run over every study in `readouts.test.ts`.
- **Not provided:** an expectation on an optional readout the template lacks is counted by readout (`notProvided`), not reported as unreached, and not graded. So an unreached expectation is a node renamed or a request cut short, and the committed keeps have none (`keeps.test.ts`).

### Results

- **An entry's output** is what its node gave: `{ value }` or `{ problems }`. A refusal is recorded as an output. A prompt's output is recorded without its render (`RecordedPromptOutput`): `renderHash` identifies what was sent, and a render is rebuilt when it is read (the preview).
- **`consumed`** names what the entry read: an upstream entry by its key and `observedAt`, `{ missing }` for an optional port whose input was blocked (it holds while that slot stays empty), a golden by version, a named input by name, an element by version.
- **`shapeRecord`**, part of the key: the slot's shape one level deep, an upstream node by its shape id; its hash is `key.shape`. The whole shape is read by following the ids through the upstream entries (`shapeOf`), never copied into each entry. An overwrite keeps a slot's shape, so whatever entry is in an upstream slot holds the record referenced; a keep's lineage holds every upstream entry, so a kept entry's walk always completes.

### Measurements

- **Persistence is by layer, not by kind of measurement**: outputs live in the working set (a run's) or in scratch (a sample's); verdicts persist for a run and are scratch for a sample; a summary persists for both. Two kinds, `Measurement = RunMeasurement | SampleMeasurement`:
- **A run's measurement** (`kind: 'run'`) keeps grades and references to the entries graded (`graded`), not copies of the outputs. Its verdicts are `RecordedVerdict`s: grading's `Verdict` without `given` (what the node gave, carried in memory for reading a miss while grading) or `sample`. A miss is reread from the entry the measurement names, in the working set or the archive.
- **It also names the slots it graded with no entry** (`unfilled`, by combination, their keys), so a regrade grades the same slots, filled or not.
- **A sample's measurement** (`kind: 'sample'`) is its summary: the totals summed over the samples, each sample's totals (`perSample`, the spread), and each cell's counts (`cells`: combination, expectation, element and version, with how many samples gave each outcome, "right in 4 of 6"). No verdicts, no outputs. It confirms and is never kept: the mark is a kept run.

## On disk

A study's root holds what tools write. The hand-written layers are TypeScript modules belonging to the study.

```
expectations/goldens/<node>/<combination>/v<n>.json         committed; the highest n is current
expectations/named/<node>/<combination>/<name>.json         committed
arms/<arm>/config/<node>.json                               committed: the node's base and variants (NodeConfigurations)
arms/<arm>/workingSet/<node>[@variant]/<combination>/<shape id>.json     ignored: one entry per slot
arms/<arm>/measurements/<id>.json                           committed
arms/<arm>/sampleScratch/<measurement id>.json              ignored: a sample's verdicts and outputs, while read
```

- The root `.gitignore` lines `workingSet/` and `sampleScratch/` ignore every arm's working set and sample scratch, at any depth.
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

**A prompt entry's freshness is the render check**, which runs in the lambda with the deployed code. It is judged by render because a reply can change only if the model is shown something different, or its model or temperature changes: every cause (a configuration edit, an upstream value, a golden's or an element's version, the render code) reaches the reply through the render, and a revert revives the old entries. Given a dry run's findings (`runGraph` with `dryRun`), a prompt entry is `fresh` or `staleByRender`. Without them it is `unchecked`, and so is one whose upstream is stale, since its render can't be checked.

**`coverage(template, request, records, workingSet, promptStanding?)`**: for each combination, it reports the standing of each pin and each planned slot, with counts. A pin or slot of each status, with its reasons, is also in the detail.
- **Pins:** `valid`, `staleByContract`, `neverProvided`, or `unpaired` (the pairing check's warning; the row is refused only by the nodes' data check, in the library).
  - Missing and unpaired pins are reported, not refused. That is how the report answers "a third done, a third invalidated, a third never provided".
- **Slots:** `noEntry`, `fresh`, `staleByContract`, `staleByShape`, `staleByRender`, or `unchecked`.
- It is also the sensor for when a prune of stale entries is due.

## Running

**The executor runs in the lambda**, the same code production runs; the local side supplies a run's inputs and records its outputs. The render check needs the deployed render code, so code changes are deployed before runs.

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
   - **A code entry recomputed unchanged is left as it was, too**, with its observation time: the same output (or refusal), code version, configuration and things consumed (the build aside). Code nodes always run (the cost rule), but a rerun that observes nothing new writes nothing, so measurements and keeps that name the entry still resolve; it is counted `unchanged`.
     - Its downstream recorded the run's new time as what it consumed. Outcomes are recorded in plan order, each after what it reads, and each entry's consumed references are named by the time its slot kept, so the downstream entry is unchanged too where its own output is. This translates which of two identical entries is named, never what was read.
   - A blocked slot writes nothing.
   - A failed batch (a timeout, a refusal) is reported, and the batches before it stay recorded.
5. **Warnings:**
   - **The deploy is behind or ahead:** the lambda's code versions differ from the working tree's.
   - **A missed bump:** the arm's `workingSet/.build.json` holds the last build recorded from. A new build with no code version changed warns that a code node whose output could differ needs a bump. It warns only; nothing is marked stale.

**A refresh** (`refresh`, "rerun and replace"): no candidates are sent, so every prompt slot is called afresh and its entry replaced, as a repeat would not be. It records, as a run does. A recording refresh is an option of `runGraph`, not of the CLI; the import, its one user, was retired (2026-12-15, below). **A fresh probe** is the CLI's (`--probe <configurations.json> --fresh`, 2026-12-18): a refresh under a probe, so every prompt slot is called afresh and nothing is recorded or replaced. It is how a run is read for its traces, since a reused tool loop has none; `--probe` with `{}` keeps the arm's configurations.

**Three runs record nothing:**
- **A probe run** (`probe`): its configurations override the arm's, which is how a configuration is tried without touching the arm.
- **A dry run** (`dryRun`): it gives `promptStanding` for the coverage report, and every prompt slot's renders, fresh or stale, for a preview.
- **A sample** (`sample`): the request run again, its outputs graded and then discarded (see Grading).

## The import, retired

Triage's marks came into the harness by import (2026-12-13): a refresh run whose model call was a lookup, from the text a call would send to the reply a saved probe batch recorded for it, so every entry's provenance was the library's. Seven batch sets reproduced their old totals with no call, and the marks among them are the archive's keeps. The import, its recipes and its acceptance test were retired with the saved batches (`oraclePieces/triage/batches/`) on 2026-12-15: the keeps hold the marks, and `graph-keep branch` starts an arm from one. The batches tests read as fixtures are in `oraclePieces/triage/fixtures/`; the rest, the import and its test are in git history at `3114d3477`. **The render was the import's day's:** a batch recorded its instructions' hash, not its render's, so each reply was paired with the render the code gave its row on 2026-12-13, and a rerun where the render changed after a batch ran may move the mark for that reason, not sampling's. G60's and G41's keeps say so in their reasons.

## Grading

**Verdicts are derived, locally.** Production runs the same graph and never grades, so graders run here, over what a run recorded.

**Rubrics are named code** ([`rubrics.ts`](rubrics.ts)); the expectation holds the rubric's data. A rubric gives `right`, `wrong` or `ungraded`, with an optional note.
- **`oneOf`:** the value, or its field at the dotted path `at` (the join's `kind` beside its rules), is one of `values`, compared as canonical JSON.
- **`perHandle`:** the value is a list of things judged (`{ handle, verdict }`). It is right where every listed handle that was judged has an accepted verdict. A listed handle not judged (the node was never asked it: triage's suitability judges only what the match found) and a judged handle that isn't listed are tallied in the note, not graded. Confirmed on real triage outputs when triage moved onto the harness (2026-12-12), where a listed handle not judged had been counted wrong.
- **`byHand`:** never derived, so always `ungraded`; its note is shown for reading. Hand-graded means read, not recorded: where code can't judge a reply, Claude reads the replies against each expectation's note (the cell's `lookFor`, written beforehand) and writes the aggregate, per aspect across repeats with each mechanism, as prose in the draft's notes, citing the measurement's id; the user reviews it (the user, 2026-12-14: prose in the notes has served; a per-reply verdict recorder, built 2026-12-14, was removed unused). Code still counts what it can: a reply its reader refuses is `refused`, the form check.
- **A study's own rubrics** sit beside these. Triage's `acceptedGrounding` is in [`oraclePieces/triage/graphRubrics.ts`](../oraclePieces/triage/graphRubrics.ts); on real outputs (2026-12-12) its verdicts agree row by row with `combine-triage`'s.

**Matchers** find an expectation's element in a list node's output:
- `where` reads dotted paths from the element (`'of.part'`), and an absent element never matches.
- **`one`:** several matches is `severalMatches`, a fault in the expectation.
- **`each`:** the rubric applies to every match, and each gets its own verdict, with `element`.
- No match is `noMatch`.

**`grade({ study, arm, template, request })`** plans the request's slots with `slotsFor`, then applies each expectation of the request's combinations to its node's slot:
- an entry whose output is `{ problems }` is `refused`;
- a slot with no entry is **`noEntry`**, counted in a tally's `of`, so a run that never got there can't flatter a total;
- an expectation on a node the request doesn't reach is reported as `unreached`, not graded, unless the node is an optional readout the template lacks: then it is counted as not provided (Readouts);
- an expectation with no node (a note on the combination) is graded by its rubric alone, in practice `byHand`.

**The measurement** records the entries graded by reference (`graded`: slot id to observation time and render hash), the build, the template and request, every verdict without what was given (`measurementOf`, `RecordedVerdict`), and the totals. `grade` also returns the verdicts with `given`, for `missLines` and the summaries that read it (triage's `wrongYes`); the totals are counted from those.
- **Totals:** the study's named `summaries`, in code (`summaryOver(picks)` makes one), and each node's own tally beside them (`node:<id>`). Whole-system totals stay on the whole.
- **Stale code entries** are graded as recorded and named in the warnings: a run refreshes them.


**Sampling** (`sample`): the request run `times` more on the lambda, recording nothing, each run graded, and the grades summarized into one measurement (`sampleSummaryOf`: `kind: 'sample'`, the summary above). It returns, beside it, every sample's verdicts with `given` and `sample`, and the scratch: those verdicts and every slot output the samples produced (a value or a refusal's problems, by slot id; reused slots are the working set's entries). `graph-grade --scratch` writes the scratch to `arms/<arm>/sampleScratch/<measurement id>.json` for reading by hand; without it the scratch is let go. A scratch file not being worked with is always eligible for deletion: `graph-arm prune` deletes them all, and the size line names any that are there.
- **Repeats are sampling, not part of a slot's key:** a slot holds one entry, and sampling leaves it alone, so nothing downstream goes stale.
- **`extent: 'node'`** sends every prompt slot's entry as a candidate except the terminals', so only the prompt nodes named among the terminals vary. With none among them it is refused, since nothing would vary.
- **`extent: 'chain'`** sends no candidates, so the whole chain runs live.
- A slot a sample reused is graded on its entry.

## Reading

[`read.ts`](read.ts), behind `graph-read`; every view prints markdown.
- **`ledger`:** an arm's measurements, oldest first: id, label, when, kind, build, totals and keep. A sample's totals carry their spread, each sample's right count over the `of` they share (`node:x 87/126 (29, 31, 27 /42)`). Drafts' notes cite a measurement by its id.
- **`compare <id> <id> …`:** for each combination, expectation and element, the outcome in each measurement; only the rows that moved, then the totals side by side. A sample's cell is its counts (`right 4, refused 2 /6`), or its outcome alone where every sample gave it, so it reads as a run's does; a sample's column is headed with its size (`(×6)`). This is the comparison for keeping a draft (calibration AGENT.md, "Graph run"): a candidate's sample beside the predecessor and the mark, runs both. A measurement graded under another version of an expectation than the first is marked with it (`right (v2)`).
- **`tally <node> [--path p]`:** a node's outputs across the working set, each distinct value (at a path; each element's, for a list) with its count and combinations, and each refusal by its problem, most frequent first. A piece-specific tally is a study summary.
- **`preview <node>`:** the render each of the node's slots would send now. A dry run in process, on the working tree's code: a fresh slot shows its render rebuilt, the text its reply was sent (the hashes match); a stale one the render it would send, beside the hash its entry records, since no text is recorded. `graph-coverage --dry-run` checks against the deployed code. Once a node's builder code changes, its old renders can't be rebuilt.
- **`shape <node>`:** each distinct shape among the node's entries, once: its id, the combinations recorded under it, and its readable form, read through the upstream entries' records (`shapeOf`, `shapesOfNode`). An upstream slot with no entry (one blocked, stranded by a template edit, or swept) is named under "Not followed". A flat search of the working set finds one level of the graph; deeper questions go through this view.

## The archive

Retention is by purpose. The working set is replaced run by run; a deliberate keep copies a measurement out to the study's committed `archive/`, with its whole lineage.

```
archive/<measurement id>/keep.json          the reason, the kind, when, the arm
archive/<measurement id>/measurement.json   the measurement as kept
archive/<measurement id>/entries.json       the graded entries and every entry they consumed, transitively
archive/<measurement id>/pins.json          the golden versions and named inputs consumed
archive/<measurement id>/elements.json      each corpus element consumed, as it was
archive/<measurement id>/expectations.json  each expectation the measurement graded, at the version graded
archive/<measurement id>/config.json        the arm's configurations when kept, by node, which its entries ran under
```

- **`keep`** names its reason and its kind: `highWater`, `openQuestion` or `rollback`. It walks `consumed` from each graded entry through upstream entries, golden versions, named inputs and elements, and marks the keep on the arm's measurement.
- **A keep is refused where any of the lineage has left the working set**, naming what is gone: a replaced entry can't be reconstructed (the archive's trade: grades are kept, not outputs). Likewise where an expectation it graded has been edited since: regrade it, and keep the regrade, so the rows a keep copies are the rows it was graded against. A rerun that changes nothing leaves the entries in place (see Running), so only a real change takes a measurement's lineage away.
- **`release`** deletes a keep and clears it from the measurement. Leaving the archive is deliberate too.
- **A sample is refused both**: `keep`, since a sample confirms and the mark is a kept run; `regrade`, since its summary names no entries.
- **`regrade`** grades a measurement's slots again under the study's current expectations ("the rows of the day"), from the working set where their entries are still there, else from the archive, into a new measurement labelled `regrade of …`. The slots are the original's, filled or not: one in its `unfilled` is `noEntry` again, and so is one whose entry is in neither place (reported, too), so the totals count what the original counted (2026-12-14). [`keeps.test.ts`](keeps.test.ts) re-grades every study's committed keeps and requires the totals each was kept with, and nothing unreached: the sensor for drift between grading and re-grading.
- **`branch`** starts a new arm from a keep: every entry of the keep's lineage written into the new arm's working set, each in its slot, and the keep's `config.json` into its `config/`, so its entries are as fresh as when kept and nothing is rerun. Refused where the keep isn't there, holds no `config.json` (one kept before keeps copied it: keep its measurement again), or the arm exists. A new line of inquiry branches from a high-water mark this way, rather than from a working set.

## Promotion

**`promote`** is the user's deliberate act: the entry in the slot a request plans for a node, its pins and variants picking the slot, written for each named combination as:
- **a golden**, the node's next version, with `from` (the slot and observation time); or
- **a named input** (`named`), with no claim that it is right.

A code node's record carries the code version it was written under (`contract`), and a list node's the list it was written over (`over`, from the library's `overFor`), so the pairing check can compare it with a later run's. A refused entry, or a missing one, is refused, and nothing is written.

## Arms: drafts, merge and prune

[`workingSet.ts`](workingSet.ts), behind `graph-arm`. An arm's `config/` holds each node's base and variants; these are the edits to it, and to the working set they leave behind.

**A draft** (`draftIntoArm`) writes a node's base, or a named variant, from a study's draft files (the study's `drafts`: its folder, and what a draft makes of the node's current base). The harness never looks inside a configuration.
- **Into the base** is new instructions: the render check stales the node's entries, and the next run overwrites them in their slots.
- **Into a variant** is a draft beside the base: a run names it (`--variants match=7c`) and gets slots of its own, below it too, so the base's entries stay.
- `setNodeConfiguration` does the write, keeping the node's other configurations, and gives the configuration hashes before and after.
- Refused for a study with no drafts, a node in none of its templates, or what the study refuses (triage: a code node, a node the arm has no base for yet, a draft's missing files).
- **A draft is laid over its base once, when it is written, and stored whole** (read from the code, 2026-12-26): `graph-arm … draft` builds the configuration from the arm's base for the node, or the built-in one where there is none, with the draft's fields in place ([`graphDrafts.ts`](../graphRun/tryToPersist/graphDrafts.ts) for the try-to-persist study); a run uses the stored configuration as it is (`configurationFor`, [`run.ts`](../../llm/graph/run.ts)), so a variant stays what it was measured under when the built-in configuration changes. A field added to a loop's built-in configuration later reaches only drafts written after it, so a new configuration field's absence must have one fixed meaning, the behaviour that ran before the field existed, never "production's current default" (Versions, above).

**The merge** (`merge`) adopts a variant as the node's base:
1. **Config:** the variant's configuration becomes the base. The variant goes, and so do its siblings, unless named to keep.
2. **The move:** every entry under `node@variant` moves into the unlabelled slot, and every entry below it is relabelled. Its shape record names the moved entry instead, its shape id is recomputed from the record, and its `consumed` names the moved entries. This repeats until nothing changes, since an entry reading two moved ones is right only once both are renamed. **A slot with no entry of its own** (refused upstream, so blocked) is still named in the record of an entry reading it on an optional port, and takes the rename of the same node, variant and shape in another combination: equal shape ids are one wiring tree (2026-12-18; before, such an entry kept the variant's label and landed in a slot no template asks for, as triage's join below a blocked `readReach` did). A moved entry replaces the base's entry in its slot. Nothing is rerun: the merged configuration is the base's now, so a prompt entry renders the text it was sent, and a code entry carries the base's configuration hash.
3. **The sweep:** everything that names a dropped variant, at any depth (prune's unreachable and stranded rules, below), and the stale code entries of the merged node and the nodes below it.

**Prune** (`prune`) deletes every sample scratch file in the arm (always eligible, so it never refuses for one; `--no-write` lists them), and the entries that can't be used again, until none is left, since removing one can strand what read it:
- **unreachable:** under a variant the arm's config no longer has, or a node in none of the study's templates (the size sensor's rule, `unreachableReason`), or reading such a variant one level up;
- **stranded:** something it consumed sits in a slot now empty;
- **stale code entries:** stale by contract or by shape (`codeEntryStanding`);
- **stale prompt entries:** only given a dry run's findings (`--dry-run`, as `graph-coverage`'s), since the render check is the lambda's. Without one, prompt entries are kept and counted as unchecked.

**Both:**
- **Refused while an unkept measurement names an entry they would remove or move,** unless forced. Keep the measurement first (`graph-keep keep`); a kept one's lineage is in the archive already.
- **They need the arm's template** (`--template`, where the study has several): an arm doesn't record it, and one node id can be different code in two templates (triage's `buildGrounding`).
- **They write unless `--no-write`**, which reports what they would do.

## Size

Retention works only through deliberate acts: keeping and releasing, pruning measurements, deleting an arm's set when it graduates, merging variants. [`size.ts`](size.ts) is the sensor that shows when one is being skipped. Each figure points at an act:

| Figure | Where | The act it informs |
| --- | --- | --- |
| **Unreachable entries:** under a variant the arm's `config/` no longer has, or a node none of the study's templates has | working set | delete them: a merge or a template edit leaves them, since `writeEntry` replaces only within a slot |
| **Unkept measurements**, and the oldest | `measurements/` | prune drafts' grades deliberately |
| **Keeps**, open questions first, oldest first, each with its reason, age, entries and size | `archive/` | release one whose question has closed |
| **Bytes duplicated across keeps:** the same entry (slot and observation time) copied into several | `archive/` | whether keeps should share entries rather than each copy them |
| **Sample scratch,** each arm's files and the oldest (by when its sample was taken) | `sampleScratch/` (ignored) | delete any not being worked with: `graph-arm prune` |
| **Copies:** a part of an entry's output equal to a part of an upstream entry's output it read (by `consumed`), by node, path and source | working set | carry the value on a port instead of in the output (a node outputs what it computed; [the library's rule](../../llm/graph/AGENT.md#node-types)) |

- **Also shown:** each arm's working set by node; slot directories holding several shapes (often legitimate: a pinned upstream beside a live one); goldens, with older versions apart; named inputs by name.
- **Committed and ignored are told apart**: working sets and sample scratch are local, replaced or deleted; everything else stays in git's history.
- **Bytes are raw sizes on disk** (pretty-printed JSON), not git's packed size, which is 10 to 25 times smaller for these records; the packed estimate below stands in for it.
- **The packed estimate:** committed records also carry an estimate of what git keeps: each file's gzip size at level 9, summed, working sets and sample scratch left out (`packedEstimate`). It is close for a keep alone (triage's r1: 87 KiB estimated, 95 KiB packed by `git gc --aggressive`) and an upper bound for related keeps, since gzip reads file by file and git's packing shares across them (r2: 87 KiB estimated, +32 KiB packed after r1; the study 287 KiB estimated, 166 KiB packed). Shown per keep, for the study's committed records, and in `sizeLine` ("committed 4.2 MB (≈287 KB packed)").
- **The setpoints** (`SIZE_SETPOINTS`, on the estimate; values approved by the user, 2026-12-12, from triage's first keeps), each with its act:

  | Setpoint | The act it calls for |
  | --- | --- |
  | **A keep over 150 KiB** | before committing it, find why it is large (copies, a wider lineage than meant, a node storing bulk): compact, or keep less |
  | **A study's committed records over 1 MiB** | release keeps whose question has closed, and prune unkept measurements |

  Crossing one warns, in the report's "Over setpoint" and at the end of `sizeLine`, so `graph-keep keep` shows it while the keep is still uncommitted; it refuses nothing, since whether a large keep is worth it is a deliberate act.
- **The acts:** `release`, by hand; unreachable entries swept by `graph-arm prune` (and by a merge's sweep), by the same rule as the sensor's (`unreachableReason`); sample scratch deleted by `graph-arm prune`. Pruning measurements and deleting an arm's set are still by hand.
- **How copies are found:** every part of the upstream outputs (the whole, each field, each element, down) at or above `COPY_THRESHOLD`, 64 bytes of compact JSON, is hashed by its canonical JSON; the entry's own output is walked from the top, and a part found is counted whole, in compact bytes, and not looked into. A list's `of` is left out, whichever node gives the list: it is the library's identity, carried on purpose. Only upstream entries are sources: a value rebuilt from the roots (triage's `inputs`) is derived, not copied, and goldens and named inputs are not compared yet. An output that equals its input because the node changed nothing (triage's `fold` where suitability moved no verdict) is counted too: the sensor sees bytes, not intent.
- **Seen when records grow:** `graph-run` (a run that records), `graph-grade` (when it writes), and `graph-keep keep` and `release` end with the study's one-line size (`sizeLine`), which names the copies' bytes and the sample scratch files when there are any.

## Studies

A study is its records root (relative to `lambda/ephemera/`), its corpus, the templates its arms run, and how it grades: its readouts, its expectations, its own rubrics and its named summaries ([`studies.ts`](studies.ts)).
- **`smoke`** ([`../graphRun/smoke/`](../graphRun/smoke/)): one prompt node and its reader, over two words. It exists so the `GraphRun` event is run on the function before anything relies on it, and so reuse can be seen end to end. Its records go in `calibration/graphRun/smoke/records/`; its expectations ([`expectations.ts`](../graphRun/smoke/expectations.ts)) want the word in capitals.
- **`triage`** (`calibration/oraclePieces/triage/records/`): triage's 42 rows, split from `corpus.ts` (the rows the user edits) into scene and command elements and combinations ([`graphRecords.ts`](../oraclePieces/triage/graphRecords.ts)), versioned by hash (see Versions), its expectations made by its readouts (`buildGrounding`, `readBranch`, `readReach`, `join`, and `readSuits`, optional; [`graphReadouts.ts`](../oraclePieces/triage/graphReadouts.ts)); the single call and its `readTriage` and `guard` were retired (2026-12-14), and each row's `readBranch` is the branch alone, over three templates ([`graphTemplates.ts`](../oraclePieces/triage/graphTemplates.ts)): `triageFm3h` (match each brace, judge suitability of the things matched, fold the two), `triageGs3B` (one call per brace for both) and `triageGrounding` (the grounding alone, the G series: one call grounds the whole step, with no parse). **On production's nodes since 2026-12-18** ([`dataSource/actions/triage/`](../../dataSource/actions/triage/AGENT.md)): `triageGrounding` is production's graph whole (`triageNodesOn`), its scene from `sceneModel`, a code node that builds the row's fixture into the `SceneModel` production takes, the study's input alone; Fm3h and Gs3B take production's branch, reach, their readers and the join, and put their own grounding in place of production's. Reach is read on each template's own grounding, no longer the corpus row's. **The cost:** every branch, reach, `readReach` and join slot took a new shape, so no working set's entries for them were reused; parse, the braces, match and suitability keep their calibration nodes ([`graphNodes.ts`](../oraclePieces/triage/graphNodes.ts)), which wrap the old pieces' code and read the fixture role, so their slots and entries stand. `productionParity.test.ts` holds every row's three renders byte-identical to the move's eve along the study's path and production's. Its summaries are `grounding` (every row), `route` (the rows with one) and `wrongYes`. Arms `fm3h`, `gs3b`, `g60` and `g41` (an arm is one template; G60 and G41 are peers, so each its own arm, not a draft and its variant); its keeps are r1 (`rollback`, the converter-era base), r2 and Gs3B (`highWater`), G60's base run (`rollback`, the triage plan's prompt to beat; one keep, not three: reruns of one configuration are a spread, recorded in G60's notes and measured afresh with `--sample`, never kept) and G41 (`highWater`, the grounding high-water mark), imported from the saved batches (see The import, retired), and `triage-prod1` (`rollback`, arm `g41`, 2026-12-18: the first run on production's nodes, grounding 32/42, route 33/40, 2 wrong "Yes"). Its drafts ([`graphDrafts.ts`](../oraclePieces/triage/graphDrafts.ts)) are the oracleLoop drafts folder's: `<draft>.ask.txt` for every prompt node (`grounding` included), and `<draft>.texts.json` for `match`, `groundingOnParse` and `suitability`, over the node's current base. Instructions that differ from the base's only by trailing whitespace keep the base's: some batches sent a draft without its final newline (B17d's, R6's), and a newline would cost every slot a call.
- **`oracle`** (`calibration/oracleLoop/records/`; 2026-12-14): the oracle's pieces as **hops**, each one ask from an orchestrator's side, a state and a request in and a result out, on the harness a small template of a few nodes ([`oracleLoop/graphHop.ts`](../oracleLoop/graphHop.ts)). Its roles are the composition probe's boundary: `state` (`PieceState`: fixture, plan, `things`, `alsoShown`) and `request` (`PieceRequest`), so a hand-written plan is an input, never a pin, and a case's variants are distinct states.
  - **Its corpus** ([`oracleLoop/graphStudy.ts`](../oracleLoop/graphStudy.ts)) is `playByPlay`'s eight cells, each a state element and a request element, its combination the cell's id with `/` made `.` (`OC-20.proposed`). `OC-20.concession` and `OC-20.proposed` render as `OC-20` does, their proposals hidden by the view, so they test the merge: a run names the other six (`PLAY_BY_PLAY_PROMPT_CELLS`).
  - **Its one hop, `playByPlay`,** is two nodes: the prompt (the piece's render of `part.inputs(state, request)`, after the draft's instructions, byte for byte what the piece probe sent) and `readPlayByPlay`, the piece's contract on the render alone, whose output is the merged plan, the new state's. Building the inputs is a function inside each node, and applying the result is the reader's merge, so neither is a node of its own here; a hop with real code on either side has it as nodes.
  - **Its readout** `readPlayByPlay` (an `ActionPlan`) is graded on each cell's **claims** ([`oracleLoop/playByPlayClaims.ts`](../oracleLoop/playByPlayClaims.ts); 2026-12-15): the parts of the cell's look-for code can decide on the merged plan, by the study's action-plan rubrics ([`oracleLoop/planRubrics.ts`](../oracleLoop/planRubrics.ts): `subSteps`, `consequences`, `names`, `revision`, `answered`, `proposalKept`), each finding its step by position (`[0]`, `[0, 0]`), since a revised step takes a new path. Ids are `<combination>:readPlayByPlay:<claim>`; each claim's note says whether it is the look-for's, the look-for's by a close proxy (a handle standing for what it means: no consequence on [table1] for "no sub-step moving [table1]"), or graded by the user's decision (the grip's consequences empty, OC-1 and OC-6). The rest of the look-for is one `byHand` expectation, `…:byHand`, its remainder the note. Rule stances and the looser proxies stay in the reading: a stance is recorded, not graded, and a summary counts outcomes, not values. The cell's whole `lookFor` stays in `playByPlayCells`, its statement.
  - **Its drafts** are the play-by-play's (`oracleLoopDrafts/playByPlay/`): `graph-arm oracle <arm> draft playByPlay <ask>` assembles `<ask>.ask.txt` with no core, and `<ask>+<core>` puts `imaginationCore/<core>.txt` in its slot, as `assemble-draft` does, on the arm's base or the built-in one (Micro at 0.1, a 1024 cap, the explicit wording). Arm `pbp32` holds draft 32, the imagination plan's prompt to beat.
- **`tryToPersist`** ([`../graphRun/tryToPersist/`](../graphRun/tryToPersist/); 2026-12-18): the [try-to-persist node](../../dataSource/actions/tryToPersist/AGENT.md) on the harness, the seed of oracleLoop's stage 3 suite, so named for the prompt rather than the stage, since it grows with each increment. Roles `fixture`, `actorName` and `plan` (`command` until 2026-12-22); nineteen cases, `TP-1` to `TP-19` (TP-19, a pour from the mug on `sideboard`, added 2026-12-22 by the criteriaState plan), on `teaTable`, `teaTableHammerHeld`, `sideboard` and `deepChain`, each a combination, and variants beside them as their own combinations (`TP-2.expanded`, `TP-8.deferred`, `TP-9.deferred`, `TP-19.pbp`, after the oracle study's `OC-20.proposed`), each with its own expectation row (2026-12-22: `TP-2.expanded` an act, the cup to the table and the saucer onto it; `TP-8.deferred` `cannotRecord`, since no tool breaks a cup or brings in an improvised thing; `TP-9.deferred` an act, the tilt met by the pour; `TP-19.pbp`, a play-by-play pour with a step a later one undoes, an act, [coffee1] in [cup1], the mug's round trip graded wrong). **Each combination's input is an action plan** ([`corpusPlans.ts`](../graphRun/tryToPersist/corpusPlans.ts); persistPlanInput, the user, 2026-12-22): fixed corpus content, so the study tunes persist and takes triage's and trial's output formats as given, never their live calls (their errors would count against persist, and their temperature would move its input between runs). The base plans were seeded once from production's triage graph (the triage study's `triageGrounding` template, run as a fresh probe from a one-off local study entry, since a run's roots ride in its payload), then corrected where wrong; a variant's plan is built by the plan's own merge from its base, in the format `playByPlay` or `trial` would hand on. The case's command stays in `corpus.ts` as the words the plan was seeded from. Every node reading the plan renders it through `persistPlanText`, so the render changed every slot on 2026-12-22, and no earlier keep's prompt is reproduced. Four nodes: `scene` (code: the fixture's world folded by `persistSceneOf`), `attempt` (`tryToPersistNode`), `read` (`readPersist`; since 2026-12-21 the study's `readStudyPersist`, production's but under `studyEnd`) and `placed`, its readout (code; oracleLoop stage 3, 2026-12-18): how the run ended and, for an `act`, where each moved thing is after its last move, named as the tools name places (`on table1`, `in cup1`, `you`, `the floor`), a thing moved and put back included (v2, PR-4, the user, 2026-12-18: a host moved out of the way and returned is graded, not hidden; no `persist1` case had one). `placed` exists only to be graded: it maps the reading's ids back to the scene's handles, which a rubric, seeing one node's value, can't, and keeps that out of the production reader; a run that asks for `read` never plans it. **Graded by** the study's rubric `persistEnd` ([`rubrics.ts`](../graphRun/tryToPersist/rubrics.ts)): right where the run ended as the case accepts and, for an `act`, moved exactly the listed things, each to an accepted place. The rows ([`expectations.ts`](../graphRun/tryToPersist/expectations.ts)) replace the prose rubric reviewed before run 1: a border end state is accepted (TP-2's cup taken to you or the floor first, the user), and each row's look-for, read by hand, covers the narration, a refusal's reason, "the floor" and the border lines only the trace shows. **Its mark** is `persist1` (`rollback`, 2026-12-18), 7 of 11 right. Findings: [Tool use](../AGENT.md#9-tool-use). **Its drafts** ([`graphDrafts.ts`](../graphRun/tryToPersist/graphDrafts.ts), 2026-12-18) are the oracleLoop drafts folder's (`oracleLoopDrafts/tryToPersist/`): `graph-arm tryToPersist <arm> draft attempt <draft>` puts `<draft>.wording.json`, the executor's whole wording, in the node's configuration as `wording`, on the arm's base or, as the oracle study's do, the built-in one. A draft that is the built-in wording leaves `wording` out, so the configuration stays the built-in one and its entries usable; `persist1.wording.json` is that wording, the file drafts start from. Arm `onThing` (branched from `persist1`) is the thing-on-a-thing plan's. **Its study node** (`attempt` is `tryToPersistStudyNode`, [`studyNode.ts`](../graphRun/tryToPersist/studyNode.ts), 2026-12-19): production's node, whose tools a draft may swap for a study set by `"studyTools": "requiredHow"` beside its wording, carried in the configuration as `studyTools`; with none it renders as production's, so every earlier entry stays usable. `requiredHow`: `move`'s `how` required over `on`, `in`, `held` (you) and `floor` (the floor), checked against `to`, then handed to production's handler; `requiredHowFloorOn` takes `on` with the floor too. A draft may also ask for a study scene, `"studyScene": "fiction"`: the prompt's scene and each accepted move's scene after in the explicit render's Fiction alone, without its list of things. `"studyScene": "executor"` (2026-12-20) renders them in the executor family (calibration [Scene renders](../AGENT.md), "Composition"), the Fiction and the record's fastening rules, whose sentences a draft words by `"studyRenderTemplates"` (a map of template key to template), checked against the family's slot table when the draft is read and refused without the executor scene. `"studyActor": "handle"` (2026-12-20, with the executor scene and `changePositions`): the actor gets a handle minted as a thing's (`[robin1]`), in the tools' handle table and on their state, so `changePositions` takes it as a place (`held` its only placement; `you` still taken); the held sentence and the answers name it, moving it is refused, and a place naming nothing in the scene is answered as an unknown handle. The `placed` readout still grades "you". `changePositions` (draft 10, 2026-12-20): `changePositions(changes)` takes the things the command leaves somewhere new, each once with its end place (`thing`, `newPlace`, `placement` over the four values); the handler applies them in whatever order the record allows (each pass applies what is legal now, through production's `move` handler, and counts one already so as done), keeps what it applied, answers each change's result and the scene after, and notes the changes it could not make (the latest call's only). It never ends the command: `finish` does, as Micro's judgment, and while the note holds anything a `finish` lists the refused changes and asks to be called again (a double entry), clearing it. A call refused whole for its arguments (a wrong placement, a missing field, a thing twice) is answered as "Not recorded:" and noted the same way, so it meets the double entry too; a hold given with `held` or a name as the place is answered with the place, `you` (2026-12-20, after run 11). Handler changes leave a variant's recorded loops as they ran: a later run is drafted as a new variant. `cannotRecord` stays; its words are the draft's `"studyWording": { "changePositions": … }`, required with it. **A second template, `tryToPersistPrimed`** (2026-12-22, the thingOnAThing plan's "Design: tool ends with criteria"): `scene` → `criteria` → `readCriteria` → `attempt` → `read` → `placed`, graded by the same readout and rows; with two templates the study's runs and grades name one (`--template tryToPersist` for the arms before it). `persistCriteria` ([`persistCriteria.ts`](../graphRun/tryToPersist/persistCriteria.ts)) lists what must be so once the action is done for it to be done as the command says, a requirement already met included, each a short claim, against the scene before (labelled so): things by handle, a thing the action brings into being in words. Its reader reads an empty list as nothing changing, and a handle the scene doesn't have as a thing named in words. It reads two reply shapes (`readPersistCriteria` v4, 2026-12-22): a list of claims, unnamed (the built-in wording's), or a list of `{ claim, name }`, named (draft `c29`'s; the criteriaState plan's CS-3: the call mints each criterion's name, so later tools can refer to it). It refuses a mix, a named claim missing a field or with one empty, and a name used twice. The loop is shown a named claim after its name (`- cup-on-table: [cup1] is on [table1].`) and an unnamed one as before, so earlier loop renders are unchanged. The loop (`tryToPersistPrimedNode`) is the study node as its draft configures it, ending with its tools (`finish` with its double entry, `cannotRecord`) and shown the claims before its instruction; a turn ended with neither terminal call is reminded once (`PRIMED_REMINDER`), then read as unfinished. Its drafts are `<draft>.criteria.json` (`{ instruction }`) for node `criteria`, on the arm's base or its built-in configuration, the built-in wording leaving `wording` out. Arm `primed` (branched from `changePositions2`) runs it. **The criteria-state set** (`"studyTools": "criteriaState"`, 2026-12-22, the criteriaState plan; [`criteriaStateTools.ts`](../graphRun/tryToPersist/criteriaStateTools.ts)), on this template only, with the executor scene and named criteria (`c29`'s shape; the loop's starting state refuses unnamed ones): the loop keeps the claims as a checklist in its state, each open, met or not to be met. Its tools are `changePositions` with an optional `id` on each change (two in one call sharing one are both refused, as is one naming a recorded change), `criteriaMet` (each criterion with the `id`s of the changes it rests on, `[]` where the scene already shows it; it stays open, with the reason, on a change not recorded, unknown or superseded), `cannotMeet` (each with its reason) and `narrate` (`finish` under another name, refused while a criterion is open). Code decides the outcome: `cannotMeet` ends the command as `cannotRecord` with those criteria's reasons, and `narrate` ends it as an act. Each recorded change writes keys (a move, its thing's place); a later change writing the same key supersedes it and reopens the criteria resting on it. The answers of `changePositions` and `criteriaMet` end with the phase line (the criteria still open, or the call to narrate), after the scene; the reminder names what the checklist still needs. The round runs the scene's calls first, then `criteriaMet`, `cannotMeet` and `narrate` (`rank`), and the loop stops once the command has ended (`done`), so a case can end in one round. Every other configuration's start, tools, reminder and round are unchanged, so the node's version stays. Its draft words the new tools in `studyWording` (`criteriaMet`, `cannotMeet`, `narrate`, and `changePositions`'s `id`), checked when the draft is read. The template's `read` is the study's reader (`readStudyPersist`, production's reading of the study node's output). **A third template, `tryToPersistPlanChecklist`** (2026-12-22, the criteriaState plan's "Design: the plan as the checklist"; [`planChecklist.ts`](../graphRun/tryToPersist/planChecklist.ts)): `scene` → `attempt` → `read` → `placed`, with no criteria call, graded by the same readout and rows. Its loop (`tryToPersistPlanChecklistNode`, under `"studyTools": "planChecklist"` only, which no other node runs) keeps the action plan as its checklist. Code builds one entry per step (the player's and every sub-step) and per consequence in persist's view, each with a short id (`s1`, `s1.2`, `s1.2.c1`), and the plan's render shows the id after the entry's kind (persist's view under `everyStep`, [`persistPlanView.ts`](../../dataSource/actions/tryToPersist/persistPlanView.ts)). Intents, concerns, a possibility's branches and improvised things are context. Its tools are `changePositions` with ids, `markMet` (an entry with the changes it rests on, `[]` where it already holds), `markMethod` (a sub-step whose effect the record doesn't keep, with its `why`; the plan's own step and a consequence are refused), `cannotMeet` over entries and `narrate`, accepted once every entry is met or method. The two checklist sets share one platform ([`criteriaStateTools.ts`](../graphRun/tryToPersist/criteriaStateTools.ts)): the handlers, supersession, the phase line, the reminder, `rank` and `done` take a words record (`CRITERIA_WORDS`, `PLAN_WORDS`), so the criteria set's answers are unchanged. Its draft words `markMet`, `markMethod`, `cannotMeet` (`entries`, `entry`) and `narrate` in `studyWording`, checked when the draft is read; draft 33 is the first. **A fourth template, `tryToPersistPairedMoves`** (2026-12-23, the paired-moves proof of concept, drafts 34 to 37; [`pairedMoves.ts`](../graphRun/tryToPersist/pairedMoves.ts)): the same nodes as the third, under `"studyTools": "pairedMoves"` only. Its checklist is the plan's leaves (the user, after run 35): a step with sub-steps is the heading of its sub-section in the render (`To <says>:`; persist's view under `leaves`), with no id and no status, and only entries get ids, steps and consequences numbered apart in render order (`s1`…, `c1`…). Each change names the entries it carries out in a required, non-empty `marksMet`, with no `id`, and a recorded change checks them off; a call with a change naming no entry, or an unknown one, is refused whole. `alreadyHolds` (any entry, with its `why`) and `markMethod` (any step, the plan's own included; never a consequence) check off entries that need no change; `alreadyHolds` is refused on an entry a refused change claimed. Supersession is keyed by change: a later change moving the same thing reopens the entries the earlier one checked off. Its draft words `changePositions`'s `marksMet`, `alreadyHolds`, `markMethod`, `cannotMeet` over entries and `narrate`; draft 34 is the first, on arm `pairedMoves`. Runs 34 to 37 on six cases, none kept: the pairing is feasible, but the answers code can't check carried the losses ([calibration `AGENT.md`](../AGENT.md#9-tool-use), "On paired moves"). **A fifth template, `tryToPersistLastingSplit`** (2026-12-23, the lastingSplit plan, Slice 1; [`lastingSplit.ts`](../graphRun/tryToPersist/lastingSplit.ts)), under `"studyTools": "lastingSplit"` only. It has two nodes the others lack:
- **`classify`**, a code node (v3, 2026-12-26: its entries' `effect` renamed `durability`; v2 2026-12-25): the plan taken in as persist's own class, `PersistPlan`, with the template's merge hooks, and the case's hand verdicts written onto it by `ClassifyBinder` ([`classifyBinder.ts`](../graphRun/tryToPersist/classifyBinder.ts)), which its built-in configuration names; a verdict for no step without sub-steps, or a leaf left without one, refuses it. It reads a fifth role, **`effects`** (`<case>.effects`, kind `effects`, `tryToPersistEffects` in [`corpusPlans.ts`](../graphRun/tryToPersist/corpusPlans.ts)), which only the seven cases it runs carry (TP-1, TP-3, TP-4, TP-5, TP-8, `TP-2.expanded`, `TP-19.pbp`). A role no template reads is never consumed, so the other templates' entries stand.
- **`placed`** as **`netPlaced`**: `placementOf` over production's `netMoves`, so a thing is listed only where its net place differs from where it began (LS-2). The other templates keep PR-4's `placed`.

Its set is paired moves' `changePositions` without supersession, beside `assertPositions`, an assertion code checks in the dry run, in call order, writing nothing; then `cannotMeet` and `narrate`. It has no `markMethod` and no `alreadyHolds`. Its draft words `changePositions`'s `marksMet`, `assertPositions`, `cannotMeet` over entries and `narrate`, and is refused with words for `alreadyHolds` or `markMethod`. Draft 38 is the first, on arm `lastingSplit`. **Deleted 2026-12-22** (the user): the ending in the reply (`studyEnd`), the separate evaluations (`persistEvaluate`, `persistCriteriaCheck`), the moves guard and their three templates (`tryToPersistEvaluated`, `tryToPersistCriteria`, `tryToPersistCriteriaChecked`), with arms `evaluated` and `criteria` and keep `evaluated1`. What they taught is in [Tool use](../AGENT.md#9-tool-use); the code is in git history before that date, and the drafts and notes stay in `oracleLoopDrafts/tryToPersist/`. Two study sets may share a spec, and the render check covers specs, not handlers: a set is never swapped under a variant that has entries. Each option is retired when a draft using it is kept or abandoned.
- **`durability`** ([`../graphRun/durability/`](../graphRun/durability/); 2026-12-29, the durabilityFanOut plan's Slice 2): the durability classifier, a plan's leaf steps each judged `durable` or `transient` (the lastingSplit plan's LS-5 and LS-10). **Its corpus** is the cases of [`durabilityCorpus.ts`](../graphRun/tryToPersist/durabilityCorpus.ts), one combination each, its one role `plan`: no fixture, since a step is judged by the kind of change, never against a scene. **The user's verdicts are its expectations**, not a role, since no node reads them: one per leaf on the `durability` readout (`Listed<DurabilityReading>`), found by the leaf's path (`of.path`) and graded by the generic `oneOf` on its `durability`, so a sample counts each leaf apart and an unread reply is wrong; 70 in all, with two named totals, `durable` and `transient`. **Three templates**, each ending in `durability`: `durabilityFanOut` (`leaves`, a code node listing the plan's leaves by path; `judge`, a list of the classifier prompt, its render in cached segments, the instruction, the plan where the draft asks for it, the leaf; and `durability`, the fan-in reading each one-word reply), `durabilityFanOutWarm` (the same, `judge` under `order: 'firstThenRest'`) and `durabilitySweep` (one call, `judgeAll`, every leaf numbered, a line `<n>: <word>` each, read onto the same list). **Its drafts** ([`graphDrafts.ts`](../graphRun/durability/graphDrafts.ts)) are `oracleLoopDrafts/durability/<draft>.durability.json`: a whole wording (`instruction`, `leafReply`, `sweepReply`) and `"planContext": true` where the plan's render is shown, configuring `judge` and `judgeAll` alike, so the fan-out and the sweep share the instruction; draft 1 is the built-in wording, `1p` the same with the plan.
- **`toolLoopSmoke`** ([`../graphRun/toolLoopSmoke/`](../graphRun/toolLoopSmoke/)): the graph library's prompt with tools on the harness, over the tool-loop probe's tea-table fixture and its six cases (`TL-C1` to `TL-C5`, roles `fixture` and `case`). Three nodes: `scene` (code: the fixture's `SceneModel`, passed on whole), `moves` (a `toolLoopNode` rendering that scene into the probe's prompt, byte for byte, and taking it as its tools' starting state with the case's refusals; Micro, temperature 0, `topK` 1, 5 rounds) and `readMoves` (the moves the stub accepted, the stop, the rounds). No expectations and empty readouts: the probe grades refused calls, which only the trace holds, so a run is read by hand from the response. Its records are not kept (a stub test's aren't; rerun it at will).

## The CLIs

From `lambda/ephemera/`, under the calibration profile. Each is a command of the one `calibration` script (calibration's [Commands](../AGENT.md#commands)):

```
AWS_PROFILE=<profile> CALIBRATION_FUNCTION=<function name> npm run calibration -- graph-run <study> <arm> --terminals <node,…> \
  [--template <id>] [--combinations <id,…>] [--pins <node=golden|node=named:name,…>] [--variants <node=variant,…>] \
  [--per-call <n>] [--gap <seconds>] [--probe <configurations.json> --out <file.json> [--fresh]] [--dry-run]
npm run calibration -- graph-coverage <study> <arm> --terminals <node,…> […] [--dry-run]
```

```
npm run calibration -- graph-grade <study> <arm> --terminals <node,…> […] [--label <text>] [--no-write]
AWS_PROFILE=<profile> CALIBRATION_FUNCTION=<function name> npm run calibration -- graph-grade … --sample <n> --extent node|chain [--scratch]
npm run calibration -- graph-read <study> <arm> ledger | compare <id> <id> … | tally <node> [--path <p>] | preview <node> […] | shape <node>
npm run calibration -- graph-keep <study> <arm> keep <id> --reason <text> --kind highWater|openQuestion|rollback | release <id> | regrade <id> [--label <text>] [--no-write]
npm run calibration -- graph-keep <study> <new arm> branch <keep id>
npm run calibration -- graph-promote <study> <arm> --node <node> --combinations <id,…> [--pins …] [--variants …] [--named <name>] [--note <text>]
npm run calibration -- graph-size [<study> [<arm>]]
npm run calibration -- graph-arm <study> <arm> draft <node> <draft> [--variant <name>]
npm run calibration -- graph-arm <study> <arm> merge <node> <variant> [--template <id>] [--keep <variant,…>] [--no-write] [--force]
npm run calibration -- graph-arm <study> <arm> prune [--template <id>] [--no-write] [--force]
AWS_PROFILE=<profile> CALIBRATION_FUNCTION=<function name> npm run calibration -- graph-arm <study> <arm> prune --dry-run --terminals <node,…> […]
```

- `graph-run` prints each batch (its calls, and its slots counted by what became of them), then any `unpaired` pins and warnings. It exits 1 on a refusal or a failed batch. `--out` writes the responses.
- `graph-coverage` prints the counts, then every pin and slot that is not valid or fresh, with its reasons. It invokes the lambda only for `--dry-run`.
- `graph-grade` prints the totals (a sample's with each sample's beside them), then every verdict that isn't right, with what was given (from memory: the measurement doesn't record it), then unreached expectations, those not provided (a line per readout), and warnings; it writes the measurement unless `--no-write`. Only `--sample` invokes the lambda. `--scratch`, refused without `--sample`, writes the sample's scratch too, and names its path.
- `graph-size` prints the size report for every study, or one, or one arm (see Size).
- `graph-arm draft` prints the node, base or variant, and its configuration hash before and after ("unchanged" where they are equal). `merge` and `prune` print what they moved and removed, each removal with its reason, the sample scratch files a prune deleted (or would), and the size line; they exit 1 when refused for a measurement.
- `graph-read`, `graph-keep`, `graph-promote`, `graph-size`, and `graph-arm` but for `prune --dry-run`, never invoke the lambda. `graph-promote` needs `--combinations`: promotion is never by default.

## Not yet here

- **The oracle's other pieces as hops** (`consequences`, `ruleCell`, the trial's stages), each when its plan resumes (booked on the imagination and trialQuestion plans); the composition probe is booked on the oracleLoop plan as the executor's second generation. Triage's arm pieces are out of the probe's registry since 2026-12-14 but still render and read the graph's nodes, from [`unregisteredPieces.ts`](../oraclePieces/triage/unregisteredPieces.ts), until their home is settled. Pruning measurements and deleting an arm's set stay manual until the size shows those acts being skipped.

## Tests

From `lambda/ephemera/`: `npm run test -- --watchAll=false calibration/graphHarness calibration/graphRun calibration/oraclePieces/triage/graph calibration/oracleLoop/graph </dev/null` (the third matches triage's `graphRecords`, `graphRubrics` and `graphArm` tests, the last the oracle study's `graphHop` and `planRubrics` tests: each cell's claims and remainder, the rubrics on small plans (a revised step found by position), the byte-for-byte prompt, the states through JSON, the reader against the probe's contract, and a run through the lambda's handler to a measurement, and a sample of it whose scratch holds each reply and merged plan; `graphArm` branches an arm from r2's keep, runs a match variant answered from the keep's replies by render hash (a call r2 never made is refused, as it was), merges it, and grades r2's marks again, and `keeps.test.ts` re-grades every study's committed keeps to their kept totals, with nothing unreached). `versions.test.ts` covers the hashes; `readouts.test.ts` the readouts, their type checks (`@ts-expect-error`, which ts-jest checks), and every study's names. The store tests write to a temporary directory. The `runGraph` tests route `send` through `handleGraphRun` in process, with a fake model call.

## Navigation

- Parent: [`../AGENT.md`](../AGENT.md) (calibration).
- The library: [`../../llm/graph/AGENT.md`](../../llm/graph/AGENT.md).
