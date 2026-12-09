# Focused grounding prompts: each brace's instructions and examples, not every brace's

**Status (2026-12-08):** opened. Nothing is built or run. Next: the open decisions (FG-1 to FG-4) with the user.

This is a sub-plan of the [triageParseGrounding plan](AGENT.triageParseGrounding.planning.md), Slice 4, under TP-13. That plan gets one checkbox pointing here, and a short summary when this one closes. The experiment's details stay here and in the drafts' notes.

## Why

Every grounding call (`triageGroundingOnParse`, one call per brace) sends the whole shared ask, about 8,000 characters (Gt1, Gt2, Gm1m). That ask holds the examples and lessons for every kind of brace: a named target, a class quality, a class use, a vessel, a named tool with no match, and two whole replies. The call's own brace gets only a block of about 900 characters at the end: the phrase, one tag text and one part text (`braceTexts`).

So a vessel call reads the jar, the poker and the grain lesson, and a named-target call reads the lens, the pail and the lock. The user (2026-12-08): the mass of irrelevant examples spreads Micro's attention thin. We've seen that pattern before, and the per-brace texts are already the tool to focus it.

**The probes that led here** (all on T-25, the pour of tea):
- **Gn1:** with no teapot in the scene, the cup matches as a source 3 of 3. With the teapot, it matched 0 of 3 (Gt1).
- **Gm1:** rewording the ask's reference framing into membership terms doesn't move the cup (0 of 3), and arm M let targets match as their own tools.
- **Gr1:** without the other added phrase in the sentence, the cup goes to 2 of 3 "maybe". The teapot as a destination stays "no", held by its kind's ordinary role.

None of these changed how much of the prompt is about the brace being judged. This plan does.

## Getting Started

1. Skim [`taskPlanning/AGENT.md`](../../../../AGENT.md) for how task plans work.
2. Read the parent plan's Status, its Slice 4 items from Gs3 on, and TP-9, TP-11 and TP-13.
3. Read the drafts:
   - [Gt1.ask.txt](oracleLoopDrafts/triage/Gt1.ask.txt) and [Gt1.texts.json](oracleLoopDrafts/triage/Gt1.texts.json), the starting point (FG-4);
   - the notes for [Gt1](oracleLoopDrafts/triage/Gt1.notes.md), [Gn1](oracleLoopDrafts/triage/Gn1.notes.md), [Gm1](oracleLoopDrafts/triage/Gm1.notes.md) and [Gr1](oracleLoopDrafts/triage/Gr1.notes.md);
   - [Gs3.notes.md](oracleLoopDrafts/triage/Gs3.notes.md), the best corpus run (arm B 30 of 42, route 36 of 40).
4. Read calibration [AGENT.md](../../../../../lambda/ephemera/calibration/AGENT.md): "A fanned piece" and "Triage's grounding on parse".
5. Read the code in [`groundingOnParse.ts`](../../../../../lambda/ephemera/calibration/oraclePieces/triage/groundingOnParse.ts):
   - `BraceTexts`, `braceBlock` and `renderBrace`: what each call is shown, and in what order;
   - `fanOutGroundingOnParse`;
   - the options parser.

   In [`handlePieceProbe.ts`](../../../../../lambda/ephemera/calibration/pieceProbe/handlePieceProbe.ts), read `runFannedPiece`: the shared instructions and each call's render go as one user message.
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

## The design (proposed; the direction is the user's, the shape mine)

- **The shared ask shrinks** to what every brace needs: the Role, the Task, the line and `Suits:` format, and the stale wording fixed.
- **Every example and lesson moves into the per-brace texts,** so a call reads only examples of its own kind.
- **The per-brace instructions come before the scene** (FG-2), so the call knows what it's judging before it reads the list.
- **No change to the reply, the contract, the fan-in or the grade.** The batches stay joinable and comparable with Gs3 and Gt1.

## Recommended order

Pending work is `[ ]`, done is `[X]`. Nested lines are a slice's parts, each checked as it lands.

1. [ ] **Open decisions with the user:** FG-1 to FG-4 (below).
2. [ ] **Slice 1, the render** (code, no calls; only what FG-1 and FG-2 need):
   - [ ] The per-brace texts' placement, by FG-2: a `braceTexts` option, with today's order as the default, so earlier drafts render unchanged.
   - [ ] Examples keyed as FG-1 decides. If it's the two axes, they live in the tag and part texts, and no type change may be needed.
   - [ ] Tests: the default render is unchanged (render pins), the new placement renders as specified, and the option is refused when malformed.
   - [ ] Calibration AGENT.md: "Triage's grounding on parse" gains the placement.
   - [ ] The user deploys.
