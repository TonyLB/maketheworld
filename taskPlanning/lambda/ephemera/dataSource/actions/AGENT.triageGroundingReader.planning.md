# Triage: code builds the grounding's step

**Status (2026-12-01):** open decisions settled (GR-1 to GR-4); Slice 1, the reader, built (`groundingLines.ts`); Slice 2, the builder, built (`groundingStep.ts`); Slice 3, the contract, built (`triageGroundingContractOn`); Slice 4, G15 and G16, run: **neither holds** (route 25, 26 and 24, 25, then 23, 23 of 33 against G11's 28, 29). A diagnosis followed ([considered.notes.md](oracleLoopDrafts/triage/considered.notes.md)): the listing rests on whether "or" follows the first handle, a likely near-tie, and the remarks judge things by their purpose. Next: Slice 4b, the Considered experiment (GR-6 settled 2026-12-01); T-36 to T-40 added; the reader counts `Considered:` verdicts (built 2026-12-01); next the Considered draft, after the user's deploy. Slice 5 waits on a draft that holds.

A sub-plan of the [triage plan](AGENT.triage.planning.md)'s step 5, its box "Code builds `says` and `matched`; draft G15 for it", and the proposed row in its [departures table](AGENT.triage.planning.md#the-second-piece-on-the-platform). The grounding arm (`triageGrounding`) keeps Micro on the judgments: which things the player's words could mean, and what the act needs. Code takes the mechanical step that drafts G11 to G14 showed Micro doesn't do reliably: writing the step with each thing replaced by its handle.

**Why** (drafts G11 to G14, 2026-12-01; the user's direction):
- **Micro lists candidates reliably only as "[a] or [b]":** G11's `Named:` line gave `"the cup": [cup1] or [cup2]` 4 of 4. Asked for an entry in final form (`[cup1 | cup2]`), it picked one, 0 of 11 written (G13b, G14a, G14b).
- **The translation into `[a | b]` fails:** as a prose rule in the Task (G12: "one entry" read as one handle; the join spread to improvised pairs), and as a copy through a `Final:` line (G14b: `says` differed from it on 14 replies).
- **The braced sentence works:** G11's `Mentions:` line broke the "pour tea" attractor (T-31 4 of 4), and G14a's `In full:` line, each need a braced description, carried the teas 4 of 4 on T-10, T-11, T-25 and T-31.

So the reply gives the braced sentence and the "or" listing, and code builds `says` and `matched` from them.

**Out of scope:** improvisation (a future branch, the user, 2026-12-01). "Or improvised" is handled within E7 only as far as the route needs. The booked improvised-side form (`[hammer1 | improvised(something sharp)]`) is the [triage plan](AGENT.triage.planning.md)'s, for that branch.

## Getting Started

1. Skim [`taskPlanning/AGENT.md`](../../../../AGENT.md) for how task plans work.
2. Read the triage plan's step 5 boxes from "Grounding banked on G10" to "Code builds `says` and `matched`", and the booked improvisation entry after them; its [departures table](AGENT.triage.planning.md#the-second-piece-on-the-platform); and E7, an ambiguous reference ([The second piece on the platform](AGENT.triage.planning.md#the-second-piece-on-the-platform)).
3. Read the drafts' notes, for the replies this reader must read:
   - [G11](oracleLoopDrafts/triage/G11.notes.md), the `Mentions:` line and the "or" listing;
   - [G13](oracleLoopDrafts/triage/G13.notes.md) and [G14](oracleLoopDrafts/triage/G14.notes.md), the `In full:` line, and the forms the lines took (`### Named:`, a value on the next line, bold around it, run-on replies).
   - [G15](oracleLoopDrafts/triage/G15.notes.md), the first draft whose `says` code builds (Slice 4). [G16](oracleLoopDrafts/triage/G16.notes.md), the `says` clause reworded; and [considered.notes.md](oracleLoopDrafts/triage/considered.notes.md), the diagnosis and the reread behind GR-6.

   The prompts: [G11.ask.txt](oracleLoopDrafts/triage/G11.ask.txt), [G14a.ask.txt](oracleLoopDrafts/triage/G14a.ask.txt).
4. Read calibration [AGENT.md](../../../../../lambda/ephemera/calibration/AGENT.md): "Triage's grounding alone" (its prompt to beat, G10, and the block's one shape) and "The join of the three".
5. Read the code it changes or builds on:
   - [`oraclePieces/triage/grounding.ts`](../../../../../lambda/ephemera/calibration/oraclePieces/triage/grounding.ts): `triageGroundingContractOn` (the contract, made on the full scene's handles; reads the lines, else the block), `fixtureHandles`, `gradeTriageGrounding` (async), and `builtFromLines`, the piece's `reading.built` for `read-batch`;
   - [`oraclePieces/triage/triage.ts`](../../../../../lambda/ephemera/calibration/oraclePieces/triage/triage.ts): `mergeWithMatch`, `readMatch`, `inSceneProblems`, `groundingOf`, the contract's E7 checks;
   - [`llm/splitMarkdownReasoningAndJson.ts`](../../../../../lambda/ephemera/llm/splitMarkdownReasoningAndJson.ts): its `reasoningMarkdown`, the prose the reader reads;
   - [`oraclePieces/triage/combine.ts`](../../../../../lambda/ephemera/calibration/oraclePieces/triage/combine.ts): it re-parses every grounding reply with the current contract (`triageGroundingContract.parse`), so saved batches must still read (GR-3).
   - [`oraclePieces/triage/groundingLines.ts`](../../../../../lambda/ephemera/calibration/oraclePieces/triage/groundingLines.ts): the reader (Slice 1), `readGroundingLines` and `readNamedLine`, and the `Slot`s the builder takes;
   - [`oraclePieces/triage/groundingStep.ts`](../../../../../lambda/ephemera/calibration/oraclePieces/triage/groundingStep.ts): the builder (Slice 2), `buildGroundingStep`, from the reader's lines to the block the contract reads (`says`, `matched`, `improvised`), given the handles a minted one must avoid;
   - [`oraclePieces/triage/savedBatches.ts`](../../../../../lambda/ephemera/calibration/oraclePieces/triage/savedBatches.ts): `savedReplies` and `savedReply`, a saved batch's replies for tests;
   - [`oraclePieces/triage/batches/`](../../../../../lambda/ephemera/calibration/oraclePieces/triage/batches/): the saved batches (2026-12-01): the join's fixed arms (B17d, G10, R6); G11 (full and repeats), G15's benchmark; G15a and G15b (full and repeats), the first batches read by their lines; and the reader's fixtures, G11's, G13b's batch 1 (the messy forms) and G14a's repeats (clean `In full:`, the run-on). Tests may read them: Slice 1's reader tests, and GR-3's check that G10 and G11 read the same, as a Jest test
6. Testing doc: [`lambda/ephemera/AGENT.md`](../../../../../lambda/ephemera/AGENT.md); if commands conflict, follow it. From `lambda/ephemera/`: `npm run test -- --watchAll=false </dev/null` and `npx tsc --noEmit </dev/null`. Baseline: both pass before the first edit.

## The design (proposed; the direction the user's, 2026-12-01)

**The reply's lines** (G15's shape), from G14a with G11's listing:
```
Mentions: pour {tea} into {the cup}.
In full: pour {tea} from {something to pour it from} into {the cup}.
Named: "tea": [tea1] or [tea2]; "something to pour it from": [teapot1]; "the cup": [cup1].
```
`Named:` gives each brace of `In full:` its words, quoted, and then:
- its handle;
- several handles joined by "or";
- a handle and "or improvised";
- or "improvised".

**Matching is lenient (the user, 2026-12-01):**
- An entry pairs with a brace whose words are the same, ignoring case and a leading "the", "a" or "an". So `{tea}` pairs with "the tea", and `the {saucer}` with "the saucer".
- An entry with no brace, whose words the sentence still holds outside every brace, names its thing there. It's tallied as unbraced, not refused. G14a's T-10 and T-31, its best teas, wrote `pour tea from {…}` and listed "tea".
- Only an entry the sentence doesn't hold, or a brace with no entry, is a problem.

**What code builds:**

| From `Named:` | `says` (in `In full:`, at the brace) | `matched` | `improvised` |
| --- | --- | --- | --- |
| `[cup1]` | `[cup1]` | `[cup1]` | |
| `[cup1] or [cup2]` | `[cup1 \| cup2]` | `[cup1 \| cup2]` | |
| `[hammer1] or improvised` | the improvised handle | | a handle minted by code from the brace's words (`[something-sharp1]`); gloss the brace's words, with "perhaps [hammer1]" (GR-1) |
| `improvised` | the improvised handle | | as above, without "perhaps" |

**From `Considered:` lines** (GR-6), the reader counts the verdicts into the same entries: any yes reads as the yeses (a row above: one handle, or joined); no yes but a maybe as `[maybe1] or improvised`; neither as `improvised`. The builder is unchanged.

**Unchanged:** the step record the parse produces, so the merge, the guard, the join, the grade (`groundingOf`) and the contract's checks all run on it as today. E7 holds: a joined reference never has an improvised side, since code never builds one.

## Recommended order

Pending work is `[ ]`, done is `[X]`; nested lines are a slice's parts, each checked as it lands.

1. [X] **Open decisions with the user** (below): GR-1 to GR-4, before any code (settled 2026-12-01)
2. [X] **Slice 1, the reader** (pure, no LLM call): reads `In full:` and `Named:` out of a reply's prose. Built 2026-12-01: `readGroundingLines` in `groundingLines.ts`.
   - [X] Takes the **first** `In full:` and `Named:` lines and ignores everything after them, a block included (GR-2): a run-on's invented example and block never replace the reply's answer.
     - Fenced blocks are dropped before the lines are looked for, so lines inside a block are never read. Lines written after the block are read (G13b's T-1).
     - Only `In full:` is the sentence, with no `Mentions:` fallback. A G10 or G11 reply has no lines and is left to its block (GR-3).
   - [X] Tolerant of the forms replies have used:
     - a `### ` heading;
     - the value on the next line;
     - `**` around a label or value;
     - a `- ` list item with a quoted value;
     - a trailing period;
     - a line wrapped inside a value.

     `Named:` values may be `[a] or [b]`, `[a | b]` or `["a"]`, with a trailing `; ` dropped. "Or improvised", "improvised" and "not here" read as improvised. A reply's own improvised handle (`[cloth1], improvised (…)`) reads as improvised with no candidate, since code mints the handle (GR-1).
   - [X] What it returns: the `In full:` sentence and its `Slot`s, in order. Each slot is a brace, or an entry's words written without one, with its span and its entry (words, candidates, improvised). It also returns the count of unbraced slots. Pairing is lenient (the design, above).
   - [X] A line missing, an entry not read, a brace with no entry, an entry whose words the sentence doesn't hold, or two entries giving one set of words differently: a problem, named
   - [X] Tests from real replies (G11, G13b batch 1, G14a repeats, loaded from `batches/` by `savedBatches.ts`), including the run-on and the bold forms: `groundingLines.test.ts`
3. [X] **Slice 2, the builder** (pure): from the reader's result to `says`, `matched` and `improvised`, as the table. Built 2026-12-01: `buildGroundingStep` in `groundingStep.ts`, taking the reader's lines and `taken`, the handles a minted one must avoid (the caller's to give: Slice 3). Each slot's span is what gets replaced:
   - for an unbraced slot, the words in place (`pour tea from …` gives `pour [tea1 | tea2] from …`);
   - for an article-led slot, the article too (`the {saucer}` gives `[saucer1]`).
   - [X] The handle code mints for an improvised brace, and its gloss (GR-1): free against the full scene and the plan's improvised handles; improvised judged against the shown handles.
     - The handle is the slot's words, a leading article dropped, lowercase, every word kept and hyphenated, with the first number free in `taken` and among handles minted in the same reply (`{something sharp}` gives `[something-sharp1]`; `{a rope}` gives `[rope1]`).
     - Each entry is built once, so braces sharing one share its reference and its minted handle.
     - Whether an entry is improvised is what `Named:` says. A handle it names that the scene lacks is passed on as written, and the contract's checks refuse it against the shown things (`inSceneProblems`, `mergeRecord`): that is where "judged against the shown handles" holds.
   - [X] Tests (`groundingStep.test.ts`): T-24's G11 line gives `pick up [cup1 | cup2]`; T-10's and T-25's teas join; T-22's "or improvised" gives `[something-sharp1]` and no join; a handle the scene lacks is left for the contract to refuse; **a hidden thing:** a fixture holding an unshown `[something-sharp1]` mints `[something-sharp2]` (triage shows the whole scene today, so no current cell tells the two sets apart; tested with `taken` holding it, since the builder takes the list and Slice 3 wires `fixtureScene`). Also: G13b T-14's `[cloth1], improvised` mints from its brace, and a built block passes through `mergeWithMatch`
4. [X] **Slice 3, the contract:** the contract builds the record from the reply's lines where they are there, and otherwise reads the block as today (GR-3); a block beside the lines is the outlet, never read for the plan (GR-2); it hands the record to `mergeWithMatch` as today. Built 2026-12-01: `triageGroundingContractOn(sceneHandles)` in `grounding.ts`. A reply with an `In full:` line is read by its lines, and any problem with them refuses it (no fallback to the block); one without (`NO_IN_FULL`, exported by the reader) is read by its block. A reply read by its lines carries `unbraced`, the grade's `unbraced` aspect (my addition: the reader's tally needed a place to show).
   - [X] **`taken` for the builder** (GR-5): the contract is made on the full scene's handles (`fixtureHandles(fixture)`), fetched by its callers: `gradeTriageGrounding`, now async, and `combine.ts`'s `guardedPair`, which fetches the scene once for the parse and the guard. `taken` is those handles, every handle the prompt names (rules included), and the input plan's improvised things
   - [X] Every check the contract makes today still runs on the built record: it goes through `mergeWithMatch`, and a handle the scene lacks is refused (tested in `grounding.test.ts`)
   - [X] Saved batches still read (GR-3): every reply of G10-1, G10-2, G11-1, G11-2 and G11-rep regrades to its saved grade (`groundingSaved.test.ts`; the baseline before the change held with no exception); `combine-triage` on B17d with R6, against G10 and against G11, gives output identical to before
   - [X] `read-batch` shows the built `says` beside the reply, and the outlet's `says` where the reply gave one (GR-2's measure): a `**Built:**` line under each reply, from a new optional `PieceReading.built` hook (`builtFromLines`), shown block or none; the block is still pretty-printed beside it
   - [X] Calibration AGENT.md's "Triage's grounding alone" entry: what the reply gives and what code builds
5. [X] **Slice 4, draft G15, two arms** (GR-2, GR-4), each from the same base and differing only in the block: **G15a** with the `says` outlet, **G15b** with no block; rubric written first (T-24's join, the teas, whether `Named:` settles on one candidate, the outlet's `says` against the built one, run-ons); all 35 cells once and the teas, T-24 and T-11 at three repeats; joined with B17d and R6; graded on the route against G11 (28, 29)
   - [X] **The reader reads past a remark** (2026-12-01): a trailing remark in round brackets on a `Named:` entry (`[vine1] (not [rock1], …)`, `improvised (not [spade1], …)`) is the line's outlet, never read, a handle in it no candidate; the examples teach it, and the reader refused it. `groundingLines.test.ts`; G10 and G11 regrade and combine as before
   - [X] **The asks** (2026-12-01): [G15a](oracleLoopDrafts/triage/G15a.ask.txt) (`b63a17fa`) and [G15b](oracleLoopDrafts/triage/G15b.ask.txt) (`f1faea5f`), G14a with G11's "or" listing; each G15a example's outlet is what code builds from its lines (checked), the minted handles shown; the window Lesson no longer names the `|` form (mine, flagged). The arms differ only in the block (checked by diff)
   - [X] **Rubric and predictions written before the run** ([G15.notes.md](oracleLoopDrafts/triage/G15.notes.md)); payloads assembled
   - [X] **The user's deploy** of Slices 3 and 4's reader change (2026-12-01)
   - [X] **The run** (2026-12-01): each arm's 35 cells and five rows at three repeats; `combine-triage` with B17d and R6; `read-batch` with G11
   - [X] **The results** ([G15.notes.md](oracleLoopDrafts/triage/G15.notes.md)): neither holds. G15a 25, 26, G15b 24, 25 of 33 on the route; grounding 25 of 35 each, as G11. T-24 listed 0 of 4 with the outlet, 4 of 4 without; both arms improvise the pour's source; G15b drops unbraced "tea" from `Named:` 6 of 12, but writes no block and no run-on (50 of 50). Batches saved to `batches/`. Booked, not built: the reader reading a mid-entry remark, and a ";" inside one (3 of G15b's refusals)
   - [X] **G16** ([notes](oracleLoopDrafts/triage/G16.notes.md)), drafted 2026-12-01: G15a with the `says` clause reworded, testing whether "the handle alone", not the outlet slot, settled T-24. **Run 2026-12-01: the test fails,** T-24 settled 4 of 4 (route 23, 23); the block itself or the Role is next, the user's pick
6. [ ] **Slice 4b, the Considered experiment** (GR-6; [considered.notes.md](oracleLoopDrafts/triage/considered.notes.md)): each candidate its own verdict, code counting the verdicts into the entry
   - [X] **The reread of the remarks** (2026-12-01, no calls): recall good, the set small, the verdicts judged by purpose ("which is for digging" as template), the remarks contradicting their own entries
   - [X] **GR-6 settled by the user:** the line's form, beside or for `Named:`, what "maybe" counts as, and which braces code supplies candidates for. The form settled 2026-12-01 (a `Considered:` line for each brace, replacing `Named:`); the count settled the same day (yes, maybe, no); Micro proposes the candidates; the examples' verdicts on ability, a drafting rule. Settled 2026-12-01
   - [X] **The chest remark alone, on G15b** ([G17](oracleLoopDrafts/triage/G17.notes.md), run 2026-12-01): the remarks took the wording, the verdicts didn't (the source improvised 7 of 7); the remark is a rationalization. The change flipped T-24 (4 to 1 of 4) and the dropped tea (6 of 12 to 1 of 16), so rows sit on near-ties: A lead: "improvised" read as "the player didn't name it"
   - [X] **More ambiguous cells beside T-24** (two of a kind, a material in two containers, a description two things might meet), the corpus rows the user's to accept. **Added 2026-12-01:** T-36 to T-40 on the sideboard ([proposal](oracleLoopDrafts/triage/considered.notes.md#proposed-ambiguous-cells-drafted-2026-12-01-for-the-users-review)), accepted by the user: an ambiguous reference defers even where any one would do, since the step must resolve to one; reach as proposed; no new fixture (the teas cover a material in two containers). In `corpus.ts`, the triage plan's corpus table, every render pin (new cells only, earlier pins unchanged) and the pinned corpus lists in the tests. **The user's deploy** carries them to the Lambda; B17d and R6 have no calls on them, so they are graded on the grounding alone until those arms are run
   - [X] **The reader and builder count verdicts** (code, with tests): the `Considered:` line read, each candidate's verdict counted into the entry (GR-6). Built 2026-12-01
     - [X] **The reader** (`readConsideredLine` in `groundingLines.ts`): each `Considered:` line from the first `In full:` to the next `In full:` or `Mentions:`, so a run-on adds none (mine, GR-2's rule for lines that come several to a reply); `;` splits only where the next thing or "nothing else here" begins, so one inside a reason stays there; the verdict in any case, bold, after a colon or dash. Each verdict and reason kept on the entry (`considered`), for the draft's rubric
     - [X] **The count lives in the reader:** it maps onto `NamedEntry` exactly (yeses: the candidates; maybes alone: the candidates, improvised, so built "perhaps [x]"; neither: improvised alone), so `groundingStep.ts`, the contract, `combine.ts` and `read-batch` are unchanged. `Named:` is still read where no `Considered:` line is, so G15 to G17 read as before
     - [X] **Refused, each named:** a thing not read, one thing given two verdicts, several handles under one verdict (`[cup1 | cup2] yes`: each candidate its own, mine), a line judging nothing, and `Named:` and `Considered:` both given (two shapes for one thing, mine, as the block's `shapeProblems`). The pairing problems now name the line read
     - [X] **Tests** (synthetic, as no reply has the shape yet; the draft's batch becomes the fixtures): `groundingLines.test.ts` (GR-6's examples, the count, the forms, the refusals, the run-on), `groundingStep.test.ts` (T-24 joined, T-40's knife, T-39's `[jug1 | teapot1]`, maybes alone and nothing), `grounding.test.ts` (a `Considered:` reply through the contract, graded `cup1|cup2` on T-24). Calibration AGENT.md's "The lines" entry
     - [ ] **The user's deploy** carries the reader and T-36 to T-40 to the Lambda before the draft runs
   - [ ] **The draft:** the Considered shape on G15b, the examples' verdicts on ability; rubric written first, grading each verdict against the scene (G17: a written reason is a rationalization, never evidence the verdict is right) as well as the listing; read at temperature 0.1 on the ambiguous cells, under a few harmless variants of the prompt (examples reordered, an article reworded), since stability under small edits is what it is for; then on the route
   - [ ] *Optional:* **a temperature option on the probe payload,** defaulting to 0.1 so every saved batch reads as before (the user's deploy), only if the variant runs prove too coarse to read. Dropped from a gate (the user, 2026-12-01): a measuring instrument, not a fix, and G17 already showed the near-ties
7. [ ] **Slice 5, docs and close:** the triage plan's box and departure row settled; calibration AGENT.md's grounding entry (the prompt to beat, if G15 holds); memory; this file deleted after a sweep for links into it

## Open decisions (implementation --- plan only)

Plan-only: decisions made in order to implement the next slices. When one ships, its rule goes to calibration AGENT.md and the row is removed.

| ID | Decision | Blocks | Status |
| --- | --- | --- | --- |
| GR-1 | **The improvised handle and gloss.** **Settled (the user, 2026-12-01):** code mints the handle, so `Named:` keeps G11's shape and triage's grounding no longer takes the action plan's one exception (a model naming an improvised handle). The rules:<br>- **The handle** is the brace's words slugged, lowercase and hyphenated, with the first number free: `{something sharp}` gives `[something-sharp1]`, and a long need keeps its full words (`[something-to-pour-it-from1]`).<br>- **Free** means free in the **full scene** (`fixtureScene(input.fixture)`, shown or not) and among the plan's improvised handles. A clash with a thing the model wasn't shown would silently make the improvised thing that real one.<br>- **Whether an entry is improvised** is judged against the handles the prompt **was shown** (`shownThings(rendered)`), as `mergeRecord` and `inSceneProblems` already do: a thing the model never saw is one it couldn't match.<br>- **The gloss** is the brace's words, plus "perhaps [x]" for a thing `Named:` doubted.<br>- **No marker of improvisation in the handle.** That a thing is improvised is its absence from the scene, which the contract ties to the plan's `improvised` list (a handle in neither is refused). Absence updates itself if a later piece makes the thing real, where a name would go stale, and a word in a handle is read in its plain sense<br>- **Built (Slice 2):** a leading article is dropped from the words (`{a rope}` gives `[rope1]`, the reader's lenient pairing; my choice, not in the user's rules). Improvisation comes from `Named:`; the shown set is applied by the contract's existing checks | Slices 2, 3 | Settled |
| GR-2 | **What the JSON block holds.** **Settled (the user, 2026-12-01):** if there is a block, it holds `says` only, as an **outlet**, which code never reads for the plan. What it protects: the examples' habit of ending on the finished step, which without a slot may push `Named:` to settle on one candidate so the step can be written (G13b and G14's failure). G11's replies had `says` in the block and still listed T-24's cups 4 of 4, so a `says` outlet after `Named:` is not known to contaminate it. A bare or `assumes` block is no outlet: an empty slot gets filled.<br>- **Built (Slice 3):** the block beside the lines is never parsed, so a block that is malformed, holds `kind`, or is absent (G15b) leaves the built plan alone. **Whether to keep the block at all is G15's experiment** (Slice 4's two arms). **Run (Slice 4, 2026-12-01):** with the outlet, T-24's `Named:` settled on one cup 4 of 4; without it, listed both 4 of 4. The likelier cause is the Task's `says` clause ("the handle alone", a singular default read literally back onto `Named:`), not the slot ([G15 notes](oracleLoopDrafts/triage/G15.notes.md#the-says-clause-read-literally-the-users-challenge-2026-12-01)); G16, the clause reworded, settled T-24 4 of 4 too, so not the clause: the block itself or the Role; G15b wrote no block and no run-on on 50 of 50, G15a ran on 4 times. Settling stays the user's. Either way the reader takes the first lines and ignores what follows: G14a's T-24 run-on (repeat 1) answered `pick up [cup1]`, then invented "pick up the cup with a cloth" with a second block, and `splitMarkdownReasoningAndJson` took the last fence, grading it `cup1, improvised`. `assumes` lapses for this piece (no draft since G3 asks for it; none in G11); a prose line if it's wanted again | Slices 1, 3, 4 | Settled |
| GR-3 | **One reply shape or two.** Saved batches (G10, G11) carry `says` in the block and no `In full:`. The contract can read both: build from the lines where they are there, else read the block as today. Or read one shape and retire the others' re-reading, as `block: 'flat'` was retired (the user, 2026-11-27: one shape). **Settled (the user, 2026-12-01): both,** because G10's batch is the join's fixed arm, until G15 replaces it.<br>- **Built (Slice 3):** keyed on the `In full:` line. A reply with one is read by its lines and refused on their problems, never read from its block instead; one without is read by its block | Slice 3 | Settled |
| GR-5 | **`taken` in a sync parse.** The minted handle must be free in the full scene (GR-1), but `StageContract.parse` is sync and sees only the input and the render, while `fixtureScene` is async. **Settled (the user, approving Slice 3's plan, 2026-12-01):** the contract is made on the full scene's handles, `triageGroundingContractOn(fixtureHandles(fixture))`, fetched by its callers (the grade, made async as `gradeTriage` is; `combine.ts`). Not minting against the shown things only, which departs from GR-1; not widening `StageShown`, a shared type, for one piece | Slice 3 | Settled |
| GR-4 | **G15's base.** **Settled (the user, 2026-12-01):** G14a (its teas 4 of 4) with `Named:` back to G11's "or" listing, and `matched` dropped from the examples' blocks; `says` stays in G15a's blocks as the outlet and goes with the block in G15b (GR-2). Run-ons watched | Slice 4 | Settled |
| GR-6 | **Code counts the verdicts** (proposed 2026-12-01, the user's framing; [considered.notes.md](oracleLoopDrafts/triage/considered.notes.md)). Micro gives each candidate its own verdict, yes or no with a reason; code counts them into the entry (one yes the handle, several joined, none improvised), so no single "or" decides one candidate against two. Every link between words and things stays Micro's: for a description ("something sharp") the candidates and verdicts are both Micro's; for a reference by kind ("the cup") code may propose the candidates by looking the kind up in the scene, over-generating, and Micro's verdicts strike them. The set is what one might reach for, not the scene crossed with every brace. **The line's form, settled (the user, 2026-12-01):** one merged line **for each brace**, labelled **`Considered:`**, replacing `Named:`: the brace's words, quoted, then each thing one might reach for, each with its own verdict and reason, `;` between them. Listing and judging happen in one motion, so no "or" decides one candidate against two; the label says what the line is (a set, each judged), where "Named" reads as the one thing that got named. Not `Named:` kept with `Considered:` under it (mine, first proposed: the "or" choice stays, and which line wins must be ruled), nor a bare list on `Named:` with verdicts on `Considered:` (the user's reading of it: the things named twice). Where nothing here would do, verdicts on what one might reach for and then "nothing else here", so code counts no yes and improvises: the reason to improvise is always a verdict on a thing, never that the player didn't name one (G17's lead). For example:<br>`Considered: "the cup": [cup1] yes, the player's words fit it; [cup2] yes, the player's words fit it too.`<br>`Considered: "something to pour it from": [teapot1] yes, it holds the tea; [cup1] yes, it holds tea too; [saucer1] no, it holds nothing.`<br>`Considered: "something sharp": [cup1] no, it has no edge; nothing else here.`<br>**What the verdicts count to, settled (the user, 2026-12-01):** a verdict is yes, no or maybe. **Any yes:** the yeses make the reference, joined if several; a maybe beside a yes drops out, since something here does it. **No yes, a maybe or more:** improvised, glossed "perhaps [hammer1]", as `[hammer1] or improvised` builds today (GR-1). **No yes and no maybe:** improvised, glossed with the brace's words. Not a maybe counted as a yes (mine, first proposed): it builds T-22's `[hammer1]` and a wrong Yes. So the joined form means either would do or either is meant, and a doubt whether a thing will do at all goes to the improvised gloss, never into the join. This is GR-1's rule, not new improvisation tuning.<br>**Who proposes the candidates, settled (the user, 2026-12-01):** Micro proposes every candidate, for references by kind as for descriptions; its recall was good in the reread, and the experiment stays one change. Code lookup by kind (kind names, near-synonyms, descriptions such as "china", handing a failed word back to Micro) is left for later, if recall fails.<br>**Built (2026-12-01):** the reader reads `Considered:` lines and counts them into `NamedEntry` (`readConsideredLine`); the builder is unchanged.<br>**A drafting rule, not a decision (the user, 2026-12-01):** the examples' verdicts judge on ability, never on purpose: `[spade1] no, it cannot turn a lock`, not "which is for digging"; and one example where holding the material is a reason for, `[cup1] yes, it holds tea, so tea can be poured from it`. G17 showed a reason's wording doesn't drive the verdict, so this isn't a fix: it makes what Micro copies right | Slice 4b | Settled |

## Verification

From `lambda/ephemera/`:
- `npm run test -- --watchAll=false </dev/null` and `npx tsc --noEmit </dev/null`, both passing.
- `npm run combine-triage` on B17d (both repeats) with G10 and with G11 gives the same groundings and routes as before Slice 3.
- G15's batch, joined with B17d and R6, graded on the route.

## Progress

| Slice | Status |
| --- | --- |
| Open decisions | Done: GR-1 to GR-4 settled (2026-12-01) |
| 1. The reader | Done (2026-12-01): `groundingLines.ts`, with `savedBatches.ts`; lenient matching (the user) |
| 2. The builder | Done (2026-12-01): `groundingStep.ts` |
| 3. The contract | Done (2026-12-01): `triageGroundingContractOn`, `groundingSaved.test.ts`, the `read-batch` `**Built:**` line |
| 4. Draft G15 | Done (2026-12-01): neither arm holds (route 25, 26 and 24, 25 of 33; G11 28, 29); G16 (the `says` clause) didn't restore T-24 either |
| 4b. The Considered experiment | In progress (2026-12-01): the reread done; G17 (the chest remark) fails, rows on near-ties; GR-6 settled; T-36 to T-40 added; the reader counts `Considered:` verdicts (built 2026-12-01); next the Considered draft, after the user's deploy (the temperature option optional) |
| 5. Docs and close | Not started |

## When it finishes

The reader and builder's rules live in calibration AGENT.md's grounding entry, and G15's results on the triage plan. This file is deleted after a sweep for links into it.
