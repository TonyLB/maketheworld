# Task planning (`taskPlanning/`)

This folder holds **task-scoped planning documents**: durable enough to survive multiple sessions and handoffs, but **not** a substitute for package- or system-level documentation elsewhere in the repo.

## Durability ladder

Think of documentation in four rough tiers:

| Tier | Examples | Expected lifetime |
| --- | --- | --- |
| Ephemeral | A single agent chat, scratch notes | Session only |
| **Task plans (this folder)** | `AGENT.<task>.planning.md` | Weeks to months; **dispose after the task is done** |
| Package / area docs | `charcoal-client/AGENT.md`, `*/AGENT.md`, `AGENT.testing.md` | Long-lived; update when behavior changes |
| Root navigation | [`AGENT.md`](../AGENT.md) | Long-lived index and conventions |

Task plans sit **above** chat: they record goals, ordering, progress, and verification so work can resume without re-deriving context. They sit **below** package docs: they should not duplicate architecture that belongs in `AGENT*.md` files next to code.

## Two shapes of task plan --- and which one you are writing

**Most plans are implementation plans, and this file is all you need for them.** A worklist of slices, a few open forks hanging off it, verification per slice.

**Some initiatives are design-stage:** the deliverable of the next several phases is a **settled set of answers rather than code**, the open questions outnumber the steps, and the evidence needed to answer them has to be built (a corpus of worked cases) rather than read out of the codebase. Those follow **[`AGENT.designVariant.md`](AGENT.designVariant.md)** --- **Keep**, an authoring-rules sibling like the migration runbook below, not deleted when an initiative finishes.

That variant **extends** this file and overrides four clauses: resolved decision rows are **graduated** rather than removed, open decisions may block no slice at all, code is licensed by an explicit **tier** (provisional / locked / Prototype) rather than by shipping, and Progress is a phase-grain status view rather than a running log. Its overrides table is authoritative where the two disagree.

**If you are unsure, you are writing an implementation plan.** A long document is not by itself a reason to switch --- a fat **Open decisions** section is normal here.