3. [ ] **Slice 2, the first focused draft, `Gf1`** (the series name is mine):
   - [ ] An inventory: each line of Gt1's ask placed in the shared ask, a tag text or a part text, or dropped. It's listed for the user before the draft is written.
   - [ ] The draft: the shared ask, the texts with their examples, and its notes with a rubric written before any run. Drill words are checked against the corpus.
   - [ ] **The targeted run:** Gt1's four variants (T-25 "possible", T-42 cutRope and namedMallet, T-21 lightCandle), against Gt1 as the control, with hand-written parse replies, 36 calls.
   - [ ] **The corpus run:** arm B on Pa7's saved replies (81 calls), against Gs3 (30 of 42, route 36 of 40) and G60 (29), with the join.
4. [ ] **Slice 3, tuning one brace kind at a time:** each draft changes one text, measured on the rows that exercise it. Each call's reply is saved under its brace key, so attribution is per brace. The drafts are listed here as they're made.
5. [ ] **Slice 4, the summary and close:**
   - [ ] the outcome and the best draft written up as a summary on the parent plan's TP-13 item;
   - [ ] rules for the render option moved to calibration AGENT.md;
   - [ ] the booked ideas each moved to the parent plan or dropped, with the user;
   - [ ] this file deleted after a sweep for links into it.

## Open decisions (implementation --- plan only)

Recommendations are mine.

| ID | Decision | Blocks | Status |
| --- | --- | --- | --- |
| FG-1 | **How the per-brace texts are keyed.** **Two axes:** 2 tag texts plus 4 part texts, 6 to tune. The tag text teaches the match line and the part text teaches the `Suits:` line (TP-13's split), each with examples of its own line. **By combination:** tag × part, up to 8 texts, each with whole-reply examples, but more to tune and more text duplicated. **Recommended: two axes.** It's today's type, and each text teaches the one line it governs. Its cost: a whole reply shows both lines, so whole replies need a home (FG-3) | Slice 1, 2 | Open |
| FG-2 | **Where the per-brace instructions sit.** Today the block comes last, after the scene and the sentence. **Recommended:** the tag and part texts, with their examples, before the scene, right after the shared ask. The sentence and `The phrase:` stay last, nearest the reply. That's one render option, with today's order the default | Slice 1 | Open |
| FG-3 | **Whole-reply examples.** **Recommended:** one short, neutral whole-reply example in the shared ask, for the format only (a reply's lines and its `Suits:` lines), on a scene and a phrase that belong to no brace kind's text. Each text's own examples then show single lines. The alternative is a whole reply in each part text | Slice 2 | Open |
| FG-4 | **Where the first draft starts.** **Gt1** has the possibility wording (TP-13's design) and the `Suits:` tiers, and is the targeted control. **Gs3** holds the best corpus numbers, on parse's purpose wording ("something for holding the tea"), which Pa7's replies, arm B's input, still use. **Recommended: from Gt1's texts.** The targeted run compares against Gt1, and the corpus run against Gs3. Pa7's purpose wording is a known handicap there, counted as parse's | Slice 2 | Open |

## Booked (ideas raised, not in this plan's scope yet)

- **What a call is shown of the other braces' added phrases** (TP-9; Gr1: the cup 0 → 2 of 3 without the other phrase). They're parse's words, not the player's. This is for the parent plan, if focusing doesn't settle it.
- **Where a thing's ordinary role in the act belongs,** on the match line or on `Suits:` (Gr1: "a teapot is for holding tea" on the match line under the possibility wording). This is for TP-13.
- **The examples' order:** each example's scene lists its best candidate first, so every reply leads with it. A scene order with a "no" first is a possible arm.
- **The Role must name the braced phrase** (Gm1 arm M: "a phrase in the command" let the rope and the candle match as their own tools). This is a constraint on any rewrite of the shared ask.

## Verification

From `lambda/ephemera/`:
- `npx tsc --noEmit </dev/null` and `npm run test -- --watchAll=false </dev/null`, both passing.
- The render pins: the default order renders unchanged.
- Each draft's batches are read by hand against its rubric. Corpus runs are joined with `npm run combine-triage`, as for Gs3.
- `grep -rn "focusedGrounding" taskPlanning/ lambda/` before this file is deleted.

## Progress

| Slice | Status |
| --- | --- |
| Open decisions | FG-1 to FG-4 open |
| 1. The render | Not started |
| 2. The first focused draft | Not started |
| 3. Tuning by brace kind | Not started |
| 4. Summary and close | Not started |

## When it finishes

The render option's rule goes to calibration AGENT.md. The drafts' results stay in their notes and the iterations table. The outcome goes into a summary on the parent plan's TP-13 item. This file is deleted after a sweep for links into it.
