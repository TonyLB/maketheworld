# Practice docs: process lessons out of memory and into the repository

**Durability: temporary.** An implementation plan under [`taskPlanning/AGENT.md`](AGENT.md). Delete it when both slices are done, after a graduation sweep for inbound links.

**Status (2026-12-16):** slice 1 in progress: 1.1 to 1.7 done; 1.8 (memory collapse) waits until they are reviewed and committed. The inventory below is complete (78 feedback memories, each once). D-1 to D-5 are decided.

## Why

What we have learned about *how to work* in this repository lives mostly in one login's Claude memory: 78 feedback memories, of which 61 have no mirror in any `AGENT*.md`. A collaborator on another login, human or agent, gets none of it. Separately, the [design-variant performance tally](AGENT.designVariant.performance.md) has drifted from its purpose (evidence for rewriting the design-variant instructions) into a log of corrections, at 116 entries against a cap of 80, with no pattern minted since 2026-09-15. Part of the cause is that it has nowhere to send a lesson that is not about design plans.

**Both problems share a missing piece: the docs taxonomy has no place for how to reason well in an area.** `contract` holds what must hold, `concepts` what words mean, `implementation` where code is. A lesson like *"an empty search is not absence"* or *"state a test positively in a prompt"* is none of these.

- **Slice 1** makes that place (an `AGENT.practice.md` sibling, name open) and fills it from memory.
- **Slice 2** reviews the tally against those files: clusters become practice lines or sharpen ones already there, and the tally's own rules are rewritten around an exit it can actually use.

Migration comes first because several memories *are* the tally's fixes, written one correction at a time; the tally review should consolidate against them in place, not beside them.

## Getting Started

Read before working on either slice:

1. [`taskPlanning/AGENT.md`](AGENT.md): plan governance (checkboxes, Open decisions, dangling-marker anti-pattern).
2. [Root `AGENT.md`, AGENT documentation taxonomy](../AGENT.md#agent-documentation-taxonomy): file roles and the decision tree that slice 1 extends.
3. The existing homes the inventory routes to: [`AGENT.architecture.codeOrganization.md`](../AGENT.architecture.codeOrganization.md), [`lambda/ephemera/llm/AGENT.md`](../lambda/ephemera/llm/AGENT.md) and its contract, [`lambda/ephemera/calibration/AGENT.md`](../lambda/ephemera/calibration/AGENT.md).
4. For slice 2: the [tally](AGENT.designVariant.performance.md), the [tuning file](AGENT.designVariant.tuning.md), [`AGENT.designVariant.md`](AGENT.designVariant.md)'s "Instrumentation" paragraph and Candidate method findings, and the [PV-0 assessment](AGENT.designVariant.proposed.assessment.md), which is the one time the tally was used as intended.

**The memory files themselves are on one machine** (the agent's project memory directory). The [Inventory](#inventory-plan-only) below is this plan's copy of what they say, at the grain needed to place them; the full text of each is read from memory at migration time by whoever holds that login.

No code changes; there are no tests to run. Verification is by grep (see [Verification](#verification)).

## Progress

| Slice | State |
| --- | --- |
| 1. Migration from memory | In progress: 1.1 to 1.7 done; 1.8 next, after commit |
| 2. The tally review | Not started; waits on slice 1 |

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
- [ ] **1.8 Memory collapsed to pointers** (the user, 2026-12-16). The memory directory is not under version control, so nothing here deletes anything first.
    - [ ] **Archive first:** copy the whole memory directory to `~/claude-memory-archive/<date>/` (a dated folder in the home directory), then compare file counts and contents with the source. The location is outside this repository and every git repository, so the archive can't be committed: it belongs to one login's collaboration, not to the repository. It is outside Claude Code's own folders, whose old session files are cleaned up periodically, and outside the macOS-protected folders (such as Documents), so the copy needs no extra app permission. Not the scratchpad, which is purged, and not inside the memory directory, where a copy could be recalled as live memory.
    - [ ] **Collapse, one pointer per destination:** the migrated memories for each destination (root practice, `codeOrganization`, `taskPlanning/AGENT.md` and the design variant, `llm/`, calibration, and the contract/testing docs) are replaced by one pointer memory naming the doc and when to read it. The lesson text lives only in the repo, so the two can't drift. A partly mirrored memory is merged into its repo line first. Precedent: the "shipped and retired; rules in X" project memories.
    - [ ] **What stays as is:** the collaboration group (11) and plan-status pointers. The memory index is updated to match.
    - [ ] **Tuning is by push, measured by slice 2:** every lesson is available in full by pull, from the repo. Memory's job is how much of it to surface by push. If the tally shows corrections recurring on a lesson that's only behind a pointer, that lesson gets its own hook in memory, or its doc moves to where the work starts.
    - [ ] **The archive is kept at least until slice 2 is done.** Deleting it is a separate, later decision.

### Slice 2: the tally, against the practice docs

To be sliced further when reached; the outline:

- [ ] **2.1 Mint by cause.** The three clusters found 2026-12-16 (claims read off a stand-in for their source; restating the user's design changes it; present state read as the design), and any others a full pass finds. Each becomes a line in the practice file at the level where the failure happens, **or sharpens a line slice 1 already put there**. Where the tally shows a written fix kept failing (`proxy-read` recurred after its actuators were written), the line's wording or placement changes, not just its location. Contributing entries are deleted.
- [ ] **2.2 The residue** evicted down to the cap.
- [ ] **2.3 The tally's own rules:** its scope (design work only, or all work, and the name to match); its exit (a line in a practice file, in place of the design variant's admission bar alone); the `other`-tag mint rule; whether `miss`/`win` survive, since neither was ever logged.
- [ ] **2.4 The tuning file's disposition:** each TP row closed, re-homed or deleted; the file kept or folded into the tally.
- [ ] **2.5 The design variant's references:** its "Instrumentation" paragraph, the overlap with Candidate method findings (which the paragraph says has "not yet been reconciled"), and the proposed variant's PV-0 references to tally counts.
- [ ] **2.6 Where a new correction is written.** Today a correction becomes a memory file by default, which is how 61 went unmirrored. After this: logged in the tally; consolidated into a practice file; memory only for collaboration preferences. Stated in the tally's rules and in the memory that governs logging.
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

**Decided (2026-12-16, the user):**
- The collaboration group stays in memory: it is about working with you, not about the repository.
- LLM-general lessons live in `llm/`; calibration's practice points there first, since calibration is where they were learned and is at risk of holding direction that belongs to `llm/`.
- One plan; the migration is slice 1 and the tally review slice 2.

## Choices, mine

- **The entry form:** each lesson is a bold rule in one sentence, then its reason in one or two. No dates, plan IDs or slice provenance (they rot, and bare plan IDs are an anti-pattern under [`taskPlanning/AGENT.md`](AGENT.md)). An example is allowed when it names durable code. The reason is kept because every lesson here is a judgment, and a judgment without its reason cannot be applied at its edges.
- **Practice files stay short enough to read at the start of work.** The tally's own evidence: an instruction at the top of a 200-line file did not fire 100 lines later. If a file grows past that, it is a signal for slice 2's consolidation, not for a second file.
- **The project-memory sweep (1.7) is in this plan.** It is the same problem (durable lessons bound to one login), smaller.

## Verification

From the repo root:

- Every Inventory row has a checked disposition: its target line exists, or it is marked *stays in memory*.
- The new files are linked: `grep -rn "AGENT.practice.md" --include="AGENT*.md" .` (adjust to D-1's name) shows a link from each area's `AGENT.md` and from the root taxonomy.
- No dangling links into deleted memory: `grep -rn "\.claude/projects" --include="*.md" .` returns nothing in tracked files.
- After 1.8: `~/claude-memory-archive/<date>/` matches the pre-collapse memory directory (same file count; `diff -r` clean against it before the collapse); `git rev-parse` from it fails; the memory directory holds the collaboration group, plan-status pointers and one pointer per destination; the memory index matches it.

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
