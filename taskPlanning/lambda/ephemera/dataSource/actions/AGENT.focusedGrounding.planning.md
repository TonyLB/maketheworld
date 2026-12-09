# Focused grounding: match and suitability as separate steps, each with its own instructions

**Status (2026-12-09):** rewritten around the user's design (2026-12-09): match and suitability become separate steps, each chain per brace, each step's instructions chosen for its brace. Slice 0 closed (2026-12-09): `Go2`, match on the phrase alone, took the borrowed roles off the match line; the teapot as a destination still misses, by causes the focused rewrite replaces. The user chose to proceed. Decisions done except FG-6, which is probed in Slice 3. Slice 1 (the match step) built and deployed 2026-12-09. Slice 2 (the suitability step) built and deployed 2026-12-09, with the corpus's expected suitability (approved by the user) and the fold per tag. Slice 3: inventory approved, Fm1 and Fs1 drafted, texts as records built and deployed (2026-12-09); targeted and corpus runs done (2026-12-09), read in Fm1's and Fs1's notes: grounding 21 of 42, route 27 of 40, below Gs3 (30, 36); next, the user's reading, then Slice 4.

This is a sub-plan of the [triageParseGrounding plan](AGENT.triageParseGrounding.planning.md), Slice 4, under TP-13. That plan gets one checkbox pointing here, and a short summary when this one closes. The experiment's details stay here and in the drafts' notes.

## Why

Every grounding call (`triageGroundingOnParse`, one call per brace) sends the whole shared ask, about 8,000 characters (Gt1, Gt2, Gm1m). That ask holds the examples and lessons for every kind of brace: a named target, a class quality, a class use, a vessel, a named tool with no match, and two whole replies. The call's own brace gets only a block of about 900 characters at the end: the phrase, one tag text and one part text (`braceTexts`).

So a vessel call reads the jar, the poker and the grain lesson, and a named-target call reads the lens, the pail and the lock. The user (2026-12-08): the mass of irrelevant examples spreads Micro's attention thin. We've seen that pattern before, and the per-brace texts are already the tool to focus it.

Each call also judges two things at once: whether the phrase fits a thing (the match line) and how well the thing's kind suits its part in the act (`Suits:`). In the probes below, part and role reasoning landed on the match line: "could receive the tea, not hold it", "not the usual container", "a teapot is for holding tea".

**The probes that led here** (all on T-25, the pour of tea):
- **Gn1:** with no teapot in the scene, the cup matches as a source 3 of 3. With the teapot, it matched 0 of 3 (Gt1).
- **Gm1:** rewording the ask's reference framing into membership terms doesn't move the cup (0 of 3), and arm M let targets match as their own tools.
- **Gr1:** without the other added phrase in the sentence, the cup goes to 2 of 3 "maybe". The teapot as a destination stays "no", held by its kind's ordinary role.

None of these changed how much of the prompt is about the brace being judged, or separated the two judgments. This plan does both.

## Getting Started

1. Skim [`taskPlanning/AGENT.md`](../../../../AGENT.md) for how task plans work.
2. Read the parent plan's Status, its Slice 4 items from Gs3 on, and TP-2, TP-9, TP-11 and TP-13.
3. Read the drafts:
   - [Go2.ask.txt](oracleLoopDrafts/triage/Go2.ask.txt) and [Go2.texts.json](oracleLoopDrafts/triage/Go2.texts.json), match's starting point, and [Gt1.ask.txt](oracleLoopDrafts/triage/Gt1.ask.txt) and [Gt1.texts.json](oracleLoopDrafts/triage/Gt1.texts.json), suitability's (FG-4);
   - the notes for [Gt1](oracleLoopDrafts/triage/Gt1.notes.md), [Gn1](oracleLoopDrafts/triage/Gn1.notes.md), [Gm1](oracleLoopDrafts/triage/Gm1.notes.md) and [Gr1](oracleLoopDrafts/triage/Gr1.notes.md);
   - [Gs3.notes.md](oracleLoopDrafts/triage/Gs3.notes.md), the best corpus run (arm B 30 of 42, route 36 of 40).
4. Read calibration [AGENT.md](../../../../../lambda/ephemera/calibration/AGENT.md): "A fanned piece" and "Triage's grounding on parse".
5. Read the code:
   - In [`groundingOnParse.ts`](../../../../../lambda/ephemera/calibration/oraclePieces/triage/groundingOnParse.ts): `BraceTexts`, `braceBlock` and `renderBrace` (what each call is shown, and in what order), `fanOutGroundingOnParse`, and the options parser.
   - In [`handlePieceProbe.ts`](../../../../../lambda/ephemera/calibration/pieceProbe/handlePieceProbe.ts): `runFannedPiece`. The shared instructions and each call's render go as one user message.
   - [`upstream.ts`](../../../../../lambda/ephemera/calibration/pieceProbe/upstream.ts): the replay holds one reply per piece, cell and repeat.
   - [`groundingLines.ts`](../../../../../lambda/ephemera/calibration/oraclePieces/triage/groundingLines.ts): `readBraceItems`. A missing `Suits:` line is tallied, never refused.