**That variant is itself provisional** (extracted 2026-08-14 from two unfinished initiatives, several of its rules never yet executed) and **this file is not.** Where a design plan finds a variant clause unworkable, the clause is amended --- see its [confidence table](AGENT.designVariant.md#confidence-and-how-this-file-is-expected-to-change). Do not read that asymmetry backwards and treat the variant as the stricter document because it is the more specific one.

## AGENT documentation taxonomy and migration

**Authoring rules (steady state):** [Root `AGENT.md` -- AGENT documentation taxonomy](../AGENT.md#agent-documentation-taxonomy) --- file roles, decision tree, touch policy.

**Reorganizing drifted docs (process):**

| Doc | Durability | Role |
| --- | --- | --- |
| [`AGENT.docTaxonomy.migration-runbook.md`](AGENT.docTaxonomy.migration-runbook.md) | **Keep** --- do not delete when a migration finishes | Phases 0--4: scope, inventory, move, authority, verify |
| [`AGENT.docMigration.planning.template.md`](AGENT.docMigration.planning.template.md) | **Keep** --- copy to start each migration | Per-area checklist; delete the **copy** when that migration merges |

To start a migration: copy the template into the `taskPlanning/` subfolder that matches the code area, rename to `AGENT.<areaSlug>DocMigration.planning.md`, fix relative links, work through **Recommended order**, merge durable doc changes, then delete the planning copy.

## What belongs in a task plan vs elsewhere

**Keep in the task plan (process-oriented, task-only):**

- Current **status**, **progress** table, and **recommended order** for this initiative
- **Getting Started** tailored to this task (which docs to read first and why)
- **Verification** steps and grep commands for *this* slice
- Coordination notes (e.g. "land client before lambda") that matter only until the work ships
- **Open decisions (implementation)** --- forks you are resolving **in order to implement** the next slice(s); see below

**Put in durable docs and link from the task plan:**

- How a subsystem works in steady state (belongs in the relevant `AGENT*.md` siblings per [taxonomy](../AGENT.md#agent-documentation-taxonomy) --- not only `AGENT.md`)
- Testing standards, framework choice, and patterns (e.g. [`charcoal-client/AGENT.testing.md`](../charcoal-client/AGENT.testing.md))
- API contracts and types (package and interface docs)

**Rule of thumb:** If it would still be useful to a new contributor **after** this task is merged and the planning file deleted, it should live outside `taskPlanning/`, with the task plan pointing to it.

**Code never goes in `taskPlanning/`.** A script for drafts or probes goes in the codebase beside the code it serves, as TypeScript with a pure, tested core and an npm script, importing shared helpers rather than copying them (a helper whose home drags in a heavy import chain gets its own leaf module). Code under `taskPlanning/` is not type-checked or tested, and duplicates what it should import. The codebase is single-language: no Python tools.

### Open decisions (implementation --- plan only)

**Design-stage initiatives use the counterpart section instead** --- `## Open decisions (design --- plan only)`, with different columns and a **graduation** rule in place of *remove the row*. See [`AGENT.designVariant.md`](AGENT.designVariant.md#open-decisions-design--plan-only). The rest of this section still applies to them.

Decisions you are making **in order to implement** an upcoming slice belong in the task plan until they ship. They are **plan debt**, not mental models.

**Use a named section** in each active task plan:

```markdown
## Open decisions (implementation --- plan only)

Plan-only: decisions we are making in order to implement the next slice(s).
Do not copy into package `AGENT.concepts.md`. When a decision ships, record it
in `AGENT.contract.md` / `AGENT.implementation.md` and remove the row here.
```

A short table is enough: **ID**, **decision**, **blocks slice**, **status** (Open / Decided / N/A).

A row written during discussion names the code it rests on, as a new plan's text does (Creating a new task planning document, step 8).

**A row's standing is its Status cell; its body is history.** The body often keeps a superseded argument verbatim while the Status cell already records the retraction or a re-derivation, so read the Status cell before the body when reporting whether a row is open, stale or needs re-arguing. Grade the status words: *untested* is not *decided against*.

**Litmus tests** (where does this bullet go?):

| Test | Task plan | `AGENT.concepts.md` | `AGENT.contract.md` |
| --- | --- | --- | --- |
| **Deletion:** Still useful after this planning file is deleted? | Only if No | If Yes (vocabulary / mental model) | If Yes (normative rule) |
| **Implementation:** Is the answer mergeable code + tests? | While open | No | When shipped (must/must-not) |
| **Vocabulary:** Main outcome is a durable term readers need? | No | Yes | No |
| **Normative:** Must other areas obey after decide? | While open | No | When shipped |

**When a slice ships:**

1. Remove resolved rows from **Open decisions**. (**Design-stage plans graduate instead of removing** --- the verdict stays as a one-line row, the derivation moves to the reasoning trail; see [Graduating a resolved row](AGENT.designVariant.md#graduating-a-resolved-row).)
2. Add falsifiable rules to **`AGENT.contract.md`** (not concepts).
3. Update **`AGENT.implementation.md`** (paths and behavior).
4. Update **`AGENT.concepts.md`** only when a **target mental model** graduates (Target -> Shipped) or new **vocabulary** is introduced --- not for implementation forks.

**Anti-patterns:**

- Open implementation forks in **`AGENT.concepts.md`** because they feel fuzzy (concepts are stable vocabulary, not unresolved engineering).
- **Contract** clauses for behavior not yet shipped (wishlist normative text).
- Dangling pointers ("see task plan history") after slimming a plan --- every plan-only item needs a **section name** or link.
- **Bare plan-ID markers** (`PV1-3`, `LP2`) left in code or durable docs after their plan is deleted. Delete the tag if the sentence stands without it, or rewrite the sentence to say what the tag pointed at; git holds the history. An in-repo legend for an old plan's IDs is an earlier instance of the same drift, not precedent: a pattern already in the repo is not license until it is checked against this file.
- Large option comparisons in the plan body --- use a root [**temporary analysis**](../AGENT.md#temporary-working-documents) doc linked from the decision row.

## Relationship to "Temporary Working Documents"

Root [`AGENT.md`](../AGENT.md) describes **temporary analysis** docs (often one-off deep dives with a cleanup checklist). Task plans are different: they are **tracked deliverables** for a known initiative, usually named `AGENT.<something>.planning.md`, with explicit phases. When the initiative completes, **archive or delete** the plan (and any obsolete temp analysis) so the folder does not accumulate stale process docs.

## Area-specific development notes

Subfolders under `taskPlanning/` may include **`AGENT.development.md`** (for example [`charcoal-client/AGENT.development.md`](charcoal-client/AGENT.development.md)). That file holds **lasting** tips for working in that part of the tree: how to run tests, which package docs to read, and links into the canonical testing documentation. Individual task plans should **link** there instead of duplicating commands.

Add `AGENT.development.md` when a subtree has non-obvious tooling (Vitest vs Jest, custom CLI, Lambda layout, etc.).

## Creating a new task planning document

0. **Decide which shape you are writing** --- implementation (this file) or design-stage ([`AGENT.designVariant.md`](AGENT.designVariant.md)). Deciding late is expensive: the two differ in section set, decision-row columns, and what Progress records.
1. **Choose a folder** under `taskPlanning/` that matches the code area (e.g. `charcoal-client/`, `lambda/ephemera/`). Create the folder if needed.
2. **Name the file** `AGENT.<shortTaskSlug>.planning.md` (or a consistent house pattern your team prefers).
3. **Link this framework** at the top or in **Getting Started**: readers should skim [`taskPlanning/AGENT.md`](AGENT.md) (this file) once so they understand durability and content split.
4. **Link area development notes** if present: e.g. [`charcoal-client/AGENT.development.md`](charcoal-client/AGENT.development.md) for client work.
5. **Follow the root [Getting Started pattern for complex tasks](../AGENT.md#getting-started-pattern-for-complex-tasks)** for the body: foundations, integration points, tests, baseline commands.
6. **Use the area `AGENT.development.md`** (or package testing docs) for **exact** test commands; do not rely on Jest-only examples from generic templates when the package uses Vitest or another runner.
7. **Include Progress** (table or checklist), **Recommended order** (with checkboxes and an intro line per **Recommended order checkboxes** below), **Open decisions (implementation --- plan only)** when the next slice has unresolved forks, and **Verification** so status is visible without rereading the whole file.
8. **Source every claim about code as you write it** ([`AGENT.practice.md`: Answer a question about a mechanism from the mechanism](../AGENT.practice.md)): the Goal, a slice's text and each decision row name the file, type or cell they were read from. Drafting a whole plan, or a row during discussion, has no `/next-slice` to prompt it.

## Getting Started testing-doc pattern

When writing a task plan's **Getting Started**, include explicit test-orientation steps before implementation work starts.

Minimum pattern:

1. Link the area's durable testing doc first (prefer `AGENT.development.md`, otherwise `AGENT.testing.md`, otherwise the nearest area `AGENT.md` testing section).
2. State the command authority for that area (for example: "If commands conflict, follow `<area>/AGENT.testing.md`").
3. Include execution context for each command (working directory and runner style, such as `npm run test` vs `npm test`).
4. Add one baseline verification command that should pass before edits.
5. In **Verification**, repeat the exact commands used for this task slice (do not rely on generic root examples alone).

This pattern reduces avoidable failures from wrong cwd, wrong workspace scope, or wrong test runner assumptions.

**A payoff test should terminate at the observable output, not at the last internal representation before it.** A phase can verify persistence, a merge round trip, and every internal shape along the way, and still ship a feature no user can see --- the gap hides in precisely the layer no test reached. When a phase's payoff is "a player sees X," the test that proves it must assert on X, not on the richest intermediate the phase happened to produce. Earned the hard way by iteration 10 of the object-manipulation ladder, whose integration test asserted a merged `StandardObject` carried its `situations` facet while `look <object>` still rendered *No description* across four independent unclosed gaps.

## Working from a plan

What a reader of a plan does before building on it.

- **Do the Getting Started reading before making claims, and name what was read.** If a listed doc is unread, say so rather than filling the gap from code. Check that a passage is the definition, not a worked example, before relying on it.
- **Verify a row's claims about code before a decision rests on them.** Open the code, and its caller, not only the function named. Record the result on the row (confirmed, corrected, does not transfer). When fixing one stale claim, check the other claims in the same sentence: they share its provenance. A citation's freshness in the document does not bound its staleness; a same-day sibling change can already have invalidated it.
- **A cited step is not mechanism until its state is checked.** Before building on another row or step, check its checkbox and read its final paragraph: this corpus puts withdrawals and "do not read this as settled" flags at the end of long cells.
- **Search all of `taskPlanning/` before calling something unrecorded or blocked.** A decision is split across planning, proposal, discussion and corpus files that cite each other by row ID, so one plan shows one face of it. A contradiction between two files is itself a finding, recorded against the decision it threatens.
- **Evidence bullets are not the specification.** "The two modules differ only by X" is there so a reviewer can trust the change; the phase's stated rule and its payoff test define it. Check a proposed shape against the payoff test first.
- **A sketch in a slice's text is a starting point, not the design.** Before building to it, check it against the design's stated principle and the cases the roadmap names.
- **"Field shape open" means design it.** Copying the producer's internal return shape onto a boundary type skips the decision. Ask whether each field exists for the consumer or only for the producer's plumbing, and whether each is still well-defined across the wider cases the type is being widened for.

## Recommended order checkboxes

Every **`## Recommended order`** section (or similarly named ordered worklist, e.g. `Recommended order (server)`) should begin with a **short instruction line** (one sentence or two) placed immediately under the section heading and **before** the first checklist item. State that pending work uses `[ ]` and completed work uses `[X]`, and mention nested bullets if the section uses them (for example: mark each nested line `[X]` as it is done). Readers often open only the task plan; this line duplicates the minimum convention so they do not have to open [`taskPlanning/AGENT.md`](AGENT.md) for basics.

After that intro, use **GitHub-style task list** syntax:

- **Pending:** `[ ]` immediately after the list marker---for example `- [ ]` for bullets, or `1. [ ]` for numbered steps.
- **Complete:** `[X]` (capital X) in the same position, for example `- [X]` or `1. [X]`.

Apply checkboxes to **each actionable line** in that section (top-level steps and nested bullets when a parent step has sub-tasks). When a step has children, checking the parent usually implies all children are done; still mark nested lines `[X]` as you complete them so partial progress is visible.

**When creating a new task plan**, write the Recommended order with all lines as `- [ ]` unless you are recording already-finished work.

**When finishing implementation** (human or agent): update the task plan so the matching **Recommended order** lines reflect reality---typically as the **last step** of the change, after tests pass. Session-specific implementation plans (for example Cursor plan files) are optional; the **durable** checklist is the task-plan markdown in `taskPlanning/`.

Agents that follow a task plan's **Getting Started** should treat **update Recommended order checkboxes in this document** as part of **done** for that slice of work, alongside verification commands.

**Check off each part as it lands, not in a closing docs step.** A slice with review points ticks its sub-items, Status line and Progress row at each one; otherwise the plan falls behind the work at exactly the moments someone reads it. In a prompt-draft loop, each draft's design goes into the plan before it is built and its results onto its item as they land; a notes file is not a substitute.

**The Recommended order is the tracker.** Each draft or slice gets its own checkbox sub-item with a one-line result and a link to its proposal or notes. Results kept only in proposal sections, or packed into one long prose item, leave the Recommended order, Status and Progress stale. When a proposal names slices, add them as unchecked sub-items in the same edit.

## Style recommendations

- **Status line** at the top: in progress / blocked / done, and what step is next.
- **Progress table** for multi-step initiatives; use **Recommended order** checkboxes (see above) to show what is done.
- **Relative links** to repo files (markdown links with paths from the task doc).
- **ASCII punctuation** in new content (match project rules for quotes).
- **Avoid** copying large blocks of architecture from package docs; link and add task-specific "what we are changing" only.
- **A long row edited in several passes contradicts itself.** Edits to different parts of one very long line can't be seen together, so a later pass routinely undoes an earlier one. After editing a row, grep that line for phrases from each earlier pass. When a row amends a definition, grep the prose section whose vocabulary it uses too: prose has no ID, so no row sweep reaches it, and it is what gets copied out when a plan graduates.
- **A row ID is not unique in its file.** The same ID appears in the decisions table, finding tables and summaries; a script that edits the first match can land in the wrong table. Pick the occurrence by its cell count, and check the result against `git show HEAD:<file>`.
- **Heading anchors:** a `---` in a heading renders as an em dash, which the slugger drops, so `## Open decisions (design --- plan only)` is `#open-decisions-design--plan-only` (two hyphens). Copy an existing link's form rather than deriving the slug from the source; a naive slug checker reports the correct links as broken.

## When the task finishes

1. Move any **lasting** explanations into the appropriate `AGENT.md` or code-adjacent doc.
2. **Run a graduation sweep before deleting.** Deletion strands two kinds of debt:
   - **Inbound pointers:** grep the plan's filename repo-wide. A durable doc citing the plan needs the cited verdict graduated into its contract or implementation doc first; a peer plan citing it gets the outcome inlined.
   - **Stale upstream premises:** the finished work often falsifies claims in the plans that spawned it ("X stays a roadmap" when X shipped, a deferral whose gate has now fired). Correct them in place.
   - **The plan's own ID markers** in code and docs (see the anti-patterns above). Grep every ID shape the plan used, not only the common one.
   - Then delete, and re-grep to confirm no hits.
3. Remove or archive the task plan so `taskPlanning/` stays a **current** map of work, not a history museum (git retains history).

**Any change that renames or deletes a file greps `](` for inbound links,** not only imports. Repointing a link is mechanical; a moved file often means the prose around the link is stale too, and re-describing it is editorial.
