# Graph harness records - AGENT

`calibration/graphHarness/` holds the **graph harness's records**: the three layers that a run over the [graph library](../../llm/graph/AGENT.md) reads and writes, and the reports built from them. It is local-side and harness-only. The library never imports it, so the library stays usable in production. It serves the [graph harness plan](../../../../taskPlanning/lambda/ephemera/AGENT.graphHarness.planning.md), and implements the records section of [its model](../../../../taskPlanning/lambda/ephemera/AGENT.graphHarness.model.md#the-three-layers-records).

## Scope (key files)

- [`records.ts`](records.ts): the record types.
- [`versions.ts`](versions.ts): the hand-written layers' versions, by hash.
- [`store.ts`](store.ts): `recordStore(root)`, the layers tools write, as JSON files.
- [`context.ts`](context.ts): `slotsContext`, the real `SlotsContext` over a study's records.
- [`coverage.ts`](coverage.ts): `codeEntryStanding`, which judges whether a code entry is fresh, and `coverage`, the coverage report.
- [`runGraph.ts`](runGraph.ts): the local side of a run: candidates, batches, recording, warnings.
- [`replayImport.ts`](replayImport.ts): importing recorded replies as a run whose model is the record.
- [`rubrics.ts`](rubrics.ts) and [`grade.ts`](grade.ts): grading into measurements, and sampling.
- [`read.ts`](read.ts): the reading tools (the ledger, comparison, tallies, render previews, and an entry's whole shape).
- [`archive.ts`](archive.ts): keeping, releasing and re-grading.
- [`hand.ts`](hand.ts): hand verdicts: the sheet, the recorder, and carrying them through a regrade.
- [`promote.ts`](promote.ts): promotion to a golden or a named input.
- [`workingSet.ts`](workingSet.ts): edits to an arm: a draft into a node's configuration, the merge of a variant, and prune.
- [`size.ts`](size.ts): the records' size, the sensor for retention.
- [`readouts.ts`](readouts.ts): a study's readouts, the nodes it judges a graph by, and its expectations made from rows keyed by them.
- [`studies.ts`](studies.ts): the studies the CLIs know.
- [`graphArgs.ts`](graphArgs.ts) and the `graph*Cli.ts` files: the CLIs, each a `main(args)` in calibration's [command table](../AGENT.md#commands).
- The lambda side is [`../graphRun/`](../graphRun/): the `GraphRun` event ([calibration AGENT.md](../AGENT.md#graph-run)), the template registry, and the smoke study.
- A study's own files sit beside the study. Triage's are in [`oraclePieces/triage/`](../oraclePieces/triage/): `graphRecords.ts` (its corpus split into records), `graphRubrics.ts`, `graphNodes.ts` and `graphTemplates.ts`, `graphImport.ts` with its CLI, and `graphDrafts.ts`, its drafts as configurations (see Studies). The oracle study's are in [`oracleLoop/`](../oracleLoop/): `graphHop.ts` (its hops' nodes and templates) and `graphStudy.ts` (its corpus of states, readouts and drafts).

## The three layers

| Layer | Records | Written by | Stability |
| --- | --- | --- | --- |
| **Corpus** | `CorpusElement` (id, kind, version, content) and `Combination` (id, role -> element id) | hand, in TypeScript (versioned by the harness) | most stable |
| **Expectations** | `Golden`, `NamedInput`, `Expectation` (an optional `Matcher`, plus a `RubricRef`) | goldens and named inputs by tools; expectations by hand, in TypeScript | middle |
| **Results** | `Entry` (one per slot), `Measurement` | tools | most dynamic |

### Corpus

- **The harness never looks inside an element.** Element kinds are open-ended (`scene`, `command`, …).
- **A combination is the full set of root inputs** for one case.
- **A combination id names a slot and a folder** (`slotId` joins node, combination and shape with `|`; the store files an entry under its combination), so `versionedCorpus` refuses one holding `|`, `/` or `\`, or starting with a dot (`combinationIdProblems`; 8d1, where `OC-20/proposed` would have nested a folder). A study maps such ids, keeping the original as the row's `from`.

### Versions

An element's or an expectation's version is a hash of what it says ([`versions.ts`](versions.ts); the user, 2026-12-13), as prompt entries and shapes are judged by hash.
- **A study writes its records without versions** (`AuthoredElement`, `AuthoredExpectation`); the harness versions them as the study is registered (`versioned` in [`studies.ts`](studies.ts)).
- **What is hashed:** an element's kind and content; an expectation's node, combination, matcher and rubric. Its `note` and `from` are for reading, so editing them changes no version.
- **Why a hash, not a counter:** these versions are compared only for equality (an entry's consumed element in freshness and the archive, a verdict's expectation in `compare`), so a counter's order bought nothing, and a hash can't be left unbumped: no versions file, check or bump command.
- **Reports show a version after `@`** (`scene teaTable@c7a8e8e44fd817f0`); goldens keep their numbered versions (`v2`), since tools write them and keep their history as files.
- **The corpus stays in each study's TypeScript** (triage's `corpus.ts`, the user, 2026-12-13): one working set shared by every arm, edited in place. A kept verdict names the expectation version it was graded against, and a keep copies those expectations (see The archive), so an old mark's rows survive an edit. Records written out as files are left for the first piece whose corpus a tool writes.

### Expectations

- **A golden** is one current version per node and combination; older versions are kept as history.
  - **Contract:** a code node's golden records the code version it was written under (`contract.codeVersion`).
  - **`over`:** a list node's golden records the list it was written over, for the pairing check.
- **A named input** is kept on purpose but makes no claim to be right. It is never graded against.
- **An expectation** names a rubric, which is code, and carries that rubric's data. On a list node, a matcher reads the output element alone (`'of.part'`). An expectation with no node is a note on the whole combination, read by hand (`byHand`).
- **Its node is one of the study's readouts** (below): a study's expectations are made from its rows by the readouts, never by a table of its own.

### Readouts

The output side of the interface between a corpus and a graph, as a template's roles (`defineTemplate<Roles>`) are its input side ([`readouts.ts`](readouts.ts); the graph harness plan's 8c4, the user's, 2026-12-14). Before them, triage's rows held a field per expectation (`branch`, `route`, …), tied to their nodes only by a table in its `graphRecords.ts`, so a node renamed read as "unreached", as a node a template lacks does.
- **A readout** is a node name, the output type its expectations read, whether a template may lack it (`optional`), and `expect`, which makes a row's value for it into expectations (rubric, `at`, matcher, a suffix where it makes several, and a note for reading: a `byHand` readout's look-for), and optionally `present`, how its output reads on a hand-verdict sheet (JSON where absent; the oracle study's plan as the generator's plan text). A study declares them in one object, in the order a row's expectations are listed: triage's in [`oraclePieces/triage/graphReadouts.ts`](../oraclePieces/triage/graphReadouts.ts), smoke's in its `expectations.ts`, the oracle study's in [`oracleLoop/graphStudy.ts`](../oracleLoop/graphStudy.ts).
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

- **A measurement** keeps grades and references to the entries graded (`graded`), not copies of the outputs.
- **It also names the slots it graded with no entry** (`unfilled`, by combination, their keys; empty for a sample), so a regrade grades the same slots, filled or not.

## On disk (GH-7)

A study's root holds what tools write. The hand-written layers are TypeScript modules belonging to the study.

```
expectations/goldens/<node>/<combination>/v<n>.json         committed; the highest n is current
expectations/named/<node>/<combination>/<name>.json         committed
arms/<arm>/config/<node>.json                               committed: the node's base and variants (NodeConfigurations)
arms/<arm>/workingSet/<node>[@variant]/<combination>/<shape id>.json     ignored: one entry per slot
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
   - **A code entry recomputed unchanged is left as it was, too**, with its observation time: the same output (or refusal), code version, configuration and things consumed (the build aside). Code nodes always run (the cost rule), but a rerun that observes nothing new writes nothing, so measurements and keeps that name the entry still resolve; it is counted `unchanged`.
     - Its downstream recorded the run's new time as what it consumed. Outcomes are recorded in plan order, each after what it reads, and each entry's consumed references are named by the time its slot kept, so the downstream entry is unchanged too where its own output is. This translates which of two identical entries is named, never what was read.
   - A blocked slot writes nothing.
   - A failed batch (a timeout, a refusal) is reported, and the batches before it stay recorded.
5. **Warnings:**
   - **The deploy is behind or ahead:** the lambda's code versions differ from the working tree's.
   - **A missed bump (GH-9):** the arm's `workingSet/.build.json` holds the last build recorded from. A new build with no code version changed warns that a code node whose output could differ needs a bump. It warns only; nothing is marked stale.

**A refresh** (`refresh`, GH-8's "rerun and replace"): no candidates are sent, so every prompt slot is called afresh and its entry replaced, as a repeat would not be (GH-10). It records, as a run does. It is an option of `runGraph`, not of the CLI; an import is one (below).

**Three runs record nothing:**
- **A probe run** (`probe`): its configurations override the arm's, which is the GH-9 experiment.
- **A dry run** (`dryRun`): it gives `promptStanding` for the coverage report, and every prompt slot's renders, fresh or stale, for a preview.
- **A sample** (`sample`, GH-10): the request run again, its outputs graded and then discarded (see Grading).

## Importing

[`importByReplay`](replayImport.ts) brings replies a study already has (a probe batch's) into an arm's working set as a refresh run whose model call is a lookup: the exact text a call of that row would send, to the reply the batch recorded for it. No model is called, and nothing is invoked: it runs `handleGraphRun` in process, one combination an invocation, each answered from its own row's replies alone (two rows may send the same text and have had different replies). So every entry's provenance (render hash, consumed, configuration, code version) is the library's, as a live run's would be, and every code node reads the replies as it reads a live run's.

- **A lookup is recorded** (the batch sent this text and got this reply, or this error), **not asked** (the batch never made this call for the row; the call is refused, as the old tools saw a missing call), or **a miss** (the graph would send a text the batch never sent, though it made calls for that row; or one text had two replies; or a recorded reply is never asked for).
- **A miss fails the import whole:** the graph would pair a reply with a prompt it never answered. So a first pass, a probe under the import's configurations, records nothing and finds every miss; only with none are the configurations written into the arm's `config/` and a refresh run recorded.
- **An import is a refresh:** it replaces the arm's entries in every slot it reaches, so keep a measurement first if its lineage is wanted.
- **A study supplies the replay entries and configurations.** Triage's ([`graphImport.ts`](../oraclePieces/triage/graphImport.ts), recipes `fm3h-r1`, `fm3h-r2`, `gs3b`, `g60`, `g60c2`, `g60c3`, `g41`) reads its committed batches and the drafts' instructions, renders each call by its old piece over its batch's options, and checks each draft's instructions against the hash its batch recorded. Its acceptance test ([`graphAcceptance.test.ts`](../oraclePieces/triage/graphAcceptance.test.ts)) imports all seven and reproduces 30 / 32, 32 / 34, 30 / 36, G60's 29 / 33, 29 / 32, 29 / 31 and G41's 33 / 34 with no call, row by row as `combine-triage` reads the same batches.
- **The render is today's.** A batch recorded its instructions' hash, not its render's, so each reply is paired with the render today's code gives its row, as `combine-triage` always read it until it was retired (2026-12-14). Where the render changed after a batch ran, the entries still read fresh (the instructions match), but a rerun of the arm sends a different text, and its first mark may move for that reason, not sampling's. Each such keep's reason says so (G60's and G41's, 2026-12-13).

## Grading (GH-1, GH-2, GH-10)

**Verdicts are derived, locally.** Production runs the same graph and never grades, so graders run here, over what a run recorded.

**Rubrics are named code** ([`rubrics.ts`](rubrics.ts)); the expectation holds the rubric's data. A rubric gives `right`, `wrong` or `ungraded`, with an optional note.
- **`oneOf`:** the value, or its field at the dotted path `at` (the join's `kind` beside its rules), is one of `values`, compared as canonical JSON.
- **`perHandle`:** the value is a list of things judged (`{ handle, verdict }`). It is right where every listed handle that was judged has an accepted verdict. A listed handle not judged (the node was never asked it: triage's suitability judges only what the match found) and a judged handle that isn't listed are tallied in the note, not graded. Confirmed on real triage outputs in the plan's step 7, where a listed handle not judged had been counted wrong.
- **`byHand`:** never derived, so always `ungraded`; its note is shown for reading, and a person records the verdict (Hand verdicts). On a node, a refused output is `refused` as for any rubric, so a reply that fails its reader's form check needs no hand verdict.
- **A study's own rubrics** sit beside these. Triage's `acceptedGrounding` is in [`oraclePieces/triage/graphRubrics.ts`](../oraclePieces/triage/graphRubrics.ts); on real outputs (step 7) its verdicts agree row by row with `combine-triage`'s.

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

**The measurement** records the entries graded by reference (`graded`: slot id to observation time and render hash), the build, the template and request, every verdict, and the totals.
- **Totals:** the study's named `summaries`, in code (`summaryOver(picks)` makes one), and each node's own tally beside them (`node:<id>`). Whole-system totals stay on the whole.
- **Stale code entries** are graded as recorded and named in the warnings: a run refreshes them.

**Hand verdicts** ([`hand.ts`](hand.ts); the graph harness plan's 8d1): a person grades a measurement's ungraded `byHand` verdicts on a sheet.
- **`handSheet`** lists them, in the measurement's order: each verdict's combination, expectation (and element or sample), its look-for (the expectation's note), the output as lines (its readout's `present`, else JSON), and blank `outcome` and `note`.
- **`recordHand`** writes a filled sheet into the measurement: each row's outcome (`right` or `wrong`) on its verdict, marked `byHand: { reader: 'user', recordedAt, text? }` with the note as `text`, and the totals recomputed. A blank row is skipped; a verdict graded by hand may be graded again. Refused whole, nothing written, for another study's or arm's sheet, an outcome that is neither, a row naming no hand verdict, or a **kept measurement**: a keep doesn't change, so grade first, then keep.
- **A regrade carries them forward** (`carryHandVerdicts`) where it gives the same verdict `ungraded` against the same expectation version: it grades the original's own entries, so an ungraded verdict there read the same output. One whose expectation changed (a note alone changes no version) or whose entry is gone is dropped and named (`handDropped`), so a kept measurement graded by hand regrades to its own totals.

**Sampling** (`sample`, GH-10): the request run `times` more on the lambda, recording nothing, each run graded into one measurement (`kind: 'sample'`, each verdict with its `sample`), and its outputs discarded.
- **`extent: 'node'`** sends every prompt slot's entry as a candidate except the terminals', so only the prompt nodes named among the terminals vary. With none among them it is refused, since nothing would vary.
- **`extent: 'chain'`** sends no candidates, so the whole chain runs live.
- A slot a sample reused is graded on its entry.

## Reading

[`read.ts`](read.ts), behind `graph-read`; every view prints markdown.
- **`ledger`:** an arm's measurements, oldest first: id, label, when, kind, build, totals and keep. Drafts' notes cite a measurement by its id.
- **`compare <id> <id> …`:** for each combination, expectation and element, the outcome in each measurement, a sample's outcomes joined; only the rows that moved, then the totals side by side. A measurement graded under another version of an expectation than the first is marked with it (`right (v2)`).
- **`tally <node> [--path p]`:** a node's outputs across the working set, each distinct value (at a path; each element's, for a list) with its count and combinations, and each refusal by its problem, most frequent first. A piece-specific tally is a study summary.
- **`preview <node>`:** the render each of the node's slots would send now. A dry run in process, on the working tree's code: a fresh slot shows its render rebuilt, the text its reply was sent (the hashes match); a stale one the render it would send, beside the hash its entry records, since no text is recorded. `graph-coverage --dry-run` checks against the deployed code. Once a node's builder code changes, its old renders can't be rebuilt.
- **`shape <node>`:** each distinct shape among the node's entries, once: its id, the combinations recorded under it, and its readable form, read through the upstream entries' records (`shapeOf`, `shapesOfNode`). An upstream slot with no entry (one blocked, stranded by a template edit, or swept) is named under "Not followed". A flat search of the working set finds one level of the graph; deeper questions go through this view.

## The archive (GH-8)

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

- **`keep`** names its reason and its kind: `highWater`, `openQuestion` or `rollback`, GH-8's three. It walks `consumed` from each graded entry through upstream entries, golden versions, named inputs and elements, and marks the keep on the arm's measurement.
- **A keep is refused where any of the lineage has left the working set**, naming what is gone: a replaced entry can't be reconstructed (GH-8's trade). Likewise where an expectation it graded has been edited since: regrade it, and keep the regrade, so the rows a keep copies are the rows it was graded against. A rerun that changes nothing leaves the entries in place (see Running), so only a real change takes a measurement's lineage away.
- **`release`** deletes a keep and clears it from the measurement. Leaving the archive is deliberate too.
- **`regrade`** grades a measurement's slots again under the study's current expectations ("the rows of the day"), from the working set where their entries are still there, else from the archive, into a new measurement labelled `regrade of …`. The slots are the original's, filled or not: one in its `unfilled` is `noEntry` again, and so is one whose entry is in neither place (reported, too), so the totals count what the original counted (2026-12-14). [`keeps.test.ts`](keeps.test.ts) re-grades every study's committed keeps and requires the totals each was kept with, nothing unreached and no hand verdict dropped: the sensor for drift between grading and re-grading (triage's alone until 8d1).
- **`branch`** starts a new arm from a keep (GH-7): every entry of the keep's lineage written into the new arm's working set, each in its slot, and the keep's `config.json` into its `config/`, so its entries are as fresh as when kept and nothing is rerun. Refused where the keep isn't there, holds no `config.json` (one kept before keeps copied it: keep its measurement again), or the arm exists. A new line of inquiry branches from a high-water mark this way, rather than from a working set.

## Promotion (GH-5)

**`promote`** is the user's deliberate act: the entry in the slot a request plans for a node, its pins and variants picking the slot, written for each named combination as:
- **a golden**, the node's next version, with `from` (the slot and observation time); or
- **a named input** (`named`), with no claim that it is right.

A code node's record carries the code version it was written under (`contract`), and a list node's the list it was written over (`over`, from the library's `overFor`), so the pairing check can compare it with a later run's. A refused entry, or a missing one, is refused, and nothing is written.

## Arms: drafts, merge and prune

[`workingSet.ts`](workingSet.ts), behind `graph-arm`. An arm's `config/` holds each node's base and variants; these are the edits to it, and to the working set they leave behind (GH-4's "Variants and the merge", GH-8).

**A draft** (`draftIntoArm`) writes a node's base, or a named variant, from a study's draft files (the study's `drafts`: its folder, and what a draft makes of the node's current base). The harness never looks inside a configuration.
- **Into the base** is GH-9's new instructions: the render check stales the node's entries, and the next run overwrites them in their slots.
- **Into a variant** is a draft beside the base: a run names it (`--variants match=7c`) and gets slots of its own, below it too, so the base's entries stay.
- `setNodeConfiguration` does the write, keeping the node's other configurations, and gives the configuration hashes before and after.
- Refused for a study with no drafts, a node in none of its templates, or what the study refuses (triage: a code node, a node the arm has no base for yet, a draft's missing files).

**The merge** (`merge`) adopts a variant as the node's base:
1. **Config:** the variant's configuration becomes the base. The variant goes, and so do its siblings, unless named to keep.
2. **The move:** every entry under `node@variant` moves into the unlabelled slot, and every entry below it is relabelled. Its shape record names the moved entry instead, its shape id is recomputed from the record, and its `consumed` names the moved entries. This repeats until nothing changes, since an entry reading two moved ones is right only once both are renamed. A moved entry replaces the base's entry in its slot. Nothing is rerun: the merged configuration is the base's now, so a prompt entry renders the text it was sent, and a code entry carries the base's configuration hash.
3. **The sweep:** everything that names a dropped variant, at any depth (prune's unreachable and stranded rules, below), and the stale code entries of the merged node and the nodes below it.

**Prune** (`prune`) deletes the entries that can't be used again, until none is left, since removing one can strand what read it:
- **unreachable:** under a variant the arm's config no longer has, or a node in none of the study's templates (the size sensor's rule, `unreachableReason`), or reading such a variant one level up;
- **stranded:** something it consumed sits in a slot now empty;
- **stale code entries:** stale by contract or by shape (`codeEntryStanding`);
- **stale prompt entries:** only given a dry run's findings (`--dry-run`, as `graph-coverage`'s), since the render check is the lambda's. Without one, prompt entries are kept and counted as unchecked.

**Both:**
- **Refused while an unkept measurement names an entry they would remove or move,** unless forced. Keep the measurement first (`graph-keep keep`); a kept one's lineage is in the archive already.
- **They need the arm's template** (`--template`, where the study has several): an arm doesn't record it, and one node id can be different code in two templates (triage's `buildGrounding`).
- **They write unless `--no-write`**, which reports what they would do.

## Size (GH-8)

Retention works only through deliberate acts: keeping and releasing, pruning measurements, deleting an arm's set when it graduates, merging variants. [`size.ts`](size.ts) is the sensor that shows when one is being skipped. Each figure points at an act:

| Figure | Where | The act it informs |
| --- | --- | --- |
| **Unreachable entries:** under a variant the arm's `config/` no longer has, or a node none of the study's templates has | working set | delete them: a merge or a template edit leaves them, since `writeEntry` replaces only within a slot |
| **Unkept measurements**, and the oldest | `measurements/` | prune drafts' grades deliberately |
| **Keeps**, open questions first, oldest first, each with its reason, age, entries and size | `archive/` | release one whose question has closed |
| **Bytes duplicated across keeps:** the same entry (slot and observation time) copied into several | `archive/` | whether keeps should share entries rather than each copy them |
| **Copies:** a part of an entry's output equal to a part of an upstream entry's output it read (by `consumed`), by node, path and source | working set | carry the value on a port instead of in the output (a node outputs what it computed; [the library's rule](../../llm/graph/AGENT.md#node-types)) |

- **Also shown:** each arm's working set by node; slot directories holding several shapes (often legitimate: a pinned upstream beside a live one); goldens, with older versions apart; named inputs by name.
- **Committed and ignored are told apart** (GH-7): working sets are local and replaced; everything else stays in git's history.
- **Bytes are raw sizes on disk** (pretty-printed JSON), not git's packed size, which is 10 to 25 times smaller for these records; the packed estimate below stands in for it.
- **The packed estimate:** committed records also carry an estimate of what git keeps: each file's gzip size at level 9, summed, working sets left out (`packedEstimate`). It is close for a keep alone (triage's r1: 87 KiB estimated, 95 KiB packed by `git gc --aggressive`) and an upper bound for related keeps, since gzip reads file by file and git's packing shares across them (r2: 87 KiB estimated, +32 KiB packed after r1; the study 287 KiB estimated, 166 KiB packed). Shown per keep, for the study's committed records, and in `sizeLine` ("committed 4.2 MB (≈287 KB packed)").
- **The setpoints** (`SIZE_SETPOINTS`, on the estimate; values approved by the user, 2026-12-12, from triage's first keeps), each with its act:

  | Setpoint | The act it calls for |
  | --- | --- |
  | **A keep over 150 KiB** | before committing it, find why it is large (copies, a wider lineage than meant, a node storing bulk): compact, or keep less |
  | **A study's committed records over 1 MiB** | release keeps whose question has closed, and prune unkept measurements |

  Crossing one warns, in the report's "Over setpoint" and at the end of `sizeLine`, so `graph-keep keep` shows it while the keep is still uncommitted; it refuses nothing, since whether a large keep is worth it is a deliberate act.
- **The acts:** `release`, by hand; unreachable entries swept by `graph-arm prune` (and by a merge's sweep), by the same rule as the sensor's (`unreachableReason`). Pruning measurements and deleting an arm's set are still by hand.
- **How copies are found:** every part of the upstream outputs (the whole, each field, each element, down) at or above `COPY_THRESHOLD`, 64 bytes of compact JSON, is hashed by its canonical JSON; the entry's own output is walked from the top, and a part found is counted whole, in compact bytes, and not looked into. A list's `of` is left out, whichever node gives the list: it is the library's identity, carried on purpose. Only upstream entries are sources: a value rebuilt from the roots (triage's `inputs`) is derived, not copied, and goldens and named inputs are not compared yet. An output that equals its input because the node changed nothing (triage's `fold` where suitability moved no verdict) is counted too: the sensor sees bytes, not intent.
- **Seen when records grow:** `graph-run` (a run that records), `graph-grade` (when it writes), and `graph-keep keep` and `release` end with the study's one-line size (`sizeLine`), which names the copies' bytes when there are any.

## Studies

A study is its records root (relative to `lambda/ephemera/`), its corpus, the templates its arms run, and how it grades: its readouts, its expectations, its own rubrics and its named summaries ([`studies.ts`](studies.ts)).
- **`smoke`** ([`../graphRun/smoke/`](../graphRun/smoke/)): one prompt node and its reader, over two words. It exists so the `GraphRun` event is run on the function before anything relies on it, and so reuse can be seen end to end. Its records go in `calibration/graphRun/smoke/records/`; its expectations ([`expectations.ts`](../graphRun/smoke/expectations.ts)) want the word in capitals.
- **`triage`** (`calibration/oraclePieces/triage/records/`): triage's 42 rows, split from `corpus.ts` (the rows the user edits) into scene and command elements and combinations ([`graphRecords.ts`](../oraclePieces/triage/graphRecords.ts)), versioned by hash (see Versions), its expectations made by its readouts (`buildGrounding`, `readBranch`, `readReach`, `join`, and `readSuits`, optional; [`graphReadouts.ts`](../oraclePieces/triage/graphReadouts.ts)); the single call and its `readTriage` and `guard` were retired (2026-12-14, 8c3), and each row's `readBranch` is the branch alone, over three templates ([`graphTemplates.ts`](../oraclePieces/triage/graphTemplates.ts)): `triageFm3h` (match each brace, judge suitability of the things matched, fold the two), `triageGs3B` (one call per brace for both) and `triageGrounding` (the grounding alone, the G series: one call grounds the whole step, with no parse). All three share branch, reach and the join, and the first two parse and the braces; their nodes wrap the old pieces' code ([`graphNodes.ts`](../oraclePieces/triage/graphNodes.ts)), so a run shows Micro what a probe showed it. Its summaries are `grounding` (every row), `route` (the rows with one) and `wrongYes`. Arms `fm3h`, `gs3b`, `g60` and `g41` (GH-8's variants rule: an arm is one template; G60 and G41 are peers, so each its own arm, not a draft and its variant); its keeps are r1 (`rollback`, the converter-era base), r2 and Gs3B (`highWater`), G60's base run (`rollback`, the triage plan's prompt to beat; one keep, not three: reruns of one configuration are a spread, recorded in G60's notes and measured afresh with `--sample`, never kept) and G41 (`highWater`, the grounding high-water mark), imported from the committed batches (see Importing). Its drafts ([`graphDrafts.ts`](../oraclePieces/triage/graphDrafts.ts)) are the oracleLoop drafts folder's: `<draft>.ask.txt` for every prompt node (`grounding` included), and `<draft>.texts.json` for `match`, `groundingOnParse` and `suitability`, over the node's current base. Instructions that differ from the base's only by trailing whitespace keep the base's: some batches sent a draft without its final newline (B17d's, R6's), and a newline would cost every slot a call.
- **`oracle`** (`calibration/oracleLoop/records/`; the graph harness plan's 8d1): the oracle's pieces as **hops**, each one ask from an orchestrator's side, a state and a request in and a result out, on the harness a small template of a few nodes ([`oracleLoop/graphHop.ts`](../oracleLoop/graphHop.ts)). Its roles are the composition probe's boundary: `state` (`PieceState`: fixture, plan, `things`, `alsoShown`) and `request` (`PieceRequest`), so a hand-written plan is an input, never a pin, and a case's variants are distinct states.
  - **Its corpus** ([`oracleLoop/graphStudy.ts`](../oracleLoop/graphStudy.ts)) is `playByPlay`'s eight cells, each a state element and a request element, its combination the cell's id with `/` made `.` (`OC-20.proposed`). `OC-20.concession` and `OC-20.proposed` render as `OC-20` does, their proposals hidden by the view, so they test the merge: a run names the other six (`PLAY_BY_PLAY_PROMPT_CELLS`).
  - **Its one hop, `playByPlay`,** is two nodes: the prompt (the piece's render of `part.inputs(state, request)`, after the draft's instructions, byte for byte what the piece probe sent) and `readPlayByPlay`, the piece's contract on the render alone, whose output is the merged plan, the new state's. Building the inputs is a function inside each node, and applying the result is the reader's merge, so neither is a node of its own here; a hop with real code on either side has it as nodes.
  - **Its readout** `readPlayByPlay` (an `ActionPlan`) is `byHand`, the cell's `lookFor` its note, presented as the generator's plan text.
  - **Its drafts** are the play-by-play's (`oracleLoopDrafts/playByPlay/`): `graph-arm oracle <arm> draft playByPlay <ask>` assembles `<ask>.ask.txt` with no core, and `<ask>+<core>` puts `imaginationCore/<core>.txt` in its slot, as `assemble-draft` does, on the arm's base or the built-in one (Micro at 0.1, a 1024 cap, the explicit wording). Arm `d32` holds draft 32, the imagination plan's prompt to beat.

## The CLIs

From `lambda/ephemera/`, under the calibration profile. Each is a command of the one `calibration` script (calibration's [Commands](../AGENT.md#commands)):

```
AWS_PROFILE=<profile> CALIBRATION_FUNCTION=<function name> npm run calibration -- graph-run <study> <arm> --terminals <node,…> \
  [--template <id>] [--combinations <id,…>] [--pins <node=golden|node=named:name,…>] [--variants <node=variant,…>] \
  [--per-call <n>] [--gap <seconds>] [--probe <configurations.json> --out <file.json>] [--dry-run]
npm run calibration -- graph-coverage <study> <arm> --terminals <node,…> […] [--dry-run]
```

```
npm run calibration -- graph-grade <study> <arm> --terminals <node,…> […] [--label <text>] [--no-write]
AWS_PROFILE=<profile> CALIBRATION_FUNCTION=<function name> npm run calibration -- graph-grade … --sample <n> --extent node|chain
npm run calibration -- graph-read <study> <arm> ledger | compare <id> <id> … | tally <node> [--path <p>] | preview <node> […] | shape <node>
npm run calibration -- graph-keep <study> <arm> keep <id> --reason <text> --kind highWater|openQuestion|rollback | release <id> | regrade <id> [--label <text>] [--no-write]
npm run calibration -- graph-keep <study> <new arm> branch <keep id>
npm run calibration -- graph-hand <study> <arm> sheet <measurement id> <sheet.json> | record <sheet.json>
npm run calibration -- graph-import triage <recipe>
npm run calibration -- graph-promote <study> <arm> --node <node> --combinations <id,…> [--pins …] [--variants …] [--named <name>] [--note <text>]
npm run calibration -- graph-size [<study> [<arm>]]
npm run calibration -- graph-arm <study> <arm> draft <node> <draft> [--variant <name>]
npm run calibration -- graph-arm <study> <arm> merge <node> <variant> [--template <id>] [--keep <variant,…>] [--no-write] [--force]
npm run calibration -- graph-arm <study> <arm> prune [--template <id>] [--no-write] [--force]
AWS_PROFILE=<profile> CALIBRATION_FUNCTION=<function name> npm run calibration -- graph-arm <study> <arm> prune --dry-run --terminals <node,…> […]
```

- `graph-run` prints each batch (its calls, and its slots counted by what became of them), then any `unpaired` pins and warnings. It exits 1 on a refusal or a failed batch. `--out` writes the responses.
- `graph-coverage` prints the counts, then every pin and slot that is not valid or fresh, with its reasons. It invokes the lambda only for `--dry-run`.
- `graph-grade` prints the totals, then every verdict that isn't right, with what was given, then unreached expectations, those not provided (a line per readout), and warnings; it writes the measurement unless `--no-write`. Only `--sample` invokes the lambda.
- `graph-size` prints the size report for every study, or one, or one arm (see Size).
- `graph-import` prints the slots counted by what became of them, or every miss, and then the size line; it exits 1 on a miss, writing nothing.
- `graph-arm draft` prints the node, base or variant, and its configuration hash before and after ("unchanged" where they are equal). `merge` and `prune` print what they moved and removed, each removal with its reason, and the size line; they exit 1 when refused for a measurement.
- `graph-hand sheet` writes the sheet, refusing to overwrite a file; `record` prints how many it recorded and left blank, then the totals.
- `graph-read`, `graph-keep`, `graph-hand`, `graph-promote`, `graph-size`, `graph-import`, and `graph-arm` but for `prune --dry-run`, never invoke the lambda. `graph-promote` needs `--combinations`: promotion is never by default.

## Not yet here

- **Step 8, after 8d1:** the oracle's other pieces as hops (`consequences`, `ruleCell`, the trial's stages), each when its plan resumes; the composition probe is re-booked to the oracleLoop plan as the executor's second generation. Triage's arm pieces are out of the probe's registry since 8c3 (2026-12-14) but still render and read the graph's nodes, from [`unregisteredPieces.ts`](../oraclePieces/triage/unregisteredPieces.ts), until their home is settled. Pruning measurements and deleting an arm's set stay manual until the size shows those acts being skipped.

## Tests

From `lambda/ephemera/`: `npm run test -- --watchAll=false calibration/graphHarness calibration/graphRun calibration/oraclePieces/triage/graph calibration/oracleLoop/graph </dev/null` (the third matches triage's `graphRecords`, `graphRubrics`, `graphAcceptance` and `graphArm` tests, the last the oracle study's `graphHop` test: the byte-for-byte prompt, the states through JSON, the reader against the probe's contract, and a run through the lambda's handler to a sheet; the acceptance test imports the recipes with no call, `graphArm` runs a match variant from the record, merges it, and grades r2's marks again, and `keeps.test.ts` re-grades every study's committed keeps to their kept totals, with nothing unreached and no hand verdict dropped). `hand.test.ts` covers the sheet, the recorder's refusals and the regrade's carry. `versions.test.ts` covers the hashes; `readouts.test.ts` the readouts, their type checks (`@ts-expect-error`, which ts-jest checks), and every study's names. The store tests write to a temporary directory. The `runGraph` tests route `send` through `handleGraphRun` in process, with a fake model call.

## Navigation

- Parent: [`../AGENT.md`](../AGENT.md) (calibration).
- The library: [`../../llm/graph/AGENT.md`](../../llm/graph/AGENT.md).