6. **Testing doc:** [`lambda/ephemera/AGENT.md`](../../../../../lambda/ephemera/AGENT.md). If commands conflict, follow it. From `lambda/ephemera/`, run `npm run test -- --watchAll=false </dev/null` and `npx tsc --noEmit </dev/null`. **Baseline:** both pass before the first edit.
7. **Probes:** `npm run invoke-probe` with the `mtw-dev-agent` profile. The user deploys. Batches run in the background, 30 s apart. Results go to a scratchpad file read with `jq`, and saved batches are copied to `calibration/oraclePieces/triage/batches/`.

## What a call is made of today

**The shared ask** (Gt1's, line by line), sent whole to every call:

| Lines | What | The brace kind it serves |
| --- | --- | --- |
| 1–11 | Role, Task, the line format, the verdict and `Suits:` rules, "the closest thing" | all |
| 13–22 | the jar | named, target |
| 24–31 | the slate | class (a quality), place |
| 33–41 | the flint and the lens | class (a use), tool |
| 42–50 | the pail | class (a use), vessel |
| 53–59 | the poker, nothing matches | named, tool |
| 61–102 | two whole replies with lessons: the grain, and the lock | named target; class tool |

**Each call's own content** (`renderBrace`), after the ask:
1. the things;
2. `The command in full:`, with only this brace braced;
3. the block:
   - `The phrase:`
   - the tag text (one of `named` or `class`)
   - the part text (one of `target`, `tool`, `vessel` or `place`)

**Known stale or ambiguous wording in the ask** (from the user's close reading, 2026-12-08):
- "a description of the scene as it is": the scene is now a list of the things, with no containment;
- "the phrase to match";
- "where the phrase could describe several things in the scene, or none, your lines leave that open".

## The design

**The pipeline (the user, 2026-12-09).** Its shape is 1 → N → N → 1. Each brace gets a chain of its own, and the chains fan in at the end:

```
parse ──► match, one call per brace ──► suitability, one call per match call ──► fan-in: the grounding
```

- **Match** judges whether the brace's phrase fits each thing in the scene. It is shown no part and no `Suits:` material.
- **Suitability** takes its own brace's matched items as a list, and judges how well each thing's kind suits the brace's part in the act. One call judges the whole list (grouped calls stay, TP-13).
- **The fan-in** builds the grounding from both steps' replies, with the TP-13 fold.

**Bespoke instructions (the user, 2026-12-09):**
- Match's instructions and examples are chosen by the brace's **tag**: `named` or `class`, with `added` shown as `class`.
- Suitability's are chosen by the brace's **part**: `target`, `tool`, `vessel` or `place`.
- Each step's shared ask shrinks to what every brace needs in that step, with the stale wording fixed. Every example moves into the text of the kind it serves.

**Unchanged:** the corpus, the grade's expectations, and the join. The whole grounding's grade stays comparable with Gs3, Gt1 and G60.

**Proposed (mine, for the decisions below):**
- **Which braces go on to suitability:** every brace with something matched, named ones included (FG-5, settled). The fold changes only added braces' groundings; a named brace's suitability is kept for routing.
- **What suitability sees:** see FG-6.
- **Where the fold lives:** see FG-7.
- **How the two grades split:**
  - The match piece grades the match alone, comparable with today's match line.
  - The suitability piece grades the whole grounding, after the fold.

## Recommended order

Pending work is `[ ]`, done is `[X]`. Nested lines are a slice's parts, each checked as it lands.

1. [X] **Slice 0, the match-only probe.** Is the role reasoning on the match line gone once the match call never hears of parts or `Suits:`? This runs on today's fanned piece, whose reader already takes items with no `Suits:` line.
   - [X] **Code:** `braceTexts.parts` made optional (2026-12-09). With no parts given, the block shows no part line. Test added; render pins and the full suite unchanged; calibration AGENT.md's brace-block entry notes it. `labels` still takes all three keys; the part label goes unused without parts.
   - [X] The user deploys (2026-12-09).
   - [X] **The draft** (2026-12-09, `Go1`, for the user's review): [ask](oracleLoopDrafts/triage/Go1.ask.txt), [texts](oracleLoopDrafts/triage/Go1.texts.json), [notes and rubric](oracleLoopDrafts/triage/Go1.notes.md). 39 calls in three batches.
     - Gt1's ask with every part and `Suits:` line taken out, plus Gt1's tag texts. Its examples are kept, with their `Suits:` lines stripped.
     - Its notes, with a rubric written before any run, are drafted for the user's review.
     - **Proposed cells (mine):**
       - T-25 with both added phrases (Gt1's "possible");
       - Gr1's two arms;
       - the guards T-42 (cutRope and namedMallet) and T-21 (lightCandle), which watch for Gm1 arm M's leak, targets matching as their own tools. The candle half is relational (corrected 2026-12-09, after the targeted run): a thing matched against its own target's added phrase is judged unary, and the identity is the solve's. The rope half holds unary.
     - **Controls:** Gt1's and Gr1's runs.
   - [X] **The run** (2026-12-09, 39 calls, `triage-Go1-1` to `-3`): the premise fails. With no part or `Suits:` material, the cup as a source and the teapot as a destination are "no" in every arm (0 of 12). The role reasons stay on the match line, from the other phrase ("could receive the tea, not hold it") and from the verb ("from which the tea is being poured", with no source phrase in the sentence). Without the tiers, Gr1's cup "maybe" became a bare "no". Gains: the hammer is no longer a flint-striker (no, 3 of 3), named and target guards held. New: the tea is "maybe" as a holder. [Results](oracleLoopDrafts/triage/Go1.notes.md#results-2026-12-09). By the rubric, the design goes back to the user before any build.
   - [X] **`Go2` drafted** (2026-12-09, the user: does match need the act, or only the bracketed text?): match on the phrase alone, with no sentence (TP-6's fallback, for match only). [Ask](oracleLoopDrafts/triage/Go2.ask.txt), [notes and rubric](oracleLoopDrafts/triage/Go2.notes.md); 45 calls, with a "purpose" arm added (mine).
   - [X] **Code for Go2** (2026-12-09): a `sentence: false` option that leaves out `The command in full:`, refused without `braceTexts`; tests added, render pins unchanged; calibration AGENT.md notes it.
   - [X] The user deploys Go2's code (2026-12-09).
   - [X] **Go2 run** (2026-12-09, 45 calls, `triage-Go2-1` to `-4`): split. The cup now matches as a source 6 of 6 ("maybe, not the primary container"; "yes" 3 of 3 under the purpose wording) and the tea is no longer a holder. The teapot as a destination stays "no" 0 of 9, by its kind's role ("for holding the tea, not for receiving it"). Named braces and targets hold; tool phrases run wider (an invented knife, the flint back). [Results](oracleLoopDrafts/triage/Go2.notes.md#results-2026-12-09).
   - [X] **Back to the user** (2026-12-09): the rubric's kind-role case sent the design back before any build. **The user chose to proceed** with the plan's further slices, over the rubric's written rule: Go2 showed promise, and the probe was meant to be cheap, not tuned. The teapot's suspected causes (the Role's "judged by what it is, as a thing of its kind", the named examples' kind-denial "no" lines, the verdict before its reason) belong to the shared ask the focused rewrite replaces, so they're carried to Slice 3's rubric and the Booked list, not tuned here.
   - **The decision it informs:** if the cup as a source and the teapot as a destination match with no role reasons, the split has earned Slice 2's build. If the role reasons stay, they don't come from the part material, and the design is revisited with the user before any build.
2. [X] **Open decisions with the user** (2026-12-09): FG-2 to FG-5 and FG-7 settled; FG-6's open parts go to Slice 3's probe.
3. [ ] **Slice 1, the match step** (code, no calls). The match piece is today's fanned piece with match-only options, `{ braceTexts: <tags only>, sentence: false, placement: 'textsFirst' }`; no new piece is registered.
   - [X] **The placement option** (2026-12-09), by FG-2: `placement: 'textsFirst'` renders the brace's texts first (`braceTextLines`), then the scene, the sentence where shown, and the phrase (`phraseLine`) last. Refused without `braceTexts`. Today's order stays the default, unchanged. Everything before the scene is the same for every call of a tag, byte for byte (tested), so it can later be a cache prefix. A draft note: the tag text now follows the ask's last example directly, so a Slice 3 ask needs a lead-in or heading before it.
   - [X] the texts keyed by tag only, `parts` optional (built in Slice 0);
   - [X] **match sees the phrase alone** (Go2): `sentence: false`, built for Go2. No sentence reaches a match call;
   - [X] **The suitability tally on match-only rows** (mine, 2026-12-09): a row with no `Suits:` line at all tallies `suits: none written`, with no `suitsMissing`, so match-only runs carry no noise. Rows with any line tally as before; the grade's answer is untouched.
   - [X] tests (render order, the prefix across cells and braces, refusals, the tally), and calibration AGENT.md's brace-block entry updated (2026-12-09);
   - [X] the user deploys (2026-12-09).
4. [X] **Slice 2, the suitability step** (code, no calls; built 2026-12-09):
   - [X] **The upstream replay gains a per-key form:** a reply for each cell, repeat and brace key, so suitability can be tuned on saved match replies (TP-2's rule: replies are copied, never read on the way). `replay-upstream` learns to copy a fanned batch's replies by key. Built: each repeat's entry a record of key to reply (an errored call left out, a refused row empty), with the batch's own parse replies at the same cell and repeat copied beside them, so match replies always travel with the parse they were planned from.
   - [X] **The harness: a fan-out hands its reading of the row to the fan-in** (`row`; mine, 2026-12-09): a suitability row can make no calls (every brace matched nothing), and its fan-in still needs parse and the match entries.
   - [X] **A fanned suitability piece, keyed by the match piece's brace keys,** one to one (`triageSuitability`):
     - **fan-out:** reruns parse's contract and the match contracts from the saved replies. It reads **every** brace's match reply for the row, not only its own key's, so that both pipeline shapes in Booked ("Chains per brace, or a fan-in between the steps") stay open as fan-out and render choices. It makes a call for each brace with matched items, named or added (FG-5).
     - **render:** the part's text, then what FG-6 settles. Built as render options, so Slice 3 can probe the arms: the phrase shown, the phrase hidden, and the proposed acts written by code (FG-6's candidate form: one line per matched thing, the brace replaced by its handle, with the thing's gloss). Open for the acts form: what the other braces show (their parse words, or bare), since Go1 showed another brace's phrase bringing roles in. Built: `phrase: 'shown' | 'hidden' | 'acts'`, and `others: 'words' | 'filled'` (a brace's handle where its match reached one thing). The things are the platform's sub-scene of the matched things (`show: 'whole'` the arm), so each gloss is its line in the scene, not repeated under each act. **The sub-scene keeps each thing's hosts** (T-25's cup brings the saucer and table): a watch item for Slice 3, since the contract refuses a thing judged that wasn't listed.
     - **contract:** one `Suits:` verdict and reason per listed thing. Built as `- [handle] yes|maybe|no, reason` per thing (mine), refused where a thing listed isn't judged or one judged wasn't listed.
     - **fan-in:** the pipeline's join (FG-7), registered on this piece because the harness puts a fanned piece's `fanIn` there: match's fan-in rerun from the replies, suitability merged in, then the fold. Built **per tag** (the user, 2026-12-09): `FOLD_BY_TAG`, starting from FG-7's wording (`added` takes the lower of the two; `named` and `class` keep their match), one line to change. Where every thing suits, it builds the match's own grounding on every Gs3B row both build.
     - **grade:** the whole grounding. **Revised (the user, 2026-12-09): suitability is graded on its own work,** each verdict against the corpus's expected `suits`, with the folded grounding beside it as an aspect against the accepted groundings; the whole stays the join's. Things unlisted, a part with no entry ("part not expected") and two braces of one part ("part shared") are tallied, not graded.
   - [X] **The corpus gains expected suitability** (`suits`, by part then handle, the verdicts accepted): drafted by me, approved as amended by the user (2026-12-09), on 35 rows: the pours, the tools, named things their kind suits badly (T-5 to T-8's cup for a table, "no", suitability's own), and the carries and put-downs ("yes"). The claw hammer on T-22 and T-27 accepts "maybe" or "no".
   - [X] **The join** (`combine-triage`) takes the suitability piece as a grounding piece, rebuilding from the saved replies.
   - [X] **Tests:**
     - fan-out keys match the match piece's;
     - an empty match makes no call; a named brace with a match makes one;
     - the per-key replay;
     - the fold;
     - render pins;
     - the join.
     Also: a row with no calls, the contract's refusals, the grade's tallies, the corpus's handles against each fixture, and the prefix per part. The registry's view check now finds a scene block after a step's own texts (FG-2's order).
   - [X] **Docs:** calibration AGENT.md gains the suitability piece and the per-key replay; oracleLoop's graph harness gains a one-line pointer (a fanned piece downstream of a fanned piece).
   - [X] The user deploys (2026-12-09).
5. [ ] **Slice 3, the first focused drafts** (two series, one per step, the user, 2026-12-09: `Fm` for the match drafts and `Fs` for the suitability drafts, each numbered from 1, so Slice 4's per-step attribution is in the file names; a run pairing the two names both, such as "match Fm2 with suitability Fs1"; the prefixes proposed by me):
   - [X] **An inventory, listed for the user before any draft is written:** each line of Go2's ask and texts placed in the match ask or a tag text, and each line of Gt1's part material placed in the suitability ask or a part text; anything else dropped (FG-4). Listed 2026-12-09 in [Fm1.notes.md](oracleLoopDrafts/triage/Fm1.notes.md) and [Fs1.notes.md](oracleLoopDrafts/triage/Fs1.notes.md); the user approved it (2026-12-09), with FG-6 narrowed to the acts and golden match replies as a second input.
   - [ ] **The drafts:** match texts by tag and suitability texts by part, each with its notes and a rubric written before any run. Drill words are checked against the corpus. Written 2026-12-09: [Fm1](oracleLoopDrafts/triage/Fm1.notes.md) (`Fm1.ask.txt`, `Fm1.texts.json`) and [Fs1](oracleLoopDrafts/triage/Fs1.notes.md) (`Fs1.ask.txt`, `Fs1.texts.json`, `Fs1.golden.json`), with rubrics; awaiting the user's review.
   - [X] **The texts as records** (the user, 2026-12-09, before the targeted run): a tag or part text may be `{ instruction, examples: [...] }`, each example a record the piece renders in its call's own layout, so one draft serves every arm (`taughtText.ts`). Fm1 and Fs1 converted; their renders are unchanged. `taughtDrafts.test.ts` reads every draft given as records: each example's reply by the piece's reader, and the corpus-word check. Rules in calibration AGENT.md. Code in a slice planned as code-free; the user deployed it (2026-12-09).
   - **Drafting guards for the examples (FG-3):**
     - Example scenes far from corpus words; drill and example words checked against the corpus; copying (C, 14c) scored in every rubric.
     - The shapes vary within each text: a different count of lines, one example led by a "no", one ending "- nothing else here." (Booked: the examples' order.)
     - A use text includes an unusual use judged "yes" beside a usual one, neither ranked. A suitability text includes two things of different kinds that both suit.
   - **Watch items for the first rubric (from Slice 0, and Slice 2):**
     - **The tag's bound on suitability** (the user, 2026-12-09): how far out of the ordinary a thing may be and still suit differs by who chose it: `trim wick with {named(tool): hammer}`, `{class(tool): something sharp}` and `{added(tool): something sharp}` are three cases. The fold reads the tag (`FOLD_BY_TAG`); compare T-22 (class) with T-27 (added), the same hammer and verdict under different tags. See Booked.
     - **Things the sub-scene adds:** a suitability call is shown the matched things' hosts too; a thing judged that wasn't listed refuses the row.
     - **The teapot as a destination** on T-25 (Go2: "no" 0 of 9, "it is a teapot, not something that could receive the tea"). Suspected causes, each a possible arm: the Role's "judged by what it is, as a thing of its kind" applied to a use phrase; the kind-denial "no" examples ("it is a basin, not a jar") reaching a use-phrase call; and the verdict written before its reason. A use text's examples should include an unusual use judged "yes".
     - **The cup's ranking** on "something that could hold the tea" (Go2: "maybe, … not the primary container" 6 of 6; "yes" 3 of 3 under "for holding").
     - **Tool-phrase breadth with no sentence** (Go2: a [knife1] judged that isn't in the scene, refused by the reader; the hammer back to "strike a flint" 3 of 3). Breadth is suitability's to catch, but a thing not in the scene is match's.
   - [X] **The targeted run:** Slice 0's cells through both steps, against Go2 for match and Gt1 for the whole. FG-6 narrowed by the user to the proposed acts alone. Fs1 runs on two inputs (the user, 2026-12-09): Fm1's saved replies, and golden match replies (for each brace whose part has a corpus `suits`, the things `suits` lists; other braces take Fm1's reply), so suitability's grade is read apart from match's misses. **Run 2026-12-09** (`triage-Fm1-1..4`, `triage-Fs1-1..4`, `triage-Fs1g-1..4`), read in [Fm1's notes](oracleLoopDrafts/triage/Fm1.notes.md#the-targeted-run-2026-12-09) and [Fs1's](oracleLoopDrafts/triage/Fs1.notes.md#the-targeted-run-2026-12-09): match reaches the teapot as a destination (2 of 9, Go2 0) and judges the candle a "maybe" lighter for "the candle" (3 of 3; first read as a leak, corrected: the own-tool guard is relational, TP-11, and only the reason, an invented "already lit", is a defect); suitability is right on every T-42 and T-21 row, and its malformed rows are all T-25's vessel brace, another brace's added words judged as a thing.
   - [X] **The corpus run:** arm B on Pa7's saved replies, against Gs3 (30 of 42, route 36 of 40) and G60 (29), with the join. **Run 2026-12-09** (`triage-Fm1c-1..4`, `triage-Fs1c-1..4`): grounding **21 of 42**, route **27 of 40**, no wrong "Yes"; suitability 29 verdicts right, 6 wrong (no-call baseline from Gs3B's `Suits:` lines: 36, 5). The losses: 9 rows refused for form (6 an indented reason line), and groundings widened by Fm1's "maybe" for any detail the scene leaves open (17 of its 44 "maybe"s, Gs3B 1). Read in [Fm1's notes](oracleLoopDrafts/triage/Fm1.notes.md#the-corpus-run-2026-12-09) and [Fs1's](oracleLoopDrafts/triage/Fs1.notes.md#the-corpus-run-2026-12-09).
6. [ ] **Slice 4, tuning one text at a time:** each draft changes one tag text or one part text, measured on the rows that exercise it. Each call's reply is saved under its brace key, so attribution is per brace and per step. The drafts are listed here as they're made.
   - **First: a workable output format** (the user, 2026-12-09, after the corpus run): a reply form Micro gets right, before any text is tuned. The corpus run's form failures: a reason on its own indented line (6 rows refused), hosts judged that weren't listed (2), runaway `<lesson>`/`<example>` blocks after the lines (20 of 74 calls), a bracketed "[nothing else here]" (1).
   - **After the format: the jar lesson** (the user, 2026-12-09, booked for after the format question): Fm1's "Where the scene leaves a described detail open, the thing is maybe" (my wording) spread to anything not ruled out, 17 of 44 "maybe"s. My proposed rewording, scoped to a describing word the phrase gives: "A thing of the phrase's kind, where the scene leaves open the detail the phrase describes, is maybe".
   - Arms booked: **the candle's invented reason** (the user, 2026-12-09, from the targeted run): Fm1 judges [candle1] "maybe" for "something that could light the candle" with "it is a stub and already lit", a reason its gloss doesn't give. A `class` text arm, from Fm1.
7. [ ] **Slice 5, the summary and close:**
   - [ ] the outcome and the best drafts written up as a summary on the parent plan's TP-13 item;
   - [ ] rules for the new piece, the render option and the replay moved to calibration AGENT.md;
   - [ ] the booked ideas each moved to the parent plan or dropped, with the user;
   - [ ] this file deleted after a sweep for links into it.

## Open decisions (implementation --- plan only)

Recommendations are mine.

| ID | Decision | Blocks | Status |
| --- | --- | --- | --- |
| FG-1 | **How the per-brace texts are keyed.** Match by tag (`named`, `class`), suitability by part (`target`, `tool`, `vessel`, `place`), each in its own step (the user, 2026-12-09). Since each call sees one axis, the two-axes split is clean: a use phrase's match is judged on the phrase's own use, with no part shown | Slice 1, 2 | Settled |
| FG-2 | **Where each step's own instructions sit.** Each step's own text, with its examples, sits right after the shared ask and before the scene (the user, 2026-12-09). The scene and the phrase come last, nearest the reply. Why, beyond focus: each of the six bases (shared ask plus one text: two for match, four for suitability) is then a fixed prefix, one per kind, that could be cached (Booked: prompt caching). So nothing per call goes before the scene: the phrase leaves the block and follows the scene. One render option per piece, with today's order the default | Slice 1, 2 | Settled |
| FG-3 | **Examples: single items or whole replies.** Whole replies, two or three per text, each with its `<lesson>` and one or two lessons; no single-item examples, and no format example in the shared ask (the user, 2026-12-09; it replaces my earlier recommendation of one neutral whole reply in the shared ask). Why: a reply is now one phrase's short list, so a whole reply costs about what two single items did; and the failures seen are relational (the cup ranked against the teapot, which things get judged, where the list ends), which only a whole reply shows. Each call sees only its own kind's examples, and under FG-2 they sit in the cached prefix. Suitability's texts the same: the matched list, each thing judged on its own | Slice 3 | Settled |
| FG-4 | **Where the first drafts start.** Match from **Go2** ([ask](oracleLoopDrafts/triage/Go2.ask.txt), [texts](oracleLoopDrafts/triage/Go2.texts.json)): its shared ask and tag texts, with the sentence and part material already out. Suitability from **Gt1**: its part texts, with the user's three `Suits:` tiers (the user, 2026-12-09; it replaces my earlier recommendation of Gt1 for both). Examples are rebuilt as whole replies either way (FG-3), so this decides which wording the shared asks and the texts' rules carry over. The targeted run compares against Go2 for match and Gt1 for the whole; the corpus run against Gs3. Pa7's purpose wording ("something for holding the tea") is a known handicap there, counted as parse's | Slice 3 | Settled |
| FG-5 | **Which braces get a suitability call.** Every brace with at least one item matched "yes" or "maybe", **named braces included** (the user, 2026-12-09; it replaces my recommendation of added braces only). The only early exit is a brace with nothing matched: there's no list, and the fan-in takes it as improvised. Why named braces too: a named thing is never dropped from the grounding for being unsuited (TP-13), but its suitability is what routing will read. "Crack the safe open with the marshmallow" grounds the marshmallow, and its "not suited" gives a belt-and-suspenders reason to route to Defer, even if the branch somehow fails to see the act as fraught (TP-13's stage 2). Nothing reads suitability yet; the replies are saved under their brace keys for when routing does | Slice 2 | Settled |
| FG-6 | **What a suitability call sees.** Narrowed by Go2: match sees the phrase alone, so the sentence, if shown anywhere, is suitability's. **Recommended (mine, not yet approved):** the part's text, the matched things listed (by name and gloss), and the sentence with the brace bare. It is not shown the match's verdicts or reasons, so it doesn't re-judge the match. **Whether the bracketed phrase is shown is to be probed once match is built** (the user, 2026-12-09): an arm in Slice 3's targeted run. **A candidate form (the user, 2026-12-09), booked for Slice 2's render:** the proposed acts written by code, one per matched thing, each with its thing's gloss: "pour tea into [teapot1]", [teapot1] (gloss); "pour tea into [cup1]", [cup1] (gloss). It is deterministic, from parse's sentence and the match's handles. The phrase isn't shown at all in it, so it's a third arm beside phrase-shown and phrase-hidden **Built as options in Slice 2 (2026-12-09):** `phrase: 'shown' \| 'hidden' \| 'acts'`, `others: 'words' \| 'filled'`; the things are the matched things' sub-scene (the platform's, which keeps their hosts), `show: 'whole'` the arm. **Narrowed to two arms for Slice 3 (the user, 2026-12-09): phrase shown and acts.** A phrase is match's criterion only sometimes (a kind or quality, such as "something sharp", isn't the act's question: the knitting needle matches and may not suit), and where hiding it helps, acts is the way to hide it. **Then narrowed to acts alone (the user, 2026-12-09):** `shown` and `hidden` stay built, unrun; shown returns as an arm only on evidence that acts loses something the phrase carries (Fs1's rubric names the sign). `others: 'words'` for Fs1; the Go1 leak this leaves is watched, its long-term fix booked under "Parse's additions as separate clauses". Still to settle by probe | Slice 2, 3 | Open: the phrase question to probe; the rest of the recommendation for the user |
| FG-7 | **Where the fold lives, and its rule.** **Where:** at the pipeline's fan-in, the code step that joins the suitability results (and the match results under them) into the grounding (the user, 2026-12-09). In today's harness a fanned piece carries its own `fanIn` node, so the code is registered on the suitability piece; it is the orchestration's join, not suitability's own work, and becomes its own node when the graph harness grows one (oracleLoop's [Booked: a harness for the graph](AGENT.oracleLoop.planning.md#recommended-order), the user's task for prompt nodes and orchestration nodes). **The rule (TP-13's stage 1, the parent plan's to settle):** for an added brace, match yes with suits yes is yes; yes with maybe is maybe; yes with no is no; a match "maybe" takes the lower of the two. A named brace keeps its match, and its suitability is kept for routing (FG-5) **Built per tag (the user, 2026-12-09):** the rule is a table by tag (`FOLD_BY_TAG`), starting from this wording (`added` folds; `named` and `class` keep their match), since who chose a thing bounds how far out of the ordinary it may be (Booked) | Slice 2 | Settled: the place; the rule per tag, its values to probe |

## Booked (ideas raised, not in this plan's scope yet)

- **What a call is shown of the other braces' added phrases** (TP-9; Gr1: the cup 0 → 2 of 3 without the other phrase). They're parse's words, not the player's. This is for the parent plan, if the split doesn't settle it. Slice 0's T-25 cell with both phrases is a first read.
- **Where a thing's kind's ordinary role in the act counts** (Gr1: "a teapot is for holding tea"). With the split, it can only land on suitability. Whether a destination teapot is "unusual" or "not suited" is TP-13's to say.
- **A single list invites ranking.** Gr1's "not the usual container" ranked the cup against the teapot. Each suitability call judges a list too, so its ask has each thing judged on its own.
- **The examples' order:** each example's scene lists its best candidate first, so every reply leads with it. A scene order with a "no" first is a possible arm.
- **Prompt caching of the six bases** (the user, 2026-12-09, a long-term aim, after tuning for accuracy): each base (the step's shared ask plus one tag or part text) is a fixed prefix. Cached with Micro's prompt caching, each extended call would cost little and add little latency after the first read. The house precedent is the coyote hypothesis pipeline (`invokeBedrockHypothesis.ts`): a user message as an invariant prefix, a `cachePoint`, then the dynamic suffix. To check when it's taken up: Micro's minimum prefix length for a cache point, and the cache's lifetime against how often each base is called. FG-2's order is what keeps the prefix fixed.
- **Chains per brace, or a fan-in between the steps** (the user, 2026-12-09, to probe when FG-6 is examined). Two shapes:
  - **N chains:** each brace's match goes straight to its own suitability call (1 → N → N → 1, today's design).
  - **Fan in after match, then fan out to suitability:** every match lands first, then N suitability calls are built from the whole set, each able to carry context from the other braces' matches (1 → N → 1 → N → 1).
  
  What leans toward the second (the user):
  - **Routing straight after match:** where a match fails in a way that guarantees a known route, the row can route without any suitability call.
  - **Unique matches filled in:** where another brace has a single match, its handle can go into the suitability act. So the prybar is judged in "break open the safe with [prybar1] and [torch1]", not "… and something for cutting". This also answers FG-6's open question of what the other braces show in the acts form: a unique match filled in, the rest as the probe decides.
  
  What it costs (mine): each row waits for its slowest match before any suitability call starts. The early route is routing's work, beyond this piece. Slice 2's fan-out reads every brace's match reply, so the choice stays a fan-out and render option, not a rebuild.
- **Parse's additions as separate clauses** (the user, 2026-12-09, while narrowing FG-6): the long-term fix for the Go1 leak (another brace's words bringing roles into a suitability call) isn't in suitability's render but in parse: parse outputs its additions as a deterministically separate list of clauses. Suitability's sentence is then exactly the player's own clauses, filled in, plus only the added clause being judged, where the brace judged is one. Open for when it's taken up (mine): what "filled in" gives a player brace whose match reached several things. **Added phrases that name another brace** (the user, 2026-12-09, after the targeted run): parse's added phrase "something that could light **the candle**" names the target inside a call that judges one brace, so a unary call reads a reference to another brace. The restructure covers this too: an added phrase is general, not specific: "something that could light a candle", not "… the candle" (the user). The relation to the target is left to the solve.
- **Suitability's bounds by tag** (the user, 2026-12-09, while planning Slice 2): the distinction between `named`, `class` and `added` likely comes back once suitability is tuned, since each permits a different distance from the ordinary. A named thing is the player's choice: suitability can't drop it, and tells routing how workable the act is. A class names the player's criterion, and a thing meeting it is within what they asked. An added phrase is parse's, so an unusual thing put in the player's name is a guess. **My recommendation:** the tiers stay a property of thing and act, the same under every tag, and the tag sets what the fold and routing do with a verdict (built as `FOLD_BY_TAG`). Candidates to probe: class folding only a "no" out; added folding "maybe" to "no". If Micro's verdicts themselves drift by tag, that argues for the tag in the suitability texts instead.
- **Reasoning before the verdict** (the user, 2026-12-09): a verdict written first may turn its reason into a rationalization (Go2's bare "no, it is a teapot, not …"; the cup's "could … but not the primary container"). A format with each thing's reasoning on its own labelled line, then its verdict, is a candidate arm for Slice 3 or 4, independent of the text changes. It needs a reader change (`readBraceItems`, the verdict read by its label, the reasoning never parsed), so it's a small code step when taken up.
- **The Role must name the braced phrase** (Gm1 arm M: "a phrase in the command" let the rope and the candle match as their own tools; the candle's is relational, so only the rope's counts as a grounding miss, corrected 2026-12-09). This is a constraint on any rewrite of either shared ask.

## Verification

From `lambda/ephemera/`:
- `npx tsc --noEmit </dev/null` and `npm run test -- --watchAll=false </dev/null`, both passing.
- The render pins: the default order and today's drafts render unchanged.
- Each draft's batches are read by hand against its rubric. Corpus runs are joined with `npm run combine-triage`, as for Gs3.
- `grep -rn "focusedGrounding" taskPlanning/ lambda/` before this file is deleted.

## Progress

| Slice | Status |
| --- | --- |
| 0. The match-only probe | Done (2026-12-09): Go1 premise fails; Go2 (phrase alone) fixes the cup, the teapot as a destination still 0; the user chose to proceed, watch items carried to Slice 3 |
| Open decisions | FG-1 to FG-5 and FG-7 settled (FG-7's rule stays TP-13's); FG-6 narrowed to the acts (the user), probed in Slice 3 |
| 1. The match step | Done 2026-12-09 (placement option, tally); deployed |
| 2. The suitability step | Done 2026-12-09 (keyed replay, `row` hand-off, `triageSuitability`, fold per tag, corpus `suits`); deployed |
| 3. The first focused drafts | Inventory approved; Fm1 and Fs1 written with rubrics; texts as records built and deployed (2026-12-09); Fm1's jar example replaced (the user); targeted and corpus runs done (2026-12-09): grounding 21 of 42, route 27 of 40 (Gs3 30, 36); next, Slice 4: the output format first, then the jar lesson (both booked) |
| 4. Tuning one text at a time | Not started |
| 5. Summary and close | Not started |

## When it finishes

The rules for the suitability piece, the render option and the per-key replay go to calibration AGENT.md. The drafts' results stay in their notes and the iterations table. The outcome goes into a summary on the parent plan's TP-13 item. This file is deleted after a sweep for links into it.
