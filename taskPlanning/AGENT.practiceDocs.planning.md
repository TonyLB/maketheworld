# Practice docs: process lessons out of memory and into the repository

**Durability: temporary.** An implementation plan under [`taskPlanning/AGENT.md`](AGENT.md). Delete it when both slices are done, after a graduation sweep for inbound links.

**Status (2026-12-16):** slice 1 done; slice 2 in progress: 2.1 done (tally at 9, Patterns table empty); 2.2 done (tally renamed `AGENT.practiceTally.md`); 2.3 done (a no-op); 2.4 done (tuning file deleted); 2.5 done (design variant's references reconciled); 2.6 done (corrections route to the tally; root `AGENT.md` links it); 2.7 (retire this plan) next. The inventory below is complete (78 feedback memories, each once). D-1 to D-5 are decided.

## Why

What we have learned about *how to work* in this repository lives mostly in one login's Claude memory: 78 feedback memories, of which 61 have no mirror in any `AGENT*.md`. A collaborator on another login, human or agent, gets none of it. Separately, the [design-variant performance tally](AGENT.practiceTally.md) has drifted from its purpose (evidence for rewriting the design-variant instructions) into a log of corrections, at 116 entries against a cap of 80, with no pattern minted since 2026-09-15. Part of the cause is that it has nowhere to send a lesson that is not about design plans.

**Both problems share a missing piece: the docs taxonomy has no place for how to reason well in an area.** `contract` holds what must hold, `concepts` what words mean, `implementation` where code is. A lesson like *"an empty search is not absence"* or *"state a test positively in a prompt"* is none of these.

- **Slice 1** makes that place (an `AGENT.practice.md` sibling, name open) and fills it from memory.
- **Slice 2** reviews the tally against those files: clusters become practice lines or sharpen ones already there, and the tally's own rules are rewritten around an exit it can actually use.

Migration comes first because several memories *are* the tally's fixes, written one correction at a time; the tally review should consolidate against them in place, not beside them.

## Getting Started

Read before working on either slice:

1. [`taskPlanning/AGENT.md`](AGENT.md): plan governance (checkboxes, Open decisions, dangling-marker anti-pattern).
2. [Root `AGENT.md`, AGENT documentation taxonomy](../AGENT.md#agent-documentation-taxonomy): file roles and the decision tree that slice 1 extends.
3. The existing homes the inventory routes to: [`AGENT.architecture.codeOrganization.md`](../AGENT.architecture.codeOrganization.md), [`lambda/ephemera/llm/AGENT.md`](../lambda/ephemera/llm/AGENT.md) and its contract, [`lambda/ephemera/calibration/AGENT.md`](../lambda/ephemera/calibration/AGENT.md).
4. For slice 2: the [tally](AGENT.practiceTally.md), the tuning file (deleted in 2.4), [`AGENT.designVariant.md`](AGENT.designVariant.md)'s "Instrumentation" paragraph and Candidate method findings, and the [PV-0 assessment](AGENT.designVariant.proposed.assessment.md), which is the one time the tally was used as intended.

**The memory files themselves are on one machine** (the agent's project memory directory). The [Inventory](#inventory-plan-only) below is this plan's copy of what they say, at the grain needed to place them; the full text of each is read from memory at migration time by whoever holds that login.

No code changes; there are no tests to run. Verification is by grep (see [Verification](#verification)).

## Progress

| Slice | State |
| --- | --- |
| 1. Migration from memory | Done 2026-12-16 |
| 2. The tally review | In progress: 2.1 to 2.6 done; 2.7 next |

## Recommended order

Each line is checked off as it lands.

### Slice 1: memory into practice docs

- [X] **1.0 Decide D-1 to D-4** (below), done 2026-12-16. D-5 can wait until 1.7.
- [X] **1.1 The schema slot** (done 2026-12-16; root `AGENT.practice.md` opened with its scope line only, filled in 1.4). In the [root taxonomy](../AGENT.md#agent-documentation-taxonomy): a row for the practice file in *File roles* (records: how to reason and judge well in this area, each lesson with its reason; does not record: facts about the system, which go to contract/concepts) and a line in the decision tree (*How to reason or judge well here? → practice*). State the entry form (see [Choices, mine](#choices-mine)) and that each area's `AGENT.md` links its practice file near the top, so a reader of the area reaches it. **State the exception (D-2):** where an area's own doc is already about how to work, its lessons are threaded into that doc at the section where each applies, and the area has no practice sibling. `taskPlanning/` is the first such area.
- [X] **1.2 Facts about the system** (Inventory group 5, 9 memories) into their contract, concepts or testing docs. These are not practice; they reached memory only because they were learned by correction. Done 2026-12-16:
    - `match_from_room_cache_not_side_reads` was already stated in the actions contract (one catalog from the actor's cache; no layer reads an object's own graph for a part; the rope example of the dry run settling a question). Nothing added.
    - `dryrun_commit_recompute`: a sentence on the commit recheck closing the actions contract's "Planning reads relations from the actor's cache" bullet.
    - `double_physical_host`: a paragraph after "Physical forest" in the positions concepts.
    - `shortname_reasoning_displayname`: **moved target (mine)**, to the `ShortName`/`Gloss` literal-field section of [`mtw-wml/ts/standardize/components/AGENT.md`](../packages/mtw-wml/ts/standardize/components/AGENT.md), not the multiChannel contract, whose fact-ownership list is about channels.
    - `module_mock_internalcache`: ephemera `AGENT.testing.md` "Test seams: parameter or module mock" (choose by the dependency's shape: narrow calls and varied behaviour as typed parameters, wide services like `internalCache` module-mocked). It replaces the old `internalCache` dependency-injection section, now deleted; migrating its last two users is shelved there.
    - `preserve_wml_text_testing_style`: a section of [`mtw-wml/AGENT.testing.mtw-wml-typescript.md`](../packages/mtw-wml/AGENT.testing.mtw-wml-typescript.md).
    - `concepts_md_churn`: the concepts row's "does not record" cell and a paragraph under Touch policy in the root taxonomy.
    - `closed_lexicon`: a paragraph after "Not closed-world for semantic inference" in llm concepts. Its second half (don't classify data by the current verb set) is code shape and went with 1.3.
    - `reasoning_exposure`: a new "The reasoning scene" section of the actions contract.
- [X] **1.3 Code shape** (group 2b, 13) into [`AGENT.architecture.codeOrganization.md`](../AGENT.architecture.codeOrganization.md). Three are already there; two partly. Done 2026-12-16: the two partial ones joined the lines they were near (forward demand; a member question vs consumer dispatch after "Use a class for two roles"); three new Techniques (defaulted generic, narrow on the declared contract, guards say which kind); a new section *Growing the code you have* for the other six, with `closed_lexicon`'s verb-set half among them.
- [X] **1.4 Repo-wide reasoning** (group 2a, 12) into the root practice file, linked from root `AGENT.md`. Done 2026-12-16: four sections (claims rest on their source; the design, not the present state; choosing the work; scripted sweeps), 30 lines. `answer_from_structure` gave three lines (mechanism, coined phrases, ungrounded hazards); `present_state_is_not_authority` two.
- [X] **1.5 taskPlanning** (group 3, 16, plus the two taskPlanning project memories from 1.7's table), **threaded** per D-2, each lesson at the section where it applies. The proposed placement (mine, checked against each section as it is written): Done 2026-12-16; the placements below landed as proposed, with the two additions noted.
    - [X] Into existing sections of [`taskPlanning/AGENT.md`](AGENT.md): check off as parts land → *Recommended order checkboxes* (mostly there; adds each draft or slice its own checkbox); graduation sweep and dangling markers → *When the task finishes* and the anti-patterns list; tooling in the codebase → *What belongs in a task plan vs elsewhere*; row edits self-contradict and heading anchors → *Style recommendations*; grade rows from the Status cell → *Open decisions*. Also: the rename/delete inbound-link grep under *When the task finishes*; the Status-cell rule as a paragraph after the Open decisions table form.
    - [X] **A new section, *Working from a plan*,** for the reader's side the doc does not yet cover: verify plan premises against code; read Getting Started before making claims; "differ only by X" is evidence, not a specification; search the whole corpus before calling something unrecorded; design the shape when a row says "field shape only". It is procedural (a stage of the work), not a reasoning section. Placed before *Recommended order checkboxes*. Also takes "a cited step is not mechanism until its state is checked" (from `verify_plan_premises`).
    - [X] Slice from shaped contenders → the [next-slice command](../.claude/commands/next-slice.md), where slices are drafted. Plus one clause: tick items at each review point (`check_off_as_parts_land`).
    - [X] Into [`AGENT.designVariant.md`](AGENT.designVariant.md): gates vs predictions (Open decisions); prototype shaped by future place (graduation tiers); scale representation to thinking; graduated verdict needs a cross-package check (Graduating a resolved row); process fixes are loops (Method findings). Scale representation and gates vs predictions both went to Open decisions; loops to Method findings, ahead of "Do not build a process discipline off one instance".
    - [X] **Carry-over check:** the [proposed variant](AGENT.designVariant.proposed.md) links rather than copies the sections it keeps (*Carried over unchanged*). For each lesson threaded into a section **not** on that list, add a line to its *Changes needed elsewhere if adopted*, so adoption does not drop it. One lesson outside the carried list (Prototype shaped by future place, in the replaced graduation tiers); one line added.
- [X] **1.6 LLM and calibration** (groups 4a and 4b). The LLM-general five into `llm/` (form per D-3); "reply gives only what the model provides" moves out of calibration's `AGENT.md` rather than being copied. Calibration's practice file **opens by sending the reader to `llm/` first** and holds only what is specific to measuring and tuning. Done 2026-12-16:
    - `llm/AGENT.practice.md`: the five, in two sections (Prompts, Replies). Calibration's two bullets stating the positive-terms and reply-form rules now point there, keeping their Micro evidence.
    - `calibration/AGENT.practice.md`: ten of the twelve, in Running drafts, Grading and Keeping; it names the batch rules already in *Writing prompts for Nova Micro* rather than repeating them.
    - Already stated, nothing added: `independent_arms_not_stacked` (calibration §8), the outlet-slot half of `bundled_option_clauses` (calibration §2), `no_early_winner_take_all` (actions contract, "Every fill is a reading").
    - `keep_probe_batches_small` is written to the graph harness's current practice (single runs, sample to decide a keep), not the memory's older "repeats 1 to explore, 3 to confirm".
- [X] **1.7 Project and reference memories with durable content** (Inventory, second table, 14): place per D-5. The rest of the project memories are plan-status pointers and stay as they are. Done 2026-12-16:
    - Already stated, nothing added: `micro_is_the_target_model` (calibration "Writing prompts for Nova Micro" opens with it); `rooms_push_others_pull` (affordanceOrchestration `AGENT.md`, `Object Moved`).
    - Sentence added to an existing line: `tsc_misses_integration_tests` (grep the module path; ephemera `AGENT.testing.md`); `presence_binding_lives_on_mover` (positions contract, the one-entity move rule). Its note about old `mergeReducer.test.ts` fixtures was not carried: the functions it names have since changed, and a fixture claim I can't verify doesn't belong in a contract.
    - New paragraphs: `immer_draft_revocation` (mtw-utilities dynamoDB contract, `MultiKeyUpdate`); `mtwwml_tests_not_typechecked` (mtw-wml testing doc, with 1.2's addition); `diagnostics_sweeps_inline_eventbridge` (diagnostics steady-state invariants); `pre_rollout_status` (root Project Overview); `coyote_game_genre_dictated_outcomes` (`AGENT.CoyoteGame.md`, Core Player Loop); `shelving_future_obligations` (root taxonomy: a decision-tree line and a paragraph).
    - Root testing patterns: `cross_lambda_integration_test_convention` and `vscode_ts6_jest_globals`.
    - The two taskPlanning ones went with 1.5 (*Style recommendations*).
- [X] **1.8 Memory collapsed to pointers** (the user, 2026-12-16). Done 2026-12-16: 81 memories deleted (67 feedback, 14 project/reference), 6 pointer memories added, `bundled_option_clauses` trimmed to its collaboration half; the index matches the directory. The memory directory is not under version control, so nothing here deletes anything first.
    - [X] **Archive first:** copy the whole memory directory to `~/claude-memory-archive/<date>/` (a dated folder in the home directory), then compare file counts and contents with the source. The location is outside this repository and every git repository, so the archive can't be committed: it belongs to one login's collaboration, not to the repository. It is outside Claude Code's own folders, whose old session files are cleaned up periodically, and outside the macOS-protected folders (such as Documents), so the copy needs no extra app permission. Not the scratchpad, which is purged, and not inside the memory directory, where a copy could be recalled as live memory.
    - [X] **Collapse, one pointer per destination:** the migrated memories for each destination (root practice, `codeOrganization`, `taskPlanning/AGENT.md` and the design variant, `llm/`, calibration, and the contract/testing docs) are replaced by one pointer memory naming the doc and when to read it. The lesson text lives only in the repo, so the two can't drift. A partly mirrored memory is merged into its repo line first. Precedent: the "shipped and retired; rules in X" project memories.
    - [X] **What stays as is:** the collaboration group (11) and plan-status pointers. The memory index is updated to match.
    - [ ] **Tuning is by push, measured by slice 2:** every lesson is available in full by pull, from the repo. Memory's job is how much of it to surface by push. If the tally shows corrections recurring on a lesson that's only behind a pointer, that lesson gets its own hook in memory, or its doc moves to where the work starts.
    - [X] **The archive is kept at least until slice 2 is done.** Deleting it is a separate, later decision: the user (2026-12-16) will revisit it no earlier than 2026-12-23, after a week on the new process. Recorded in memory (`project_memory_archive_revisit.md`), since this plan will be gone by then.

### Slice 2: the tally, against the practice docs

2.1 is sliced below; the rest is an outline, sliced further when reached.

- [X] **2.1 Mint by cause.** The three clusters found 2026-12-16 (claims read off a stand-in for their source; restating the user's design changes it; present state read as the design), and any others a full pass finds. Each becomes a line in the practice file at the level where the failure happens, **or sharpens a line slice 1 already put there**. Where the tally shows a written fix kept failing (`proxy-read` recurred after its actuators were written), the line's wording or placement changes, not just its location. Contributing entries are deleted.
    - [X] **2.1a Read: groupings by cause.** Done 2026-12-16: eleven groups and a residue of 9, below. One pass over all 116 observations and the seven minted Patterns rows, read against each other, not by tag. The result goes in [Tally groupings](#tally-groupings-plan-only) below (plan-only, deleted with the plan), one block per group: the cause in one sentence; its entries, each named by date and its opening words (the tally has no IDs, and dates repeat); the target, either a new line (file and section) or an existing line it sharpens; and, where the tally shows a written fix that kept failing, the proposed change to wording or placement. Entries that join no group are listed at the end as the expected residue, with the count the tally would stand at. Nothing outside this plan changes in 2.1a.
    - [X] **2.1b Review** (the user). Approved across the board 2026-12-16. Groupings, targets and proposed lines are approved, changed or dropped block by block. Approving a block approves its target and its line, nothing bundled beside it.
    - [X] **2.1c Write.** Done 2026-12-16: root `AGENT.practice.md` 30 to 37 lines (seven new, three sharpened); `llm/` literal line sharpened; "sketch is a starting point" in `taskPlanning/AGENT.md`; sourcing line in `/next-slice`; trigger line in the design variant. Tally 116 to **9** (the residue), and all seven Patterns rows deleted, leaving the table empty; the paragraph on the three seeded rows went with them. Each approved block: its line written or sharpened at its target; its entries deleted from the tally; a Patterns row it absorbs deleted (the tally's "Exit is deletion"). Then the tally's count is reported against its cap, and the Status line and Progress updated.
- [X] **2.2 The tally's own rules:** its scope (design work only, or all work, and the name to match); its exit (a line in a practice file, in place of the design variant's admission bar alone); the `other`-tag mint rule; whether `miss`/`win` survive, since neither was ever logged.
    - [X] **2.2a Decide** D-6 to D-9 (the user). Each row carries my lean.
    - [X] **2.2b Rewrite the tally** (done 2026-12-16: renamed `AGENT.practiceTally.md`, 49 lines) to the decisions, in one pass:
        - **Header and "Why it exists":** instruments the practice files, not the design variant alone; the trigger (a correction by the user, or something written turning out false) is unchanged.
        - **Rules:** the entry form (D-7); what a hit triggers (D-8); minting a new line from three uncovered entries by cause, contributing entries deleted; the cap (unchanged at 80, eviction oldest-first, as a backstop now that entries mostly leave by consolidation).
        - **Tags:** the closed set retired in favour of the line reference (D-7); the 9 residue entries re-marked `new`.
        - **Patterns:** the section deleted. Its job (counting recurrence, exit by deletion) moves to the Rules: a line's hits are its entries, counted by grep, so no table restates them.
        - **Misses** per D-9.
        - **"Is this instrument firing?":** the check becomes lines minted or re-placed against entries logged.
        - **Name** per D-6, with a link pass if renamed.
    - [X] **2.2c Check:** (done 2026-12-16: 21 links rewritten; the one anchor into the deleted Patterns section repointed to root practice; the logging memory's path updated too, ahead of 2.6) every inbound link resolves (`git grep` for the old and new names); the residue reads in the new form. The design variant's "Instrumentation" paragraph (2.5), the tuning file (2.4) and the logging memory (2.6) are not rewritten here; only their links change, if the file is renamed.
- [X] **2.3 The residue, reassessed after 2.1 and 2.2.** Done 2026-12-16, a no-op: 9 entries against a cap of 80, all in the repo-wide scope, none sharing a cause with a line 2.1 minted or sharpened. Evict only if the tally is still over its cap under 2.2's rules (its scope may drop entries, and its exit may change the cap). After 2.1 this may be a no-op.
- [X] **2.4 The tuning file's disposition:** each TP row closed, re-homed or deleted; the file kept or folded into the tally.
    - [X] **2.4a Decide** D-10 and D-11 (the user). Each row carries my lean.
    - [X] **2.4b Write** (done 2026-12-16: file deleted; TP-3's sentence and TP-7's row in the design variant), per the decisions:
        - **The rows:** each disposed per D-11. The two prototypes' dispositions are written into [`AGENT.designVariant.md`](AGENT.designVariant.md): TP-3's as one sentence on "A process fix is a loop, not a rule"; TP-7's as one row in Candidate method findings. No other content moves.
        - **The file:** deleted or kept per D-10.
    - [X] **2.4c Links** (done 2026-12-16: no reference to the file remains in the repo or memory; the tally's "Paired with" sentence cut too): every inbound link resolves or is unlinked, in place, line-scoped:
        - [`positions/AGENT.implementation.md`](../lambda/ephemera/dataSource/positions/AGENT.implementation.md) (TP-2): unlinked; the sentence states its own falsifier and stands without it.
        - The edge-abstractions plan, three TP-6 links and one TP-7 link; the presence plan's TP-6 link: TP-6 unlinked with "(a tuning proposal, retired 2026-12-16 untested)"; TP-7 pointed at its new Candidate method findings row.
        - The presence corpus (TP-4, "graded … by opening each citation"): pointed at root practice's [Claims rest on their source](../AGENT.practice.md#claims-rest-on-their-source).
        - The design variant's "Instrumentation" paragraph and the PV-0 assessment's source list: only the tuning clause or link is cut, to keep them true; their rewrite is 2.5.
        - The logging memory: its tuning-file sentence is cut; its rewrite is 2.6.
        - This plan's Getting Started item 4.
- [X] **2.5 The design variant's references:** its "Instrumentation" paragraph, the overlap with Candidate method findings (which the paragraph says has "not yet been reconciled"), and the proposed variant's PV-0 references to tally counts.
    - [X] **2.5a Decide** D-12 (the user). It carries my lean.
    - [X] **2.5b Read: Candidate method findings against the practice lines.** Done 2026-12-16: two carried, one sharpens, ten stay; in [Candidate findings read](#candidate-findings-read-plan-only). The table's 13 rows, each read for its cause and set against every practice line. The result goes in a plan-only block below Tally groupings, one line per row: **carried** (a practice line states its cause: name it), **sharpens** (a practice line states part of it: the proposed change), or **stays** (design-plan method, no practice line touches it). A first look finds two likely carried ("Restate a user-supplied mechanism *mechanically*" by root "A restatement of someone's design must keep its outcomes"; "Present implementation state is evidence about the present" by root's present-state line) and two to check ("Verify against the claim, not against the wording you remember writing"; "A correction that fixes the vocabulary but not the mechanism"). Nothing outside this plan changes in 2.5b.
    - [X] **2.5c Review** (the user, 2026-12-16: the read approved as written), row by row: approving a row approves its disposition, nothing bundled beside it.
    - [X] **2.5d Write** (done 2026-12-16: paragraph rewritten; three rows deleted; root's empty-search line sharpened; proposed variant and assessment fixed, the assessment's "Tuning proposals (8)" heading too), line-scoped:
        - **The "Instrumentation" paragraph** rewritten per D-12.
        - **Candidate method findings:** rows per 2.5c (a carried row is deleted, per D-12).
        - **The proposed variant:** "Carried over unchanged" drops "and tuning" from "the tally and tuning instruments"; the Confidence row "Probes must have unknown outcomes; revision triggers tested on writing" replaces "`trigger-untested`'s two tests" with a link to the variant's "Test a re-open trigger before attaching it". PV-0's row and the other Confidence rows cite the record as it stood when they were written, and stay.
        - **The PV-0 assessment** is a dated run (2026-11-09) of a settled question, so its grading is not re-done or edited: there are no tagged entries left to grade against. Under "The record": one dated sentence saying the tally entries and tags graded here were consolidated into practice lines and deleted on 2026-12-16, so the counts stand as of the run; "performance tally" becomes "practice tally"; "eight rows" becomes nine.
    - [X] **2.5e Check** (done 2026-12-16: no live instruction uses a retired tag or the Patterns section. Dated records left: the PV-0 assessment's grading, this plan's groupings, and four citations in the positions planning files, two of which linked the tally as holding a pattern it no longer holds, both `overbroad-inheritance` (abstraction-layers corpus line 214, presence discussion line 139); those two now point at root practice's "Find what a restriction, cost or structure was drawn against", at the user's request): a grep of every tracked `AGENT*.md` and `.claude/` for the retired tag names (`proxy-read`, `source-unread`, `stale-premise`, `vocab-drift`, `framing-inherited`, `overbroad-inheritance`, `trigger-untested` and the rest of the set) and for "Patterns" or "pattern section" pointing at the tally. Each hit is either a dated record (listed and left) or a live instruction (fixed).
- [X] **2.6 Where a new correction is written.** Today a correction becomes a memory file by default, which is how 61 went unmirrored. After this: logged in the tally; consolidated into a practice file; memory only for collaboration preferences. Stated in the tally's rules and in the memory that governs logging.
    - **Found 2026-12-16:** no general entry point reaches the tally. Root `AGENT.md`, root `AGENT.practice.md`, `taskPlanning/AGENT.md` and `.claude/commands/` don't link it; only the design-variant files and old positions plans do. A collaborator on another login, without this login's memory, would not find it.
    - [X] **2.6a Decide** D-13 (the user). It carries my lean.
    - [X] **2.6b Write the repo side** (done 2026-12-16: the tally's "Where a correction goes" paragraph and placement sentence; root `AGENT.md`'s "How a lesson arrives" bullet):
        - **The tally's Rules** gain a paragraph after the trigger, "Where a correction goes": *"A correction is logged here, not in an agent's memory. Where it also corrects a fact about the system, the fact is fixed in its own doc (contract, concepts or implementation) as well. A lesson enters a practice file by minting or changing a line from these entries, or directly when the user decides one. An agent's memory holds only three things: how to work with its collaborator (asking, committing, attribution); pointers to plan status; and pointers to practice lines that a placement review found weren't firing where the work happens. It belongs to one login, so a lesson kept there reaches no one else; a pointer names the line and when it applies, and never restates it."*
        - **The tally's hit rule** ("review that line: its placement first") gains what placement can mean: moving the line to where the work happens, or adding a pointer to it from where the work starts (a command, an area's `AGENT.md`, or an agent's memory, which is loaded at the start of every session). Hits keep counting on the line either way, so a pointer that doesn't help shows up as the next three entries. (Added 2026-12-16 at the user's point that a line often missed needs pushing, not only placing.)
        - **Per D-13:** root `AGENT.md`'s Practice files gains one bullet, *"**How a lesson arrives:** a correction is logged in the [practice tally](taskPlanning/AGENT.practiceTally.md); a line is minted or changed from its entries."*
    - [X] **2.6c Write the memory side** (done 2026-12-16: `feedback_corrections_go_to_tally.md` written, the old logging memory deleted (its archived copy checked first), the index line moved up; three memories' `[[project-designvariant-instrumentation]]` links repointed to it):
        - **The logging memory** (`project_designvariant_instrumentation.md`) is replaced by `feedback_corrections_go_to_tally.md` (the name is mine). It says: on a correction about a claim or reasoning, write one tally line at that moment, not a memory; a correction about how to work with the user is still a memory; the tally's Rules govern and the memory points at them rather than restating them. The old file is deleted with the `"${M:?}/${f:?}"` guard, and its index line is replaced by one at the top beside the six practice-doc pointers.
        - Nothing else in memory changes. The 11 collaboration memories, the plan-status pointers and the six practice-doc pointers (file-level pointers of the third kind) are what the new rule says memory holds. No line-level pointer is added now: none has a placement review behind it yet.
    - [X] **2.6d Check** (done 2026-12-16: no memory names the old logging memory; the new links resolve. Two collaboration memories overlap practice lines, left as 1.8 decided: `no_manufactured_forks` beside root "A question offered as options must have options that change an outcome", and `project_history_ask_dont_archaeology` beside root "Trace an unclear field to the decision that made it", which it qualifies: ask the user first when the question is why a past decision was made):
        - The routing is stated once, in the tally, and the memory and root `AGENT.md` point at it.
        - Root `AGENT.md`'s new link resolves.
        - No memory restates a practice line rather than pointing at it, and no memory still names a feedback memory as where a correction goes: grep the memory directory for "designvariant_instrumentation" and "designVariant instrumentation".
- [ ] **2.7 Retire this plan** (graduation sweep, then delete).

## Open decisions (implementation --- plan only)

Plan-only: decisions made in order to implement the slices. When one is decided, record it in the doc it shapes and remove the row.

| ID | Decision | Blocks | Status |
| --- | --- | --- | --- |
| **D-1** | The file's name. `AGENT.practice.md` is a placeholder (mine). | 1.1 | **Decided** (the user, 2026-12-16): `AGENT.practice.md` |
| **D-2** | taskPlanning's lessons: a sibling practice file, or a section of [`taskPlanning/AGENT.md`](AGENT.md), which is already about how to work. | 1.5 | **Decided** (the user, 2026-12-16): neither; **threaded** into `taskPlanning/AGENT.md` and the design variant at the sections where each applies, since those docs are already in the how-to-work register. Adds a *Working from a plan* section for the reader's side, and an exception in 1.1's taxonomy rule |
| **D-3** | `llm/`'s lessons: a practice sibling, or a section of its existing `AGENT.md`. `llm/` has no practice-shaped content today. | 1.6 | **Decided** (the user, 2026-12-16): a practice sibling, `llm/AGENT.practice.md` |
| **D-4** | "Reduce with an immutable accumulator": house style in `codeOrganization`, or your preference kept in memory. | 1.3 | **Decided** (the user, 2026-12-16): house style in `codeOrganization` |
| **D-5** | Placement of the 14 project and reference memories with durable content (proposed targets in the Inventory's second table are mine). | 1.7 | **Decided** (the user, 2026-12-16): the targets as proposed in that table |
| **D-6** | The tally's scope and name. Practice files now span the repository, so the tally instruments all work, not design plans alone. Rename it (lean, mine: `taskPlanning/AGENT.practiceTally.md`, a 21-link pass over 13 files, mostly old corpus files), or keep the name and change only its header. | 2.2b | **Decided** (the user, 2026-12-16): the lean |
| **D-7** | The entry form. `date \| line \| sentence`, where *line* names the practice line the correction bears on (file and the rule's opening words), or `new` when no line states its cause. The closed tag set retires: tags were stand-ins for causes, and the lines are now the causes. (lean, mine) | 2.2b | **Decided** (the user, 2026-12-16): the lean |
| **D-8** | What a hit triggers. Three entries on one line since its last change prompt a review of that line's **placement first, then its wording** (the tally's evidence is that placement is where its written fixes failed); the entries are deleted when the line changes. (lean, mine) | 2.2b | **Decided** (the user, 2026-12-16): the lean |
| **D-9** | Misses. (a) Drop `miss` and `win`: neither was logged in four months, no live pattern remains for a `miss` to name, and no decision waits on the count (a line is retired by argument, not by a hit rate). (b) Replace them with a `fired` entry, logged when a practice line, consulted during the work, changed what was written: a concrete trigger, but one that depends on noticing, which is how `miss` went unlogged. | 2.2b | **Decided** (the user, 2026-12-16): (a) |
| **D-10** | The tuning file. (a) **Delete it** (lean, mine): its loop (a tally pattern motivates a proposal carrying its own falsifier, which becomes a design-variant clause) is replaced by the tally minting practice lines directly, with a line answerable to its hits (D-8) or to argument; the design variant keeps its own "What it takes to add a rule" and "to remove one". Its 10-row cap was itself the TP-3 prototype. (b) Keep it as the design variant's proposal pool only, with its rules and cap as they stand. | 2.4b | **Decided** (the user, 2026-12-16): (a), the lean |
| **D-11** | The nine rows, TP-1 to TP-9 (TP-5 sits after TP-6; the PV-0 assessment's "eight rows" is a miscount, for 2.5). Lean, mine, under the file's own rule that evicting a candidate is free and a prototype owes a disposition: **TP-1, TP-2, TP-9** evicted, their idea carried by the proposed variant (TP-2 as its "Revise when" column, TP-1 and TP-9 graded partial in PV-0) and TP-9 also by the readiness memory; **TP-4** evicted, covered by root practice's "Answer a question about a mechanism from the mechanism" (name the file, type or cell; a claim you cannot source is one to open first); **TP-8** evicted, covered by the design variant's supersession clauses and `taskPlanning/AGENT.md`'s "A row's standing is its Status cell"; **TP-5, TP-6** evicted with no home, candidates never tested, left for the tally to mint if their cause recurs; **TP-3** (prototype) unwound, its falsifier having fired (the tally sat at 116 over a cap nobody paid, and emptied by consolidation, not eviction), recorded as one sentence on the design variant's capped-pool example: a cap is an actuator only where adding waits on a removal; **TP-7** (prototype) becomes one Candidate method findings row with its measurement (byte-neutral; gaps surfaced), not a clause, since it ran in one plan, and that plan keeps its layout. Only one row moves into Candidate method findings: moving all nine there is the container shift the variant's "A process fix is a loop" warns about. | 2.4b | **Decided** (the user, 2026-12-16): the lean |
| **D-12** | How the tally and [Candidate method findings](AGENT.designVariant.md#candidate-method-findings) divide the work. (a) **Keep both, divided by source** (lean, mine): the tally holds corrections, logged as they happen; the table holds observations of how a design initiative went, measured at a sweep or at harvest, with a rate. A cause the tally mints for the design variant enters under the variant's own bar ("What it takes to add a rule"): as a clause if its entries span two initiatives, as a candidate row if not. A candidate row whose cause a practice line now states is deleted (the line governs; git keeps the row's evidence). The paragraph would read: *"**Instrumentation.** Corrections are logged live in the practice tally, one line each, naming the practice line whose cause they share; three on one line prompt its review, and three uncovered entries sharing a cause mint a line where the failure happens, here when it is about running a design plan. **The tally and Candidate method findings differ by source:** the tally holds corrections as they happen; this table holds observations of how an initiative went, measured at a sweep or at harvest, with a rate. A cause the tally mints for this file enters under What it takes to add a rule: a clause if its entries span two initiatives, a candidate row if not."* (b) The same, but a covered row stays as a one-line pointer to its practice line. Folding the table into the tally is not an option: the tally takes live corrections only. | 2.5b, 2.5d | **Decided** (the user, 2026-12-16): (a), the lean |
| **D-13** | Whether root `AGENT.md` states how a lesson arrives. (a) **Yes, one bullet in its Practice files section linking the tally** (lean, mine): today nothing a new reader starts from reaches the tally, so a collaborator without this login's memory would keep lessons wherever they habitually do. (b) No: the tally's own Rules and this login's memory only, which leaves the tally reachable from the design variant alone. | 2.6b | **Decided** (the user, 2026-12-16): (a), the lean |

**Decided (2026-12-16, the user):**
- The collaboration group stays in memory: it is about working with you, not about the repository.
- LLM-general lessons live in `llm/`; calibration's practice points there first, since calibration is where they were learned and is at risk of holding direction that belongs to `llm/`.
- One plan; the migration is slice 1 and the tally review slice 2.

## Choices, mine

- **The entry form:** each lesson is a bold rule in one sentence, then its reason in one or two. No dates, plan IDs or slice provenance (they rot, and bare plan IDs are an anti-pattern under [`taskPlanning/AGENT.md`](AGENT.md)). An example is allowed when it names durable code. The reason is kept because every lesson here is a judgment, and a judgment without its reason cannot be applied at its edges.
- **Practice files stay short enough to read at the start of work.** The tally's own evidence: an instruction at the top of a 200-line file did not fire 100 lines later. If a file grows past that, it is a signal for slice 2's consolidation, not for a second file.
- **2.1 covers the Patterns table, not just the observations.** Five of its seven rows are causes slice 1 may already have written as practice lines (`proxy-read`, `Source-unread`, `framing-inherited`, `overbroad-inheritance`, `trigger-untested`); a row whose cause now has a line exits by deletion, as the tally's own rule says.
- **An entry whose cause an existing practice line already states counts as a hit on that line, and is deleted with no three-hit threshold.** Every entry predates the slice 1 lines, so it adds nothing they lack except evidence that the fix failed, which 2.1a records as a wording or placement proposal. New lines still need three hits, the tally's mint rule.
- **Groupings live in this plan, not the scratchpad.** The review may span sessions, and the scratchpad is purged; the section is deleted with the plan.
- **The project-memory sweep (1.7) is in this plan.** It is the same problem (durable lessons bound to one login), smaller.

## Verification

From the repo root:

- Every Inventory row has a checked disposition: its target line exists, or it is marked *stays in memory*.
- The new files are linked: `grep -rn "AGENT.practice.md" --include="AGENT*.md" .` (adjust to D-1's name) shows a link from each area's `AGENT.md` and from the root taxonomy.
- No dangling links into deleted memory: `grep -rn "\.claude/projects" --include="*.md" .` returns nothing in tracked files.
- After 1.8: `~/claude-memory-archive/<date>/` matches the pre-collapse memory directory (same file count; `diff -r` clean against it before the collapse); `git rev-parse` from it fails; the memory directory holds the collaboration group, plan-status pointers and one pointer per destination; the memory index matches it.

## Tally groupings (plan only)

Filled by 2.1a (2026-12-16); deleted with this plan. Every one of the 116 observations is in exactly one block below. Entries are named by date and opening words. **G** blocks are causes; each proposes a line, or a change to one, for review in 2.1b. Proposed text is mine until approved.

**Totals:** 107 entries in G1 to G11; 9 residue. If every block is approved, the tally drops from 116 to **9**, and all seven Patterns rows exit (each block names the rows it absorbs), leaving the Patterns table empty. What the tally and its Patterns table become then is 2.2's question; 2.3 looks like a no-op.

**Placement, across blocks:** the root `AGENT.practice.md` grows from 30 lines to about 37 (seven new lines, three sharpened). The tally's own evidence on placement (a rule at the top of a 200-line file didn't fire 100 lines later) is why G1 and G3 also propose a line where the work starts, not only a better-worded rule.

### G1. Claims read off a stand-in (cluster 1): existing lines (27)

**Cause:** a claim about code, a row or a definition asserted from a proxy for it: its name, a module path, a doc comment, a summary or gloss, a worked example, or the slice of a type in view.

**Target:** already stated by root `AGENT.practice.md` "Answer a question about a mechanism from the mechanism" and "A phrase you coined is not evidence", and `taskPlanning/AGENT.md` "Working from a plan" (verify a row's claims; Getting Started reading; example is not definition). Entries are hits on those lines and are deleted.

**The fix kept failing:** `proxy-read` recurred within hours of its actuators being written, once against a bold instruction in the Getting Started of the very file being read. **Proposed wording,** appended to the root "Answer … from the mechanism" line: *"Before a claim about code or a row goes into a plan or a reply, name the file, type or cell it was read from; a claim you cannot source is one to open first."* **Proposed placement:** the same sentence as one line in [`.claude/commands/next-slice.md`](../.claude/commands/next-slice.md), which is read at the moment plan work starts.

**Absorbs Patterns rows:** `proxy-read`, `Source-unread`, `stale-premise`, `vocab-drift`.

- 2026-08-31: "Read PR-10's edge-set collapse as covering the…"
- 2026-09-09: "PR-12's update asserted presencePortStepsForMove was called from…"
- 2026-09-10: "Graded a shipped-code finding (asset-publication containment population…"
- 2026-09-15: "13th hit, hours after the pattern was…"
- 2026-09-15: "14th, same conversation. Called per-bucket terminal rewriting…"
- 2026-09-16: "15th, and a shared noun was the…"
- 2026-09-16: "16th, and it violated the target file's…"
- 2026-09-16: "17th, and THIRD this session --- opened…"
- 2026-09-24: "Wrote into commandAttemptPhase's CA-3 that the relation…"
- 2026-09-24: "Wrote "prose is built only when a…"
- 2026-09-24: "Recorded the gloss as stored "beside shortName…"
- 2026-10-01: "Called AGENT.edges.md:134 (legs share a chainId) and…"
- 2026-10-01: "Said crossing dissolve was unbuilt (buildCrossingLegs returns…"
- 2026-10-09: "Took result's "neither proceeds nor refuses" throw…"
- 2026-10-10: "Claimed an object's direct host was unreadable…"
- 2026-10-10: "Quoted rebuild D3 ("same binding may be…"
- 2026-10-12: "Repeated the plan's "no route writes a…"
- 2026-10-15: "Told the user the client wire "already…"
- 2026-10-16: "Said the WML printer "should always place…"
- 2026-10-16: "Told the user presence ids are scoped…"
- 2026-10-17: "Wrote RI-2 option (b) (kernel swaps join…"
- 2026-10-19: "Claimed Unplaced's cover is "the only place…"
- 2026-10-27: "spanEmbeddings plan rejected DeferredCache as "earns its…"
- 2026-10-30: "Told the user the actor/room cache merge…"
- 2026-11-01: "Called the plank across two sawhorses "one…"
- 2026-11-04: "Filed MOVING's first paragraph under acting-in-the-fiction from…"
- 2026-12-09: "Fm1's inventory called its example words clear…"

### G1b. Covered by other slice 1 lines (14)

Each entry's cause is already a written line; no change proposed except the one marked.

- **`taskPlanning/AGENT.md` Status-cell rule:**
- 2026-09-11: "Ran an H1-fingerprint sweep across the P4/P5/P6…"
- 2026-09-11: "Graded AB-11 from its body paragraph and…"
- **`taskPlanning/AGENT.md` graduation sweep:**
- 2026-09-09: "AGENT.presenceRefactor.planning.md closed 2026-09-05 with its content forwarded…"
- **Root "A retired mechanism doesn't retire its questions":**
- 2026-09-17: "18th. Asked to summarize the rebuild plan's…"
- **Root "Deciding to supersede a mechanism is always available":**
- 2026-09-16: "A correct descriptive finding used to foreclose…"
- **codeOrganization "Don't classify data by today's operations":**
- 2026-09-24: "Proposed "a fact is essential if no…"
- **Root "A hazard you can't ground … is not a hazard":**
- 2026-09-26: "Offered "values whose origin matters" as a…"
- 2026-10-28: "edgeIdMinting EM-2 sweep called "withVerdict drops the…"
- 2026-11-07: "Claimed narrative value risks overuse like the…"
- **Root "Name the decision a measurement would change":**
- 2026-10-23: "Said a misspelled qualifier's Identify result needed…"
- **`llm/` "A focused prompt is read literally":** *proposed sharpening,* append *"Read each rule's sentence for every way it parses, not for what you meant by it."*
- 2026-12-09: "Quoted Fm1's "describes each thing it fits,…"
- 2026-12-09: "Asked to split the ambiguous holds sentence,…"
- **codeOrganization "Extend an existing primitive before adding one":**
- 2026-12-10: "I gave the class text a first…"
- **Root "Fix a shared-code bug at its source"** (a modelling error designed around as a case):
- 2026-11-02: "I kept PR-C5's association-only steamer chest as…"

### G2. Restating someone's design changes it (cluster 2): new line (11)

**Cause:** in restating the user's design I changed it: merged two jobs because they answer the same question, recast it into a familiar structure (weights, a subclass, two engines, a fixed architecture), or translated it into another vocabulary, and presented the result as the design or as a fix to it.

**Proposed line,** root `AGENT.practice.md`, "The design, not the present state": *"**A restatement of someone's design must keep its outcomes.** Merging two jobs because they answer the same question, recasting a design into a familiar structure, or translating it into another vocabulary each changes it without saying so. Before offering a restatement or a "fix", find a case where the two would differ: if there is none it is elaboration, and if there is one it is a departure to flag."* The collaboration memory on flagging departures stays in memory; this line is the reasoning half.

- 2026-10-18: "Offered with the user's PRESENCE#BASE (an always-present…"
- 2026-10-19: "Presented four "fixes" to the user's parent-addressed…"
- 2026-10-19: "Stated split's rule as two different conditions…"
- 2026-11-07: "Proposed combining the user's two plausibility passes…"
- 2026-11-07: "Restated the user's framing as a subclass…"
- 2026-11-07: "Split respect (oracle) from reincorporation (engine); the…"
- 2026-12-10: "The user asked to "return both" templates…"
- 2026-12-10: "Fm3c's converter combined Micro's two field verdicts…"
- 2026-12-10: "To give "match by kind" a direction…"
- 2026-12-11: "For the graph harness I read "production…"
- 2026-12-11: "On GH-6 (where the executor runs) I…"

### G3. The representation at hand read as the design (cluster 3): sharpen + placement (20)

**Cause:** the shape in front of me (a slice's sketch, today's code or caller count, the current catalog's diet, the last draft, the line I just wrote) taken as the design's shape, so the question was answered inside it.

**Proposed wording,** root "Today's code is evidence about the present" becomes *"Today's code, a slice's sketch, the last draft or the line you just wrote is evidence about the present, never authority over the design."* (rest unchanged). **Proposed placement,** a bullet in `taskPlanning/AGENT.md` "Working from a plan": *"**A sketch in a slice's text is a starting point, not the design.** Before building to it, check it against the design's stated principle and the cases the roadmap names."* `framing-inherited` took 18 hits after its pattern was minted, which is the case for the second placement.

**Absorbs Patterns row:** `framing-inherited`.

- 2026-09-26: "Filed a project-wide style rule in lambda/ephemera/AGENT.implementation.md…"
- 2026-09-30: "Planned GroundedReferent as a separate {referentType: 'grounded';…"
- 2026-10-01: "AP-1 (commandAttemptPipeline) leaned "one member per plan…"
- 2026-10-01: "Then said the LLM fallback is where…"
- 2026-10-01: "Having settled one shared stage, still wrote…"
- 2026-10-01: "AP-4 leaned the containment route out because…"
- 2026-10-04: "Proposed fixing AP-13's double-dissolve by skipping the…"
- 2026-10-07: "Framed AN-4 (attemptNarration) as "which slot a…"
- 2026-10-12: "Found persistUpdateImprovisationObject Puts a whole Meta::Object row…"
- 2026-10-19: "Listed presenceParents + subCover on a from…"
- 2026-10-21: "Planning ConnectedTo Slice 5, proposed enforcing the…"
- 2026-10-23: "qualifiedReferents' 'Dropped: ContainedByAssertion' bullet said an assertion…"
- 2026-10-23: "qualifiedReferents Slice 2 put qualifier attachment inside…"
- 2026-10-30: "Assessed actor-inventory merge as a world-loading change…"
- 2026-10-30: "The actor's-cache plan (ISS8314), in its freshness…"
- 2026-11-01: "Read AK-8's "Concepts never enter the catalog"…"
- 2026-11-04: "Treated the six-section format as the baseline…"
- 2026-11-06: "Read two-axes through v45's flat first-"yes" Answer,…"
- 2026-12-09: "Fm1's jar reply line reads "[jar3] maybe,…"
- 2026-12-10: "After Fm3h's run, I read "no class…"

### G4. Text kept through a rewrite is asserted again: new line (3)

**Cause:** in a rewrite or a strike, sentences kept beside the retired text read as the surviving remainder and were carried forward untested.

**Proposed line,** root, "The design, not the present state": *"**Text kept through a rewrite is asserted again.** Retiring a section makes the sentences beside it read as what survives; test each kept sentence against the principles the rewrite serves, as you would a new one."*

- 2026-09-11: "Struck AB-31's H1-era write sketch and explicitly…"
- 2026-10-08: "Restating positions concepts.md, carried "membership is derived…"
- 2026-10-08: "Same rewrite kept "A whole has its…"

### G5. A legality verdict names its clause: new line (4)

**Cause:** called a case inexpressible, valid or a coverage case without the rule that decides it: absence of a motive read as a prohibition, a case the contract forbids used as coverage, an argument from a state the invariant forbids, a reading legal by the rule but no longer the operation its name says.

**Proposed line,** root, "Claims rest on their source": *"**A verdict of legal, illegal or unrepresentable names the clause that decides it.** No account of why anyone would build a case is not a rule against it, and a case the contract forbids is not a case to cover. A reading that passes the rule still has to be the operation its name says."*

- 2026-09-11: "Told the user their own example was…"
- 2026-10-07: "PNR-3 and Slice 0's Full-cover test cited…"
- 2026-10-19: "Recommended reading a parent-scoped part move as…"
- 2026-10-19: "Justified a union on same-parent collision with…"

### G6. Options must change an outcome: new line (3)

**Cause:** a question written up as a choice that the decided scheme already answered, or whose options had no difference at the grain in question.

**Proposed line,** root, "Choosing the work": *"**A question offered as options must have options that change an outcome.** Before writing one up, state the answer the decided scheme forces; if it is one of the options, write the build item instead. A fork that dissolves on rereading what you already had was never a fork."*

- 2026-09-16: "First live hit on a tag that…"
- 2026-10-07: "Presented AN-3 as open with its pre-2026-10-06…"
- 2026-10-22: "Asked the user to choose whether automatic…"

### G7. One case is not the shape: new line (5)

**Cause:** a local or partial fact (an emitter's arity-1 output, one graph's single root, one use phrase, the rare case in a thread's examples) generalized to a claim about the whole shape. The tally declared this mint-ready on 2026-09-18 and it was never minted.

**Proposed line,** root, "Claims rest on their source": *"**A fact read from one case is not a claim about the shape.** One emitter's output, one graph's root or one example says nothing about depth, multi-hosting or frequency. Before generalizing, name the case that would break the claim and check it."*

- 2026-09-17: "THREE instances in one session of one…"
- 2026-09-18: "Fourth instance of the 2026-09-17 shape (local…"
- 2026-10-17: "Said monotone covers need pinch-points "only on…"
- 2026-10-20: "Claimed join is the only step that…"
- 2026-12-09: "Said a class or added brace's phrase…"

### G8. Carried by resemblance: sharpen (9)

**Cause:** a rule, cost, caveat, guard or structure carried from a neighbouring case because it looked alike, without the property that justified it there.

**Proposed wording,** root "Find what a restriction was drawn against before applying it to a new case" becomes *"…a restriction, cost or structure was drawn against…"*, with the added sentence *"Carry it only with the property that justified it; check that property, not the resemblance (a record's shape, a shared label)."*

**Absorbs Patterns row:** `overbroad-inheritance`.

- 2026-09-24: "Carried AB-37's summary-staleness cost onto the reasoning…"
- 2026-10-07: "Keyed AN-8's shared captures on (unit, room,…"
- 2026-10-12: "Designed createComponent to create the row only,…"
- 2026-10-22: "Drafting the ConnectedTo topology corpus, called CT-C3…"
- 2026-11-02: "Steamer chest (scene projection SP-2): I proposed…"
- 2026-11-02: "Right after that correction, I carried the…"
- 2026-12-09: "Reported the candle judged as its own…"
- 2026-12-10: "I drafted Fm3f's class arm as named's…"
- 2026-12-11: "For the two-field reader, I proposed putting…"

### G9. Answer the question asked: new line (5)

**Cause:** answered in a frame I had to hand rather than the question: a code review for a question about reasoning, evidence for one question treated as a go-ahead on another, a reply graded by its surface words rather than what it settles.

**Proposed line,** root, "Claims rest on their source": *"**Answer the question that was asked.** Before grading or concluding, restate what the question would settle, and check that the answer settles it; where a judgment landed is not whether two things compete for it."*

- 2026-09-26: "Graded commandAttemptPhase slice 1.5 as a code…"
- 2026-09-26: "Treated the user's confirmation of four families…"
- 2026-12-09: "Read match calling a container "maybe" (box1,…"
- 2026-12-10: "I called the grain example's "[chaff1] maybe"…"
- 2026-12-10: "Read Fm3's unused description templates as "they…"

### G10. Your own last turns are evidence: new line (5)

**Cause:** a new claim contradicted something already in my own output or the conversation: a limit recorded in the doc I had just written, a disqualifying observation in my own reply, my proposal two turns earlier, an option the user had already rejected.

**Proposed line,** root, "Claims rest on their source": *"**Your own last turns are evidence.** A disqualifying observation in your reply, your proposal two turns back, an option already rejected, or a limit recorded in the doc you just wrote binds the next claim like any other source."*

- 2026-09-04: "Wrote a plan recording six hypothetical-register failures,…"
- 2026-10-19: "Endorsed the parent-addressed move ("holds up") after…"
- 2026-10-19: "Proposed "joins only when the union changes…"
- 2026-10-19: "Proposed repointing every Unplaced child to Base…"
- 2026-10-20: "Explained F-R4's view rule with M4 (joining…"

### G11. Test a trigger before attaching it: new line (1 entry, plus the Patterns row's 3)

**Cause:** a re-open trigger that was already met (near-term roadmap), or that would open a different row.

**Proposed line,** `taskPlanning/AGENT.designVariant.md` Open decisions, beside "Must decide X before building Y": *"**Test a re-open trigger before attaching it.** Ask whether its condition is already true, in today's code or the near roadmap, and whether it would reopen this row or a different one."*

**Absorbs Patterns row:** `trigger-untested`.

- 2026-10-30: "Said to defer "graph to cache, then…"

### Residue (9)

No cause shared with two other entries, or one the practice files don't fit. Stays in the tally.

- 2026-09-09: "The presence plan's closed PH0 checklist still…"
- 2026-10-07: "Rekeyed captures on (room, point) with the…"
- 2026-10-07: "Argued put the coins hurriedly into the…"
- 2026-10-19: "Wrote a corpus whose stated form was…"
- 2026-10-23: "Proposed QR-4's qualifier as a nested objectSpan…"
- 2026-11-07: "Wrote a drive probe as predicting a…"
- 2026-12-09: "Said the saucer gap "belongs to the…"
- 2026-12-09: "Read "draft Fm2b as the deletion" as…"
- 2026-12-10: "I proposed Fm3e as tightening "partial match…"

## Candidate findings read (plan only)

Deleted with this plan. 2.5b, 2026-12-16: the 13 rows of the design variant's [Candidate method findings](AGENT.designVariant.md#candidate-method-findings), each read for its cause against every practice line. Under D-12 a **carried** row is deleted; a **sharpens** row is deleted once its line carries the change; a **stays** row is left as it is. Two carried, one sharpens, ten stay.

**Carried (2):**

- **"Restate a user-supplied mechanism *mechanically* before building on it."** Its first instance (a mechanism read semantically, `FALLTHROUGH`) is root "A restatement of someone's design must keep its outcomes": find a case where the two readings differ. Its second (a self-posed question with no referent, the boundary-crossing cluster) is root "A hazard you can't ground in a field or a write path is not a hazard" (check that the question is defined on the type at all), with the worked case of "A fact read from one case is not a claim about the shape". Its row records the independence bar met, so it was due for promotion anyway; the root lines are that promotion.
- **"Present implementation state is evidence about the present, never authority over the design."** Root's present-state line states it, down to two of its three disguises ("a code comment's rationale is not a decision"; "'nothing reads it yet' may be an absence you produced"). The third (one step's commit semantics read as a representation's limit) is the line's own "evidence about the present".

**Sharpens (1):**

- **"Verify against the claim, not against the wording you remember writing --- and check the columns you did not edit."** Its failure is root "An empty search is not absence": a zero-match grep reported as *the framing is gone*. That line already says to search by what the thing would do; it lacks the row's other two halves. **Proposed:** after "search by what the thing would do (its usage shape)", add *"drawn from the idea, not from the wording you remember writing, and across every file, not only the one you edited"*. The row's "read a row's short cells last" is a table-reading habit, design-plan method; it goes with the row (mine, as too small to keep alone).

**Stays (10):** design-plan method that no practice line touches.

- "A lock is only reached by whoever reads the section it lives in."
- "A row that corrects another row records the correction on itself."
- "Staleness (age, byte-identity) is a bad ordering signal for a consistency sweep."
- "Therefore: sweep a batch of same-day decisions at the end of that day."
- "A Prototype needs a booking slot for follow-on implementation."
- "A phase that schedules *grading* work dissolves when its rows turn out to be settled by construction or by scope." (Root "Name the decision a measurement would change" is the same test at a smaller grain; the row's point is that it belongs at phase-booking time.)
- "A sweep's diagnoses age well and its prescriptions age badly."
- "A findings document needs a disposition pass."
- "A decision that has outgrown a table cell moves to its own `###` section" (added in 2.4).
- "A correction that fixes the vocabulary but not the mechanism is worse than no correction." Root "Text kept through a rewrite is asserted again" states its cause in general, but the row's content is the detector (grep a withdrawn rule's fingerprint, not its name), and the row names its own promotion test (one fingerprint run in another initiative), which has not happened. Moving it now would promote it on one initiative.

**Inbound text:** no file outside the design variant cites the two carried rows or the sharpened one by wording; the variant's own "pairs with the row above" goes with the pair.

## Inventory (plan only)

Deleted with this plan. Sorted 2026-12-16 from the 78 feedback memories. **Mirrored?** is from a grep of every tracked `AGENT*.md`, with the hits read for **yes** and **partial**: **yes** means the rule is stated in a durable doc; **partial** that something nearby is; **no** that it is only in memory or only in a task plan. A "no" is a grep result, not a proof; 1.2 to 1.6 check each against the target doc before writing.

### 1. Collaboration with you: stays in memory (11)

| Memory | Mirrored? | Note |
| --- | --- | --- |
| architectural_design_involvement | no | |
| bundled_option_clauses_and_outlet_slots | no | **Split:** the bundled-clauses half is collab; the outlet-slot half is calibration practice (§4) |
| deferral_scope_precision | no | |
| dont_over_justify_free_choices | no | |
| flag_departures_no_borrowed_attribution | no | Cluster 2 of the tally (restating your design) would be minted against this |
| no_manufactured_forks | no | |
| odd_item_out_of_the_ledger | no | |
| payload_file_path_not_clipboard | no | Machine-specific (the sandbox) |
| project_history_ask_dont_archaeology | no | |
| readiness_answers_are_bounded_todo_lists | no | Was TP-9 in the tuning file |
| user_commits_after_review | no | |

**Your call:** several of these are how any agent should work with the project owner, not just this login, e.g. no manufactured forks or readiness as to-do lists. They could go in a "Working with the maintainer" section of the root `AGENT.md`. I've left them in memory because they're your preferences.

### 2. Repo-wide (25)

#### 2a. Reasoning habits → root `AGENT.practice.md` (12)

| Memory | Mirrored? | Note |
| --- | --- | --- |
| answer_from_structure_not_vocabulary | no | Tally cluster 1 (claims read off a stand-in) |
| empty_search_is_not_absence | no | Cluster 1 |
| present_state_is_not_authority | no (only the tally and designVariant docs) | Cluster 3 |
| scoped_boundary_vs_founding_principle | no | Cluster 3 |
| tests_passing_unchanged_isnt_symmetry | no | |
| trace_unclear_field_to_origin_not_examples | no | |
| degenerate_case_or_residue | no | |
| retired_mechanism_vs_retired_question | no | |
| measurement_serves_decisions | no | |
| search_house_tooling_before_options | no | |
| prefer_root_cause_fix_over_local_workaround | no | |
| no_whole_file_regex_in_text_sweeps | no | Narrow; could be one line under a "sweeps" heading |

#### 2b. Code shape → existing [`AGENT.architecture.codeOrganization.md`](../AGENT.architecture.codeOrganization.md) (13; 3 already there)

| Memory | Mirrored? | Note |
| --- | --- | --- |
| axis_growth_by_forward_demand | **yes** (codeOrganization "Which axis grows?", "Judge growth by forward demand") | Memory reducible to nothing |
| types_by_knowledge_not_pipeline_position | **yes** (codeOrganization:47) | Memory reducible to nothing |
| class_encapsulation_for_reasoning | **yes** (root AGENT.md:165 → codeOrganization) | Memory reducible to nothing |
| dont_skip_attempt_for_nothing_reads_it_yet | partial (the forward-demand rule; not the CommandAttempt case) | |
| derive_specific_types_via_generic_default | no | |
| communicative_guards_over_representation_tests | no | |
| narrow_on_declared_contract_not_implementation | no | |
| extend_existing_primitive_over_new_one | no | |
| prefer_generic_dispatch_over_per_kind_loops | no | |
| consumer_policy_not_member_flag | partial (codeOrganization:45, interface declares what's called) | |
| naive_prototype_as_replaceable_seam | no | |
| reduce_with_immutable_accumulator | no | Your style (reduce with a pure helper, no mutated local); house style or memory, your call |
| migrate_to_target_pattern_by_default | no (calibration uses the words, not the rule) | Could equally be 2a |


### 3. taskPlanning → threaded into [`taskPlanning/AGENT.md`](AGENT.md) and the design variant (D-2; placement in 1.5) (16)

| Memory | Mirrored? | Note |
| --- | --- | --- |
| check_off_as_parts_land | **mostly yes** (taskPlanning/AGENT.md "Recommended order checkboxes") | The "each draft gets its own checkbox" clause is the only addition |
| dangling_marker_policy_not_precedent | partial (anti-patterns list names dangling pointers, not bare ID markers) | |
| grade_rows_from_status_cell | partial (designVariant.md:92, "read the *end* of the Status cell") | Different clause: read the cell before the body |
| graduation_sweep_before_plan_deletion | no | |
| verify_plan_premises_against_code | no | Cluster 1 |
| search_corpus_before_declaring_unrecorded | no | |
| do_getting_started_reading_before_claims | no | |
| slice_from_shaped_contenders | no | |
| task_plan_evidence_vs_goal | no | |
| widen_field_shape_scrutiny | no | |
| gates_vs_predictions | no | Design-variant specific |
| prototype_shaped_by_future_place | no | |
| scale_representation_to_thinking | no | Design-variant specific |
| process_fixes_are_loops_not_rules | no | Arguably root practice |
| tooling_in_codebase_not_taskplanning | partial (calibration's command table; the rule itself is unstated) | |
| graduated_verdict_needs_cross_package_check | no | |

### 4a. LLM-general → `lambda/ephemera/llm/` (5)

Your decision (2026-12-16): anything true of prompts and replies in general lives in `llm/`; calibration's practice file opens by sending the reader to `llm/` first, and holds only what is specific to measuring and tuning.

| Memory | Mirrored? |
| --- | --- |
| positive_tests_in_llm_prompts | no (llm contract's "positive closure" is a different rule) |
| prompt_attention_dilution | no |
| no_template_parsing_of_llm_prose | no |
| reply_gives_only_what_model_provides | **yes, but in calibration** (calibration AGENT.md:744); moves to `llm/` |
| state_functions_locally | no |

### 4b. Calibration → `lambda/ephemera/calibration/AGENT.practice.md`, opening with a pointer to `llm/` (12)

| Memory | Mirrored? | Note |
| --- | --- | --- |
| confirming_vs_recording | **yes** (graphHarness AGENT.md: persistence by layer, samples to scratch) | |
| no_rerun_only_keeps | partial (graphHarness: repeats are sampling) | |
| whole_system_metrics_stay_on_the_whole | partial (calibration "How it is used": one arm varies, graded at the join) | |
| draft_loops_run_long | no | |
| generators_graded_by_hand | no (the plans say it; the calibration doc doesn't) | |
| grade_method_by_ordinary_motion | no | |
| keep_probe_batches_small | no | Partly machine-specific (scratchpad, jq) |
| keep_whole_fix_of_small_problem | no | |
| independent_arms_not_stacked | no ("prompt to beat" is used; the rule isn't stated) | |
| rubric_bounds_stay_marked | no | |
| optional_tool_needs_no_verdict | no | |
| no_early_winner_take_all | no | Might be actions practice instead |
| *(outlet-slot half of bundled_option_clauses)* | no | |

### 5. Subject facts → existing contract, concepts or testing docs (9)

These are facts about the system, not ways of reasoning. They reached memory only because a correction taught them to me.

| Memory | Mirrored? | Target |
| --- | --- | --- |
| match_from_room_cache_not_side_reads | no | actions `AGENT.contract.md` |
| double_physical_host_is_transitive_placement | partial (positions contract:465, physical-forest invariant) | positions `AGENT.concepts.md` (modelling) |
| dryrun_commit_recompute_vs_duplication | no | actions `AGENT.contract.md` |
| shortname_reasoning_displayname_render_no_crossover | partial (multiChannel contract:144 says who owns ShortName and DisplayName) | multiChannel contract |
| module_mock_internalcache_over_deps_seams | no | ephemera `AGENT.testing.md` |
| preserve_wml_text_testing_style | no | mtw-wml testing doc |
| concepts_md_churn_on_refactor | partial (the taxonomy says concepts hold no "must") | root `AGENT.md` taxonomy, the concepts row |
| closed_lexicon_vs_llm_fallback | partial (llm contract: positive closure; actions contract) | llm `AGENT.contract.md` |
| reasoning_exposure_not_command_exposure | no (only the retired sceneProjection plan) | calibration Scene renders, or actions contract |

### Totals (feedback memories)

| Group | Count | Already mirrored (yes) | Partial |
| --- | --- | --- | --- |
| 1. Collaboration (stays) | 11 | 0 | 0 |
| 2a. Root practice | 12 | 0 | 0 |
| 2b. Code organization | 13 | 3 | 2 |
| 3. taskPlanning | 16 | 1 | 3 |
| 4a. LLM-general (`llm/`) | 5 | 1 | 0 |
| 4b. Calibration | 12 (+1 half) | 1 | 2 |
| 5. Subject facts | 9 | 0 | 4 |
| **Total** | **78** | **6** | **11** |

### Project and reference memories with durable content (14; targets agreed, D-5)

**Not part of the sort the user reviewed** (that was the 78 feedback memories); added when this plan was written. Mirrored? from a grep of tracked `AGENT*.md` outside `taskPlanning/`, 2026-12-16, hits read.

The other project memories are plan-status pointers ("shipped and retired; rules in …") and need nothing.

| Memory | Proposed target | Mirrored? |
| --- | --- | --- |
| project_immer_draft_revocation_pitfall | mtw-utilities MultiKeyUpdate docs (implementation or testing) | no |
| project_mtwwml_tests_not_typechecked | mtw-wml testing doc | partial (mtw-wml typescript testing doc names `isolatedModules`, not that tests go unchecked) |
| project_ephemera_tsc_misses_integration_tests | ephemera development or testing doc | **yes** (ephemera `AGENT.testing.md`:30) |
| project_vscode_ts6_jest_globals | root or ephemera development doc | no |
| project_cross_lambda_integration_test_convention | root testing guidance | partial (ephemera `AGENT.testing.md`:34 and wml `AGENT.event.md`:280 use it; the convention is not stated as one) |
| project_diagnostics_sweeps_inline_eventbridge_client | lambda/diagnostics `AGENT.md` | no |
| project_taskplan_row_edits_self_contradict | threaded with group 3 (1.5) | no |
| reference_taskplanning_heading_anchors | threaded with group 3 (1.5) | no |
| project_pre_rollout_status | root `AGENT.md` (project identity) | no |
| project_micro_is_the_target_model | `llm/` or calibration `AGENT.md` | no (calibration names Nova Micro in results, not as the target) |
| project_coyote_game_genre_dictated_outcomes | Coyote Game docs (check first: may be there) | not found (the grep hits are other senses of *chance*) |
| project_rooms_push_others_pull_render_model | ephemera render docs (check first) | not found |
| project_presence_binding_lives_on_mover_not_parent | positions contract (check first) | unclear (positions contract names the mover; whether it states this rule needs a read) |
| project_shelving_future_obligations | root taxonomy (where future obligations park) | no |
