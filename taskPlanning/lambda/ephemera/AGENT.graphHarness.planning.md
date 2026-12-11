# Graph harness: architectures as graphs, probed from point to point

**Status (2026-12-11): opened (the user); nothing built; all open decisions GH-1 to GH-11 decided in discussion.** Next: step 1, the model on paper.

This plan takes over the oracleLoop booking ["a harness for the graph"](dataSource/actions/AGENT.oracleLoop.planning.md) (the user, 2026-12-07). The booking is now a pointer here (2026-12-11); its requirements are carried below intact. Prompt work on [focused grounding](dataSource/actions/AGENT.focusedGrounding.planning.md) is paused until this harness can carry it (the user, 2026-12-11).

This is an implementation plan whose first step settles a model on paper ([`taskPlanning/AGENT.md`](../../AGENT.md): "if you are unsure, you are writing an implementation plan").

## The vision (the user, 2026-12-11)

- **A multimeter for the pipeline.** Our processes are a graph of prompt nodes and orchestration nodes, and the edges between them are handoffs with contracts. For development we plug probes in at two points, A and B, and test a run from A to B.
- **Production runs on the same graph structure**, not on a separate code path the harness imitates.
- **Executors as a library, not a single code path.** The graph is a framework for assembling architectures, so an *architecture draft* can be tested, not only a prompt draft. The model is charcoal-client's [state-seeking machines](../../../charcoal-client/src/slices/stateSeekingMachine/documentation/README.md): one generic engine, and each machine a declarative template of typed nodes.
- **Recording is first-class tooling**, not ad-hoc scripts: both node outputs (so B in A -> B -> C can be tuned on real data without rerunning A) and the records of results.

## What is settled

