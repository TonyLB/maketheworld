# Focused grounding: match and suitability as separate steps, each with its own instructions

**Status (2026-12-09):** rewritten around the user's design (2026-12-09): match and suitability become separate steps, each chain per brace, each step's instructions chosen for its brace. `Go1` run (2026-12-09): the match-only premise fails; the role reasons come from the sentence, not the part material. Next: the design back to the user before any build.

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
   - [Gt1.ask.txt](oracleLoopDrafts/triage/Gt1.ask.txt) and [Gt1.texts.json](oracleLoopDrafts/triage/Gt1.texts.json), the starting point (FG-4);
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
- **Which braces go on to suitability:** only added braces, since the fold ignores `Suits:` for named ones (FG-5).
- **What suitability sees:** see FG-6.
- **Where the fold lives:** see FG-7.
- **How the two grades split:**
  - The match piece grades the match alone, comparable with today's match line.
  - The suitability piece grades the whole grounding, after the fold.

## Recommended order

Pending work is `[ ]`, done is `[X]`. Nested lines are a slice's parts, each checked as it lands.

1. [ ] **Slice 0, the match-only probe.** Is the role reasoning on the match line gone once the match call never hears of parts or `Suits:`? This runs on today's fanned piece, whose reader already takes items with no `Suits:` line.
   - [X] **Code:** `braceTexts.parts` made optional (2026-12-09). With no parts given, the block shows no part line. Test added; render pins and the full suite unchanged; calibration AGENT.md's brace-block entry notes it. `labels` still takes all three keys; the part label goes unused without parts.
   - [X] The user deploys (2026-12-09).
   - [X] **The draft** (2026-12-09, `Go1`, for the user's review): [ask](oracleLoopDrafts/triage/Go1.ask.txt), [texts](oracleLoopDrafts/triage/Go1.texts.json), [notes and rubric](oracleLoopDrafts/triage/Go1.notes.md). 39 calls in three batches.
     - Gt1's ask with every part and `Suits:` line taken out, plus Gt1's tag texts. Its examples are kept, with their `Suits:` lines stripped.
     - Its notes, with a rubric written before any run, are drafted for the user's review.
     - **Proposed cells (mine):**
       - T-25 with both added phrases (Gt1's "possible");
       - Gr1's two arms;
       - the guards T-42 (cutRope and namedMallet) and T-21 (lightCandle), which watch for Gm1 arm M's leak, targets matching as their own tools.
     - **Controls:** Gt1's and Gr1's runs.
   - [X] **The run** (2026-12-09, 39 calls, `triage-Go1-1` to `-3`): the premise fails. With no part or `Suits:` material, the cup as a source and the teapot as a destination are "no" in every arm (0 of 12). The role reasons stay on the match line, from the other phrase ("could receive the tea, not hold it") and from the verb ("from which the tea is being poured", with no source phrase in the sentence). Without the tiers, Gr1's cup "maybe" became a bare "no". Gains: the hammer is no longer a flint-striker (no, 3 of 3), named and target guards held. New: the tea is "maybe" as a holder. [Results](oracleLoopDrafts/triage/Go1.notes.md#results-2026-12-09). By the rubric, the design goes back to the user before any build.
   - [X] **`Go2` drafted** (2026-12-09, the user: does match need the act, or only the bracketed text?): match on the phrase alone, with no sentence (TP-6's fallback, for match only). [Ask](oracleLoopDrafts/triage/Go2.ask.txt), [notes and rubric](oracleLoopDrafts/triage/Go2.notes.md); 45 calls, with a "purpose" arm added (mine).
   - [X] **Code for Go2** (2026-12-09): a `sentence: false` option that leaves out `The command in full:`, refused without `braceTexts`; tests added, render pins unchanged; calibration AGENT.md notes it.
   - [X] The user deploys Go2's code (2026-12-09).
   - [X] **Go2 run** (2026-12-09, 45 calls, `triage-Go2-1` to `-4`): split. The cup now matches as a source 6 of 6 ("maybe, not the primary container"; "yes" 3 of 3 under the purpose wording) and the tea is no longer a holder. The teapot as a destination stays "no" 0 of 9, by its kind's role ("for holding the tea, not for receiving it"). Named braces and targets hold; tool phrases run wider (an invented knife, the flint back). [Results](oracleLoopDrafts/triage/Go2.notes.md#results-2026-12-09).
   - [ ] **Back to the user** (the rubric's kind-role case): parse's wording of the added phrase, or the corpus's expectation for a pour's ends, before any build.
   - **The decision it informs:** if the cup as a source and the teapot as a destination match with no role reasons, the split has earned Slice 2's build. If the role reasons stay, they don't come from the part material, and the design is revisited with the user before any build.
2. [ ] **Open decisions with the user:** FG-2 to FG-7 (below), in the light of Slice 0.
3. [ ] **Slice 1, the match step** (code, no calls). The match piece is today's fanned piece with match-only texts. What it may need:
   - [ ] the placement option, by FG-2, with today's order as the default so earlier drafts render unchanged;
   - [ ] the texts keyed by tag only, `parts` optional (from Slice 0);
   - [ ] tests, and calibration AGENT.md's "Triage's grounding on parse" updated;
   - [ ] the user deploys.
4. [ ] **Slice 2, the suitability step** (code, no calls):
   - [ ] **The upstream replay gains a per-key form:** a reply for each cell, repeat and brace key, so suitability can be tuned on saved match replies (TP-2's rule: replies are copied, never read on the way). `replay-upstream` learns to copy a fanned batch's replies by key.
   - [ ] **A fanned suitability piece, keyed by the match piece's brace keys,** one to one:
     - **fan-out:** reruns parse's contract and the brace's match contract from the saved replies. It makes a call only for a brace that goes on (FG-5) and has matched items.
     - **render:** the part's text, then what FG-6 settles.
     - **contract:** one `Suits:` verdict and reason per listed thing.
     - **fan-in:** match's fan-in rerun from the replies, suitability merged in, then the fold (FG-7).
     - **grade:** the whole grounding.
   - [ ] **The join** (`combine-triage`) takes the suitability piece as a grounding piece, rebuilding from the saved replies.
   - [ ] **Tests:**
     - fan-out keys match the match piece's;
     - a named brace and an empty match make no call;
     - the per-key replay;
     - the fold;
     - render pins;
     - the join.
   - [ ] **Docs:** calibration AGENT.md gains the suitability piece and the per-key replay; oracleLoop's graph harness gains a one-line pointer (a fanned piece downstream of a fanned piece).
   - [ ] The user deploys.
5. [ ] **Slice 3, the first focused drafts** (the series name is the user's to choose):
   - [ ] **An inventory, listed for the user before any draft is written:** each line of Gt1's ask and texts placed in the match ask, a tag text, the suitability ask, a part text, or dropped.
   - [ ] **The drafts:** match texts by tag and suitability texts by part, each with its notes and a rubric written before any run. Drill words are checked against the corpus.
   - [ ] **The targeted run:** Slice 0's cells through both steps, against Gt1.
   - [ ] **The corpus run:** arm B on Pa7's saved replies, against Gs3 (30 of 42, route 36 of 40) and G60 (29), with the join.
6. [ ] **Slice 4, tuning one text at a time:** each draft changes one tag text or one part text, measured on the rows that exercise it. Each call's reply is saved under its brace key, so attribution is per brace and per step. The drafts are listed here as they're made.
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
| FG-2 | **Where each step's own instructions sit.** Today the block comes last, after the scene and the sentence. **Recommended:** the brace's text, with its examples, before the scene, right after the shared ask. The sentence and the phrase stay last, nearest the reply. That's one render option per piece, with today's order the default | Slice 1, 2 | Open |
| FG-3 | **Whole-reply examples.** Each step's reply now has one kind of line. **Recommended:** one short, neutral whole-reply example in each step's shared ask, for the format only, on a scene and a phrase that belong to no brace kind's text. Each text's own examples show single lines | Slice 3 | Open |
| FG-4 | **Where the first drafts start.** **Recommended: Gt1.** Its tag texts and the ask's match examples are the start for match. Its part texts, with the user's three `Suits:` tiers, are the start for suitability. The targeted run compares against Gt1, and the corpus run against Gs3. Pa7's purpose wording ("something for holding the tea") is a known handicap there, counted as parse's | Slice 0, 3 | Open |
| FG-5 | **Which braces get a suitability call.** **Recommended:** added braces with at least one item matched "yes" or "maybe". The fold ignores `Suits:` for named braces (TP-13), so their chain ends at match. A brace with nothing matched has nothing to list. The alternative is every brace, which costs calls for lines nothing reads | Slice 2 | Open |
| FG-6 | **What a suitability call sees.** **Recommended:** the part's text, the things listed (only the matched ones, by name and gloss), and the sentence with the brace bare. It is not shown the match's verdicts or reasons, so it doesn't re-judge the match. Open within it: whether the phrase itself is shown. Showing it ("something that could hold the tea") names the role in the act's own words, but invites the match again. To probe | Slice 2, 3 | Open |
| FG-7 | **Where the fold lives, and its rule.** **Recommended:** in the suitability piece's fan-in, as TP-13's stage 1 proposes. For an added brace: match yes with suits yes is yes; yes with maybe is maybe; yes with no is no; a match "maybe" takes the lower of the two. A named brace keeps its match. The rule is TP-13's, and so the parent plan's to settle; this plan builds it | Slice 2 | Open |

## Booked (ideas raised, not in this plan's scope yet)

- **What a call is shown of the other braces' added phrases** (TP-9; Gr1: the cup 0 → 2 of 3 without the other phrase). They're parse's words, not the player's. This is for the parent plan, if the split doesn't settle it. Slice 0's T-25 cell with both phrases is a first read.
- **Where a thing's kind's ordinary role in the act counts** (Gr1: "a teapot is for holding tea"). With the split, it can only land on suitability. Whether a destination teapot is "unusual" or "not suited" is TP-13's to say.
- **A single list invites ranking.** Gr1's "not the usual container" ranked the cup against the teapot. Each suitability call judges a list too, so its ask has each thing judged on its own.
- **The examples' order:** each example's scene lists its best candidate first, so every reply leads with it. A scene order with a "no" first is a possible arm.
- **The Role must name the braced phrase** (Gm1 arm M: "a phrase in the command" let the rope and the candle match as their own tools). This is a constraint on any rewrite of either shared ask.

## Verification

From `lambda/ephemera/`:
- `npx tsc --noEmit </dev/null` and `npm run test -- --watchAll=false </dev/null`, both passing.
- The render pins: the default order and today's drafts render unchanged.
- Each draft's batches are read by hand against its rubric. Corpus runs are joined with `npm run combine-triage`, as for Gs3.
- `grep -rn "focusedGrounding" taskPlanning/ lambda/` before this file is deleted.

## Progress

| Slice | Status |
| --- | --- |
| 0. The match-only probe | Go1 run (premise fails); Go2 run (phrase alone): cup fixed, teapot as destination still 0 (kind role); back to the user |
| Open decisions | FG-1 settled; FG-2 to FG-7 open |
| 1. The match step | Not started |
| 2. The suitability step | Not started |
| 3. The first focused drafts | Not started |
| 4. Tuning one text at a time | Not started |
| 5. Summary and close | Not started |

## When it finishes

The rules for the suitability piece, the render option and the per-key replay go to calibration AGENT.md. The drafts' results stay in their notes and the iterations table. The outcome goes into a summary on the parent plan's TP-13 item. This file is deleted after a sweep for links into it.
