# Oracle loop: the tuning list

**Status (2026-12-18): live** (opened and approved by the user). Entries that aren't a step of an open plan live here; the rest point to the plan step that holds the work.

A companion to [oracleLoop](AGENT.oracleLoop.planning.md), beside its [corpus](AGENT.oracleLoop.corpus.planning.md), [discussion](AGENT.oracleLoop.discussion.planning.md) and [proposals](AGENT.oracleLoop.proposals.planning.md). One live list of the **tuning** owed across the oracle loop's pieces: work measured against a study, a prompt's wording or a piece's reading, not engineering. The pieces are functionally independent and thematically related, and their obligations were booked in many places ("booked on X"), so none of them could be seen together (the user, 2026-12-18).

It tracks the work. It doesn't settle how several prompts are tuned together, which oracleLoop's pilot finding "Orchestrated tuning across prompts has no shape" leaves open; [Across pieces](#across-pieces) is where such work shows first.

## How the list works

- **Tuning only** (the user, 2026-12-18). Engineering (running calls in parallel, removing a flag, an executor's architecture) stays in plans; [Not on this list](#not-on-this-list) names what was left out, so it isn't booked twice.
- **One copy of each obligation.** A booking that isn't a step of an open plan lives here, and the place that booked it points here. A step of an open plan stays in its plan, and the list holds a one-line pointer.
- **An entry** gives the obligation, where it came from (a run, a play, a review; the date; who decided), what measures it (the study and the mark to beat), what blocks it, and where the work happens.
- **Live.** An entry is deleted when its work lands, or replaced by a pointer when a plan takes it up. A new tuning booking is written here, not into an area doc's Known limits or a plan's stage text.

## Across pieces

Themes where one piece's problem may be another's cause. Work here moves several prompts, so a batch on one piece isn't a test of it.

- **Grounding as a shared cause.** Triage's confident grounding misses reach "Yes" ([Triage](#triage)); the executor misreads containment and won't move a thing off what it's on ([The executor](#the-try-to-persist-executor)). Both may be what things a command means, decided too loosely. Its links: the executor reading triage's grounding, and focusedGrounding's richer grounding (a candidate handle per phrase) as a possible answer to the thing-on-a-thing failure (mine, untested).
- **Reasons for players.** A "No" reaches the player as the branch's endings, and a `cannotRecord` as the model's text, both shown as they stand in the steel thread. One player-facing sentence is owed for both: the triage plan's "the player's sentence on a 'No'" (a follow-up call, step 5) and TI-4 ("What 'No' says"); the executor's `cannotRecord` reasons beside it, the model's text as it stands, refined from there (the user, 2026-12-18).
- **New judgment capacities** (oracleLoop item, the user, 2026-11-17): `needs detail`, the consequences, the ability check. Adding one means tuning several prompts in concert. Points to [oracleLoop](AGENT.oracleLoop.planning.md#recommended-order), "New judgment capacities, across pieces".
- **A resilience pass** (oracleLoop item, the user, 2026-11-19): pieces fed bad input by other pieces, the concession cell's verdict-worded consequence. Points to [oracleLoop](AGENT.oracleLoop.planning.md#recommended-order), "A resilience pass".
- **How examples are given to a tool-calling prompt** (the user, 2026-12-21, from the thing-on-a-thing plan's run 18; moved here 2026-12-22): an example of the final form was copied into every tool round as an empty JSON block, so the example was read as the form of every turn, not only the last. The question, with its prior art, is how to show a tool-calling prompt an example that applies to one turn only. It applies to every tool loop (the executor first). Evidence in calibration's [Tool use](../../../../../lambda/ephemera/calibration/AGENT.md#9-tool-use) and [run 18's notes](oracleLoopDrafts/tryToPersist/18.notes.md).
- **The platform's holdouts:** pieces not yet on the target platform (explicit render, plan read, change language), each moved as it is redrafted, never in a slice of its own. Today: `ruleCell`, `nonRuleCell`, `stepConsiderations`, `trial/against`, `trial/rebuttal`, `trial/verdict`, `trial/ruling`, `consequences` (`concern`), and triage's single-arm pieces. The list is code ([calibration, the platform's holdouts](../../../../../lambda/ephemera/calibration/AGENT.md#the-platforms-holdouts)); nothing moves here.

## Triage

**In production** (G41, since 2026-12-18). **Measured by** the graph harness's `triage` study: marks `triage-prod1` (production's nodes: grounding 32/42, route 33/40, wrong "Yes" 2/40) and the G41 keep (33/42, 34/40, 0/40). **Plan:** [triage](AGENT.triage.planning.md), which owes a cleanup the next time triage work resumes (its Status).

- **A confident grounding miss reaches "Yes"** (`triage-prod1`, T-22 and T-29; the user, 2026-12-18): a grounding with no ambiguous reference and nothing improvised gives the guard nothing to defer on. Booked on [focusedGrounding](AGENT.focusedGrounding.planning.md)'s return, its step 5.
- **No grounding, no reach:** a refused grounding leaves the join two arms short (T-34), and the rung abstains. A watch item ([triage's Known limits](../../../../../lambda/ephemera/dataSource/actions/triage/AGENT.md#known-limits)).
- **Reach** (triage plan step 5, "the reach arm"): paused 2026-11-29, R6 the prompt to beat.
- **Reach's "something may follow", beyond "Yes"** (the user, 2026-12-18): the steel thread takes it as "Yes", since an executor that records only moves can't act on it. Doing something with what may follow is consequences work, and the [triage plan](AGENT.triage.planning.md) is where its routing is decided.
- **The branch without reach's part** (triage plan step 5): "Defer" for strength, skill or luck alone; holds if T-16 and T-26 come back "Yes" and nothing else moves.
- **Improvising only when necessary** (triage plan step 4, the user, 2026-11-25).
- **TI-2, the guard and a "No"** (triage plan step 5): whether a branch "No" outranks a named securing in the join.
- **The confirm** (triage plan step 6): the kept split at three repeats, against the bar.

### Grounding

Three nested plans, each paused or gated on the next: [triageGroundingReader](AGENT.triageGroundingReader.planning.md) gated on [triageParseGrounding](AGENT.triageParseGrounding.planning.md), which holds [focusedGrounding](AGENT.focusedGrounding.planning.md) as a sub-plan.

- **focusedGrounding's return** (paused 2026-12-11, Fm3h the base: grounding 30/42, route 32/40). Its obligation: reach 33 and 36 before a focused prompt is the prompt to beat. **The return's aim** (the user, 2026-12-18): judgment comparable to G41's with richer data, as a step toward tuning the executor. Plan steps 5 to 7 (Slices 3 to 5).
- **triageParseGrounding:** Slice 4's arms (A, a fixed parse; B, `Pa7`'s replies; joined with B17d and R6), Slice 5's gate; booked `Pa8` (sources from how the act is ordinarily done) and "a player's use phrase stays `class`".
- **triageGroundingReader's booked drafts** (Slice 4b, gated on the parse and grounding split): G30, the scope's contrast example; the form `improvisation` wants the need in; judging a slot by substitution; the two rules for a place that is part of the act; doing for places what works for tools; the room as a place, with a handle; a Mentions revisit; G27's sourced reasons, verdict last; grounding's sweep missing things held inside other things; an implicit brace ignored, not refused, in production.

## The try-to-persist executor

**In production** (since 2026-12-18). **Measured by** the graph harness's `tryToPersist` study: mark `persist1` (7 of 11 right). Each increment goes through the same path: the tools' wording, its cases added to the suite, the prompt measured against `persist1`, then wired. **Doc:** [tryToPersist](../../../../../lambda/ephemera/dataSource/actions/tryToPersist/AGENT.md). Its entries came from the steel thread's stages 1 to 5 (oracleLoop); what wasn't tuning went to oracleLoop's "the steel thread's later iterations".

- **Containment misreadings, from the first play** (the user, 2026-12-18): most commands played were answered wrongly through how the executor reads containment, each a legal move committed correctly. Not recorded command by command; the user writes new problem commands as cases when tuning starts.
- **A thing on a thing is not moved directly** (from stage 3, the user, 2026-12-18; **its own plan since 2026-12-18:** [thingOnAThing](AGENT.thingOnAThing.planning.md)): Micro moves the thing underneath (TP-2, TP-6, TP-7, TP-9). TP-6 is the first regression case. Cause untraced; candidates are `move`'s "what is on or in the moved thing goes with it" and the scene's "When [saucer1] moves, [cup1] moves with it".
- **"Knock teapot off table"** (the steel thread's headline example; the user, 2026-12-18: wanted soon in tuning). Needs "knock off", and a destination the player only implies.
- **A destination the player only implies** ("take the cup off the saucer"; mine, from stage 1). May be served by the persist loop asking `playByPlay` for detail (booked on oracleLoop, 2026-12-20, with TP-2 its first case).
- **"Already so" ends with no moves, not `cannotRecord`:** `persist1`'s TP-3 ended in `cannotRecord`; TP-3 is its regression case.
- **Six rounds may not be enough:** TP-1 used all six (`maxRounds`), so a command needing more moves ends `unfinished`, an Abstain to the player.
- **The executor reads triage's grounding** (the user, 2026-12-18): wired 2026-12-22 by the persistPlanInput plan (shipped and retired 2026-12-22; rules in [`tryToPersist/AGENT.md`](../../../../../lambda/ephemera/dataSource/actions/tryToPersist/AGENT.md), "The plan as persist sees it"), the grounding's plan the node's input, rendered bare; measured by its control, run 30p, 13 of 18 against criteriaState's run 30 ([notes](oracleLoopDrafts/tryToPersist/30p.notes.md)). See [Across pieces](#across-pieces), grounding.
- **"The floor", a watch item** (the user, 2026-12-18): the tools' word for the room reaches the narration ("Robin drops the hammer on the floor."); a concerted effort later finds wording both natural and correct.
  - **Booked: the room gets a handle** (the user, 2026-12-22, from the persistPlanInput plan's seeding of the study's plans, since retired). The scene model gives the room only a name (`{ name: 'Parlour' }`), the handle table holds things only, and the tools name the room "the floor" (`persistTools.ts`, `FLOOR_WORDS`, `placeName`). A plan saying `put [cup1] in [parlour1]` would be cleaner than "on the floor", and fits this watch item (being in a room isn't being on the floor), but needs a handle minted for the room in the scene and its handle table, the tools taking it as a place (`in`), and the render naming it. **Evidence upstream:** in the seeding run triage improvised the floor (TP-7, `[named-place-the-floor1]`) and refused a grounding for it (TP-18, "[floor] is not in the scene, and not improvised"; TP-16 likewise). Until then the study's plans say "the floor" (TP-7, TP-16, TP-18). Changes TP-7, TP-11, TP-16 and TP-18's prompts and answers, and perhaps triage's grounding.
- **The actor named `held` as a place** (the try-to-persist study's run 38, the lasting split, `TP-19.pbp`; booked by the user, 2026-12-23, out of the lasting split's scope): the pick-up gave `newPlace` `held`, which was refused whole as "There is no [held] in the scene", where run 37's same `newPlace` wording recorded it. One case; watch for it recurring. **Recurred in the promptMachine plan's run 45f** (TP-17, 2027-01-01: `newPlace` `held`, sent three times until the stall guard; TP-6, TP-12 and TP-15 gave `[robin1]` right). **Recurred in run 39** (rounds 1 and 5, the same refusal), so 2 of 2 runs under the lasting split drafts' step-by-step instruction; it blocks `TP-19.pbp`'s round trip, the one case that has one. **Recurred again in runs 40 to 42** (2026-12-31), every run, so 5 of 5; in run 42 the refusal was taken as "The record does not track items held by characters" and given as `cannotMeet`'s reason. Not with a handle as an example in the wording (the user: an example hands Micro an id to latch onto, and `[robin1]` is the live answer); if needed, point at the scene's line that says what you are holding.
- **`outsideTheRecord` is built and its use unproven** (the try-to-persist study's runs 40 to 42, the lasting split, 2026-12-31; closed as built by the user, 2026-12-31): the tool answers placement without contact (which way up, facing, over, under or near without touching), and was called right once in three drafts (run 41, `TP-9.deferred`'s tilt). **Measured by** the `tryToPersist` study, arm `lastingSplit`, on `tryToPersistClassified` and its control; the base is draft 40 (6 of 8 classified, 6 of 7 control; [`40.notes.md`](oracleLoopDrafts/tryToPersist/40.notes.md)). **What the runs showed** ([`iterations.md`](oracleLoopDrafts/tryToPersist/iterations.md) rows 40 to 42):
  - **The upright is tried as a change** (`newPlace: "upright"`), even when described right in the thinking (run 42: "No change in the scene's record").
  - **The pour's move is marked against the tilt**, all three runs: `playByPlay`'s plan gives the tilt the pour as its intent ("Intent: coffee pours from mug1 into cup1").
  - **An entry that needs nothing goes unanswered:** an already-so consequence (`TP-2.expanded`'s `c1`, run 42) and the glue (`TP-9.deferred`, run 41) judged to need no tool, then `narrate` against the open list until the turn ended.
  - **Its exposure, an on-fact answered by it:** TP-3's already-so, run 40.
  Blocked by `held` (above) for `TP-19.pbp`. The user may take this up as an architectural change rather than tuning (2026-12-31); the glue's tie is the criteriaState plan's [CS-12](AGENT.criteriaState.planning.md#open-decisions-implementation--plan-only).
- **A whole-call refusal read as the record's fact** (the lasting split's (H), run 38; booked by the user, 2026-12-23, out of the lasting split's scope): "There is no [held] in the scene" and "No entry is happens" refuse the call's shape, but the thinking took them as what the record can't show, and `cannotMeet` gave them as reasons. Proposed (mine): a refusal for an id no entry has lists the open entries ("No entry is happens. Still to answer: s1, c1, s2.").
- **Reasoning back under a forced call** (the promptMachine plan's MA-4, the user, 2027-01-01; a follow-up to MA-4's look-for, used only if it shows a loss): probe P1 found that `toolChoice` `any` switches Micro's `<thinking>` off (33 output tokens, against 105 under `auto`; [calibration, Tool use](../../../../../lambda/ephemera/calibration/AGENT.md#9-tool-use)). Draft 44 runs with `any`, and the plan's Slice 3 reads the traces for reasoning lost, with `auto` the comparison. If the calls are worse, bring the reasoning back by prompting for it, not by relying on Micro's default. Under `any` the only text Micro writes is inside a call's arguments, so there are two routes (mine, untested):
  - **A reasoning argument first in each tool's schema** (e.g. `changePositions {"why": …, "thing": …}`). Risk: key order isn't guaranteed, and the `why` may be written after the answer is settled.
  - **A `think` tool that doesn't end the command**, called before the real calls in the same reply (MA-5's order). Risk: `any` is met by a `think` call alone, so the chooser must count a reply of only `think` as a stall.
  Either way the note (MA-3) leaves the reasoning out of its calls' render and grouping, so it isn't bloated or copied; in the draft's form (MA-9) the argument is part of each tool's wording, or `think` is one more tool id a blueprint offers. **Measured by** the `tryToPersist` study on the promptMachine's draft 44 as the base.
- **Output length, as latency** (the promptMachine plan's MA-2 and probes P1 and P2, the user, 2027-01-01: later, not now): 869 ms a call is too slow for a loop. A call's time is about 250 to 300 ms in-region plus about 4 ms an output token, and input barely counts ([calibration section 10](../../../../../lambda/ephemera/calibration/AGENT.md#10-prompt-caching-and-latency)). So the cost is what each round writes: under `auto` mostly `<thinking>` (P2: 187 tokens, 869 ms), under `any` about 30 to 60 tokens (P1: 394 to 552 ms). It weighs against the [reasoning routes above](#the-try-to-persist-executor) (a `why` argument or a `think` call costs its tokens again), and against extra rounds. The tool specs' length (about 1,400 tokens of the prefix) is a minor part, since input barely counts. **Measured by** each call's `latencyMs` beside its output tokens in the machine's traces, and a command's total across its rounds; draft 44 is the base.
- **An assertion credits any id to a position that holds** (the promptMachine plan's run 45, 2027-01-01, outside that slice's question): `assertPositions` checks only the position, so a true position unrelated to the entry answers it. Run 45's two newly right cases rest on it: `TP-2.expanded`'s c1 ("[tea1] stays in [cup1]") answered by `[cup1] on [table1]`, last turn's move restated; `TP-9.deferred`'s glue and tilt by `[teapot1] on [table1]`. The grade sees only the moves, so these count right. **Its sibling, an already-so change crediting any id** (run 45f, TP-14): "take [spoon1] out of [box1]" was answered by a change to `[box1]`, where the spoon already is, and "Already so … Carries out: s1" took it. **Measured by** the `tryToPersist` study, arm `lastingSplit`, template `tryToPersistClassifiedMachine`, base draft 45.
- **A vessel moved for its contents** (the promptMachine plan's run 45, `TP-19.pbp`, 2027-01-01): "[coffee1] is in [cup1]" was answered by moving `[mug1]` into `[cup1]`, and the tilt and the turn upright by moving the mug onto the cup and back; no `outsideTheRecord` call (as "The upright is tried as a change", above). `held` was given right there. **Measured by** the same, `TP-19.pbp`.
- **Boundary edges, with the language that forms them** (the user, 2026-12-18): repairs (severing a deferred `Custom` edge, the `untie` a `SecuredTo` needs) come when the command language can form such edges; `tie` is the only one today.

## Trial and the judge

**Held** behind triage (the user, 2026-11-24), and the trial's revisions behind the executor's second generation (the user, 2026-12-18). **Plan:** [trialQuestion](AGENT.trialQuestion.planning.md).

- **Step 2.5, a judge that consults:** stage 1's cells (drawn from what triage defers), its contract and draft; stage 2, the ruling as the live judge with `playByPlay` 34a; stage 3, `trialAgainst` in front.
- **Whether the rule cell is still needed** (the user, 2026-11-23): evaluated at step 2.5's end; if so, its refactor to the action-plan structure, on [oracleLoop](AGENT.oracleLoop.planning.md#recommended-order)'s "the rule cell, adjusted to the split asks".
- **Step 3, the rebuttal as the relevance attack,** only if step 2 holds.

## The non-rule blocker

**Held** (last run 2026-11-16). **Plan:** [nonRuleCell](AGENT.nonRuleCell.planning.md).

- **Step 3, drafts in isolation:** next are what to consider, generated on its own; the trial (argue against, rebut, judge); the skill-or-chance finding; intended consequences.
- **Steps 5 and 6:** the cell in composition, then drafts in composition.

## The imagination's asks

**Held** for the judging pieces (IM-4, the user, 2026-11-12). **Plan:** [imagination](AGENT.imagination.planning.md).

- **`consequences`, the other-things ask** (step 3), with the intent given; it still writes `concern`.
- **Booked, not designed** (step 4): the alternate method, the mitigation and the slot filler.

## Not on this list

Engineering or architecture, kept in their plans:
- triage's three calls in parallel, as designed (the [triage plan](AGENT.triage.planning.md)'s step 8);
- removing the rung's temporary flag; breakage and per-player narration ([oracleLoop](AGENT.oracleLoop.planning.md#recommended-order), "the steel thread's later iterations");
- a per-command deadline for hung Bedrock calls ([actions implementation doc](../../../../../lambda/ephemera/dataSource/actions/AGENT.implementation.md#the-try-to-persist-rung-wiring));
- the executor's second generation, and a command as a constraint problem (oracleLoop's booked items).