**From the state-seeking machines (the user, 2026-12-11):** borrow the split between engine and template, the node-type vocabulary, and the type inference (as `GraphFromNodes` infers a template's types from its `Nodes`). Do not borrow the executor: SSMs are state machines (one current state, data merged into one bag, Dijkstra to a desired state), and this graph is dataflow (many nodes run, every edge a typed handoff, fan-out multiplying calls).

**A run to B is a target, not a script (mine; the user agreed, 2026-12-11).** The executor works out what B needs upstream. Wherever an output is already recorded under a valid identity it stops, and it runs only the rest. One mechanism covers the A -> B probe, resuming a failed run, and tuning B on real data from A.

**Three layers of record, on a ladder of stability (the user, 2026-12-11):**

| Layer | What it holds | Stability |
| --- | --- | --- |
| **Corpus** | The general cases of an experiment or draft, applicable to many (perhaps all) parts of the pipeline | Most stable |
| **Expectations** | Per node, sparse; within a list node, per element, found by a matcher (GH-2): (1) a **golden input**, where provided; (2) an **expectation**, where provided | Middle |
| **Results** | Per checkpoint, actual outputs where recorded, each with its **provenance**: what it was computed from, such as "goldens at A and B, joined in a live run of C, then this node", or "goldens at C directly" | Most dynamic |

Because the expectations are sparse, coverage is a report, not an assumption. The user's example of the report: "we can't test this against goldens: one third of the goldens we would need are done and valid, one third are invalidated by code changes since we generated them, and the rest we've never provided."

**Ballooning is measured (the user, 2026-12-11).** Results are the layer that grows, and `calibration/oraclePieces/triage/batches/` is already 22 MB in 631 files (2026-12-11). **The retention rule is decided** ([GH-8](#retention-gh-8-the-discussion-so-far), 2026-12-11).

**Carried from earlier decisions:**
- **Save and replay a node's output, and always rerun the edges** (the user, 2026-12-07, TP-2 and TP-3 of the [parse and grounding plan](dataSource/actions/AGENT.triageParseGrounding.planning.md)). Replaying a downstream node's built input would freeze one version of the edge's code into saved data.
- **Fan-out and fan-in are the first two node types, already built** (the user, 2026-12-08, TP-9 and TP-10): `kind: 'fanned'` in [`fannedPiece.ts`](../../../lambda/ephemera/calibration/pieceProbe/fannedPiece.ts), with the upstream replay in [`upstream.ts`](../../../lambda/ephemera/calibration/pieceProbe/upstream.ts) and `replay-upstream`. Their constraint stands: nothing in them may make the general harness harder.
- **A fanned piece downstream of a fanned piece** (2026-12-09, `triageSuitability`, built by hand): a fan-out may hand its reading of the row (`row`) to the fan-in, so a row with no calls is still fanned in; a fanned piece's replies replay in a keyed form, by call key, carrying the replies they were planned from; and the pipeline's join is registered on the downstream piece only because there is no orchestration node yet.
- **Reading tables are code, not payload** (the user, 2026-12-11, for the two-field reader): production gets no payload. A node's configuration that is reading logic lives with the node.
- **Whole-system metrics stay on the whole**: end-to-end expectations (route, wrong "Yes") are measured on the whole; node grades sit beside them as attribution, never summed into them.

## Requirements carried from the oracleLoop booking

Evidence from the focused-grounding cycle (the user, 2026-12-11; the list mine), unchanged:
- **Runs are built by hand per draft.** Each draft got a payload maker and a run script, copied from the last; a slip in the copying failed a run (2026-12-10).
- **Not re-entrable.** A step that fails (a conversion, a replay) means cutting a script by hand to resume, and knowing which saved outputs are still good.
- **Readers live outside the pipeline.** Two-field replies were read by offline converters until the two-field reader was built (2026-12-11). The harness should let a node's reader be the one under test.
- **Edges stitched by hand:** match -> `replay-upstream` -> suitability -> join, each a separate command over file paths.
- **Reading tools are rebuilt per draft:** per-cell comparison across runs, a draft's lines tallied by template, a call's render previewed. All scratchpad scripts, against the house rule that tooling lives in the codebase.
- **A cell's error refuses its whole batch** (a match reply naming a thing not in the scene); it should refuse the row.
- **Code handed here:** an all-"no" class brace should improvise instead of refusing (T-41).
- **One fact, two payloads:** a match batch's reply form (`braceTexts.form`) must be named again on the suitability batch that reruns its contract (`matchForm`). The edge should carry its upstream node's reader.

And the tools today's harness splits the one pattern across (the booking's list): the piece probe (one prompt node over its cells), the composition probe (a live chain; a piece's `part` holds both edge contracts, `next.ts` a code node), and `combine-triage` (code nodes run offline over three prompt nodes' saved batches, its edges file paths and CLI flags).

## Getting Started

1. Skim [`taskPlanning/AGENT.md`](../../AGENT.md) for how task plans work.
2. Read the oracleLoop booking ["a harness for the graph"](dataSource/actions/AGENT.oracleLoop.planning.md) in full, and the focused grounding plan's [Paused](dataSource/actions/AGENT.focusedGrounding.planning.md#paused-2026-12-11-the-state-left-for-the-return) section: the run this harness must reproduce, and its repo-only rerun recipe.
3. Read the state-seeking machines: [README.md](../../../charcoal-client/src/slices/stateSeekingMachine/documentation/README.md), [`baseClasses.ts`](../../../charcoal-client/src/slices/stateSeekingMachine/baseClasses.ts) (the node types and `GraphFromNodes`), and [`index.ts`](../../../charcoal-client/src/slices/stateSeekingMachine/index.ts) (the engine, for what not to borrow).
4. Read calibration [AGENT.md](../../../lambda/ephemera/calibration/AGENT.md): "Piece probe", "A read piece", "A fanned piece", "Composition probe", and Access.
5. Read the code the harness replaces or wraps:
   - [`pieceProbe/`](../../../lambda/ephemera/calibration/pieceProbe/): `fannedPiece.ts`, `upstream.ts`, `replayUpstream.ts`, `handlePieceProbe.ts`, `piecePart.ts`;
   - [`compositionProbe/`](../../../lambda/ephemera/calibration/compositionProbe/);
   - triage's [`combine.ts`](../../../lambda/ephemera/calibration/oraclePieces/triage/combine.ts) and [`corpus.ts`](../../../lambda/ephemera/calibration/oraclePieces/triage/corpus.ts) (its `CorpusRow` holds corpus and expectations in one record today).
6. **Testing doc:** [`lambda/ephemera/AGENT.md`](../../../lambda/ephemera/AGENT.md). If commands conflict, follow it. From `lambda/ephemera/`, run `npx tsc --noEmit </dev/null` and `npm run test -- --watchAll=false </dev/null`. **Baseline:** both pass before the first edit.
7. **Probes:** `npm run invoke-probe` with the `mtw-dev-agent` profile. The user deploys. Batches run in the background, 30 s apart.

## Recommended order

Loose big items, to be sliced when each is reached. Pending work is `[ ]` and done is `[X]`; mark nested lines `[X]` as they land.

1. [ ] **The model on paper.** Node types, typed edges, templates, list nodes, and the three layers' shapes, worked against real cases before any code: Fm3h (focused match, then suitability) and Gs3B (one call per brace) written out as two templates over shared nodes, and the join. Works the decided GH-1 to GH-11 against these cases; a decision a case breaks is reopened, not patched.
2. [ ] **The graph library:** the node types, typed edges, templates and their type inference; an in-memory run of a whole template. A library from the start, since production will use it.
3. [ ] **The three layers' records:** corpus and expectations split apart; sparse goldens per node, and expectations as matcher and rubric (GH-2); results in slots with provenance and freshness (GH-4), and sampling's measurements. With the **coverage report** (valid, stale by contract, stale by shape, never provided).
4. [ ] **The target executor:** run to B from what is recorded and valid; inject at A; resume a failed run. In the lambda, with supplied and terminal outputs and a calibration setting; the local side checks freshness, splits by corpus item, and records ([GH-6](#open-decisions-implementation--plan-only)).
5. [ ] **Measurement and reading tools:** graders at B; re-grading recorded results under the rows of the day; per-cell comparison across runs; tallies and render previews; the results ledger drafts' notes cite; promoting a reviewed result to a golden.
6. [ ] **Measuring the records' growth:** a size sensor over the working set and the archive, so retention's working (GH-8) can be watched.
7. [ ] **Triage as templates, the acceptance check:** import the few committed batches it needs as results, and reproduce from them, with no calls, Fm3h's 30 / 32 and r2's 32 / 34, and Gs3B's 30 / 36.
8. [ ] **The existing tools onto the library:** the piece probe, the composition probe, `combine-triage`, `replay-upstream` and fanned pieces; the carried requirements closed or re-booked one by one.
9. [ ] **Bootstrapping from today's `batches/`** (the user, 2026-12-11): once the harness is implemented, examine `batches/` and decide whether a much smaller amount of it should be extracted into the retention system (GH-8). Placed after step 8 by me.
10. [ ] **Production on the library.**

## Retention (GH-8): the discussion so far

**Decided (the user, 2026-12-11).** The discussion and evidence follow the decision.

**The rule:**
1. **Retention is by purpose, not by age;** keeping is a deliberate act with a named reason, and the default is ephemeral.
2. **Two stores:** a mutable working set of the latest still-valid results, and an archive that deliberate keeps are copied out to, with their whole lineage.
3. **The archive keeps:** high-water marks; data not yet understood but probably meaningful; and anything we might reasonably roll back to, or forward to.
   - **A high-water mark keeps its outputs and their lineage**, not only its numbers, so it can be re-graded under the rows of the day.
   - **Not-yet-understood data carries its open question**, and leaves the archive when the question closes: into the notes, into a high-water mark, or deleted.
   - **A retained system** (Fx-7 below) is kept *because* it is a high-water mark: something to roll back to, or compare against in detail.
4. **Arms are the unit of retention.** Drafts iterate inside an arm as per-node **variants**, coexisting until a merge adopts one as the base and removes the rest (amended 2026-12-11; see [Variants and the merge](#slots-and-staleness-gh-3-gh-4-the-discussion-so-far)); each draft keeps its measurements, and those are pruned deliberately too.
5. **Graduating an arm** deletes most of its results and measurements. It includes a judgment on whether some *final* outputs or a summary are needed (for example, "this path failed by X, but succeeded in Y"); there is no fixed rule for what.
6. **Refresh and sampling are different operations:** a refresh replaces a slot's entry; sampling yields a measurement and leaves the entry alone.

**Not placed by the user:** fixed upstreams and test fixtures, the two kinds I added (below); each may fall under "anything we might roll back to" or stay with its tests.

**Today's `batches/` (the user, 2026-12-11):** examined only after the graph harness is implemented, to decide whether a much smaller amount of it should be extracted into the harness's retention system, bootstrapping its data (Recommended order step 9).

**The discussion that led here:**

**The user's direction (2026-12-11): not all evidence is equal, so retention is by purpose, not by age.**
- Most runs are experiments whose value is an insight abstracted from the data, such as "the prompt didn't work at all, but the way it failed pointed us in the right direction". Once the observation is made, the data delivers no further value.
- Keeping all of it buries the few checkpoints that matter lastingly, the ones we will refer back to:
  - **(a)** a **high-water mark** that future tuning is compared against;
  - **(b)** data **not yet understood but probably meaningful**: the novel evidence under the next run of experiments.

**What `batches/` shows (triage, measured 2026-12-11; mine):** 22 MB, 631 files, 113 draft families.
- **Insights abstracted, data kept.** 109 of the 113 families are named somewhere in `taskPlanning/`; the other four are repeats (G57c2, G57c3, G58c2, G59c3). So "keep what a plan or notes cite", the proposal I had put on this row, would have kept nearly everything: it is withdrawn.
- **Most of the weight is spent diagnostics:** suitability rerun for every match draft (the Fs2b2 family, about 5.8 MB), the Fm3e and Fm3g repeats (about 3.4 MB), and 93 sweep files from the G22 to G62 series (3.1 MB).
- **The (a) set is small and nameable:** G41 (the grounding high-water), Gs3B (the route high-water), G60 (the triage plan's prompt to beat), and Fm3h r1 and r2 (focused grounding's base). Together, well under 1 MB.

**Two more kinds that last (mine, for the user to place):**
- **Fixed upstreams:** every triage join stands on B17d r1 (branch) and R6 (reach), held constant. In this plan's terms they are recorded outputs at a point A.
- **Test fixtures:** code reads 14 families (G10, G11, G13b, G14a, G20c, G39b, G40, G60, Gs3B and Fm3h, with variants) to pin readers against real model output. They last as long as their tests, and usually need a few replies rather than whole batches.

**Refinements (mine):**
- **(a) keeps outputs, not only numbers.** Corpus rows change, and a mark is re-graded under the rows of the day (Fm3g and Gs3B, 2026-12-11); that needs the outputs and their provenance.
- **(b) carries its open question.** It is kept for what we would ask of it, and resolves when the question closes: into the notes, into (a), or deleted. A live example: T-35's refusal in all four Fm3h runs.
- **Keeping is a deliberate act with a named reason**, mirroring promotion (GH-5); the default is ephemeral.

**Two stores, since keeping is deliberate (the user, 2026-12-11).** An add-only history suits retaining everything. Retaining deliberately, while still needing the latest results, argues for a mutable **working set** (the latest still-valid results) and a separate **archive** that deliberately retained data is copied out to.
- **Copying out takes the whole lineage (mine):** a kept result's provenance must not point into a working set that will change under it, so a keep copies everything the result was computed from.
- **Keeping is cheap and immediate (mine):** the decision often comes after reading a join, so a keep is one command with its reason as an argument.
- **Leaving the archive is deliberate too (mine):** a (b) keep leaves when its question closes, a fixture with its test.
- **The trade (mine):** a run that was never kept cannot be reconstructed once its entries are replaced.
- **GH-7, decided (the user, 2026-12-11):** one repo. Working sets stay local, in directories git ignores; everything else is committed. The full row is [GH-7](#open-decisions-implementation--plan-only).
  - **Rejected on the way:** a store outside git (it loses collaborating and backing up through git, the user); a separate git repo for working sets (two repos are too much, the user); working sets committed on each arm's branch (mine, set aside: arms and code branches need not line up).
  - **Size was not the argument (measured 2026-12-11):** all of `batches/` across its history, 623 blobs and 21 MB raw, packs to 3.1 MB of the repo's 48.6 MB. Committing a mutable working set fails for other reasons (mine): git is itself an add-only history, so "letting go" never happens, and every run's churn lands in the diffs the user reviews.

**Arms: the line of inquiry is the unit of retention (the user, 2026-12-11).** A worked example:
- **Fx-7** is a system we deliberately retain, so it is not replaced by its successor at once. We **branch an arm**, copying Fx-7's results into the arm's own working set, starting with Fx-7b.
- **Fx-7b, c, d ... m** iterate inside that one arm. Each overwrites what the last left at the changed node and downstream: a draft's outputs matter only until the next draft.
- **None works out**, but the insights are recorded in the notes; then the arm's set is **deleted, in one act.**
- **Copying on branch buys isolation (mine):** nothing in an arm can touch Fx-7's set; the cost is one copy per arm, not per draft.
- **Measurements, not outputs, are the arm's history** (mine; agreed by the user): each draft's per-cell grades are kept, since cross-draft comparisons ("which cells moved") only ever read grades; its outputs go. **And they too are pruned deliberately** (the user): on Fx-7f, "keep Fx-7b, Fx-7c and Fx-7f, drop the others." A failed experiment is cheap and leaves no bloat.
- **A winning arm (mine):** its set is promoted to a retained system (the new `toBeat`) and the arm closes. **Independent arms** are two arms, each branched from the base. Retained systems may be the archive's (a) kind; the (b) keeps its other kind.
- **Superseded in this discussion (mine):** one shared store across drafts, its retention by reachability from an explicit live set of drafts, cleaned by sweeps. The user's objection: a moved-on draft's results stay unless someone deliberately closes it, the same failure that filled `batches/`. Arms replace it.

**Refresh and sampling are different operations (the user, 2026-12-11).** "We changed A, rerun and replace its results" and "A is unchanged, rerun it again" are not the same kind of thing. At the low temperature Micro runs at, repeats measure a prompt's **variance**; their detailed outputs carry little.
- **Refresh** replaces a slot's single entry after a change; staleness flows from it ([Slots and staleness](#slots-and-staleness-gh-3-gh-4-the-discussion-so-far)). The first rerun after a change becomes the entry (mine).
- **Sampling** produces a **measurement**, not an entry: per-cell grades across N samples, which cells flipped, the totals' spread (Fm3g's 29 / 31 / 28). The slot's entry is untouched, so nothing downstream goes stale, and the samples' outputs are discarded once graded.
- **Sampling has its own extent (mine):** a node sampled with its inputs held at their entries measures its own variance; a whole chain sampled lets upstream variance flow in (Fm3h's runs were this kind). The measurement names which.
- **A flip's outputs may be kept (mine)**, as a deliberate (b) keep: the T-42 r3 diagnosis came from reading r3's replies, not its grades.

**Waste that is not retention (mine):** one match output is stored three times: in match's results, in the suitability payload's `upstream` (13 KB of a 31 KB payload), and echoed in the suitability results' options (22 KB of 58 KB). Payload files are 2.4 MB, mostly repeating what results echo. A results layer that stores each output once, referenced by provenance (GH-4), removes this whatever the retention rule becomes.

**Nothing in `batches/` changes before step 9.**

## Slots and staleness (GH-3, GH-4): the discussion so far

**Decided** (GH-3 and GH-4, 2026-12-11). Worked out inside one arm, where each node has one base configuration and any named variants (see Variants and the merge, below). Content identity (GH-4 as first drafted: configuration plus input identities, as a key) drops out within an arm; copying on branch covers what it did across arms.

**The worked case (the user, 2026-12-11):** node C takes inputs from A and B.
- A and B run on goldens and feed C: results A1, B1, C1.
- A on its golden, then C on that live A and B's *output* golden: A1 is reused, and C2 is produced. C2 is a different result from C1: not the same chain at all.
- B's prompt changes, its golden does not (we are tuning B toward it). Asking again for "A and B on goldens, into C" must find A1 valid, B1 not (rerun and replace), and C1 not, because B1 is not (rerun and replace). Asking again for C2's test must find C2 valid and run nothing.

**A slot, keyed by shape.** A slot holds at most one entry. Its key is node + combination + **shape** (path dropped from the key, GH-2): the pattern of upstream results it was fed, from which inputs (goldens or specified), with no run ids, recursing as far up as the chain goes. In the user's notation (Lisp only as notation, 2026-12-11): `(C from (and (A from golden-A) (B from golden-B)))` is C1's shape; C2's has `golden-BC` where B stands. The user's mirror of why it is needed: without a shape, matching a run that should replace an older one needs invalidation sweeps. A key of direct references instead ("C received A1 and B2") makes each new upstream a new slot, so C1 is never replaced: proposed by me, and withdrawn on that point.

**Freshness, by references and timestamps.** The entry records what it actually consumed (C1 received A1 and B1) and when it was observed; each node's configuration in the arm carries a **change timestamp** (the user's proposal, 2026-12-11: caching-style, in place of sweeps). An entry is fresh while:
- its node's configuration has not changed since it was observed;
- what it consumed is still what its input slots hold;
- the goldens it used are their current versions.

So B's change leaves B1 stale; once B's slot holds B2, C1 no longer matches its input and is stale; the rerun's C3 replaces C1 in the same slot. C2 never consumed B, so B's change never enters its check.

**Notes on the mechanism (mine, approved by the user 2026-12-11):**
- **Hand edits:** prompt texts are edited as files, so at a run's start the harness compares each node's configuration with what it last saw (a small hash, for detection only) and sets the change timestamp on a difference.
- **Code changes:** code nodes and edges change through commits, not configuration. An entry records the contract version it ran through (GH-3), and a mismatch counts as a change.
- **Branching** copies Fx-7's change timestamps with its results; stamping the arm's configuration at branch time would make every copied entry stale.
- **A revert costs a rerun:** the timestamp cannot recognize an old prompt returned. Make's trade: an occasional needless rerun for a rule anyone can reason about.
- **Entries and goldens need ids a reference can name:** an entry by node, slot and observation time; a golden by point and version.
- **Slots stay few:** one per shape requested, in practice one or two per node; a node with no golden upstream has one shape, all live.

**Supplied outputs and named inputs (GH-6 opened this; decided 2026-12-11).** A call can supply any output (GH-6), so a shape must name what was supplied:
- **A golden** is a claim about what is right: graders compare against it, and it can be supplied as the right input. One *current* golden per node + combination, versioned (GH-3); older versions are history, not alternatives.
- **A named input** (my proposal and name, agreed by the user) is a supplied output kept on purpose with no claim that it is right: a known failure, a borderline case, an error Micro once made. Any number per point; kept by the same deliberate act as promotion (GH-5); lives with the expectations, committed; never graded against. A shape names it: `(C from (and (A from golden-A) (B from named-B:missed-brace)))` is its own slot, so C's results on it survive as reruns across C's changes.
- **A hand-written reply** has no lasting identity (agreed by the user): to keep its downstream results in a slot, it is made a golden or a named input first; otherwise it is a probe, giving a measurement and no slot entry. The user's note: this limits nothing except that outputs wanted for long-term comparison must be locked in.
- **A recorded entry** may be supplied for a quick check, but the working set overwrites it, so a shape naming it stops resolving once its slot is replaced; for long-term comparison it too becomes a named input.

**Two kinds of fan-out (GH-2; the user, 2026-12-11).** The user's distinction:
- **One output feeding several nodes** (an entry to `branch`, `reach` and `parse`) is edges, not a fan-out: each consumer is its own node, with its own slot, shape and freshness.
- **One node over a list** (match over parse's braces, after code splits them; suitability over match's) is *one node*, a **list node**, working on list data with one prompt call per element. Its entry holds the whole list, each element's call recorded inside it; the user: a single element is never updated on its own. A list node's freshness is the whole list's; a zip (suitability's element i reads match's element i) is aligned inside the entries; one element to tune on is a probe or a one-element named input.

So the element address leaves the slot key, which is node + combination + shape. *Path* and *shape* are different things (the user and I both conflated them once): the element address was *which brace*; *which upstream results, from where* is shape, and the downstream tests (a node against live, golden or named outputs of earlier nodes) are told apart by shape. An element address would return to the key only if one element ever needed its own slot.

**Expectations are a matcher and a rubric (the user, 2026-12-11):** find this element in the list, and apply this rubric to it. So:
- **Verdicts are derived,** computed from a result and an expectation with no model call; a changed expectation means verdicts recomputed from the same, still-current results (or cached keyed by result and expectation version). No result goes stale.
- **No match** (the expected element is missing: the node missed it, or the matcher is too narrow) and **several matches** (the matcher is ambiguous, a fault in the expectation) are grading outcomes, reported, not staleness.
- GH-3's "stale by path" drops out; goldens go stale by contract only.

**The pairing check (mine, approved 2026-12-11).** A list node's golden is written over one list: a golden match for T-10 is verdicts on golden-parse v2's braces. Supplied to suitability while parse runs live, its element i no longer lines up with the braces, and nothing would fail loudly. A list node's golden records the source list it was written over; a shape that pairs it with a different list is refused or reported before any call.

**Variants and the merge (decided 2026-12-11; my design, the user's scoping and sweep, approved).** Comparing Fx-7b, 7c and 7d without adopting any had no good answer: probe runs keep only measurements (no outputs to read later, nothing to run downstream on), and an arm per sibling copies the whole working set to vary one node.
- **Variants are per node** (the user): a named configuration of one node (`7c`) beside its unlabelled base, stored in the arm's committed `config/`. A run names a variant per node, the base where none is named; drafts co-tuned across nodes run as named variants together (`match@7c` with `suitability@7c`). An **architecture draft** (a different graph template) gets its own arm, since its slots do not line up with the base graph's (the user).
- **The key gains the variant:** node + combination + shape + variant. Downstream sees it through shape: `(suitability from match@7c)` is its own slot, and so is everything below it. Slots multiply only by variants actually run.
- **The merge** adopts a variant as the base: its configuration becomes the base's; its entries move into the base slots *with their observation times*, so they stay fresh with no rerun (GH-4's branching rule in reverse); the base's old entries are dropped, and the siblings' unless named to keep; downstream entries labelled with the variant are relabelled to the unlabelled shape.
- **The merge's sweep (the user: otherwise orphaned results nothing ever refreshes):** (1) every slot whose shape names a deleted variant, at any depth, is deleted, by label, deterministic, not an invalidation sweep; (2) the nodes downstream of the merged node are pruned of stale entries, those whose consumed inputs no longer match their input slots.
- **Prune is a general working-set command** (mine, approved), which the merge calls on its downstream part: a stale entry is worth nothing to the executor (never reused, and a revert cannot revive it), and measurements cover reading, so pruning stale entries loses nothing whenever it runs. The coverage report's stale count (step 3) is the sensor for when a prune is due.
- **Probe runs remain** for the throwaway experiment (GH-9).

## Open decisions (implementation --- plan only)

Plan-only: decisions we are making in order to implement the next slice(s). Do not copy into package `AGENT.concepts.md`. When a decision ships, record it in `AGENT.contract.md` / `AGENT.implementation.md` and remove the row here.

| ID | Decision | Blocks | Status |
| --- | --- | --- | --- |
| GH-1 | **The node types.** Decided (my proposal, agreed by the user 2026-12-11; the user framed the remaining question after GH-2 settled fan-out and fan-in): **two node types, prompt and code, and one wrapper, list.** A *prompt node* renders its inputs, makes one model call and reads the reply (render and reader are code inside it, as `braceContract` has them). A *code node* is a deterministic transform (splitting a parse into braces; the join). A *list node* wraps either, its body run once per element and the results collected inside it (today's `kind: 'fanned'`); the body keeps its own configuration and contract. One output feeding several nodes, and several inputs feeding one, are edges. **Graders are outside the graph:** production runs the same graph (GH-6) and never grades, so grading belongs to the expectations layer and the measurement tools, run locally over returned results, as `combine-triage` grades offline today. Verdicts are **derived** by code rubrics (recomputed, GH-2) or **recorded by hand** (the user reads creative pieces against a pre-written rubric; no model grader): a hand verdict is attached to the entry it judges and goes with it when the entry is replaced; one worth lasting is kept as a measurement or archived (GH-8). | 1 | Decided |
| GH-2 | **A path's address under fan-out.** Decided (the user, 2026-12-11): **there are two kinds of fan-out, and neither needs an address in a slot key.** One output feeding several nodes is edges. One node over a list is a list node whose entry holds the whole list, never updated one element at a time. Expectations find their element with a **matcher** and apply a **rubric** to it; verdicts are derived, and no match or several matches are grading outcomes. My earlier proposals (an address anchored on content, then on source ID and position) are withdrawn. See [Two kinds of fan-out](#slots-and-staleness-gh-3-gh-4-the-discussion-so-far). | 1, 3 | Decided |
| GH-3 | **How goldens and entries go stale.** Decided (proposed by me, agreed by the user 2026-12-11): for goldens, staleness **by contract** only (the edge's type or reader changed). "By path", first proposed beside it, dropped out with GH-2 (the user, 2026-12-11): **verdicts are derived** from a result and an expectation, recomputed when the expectation changes, with no result going stale; **no match** and **several matches** are grading outcomes. Contract changes tracked by an explicit version per edge and code node, bumped by hand, with a test that fails when the type changes and the version doesn't; not a hash of the TypeScript type. **Entries** record the contract versions they ran through and the golden versions they used; a mismatch makes them stale. See [Slots and staleness](#slots-and-staleness-gh-3-gh-4-the-discussion-so-far). | 3 | Decided |
| GH-4 | **Slots and freshness.** Decided (the user's direction, my mechanism notes approved, 2026-12-11): within an arm, a **slot** is keyed by node + combination + **shape** (configuration is not in the key: each node has one base configuration per arm, its edits staling and then overwriting the same slots; the hash only detects edits, GH-9) + **variant** (a named per-node configuration beside the base, in the arm's `config/`; a merge adopts one as the base, with a sweep deleting orphans by label and pruning stale entries downstream; see Variants and the merge in [Slots and staleness](#slots-and-staleness-gh-3-gh-4-the-discussion-so-far)) (the pattern of upstream results and the inputs they came from, no run ids) and holds one entry; an entry is **fresh** while its node's configuration change timestamp predates it, its recorded inputs are what its input slots hold, and its goldens are current, and the corpus elements it consumed are at their current versions (GH-11). Content identity as a key, as first drafted here, drops out within an arm. See [Slots and staleness](#slots-and-staleness-gh-3-gh-4-the-discussion-so-far). A shape names each supplied output as a golden (one current per point) or a **named input** (any number per point, kept deliberately, never graded against); a hand-written reply or a live entry is locked in as one of those before its results are kept. The path part of the key dropped out with GH-2: path (which element) and shape (which upstream results, from where) are different, and shape tells downstream tests apart. **Pairing check** (mine, approved): a list node's golden records the source list it was written over, and a shape pairing it with a different list is refused or reported before any call. What sets a node's change timestamp, and how a code node's behaviour change shows up, is GH-9 (decided: configuration, plus a hand-bumped code version reported by the lambda). | 3, 4 | Decided |
| GH-5 | **Promotion.** Decided (proposed by me, agreed by the user 2026-12-11): a reviewed result becomes a golden only by the user's deliberate act, as Fm3e's table was approved after its replies were read. | 5 | Decided |
| GH-6 | **Where the executor runs.** Decided (the user, 2026-12-11): **the graph executor runs in the lambda, the same code as production; the local side supplies its inputs and records its outputs.** A call names its *supplied outputs* (entry points and locks are one mechanism: a node whose output is supplied is not run) and its *terminal outputs*; the walk works backward from the terminals and runs only the nodes between them and the supplied outputs. A *calibration setting* returns every intermediate output beside the terminal ones, each with what it consumed (the upstream outputs and goldens it read), so the local side can record GH-4's freshness facts. The arm's node configuration rides the payload, as prompt texts do today; production runs with its built-in configuration, nothing supplied, and no intermediates. **The local side** checks freshness against the working set (GH-3, GH-4), builds the call, invokes, and records. **It splits a run by corpus item, not by node** (mine, approved by the user 2026-12-11): corpus items are independent, so each invocation carries a set of corpus items, sometimes one, and runs the whole needed part of the graph for them; this keeps an invocation inside the 120 s timeout and the 6 MB response limit. Set aside: a local executor walking the graph and invoking the lambda per node batch (mine, withdrawn: it would test a local replica, not the production executor). Precedent: the composition probe's mocked hops are supplied outputs inside a lambda-run chain. | 4 | Decided |
| GH-7 | **Where records live.** Decided (the user, 2026-12-11): **one repo; working sets local, everything else committed.** A root `.gitignore` line `workingSet/` (no leading slash, so any depth; trailing slash, so directories only; the name unused in the repo, checked 2026-12-11) ignores every arm's working set. Layout, illustrative: `corpus/` and `expectations/` (goldens, named inputs, matcher-and-rubric expectations) at the harness root, shared by every arm, committed (added 2026-12-11; the user: `config`, `corpus` and `expectations` are the stable, tracked items we edit, `workingSet` the untracked results runs update); `arms/<arm>/config/` (base configurations and variants), `measurements/` and `notes.md` committed, `arms/<arm>/workingSet/` ignored (outputs, provenance, freshness timestamps), and `archive/` committed (keeps, with outputs and lineage). **Collaborators** pull the rest and regenerate their own working sets; branching an arm from a retained system seeds its working set from the archive, so no rerun is needed to start. **Losing a working set** costs a rerun, not evidence, since keeps go to the archive at once. See [Retention (GH-8)](#retention-gh-8-the-discussion-so-far). | 3 | Decided |
| GH-8 | **The retention rule for results.** Direction from the user (2026-12-11): retention by purpose, not by age; a mutable working set and an archive of deliberate keeps (high-water marks, not-yet-understood data, anything to roll back or forward to); arms as the unit of retention, each draft keeping measurements rather than outputs; graduating an arm judges what final outputs or summary to keep; refresh and sampling as different operations; today's `batches/` examined after the harness is built. See [Retention (GH-8)](#retention-gh-8-the-discussion-so-far). | 6, 9 | Decided |
| GH-9 | **What a node's configuration is.** Decided (my proposal, agreed by the user 2026-12-11): **configuration** is what the GH-4 hash and change timestamp watch: for a code node, its variant and options (the user); for a prompt node, its texts, options and model, plus temperature (one field, default 0.1 as today; the user: not needed yet, kept since it costs nothing). **Code version:** a code edit inside a variant changes output with configuration identical (a rule in the two-field reader's tables, say), and GH-3's contract version, bumped for type changes, misses it. So each code node, and each prompt node's render and reader, carries one version, bumped by hand whenever its output could differ, covering type and behaviour alike. Since the executor runs in the lambda (GH-6), what ran is the deployed build, not the working tree: **the lambda reports these versions with every result**, and a mismatch makes the result stale, as GH-3 does. **The sensor for a missed bump:** the lambda also reports a build stamp; when the build changed and no code version did, the local side warns (it does not mark entries stale). Set aside: hashing the code (a refactor or a shared import would stale everything, and hashing an import tree is hard to get right). **New instructions versus an experiment** (the user's question, 2026-12-11; my answer, approved): the distinction is where the instructions are written, not a version number. Written into the arm's configuration, they are *the new instructions*: the hash sees the edit, the change timestamp stales prior entries, and the next run overwrites the same slots, so old instructions' results do not accumulate. Passed as configuration overrides in a GH-6 call, they are a **probe run**: an experiment that yields a measurement and writes nothing into slots, as a hand-written reply has no lasting identity. A winning probe is adopted by copying its instructions into the arm's configuration and rerunning (adopting its outputs straight into slots is left out until a rerun's cost hurts). | 1, 3 | Decided |
| GH-10 | **Repeats.** Decided (the user's direction, my two notes approved, 2026-12-11): prompt nodes are stochastic, and repeats are **sampling**, a measurement of variance, not part of a slot's key; the slot holds one entry and sampling leaves it alone, so nothing downstream goes stale ([GH-8's discussion](#retention-gh-8-the-discussion-so-far)). Measurements live in the arm's committed `measurements/` (GH-7). **Extent** is the shape of the GH-6 call: every input supplied from its entry measures the node's own variance; supplying less lets a chain run live and its upstream variance flow in (Fm3h's runs were this kind); each measurement names which. **Samples' outputs are discarded once graded:** at once for code rubrics; for a piece graded by hand, kept until read, then discarded, the hand verdicts staying as the measurement. | 3 | Decided |
| GH-11 | **The corpus across pieces.** Decided (the user's structure, my details, 2026-12-11): the harness never looks inside a corpus element, so it needs no list of future kinds. The corpus layer holds **elements** (id, kind, version, content; kinds open-ended: `scene` such as `teaTable`, `command`, whatever comes later, with no harness change) and **combinations** (id, role -> element id): the full set of root inputs, nothing computed, picked from the elements. A template's root nodes declare, typed, the roles they read; a combination missing one is refused before any call. **The slot key is node + combination + shape + variant**, the combination required (the user withdrew "optional": no case lacks one). Entries record the versions of the elements they consumed, so editing an element (a scene: `teaTable` serves 17 triage rows) stales every entry that used it (a gap in GH-4's freshness, found here). Today's corpora (`oracleCases.ts`, triage's `corpus.ts`, playByPlay's cells, `compositionCases.ts`) bundle inputs, expectations and supplied outputs; they split into combinations, expectations, and named inputs (a composition case's `start` and `mocks`). **Deferred (mine):** sharing results across combinations for a node that reads only some roles (a scene-only node would rerun per command); nothing in triage's graph needs it. | 1, 3 | Decided |

## Verification

From `lambda/ephemera/`:
- `npx tsc --noEmit </dev/null` and `npm run test -- --watchAll=false </dev/null`, both passing.
- Step 7's acceptance check: the committed batches reproduce their recorded numbers through the library, with no calls.
- `grep -rn "graphHarness" taskPlanning/ lambda/` before this file is deleted.

## Progress

| Step | State |
| --- | --- |
| Plan | Opened 2026-12-11 |
| 1 - 10 | Not started |

## When it finishes

Lasting rules go to calibration [AGENT.md](../../../lambda/ephemera/calibration/AGENT.md) and the library's own `AGENT.md`; the oracleLoop booking's pointer is removed; this file is deleted.
