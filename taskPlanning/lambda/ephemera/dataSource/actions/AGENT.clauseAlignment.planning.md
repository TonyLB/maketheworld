# Clause alignment: the reader rebuilds "In full:" from the player's words and its clauses

**Status (2026-12-06):** CA-1 and CA-2 decided (the user, 2026-12-06, as recommended). Slice 1, the utility, built (`clauses.ts`, 15 tests). Next: Slice 2, the reader uses it. **This plan gates the grounding reader plan's further steps** ([AGENT.triageGroundingReader.planning.md](AGENT.triageGroundingReader.planning.md), its Slice 4b list), G61 first.

An implementation plan (per [`taskPlanning/AGENT.md`](../../../../AGENT.md)), split out of the grounding reader plan (the user, 2026-12-06) so the utility is resolved on its own branch.

**Why.** The reader takes `implicit` braces out of the `In full:` sentence before pairing (built 2026-12-06, `withoutImplicit` in `groundingLines.ts`). The way it decides which words go with the brace was built on an assumption the user named afterwards: that every clause is "joining words, then a brace". It judges by set membership (does a gap hold any content word of the command?), not by position. That gives four breaks:

1. **Clause words after the brace, mid-sentence, are kept** (`from {implicit: …} where it sits, and …`).
2. **A gap holding both a previous tail and a lead-in is all or nothing.** The user's mitigation: what follows the last player word or brace is not the player's.
3. **A stray word of Micro's just before a brace is taken as lead-in.**
4. **Set membership, not position.** A command word used again in a lead-in keeps the whole gap; the player's words interleaved with Micro's aren't told apart.

**The direction (the user, 2026-12-06; first booked 2026-12-03 for gloss recovery, the reader plan's "Words dropped from a brace, recovered by alignment"):**
- Align the command's words with the sentence's words, brace words included, using the foundations' `shortestCommonSupersequence`.
- `added` and `implicit` braces are tokens of their own kinds, which can never match command text.
- From the alignment, build a deterministic segment list: the player's matched text, their `named`/`class` braces, and `{ clause: lead-in + brace }`.
- Rebuild the sentence from the list, the implicit clauses left out.
- **The guarantee:** outside braces, the list holds only the command's words and grouped clauses.
- **The aim, not guaranteed:** the clauses grouped as they mean.

**Out of scope:**
- **G61,** the draft teaching the outlet. It is the reader plan's next step, and this plan gates it.
- **Recovering a brace's dropped words into its gloss.** That is the 2026-12-03 booking, under `improvisation`. This plan only returns the dropped command words, so that booking can build on them.
- **Production's handling of an entry judging an implicit brace.** Booked on the reader plan.

## Getting Started

1. Skim [`taskPlanning/AGENT.md`](../../../../AGENT.md).
2. Read the grounding reader plan's Slice 4b items:
   - "The reader learns an `implicit` outlet" and the production booking after it;
   - the booked "Words dropped from a brace, recovered by alignment" (under "what form `improvisation` wants the need in").
3. Read calibration [AGENT.md](../../../../../lambda/ephemera/calibration/AGENT.md), "The lines" (the reader's rules, and the implicit brace).
4. Read the code:
   - [`sequence/shortestCommonSupersequence.ts`](../../../../../packages/mtw-wml/ts/sequence/shortestCommonSupersequence.ts) and [`sequence/indexSubstitution.ts`](../../../../../packages/mtw-wml/ts/sequence/indexSubstitution.ts), with their tests. Imported in ephemera as `@tonylb/mtw-wml/ts/sequence/…`.
   - [`groundingLines.ts`](../../../../../lambda/ephemera/calibration/oraclePieces/triage/groundingLines.ts): `withoutImplicit`, `IMPLICIT_TAG`, `tidied`, and `readGroundingLines`. The latter pairs braces and unbraced entries with the sentence by character span, so the rebuilt sentence must keep its braces.
   - [`joiningWords.ts`](../../../../../lambda/ephemera/calibration/oraclePieces/triage/joiningWords.ts): `wordsOf`, `JOINING_WORDS`, `commandContentWords`.
   - [`groundingStep.ts`](../../../../../lambda/ephemera/calibration/oraclePieces/triage/groundingStep.ts): it builds `says` by replacing slot spans in the sentence.
   - [`grounding.ts`](../../../../../lambda/ephemera/calibration/oraclePieces/triage/grounding.ts): the parse (`readGroundingLines(reply, commandOf(…))`) and the grade's `added` and `implicit` aspects.
   - [`triage.ts`](../../../../../lambda/ephemera/calibration/oraclePieces/triage/triage.ts): `addedWords`, which the other triage arms share.
5. Testing: [`lambda/ephemera/AGENT.md`](../../../../../lambda/ephemera/AGENT.md) governs if commands conflict. From `lambda/ephemera/`:
   - `npx tsc --noEmit </dev/null`
   - `npm run test -- --watchAll=false </dev/null`

   Baseline: both pass before the first edit.

## The design

**Tokens.**

```ts
type Token =
    | { kind: 'word'; text: string; start: number; end: number; brace?: number }  // a sentence word (in a named/class brace if `brace`), or a command word
    | { kind: 'added' | 'implicit'; brace: number; start: number; end: number }   // a whole added or implicit brace, one token
```

- **Words** are split as `wordsOf` splits them, lowercased, each keeping its span in the original text.
- **Tags are not words.** The tag (`named(target):`) and the brace marks are skipped.
- **A `named`/`class` brace's words** are `word` tokens marked with their brace.
- **An `added`/`implicit` brace** is one token.

**Alignment.**
- **Indices:** an `IndexSubstitution<Token>` whose comparison is `a.kind === 'word' && b.kind === 'word' && a.text === b.text`. So an `added` or `implicit` token never equals anything, itself included, and each takes an index of its own.
- **The call:** `shortestCommonSupersequence(sentence, command, { showSource: true })`.
- **The positions are walked in step,** never read back through `fromIndex`. `fromIndex` returns the first token with that text, losing the span and brace mark.
- **The result:** each sentence token is either aligned (`both`) or the sentence's alone. Each command token left unaligned is a dropped command word.

**Segments.** The sentence's tokens are grouped left to right:

| Segment | What it holds |
| --- | --- |
| `{ kind: 'player', start, end }` | A run of aligned words outside any brace; a stray word inside it splits the run |
| `{ kind: 'brace', start, end }` | A `named`/`class` brace, whole, whatever its alignment |
| `{ kind: 'clause', of: 'added' \| 'implicit', lead?: Span, brace: Span }` | An anchor, and as its lead-in the run of the sentence's own words just before it, back to the previous aligned word, brace or anchor |

The rest of the sentence's own words are **stray**. They are returned beside the list, not in it:
- words after the last aligned word, brace or anchor (the user's break 2 mitigation);
- words between an anchor and a following aligned word.

**The return** (built as `ClauseAlignment`, segments as `ClauseSegment`, positions as `Span`): `{ segments, stray: Span[], dropped: string[] }`. `stray` holds spans, not words, so CA-1's tally can merge lead-ins and stray words in sentence order.

**Rendering** keeps each segment's original text by span (case, punctuation inside braces), joined with single spaces, then `tidied`.
- **Kept:** `player`, `brace`, and `added` clauses.
- **Left out:** `implicit` clauses.

The reader then pairs and builds as today.

**Worked examples** (the command, then "In full:", then what renders):
- **"pick up the cup":** `pick up {named(target): the cup} from {implicit(place): where it sits}.` renders `pick up {named(target): the cup}`. "from" is the implicit clause's lead-in.
- **"nudge the crate a little to the left" (break 2):** `nudge {named(target): the crate} a little to the left, from {implicit(place): where it stands}` renders `nudge {named(target): the crate} a little to the left`.
- **"pour tea into the cup" (break 4):** `pour {named(target): tea} from {added(place): for pouring tea from} into {named(place): the cup}` renders unchanged:
  - `player` "pour";
  - `brace` tea;
  - `clause` added, lead "from";
  - `player` "into";
  - `brace` the cup.

  The added brace's "tea" can't align, so it can't claim the command's word.
- **"pick up the cup" (break 1):** `pick up {named(target): the cup} from {implicit(place): the table} where it sits, and holds it` renders `pick up {named(target): the cup}`. The stray words are "where it sits and holds it".

**The guarantee, stated exactly:**
- Outside braces, the rendered sentence holds only the command's words and the lead-ins of `added` clauses.
- A `named`/`class` brace is kept whole, even where its words aren't the player's (a paraphrase), because its words key the entry it pairs with.

## Assessment: the assumptions and where this breaks (mine)

The user asked for an assessment before building (2026-12-06). These are the assumptions the design rests on, and what each costs if it's wrong. Slice 1 pins each one with a test.

1. **A lead-in comes before its brace.** A clause's words after its brace become stray: `from {added(place): …} beside the stove` loses "beside the stove" from `says`.
   - The step keeps the handle; only Micro's words go.
   - They are still tallied (CA-1).
   - I judge this acceptable: it's the guarantee working.
2. **A stray word just before an anchor joins its clause (break 3).** It stays a feature rather than a defect:
   - before an implicit brace, it leaves with it, as intended;
   - before an added brace, it stays, as today, and is tallied.
3. **Repeated words make alignments tie.** The backtrack takes `both` wherever the words match, so among equal-length alignments a repeated word aligns at its latest possible place.
   - Brace words usually pin the order (the command's "the cup" can align only before "cup").
   - A tie that moves a command word from a brace into a lead-in changes nothing rendered, since braces are kept whole.
   - It can only move which run of the sentence's own words is called lead-in and which stray.
   - A test pins one such tie. No weighting is added: the sequence tool's TODO (a value function) is the place for that, if a real reply needs it.
4. **An unbraced entry whose words are Micro's.** G14a's form was `pour tea from {…}` with "tea" listed: there the words are the player's, aligned, and kept.
   - If Micro lists words it wrote unbraced and the player didn't give, those words are now stray and leave the sentence.
   - The entry then has nothing to pair with and is refused ("an entry whose words the sentence doesn't hold").
   - That is a behaviour change. The rejoin (Slice 4) shows whether any saved reply has the form.
5. **Punctuation and case** survive only inside kept spans. A comma left between two segments is dropped by the join, which is wanted ("a little to the left, from…").
6. **Cost:** the alignment is O(n·m) on about 20 tokens a side.

## Recommended order

Pending work is `[ ]`, done is `[X]`; nested lines are a slice's parts, each checked as it lands.

1. [X] **Open decisions with the user** (CA-1, CA-2 below), before code. Decided 2026-12-06, both as recommended.
2. [X] **Slice 1, the utility** (built 2026-12-06) (`calibration/oraclePieces/triage/clauses.ts`, a pure leaf beside `joiningWords.ts`; placed here, not in `mtw-wml/ts/sequence`, since its tokens are the reader's. The generic part is the two tools it calls).
   - [X] The tokens, with spans, tags skipped, brace kinds from the tag. Built internal (`sentenceTokens`), tested through `alignClauses`. `IMPLICIT_TAG` and `tidied` moved here from `groundingLines.ts`, which imports them back; `ADDED_TAG` is new (`added:`, `added(tool):`, `added tool:`). A brace with no words stands as an empty word, so it is kept.
   - [X] `alignClauses(sentence, command)`, returning `{ segments, stray, dropped }`.
   - [X] `renderClauses(sentence, alignment)`, with implicit clauses left out.
   - [X] Tests, `clauses.test.ts` (15), plus a brace with no words and the tag forms. Two findings: with an empty command the verb is stray too (Slice 2 keeps today's "without the command, only the braces go" by not aligning then); words after an implicit brace form one stray span, not one per clause. Calibration AGENT.md not touched: nothing reads the utility yet, and Slice 5 owns "The lines".
     - the four worked examples;
     - each assessment item (a trailing clause word, a stray before an added brace, the pinned tie, a paraphrased named brace kept whole);
     - no braces;
     - an empty command;
     - two implicit braces together;
     - an implicit brace first in the sentence.
3. [ ] **Slice 2, the reader uses it.**
   - [ ] `withoutImplicit` replaced by the utility in `readGroundingLines`, applied per CA-2.
   - [ ] `GroundingLines` gains `stray: string[]` (and `dropped: string[]`, unread yet, for the 2026-12-03 booking).
   - [ ] `commandContentWords` removed from `joiningWords.ts` if nothing else uses it.
   - [ ] The 8 implicit cases in `groundingLines.test.ts` rerun. Any changed expectation is listed in the slice's note, not silently updated.
   - [ ] New cases for breaks 1, 2 and 4 on the reader.
   - [ ] Doc comments: the file header, `GroundingLines`, `readGroundingLines`.
4. [ ] **Slice 3, the grade's `added`** per CA-1. `grounding.ts`'s parse carries the tally. `grounding.test.ts`:
   - T-17 implicit still graded `cup1`, `implicit: '1'`;
   - a stray word tallied in `added`.
5. [ ] **Slice 4, the rejoin.**
   - [ ] G60's three base runs and its two sweeps, rejoined (scratchpad `G60/join.sh`).
   - [ ] Aspects byte-identical, or each difference named.
   - [ ] `says` diffs listed (stray words that left a step).
   - [ ] Any reply now refused under assessment item 4, named.
6. [ ] **Slice 5, docs and close.**
   - [ ] Calibration AGENT.md "The lines": the alignment, the segments, the guarantee, stray and dropped words, the `added` tally.
   - [ ] The grounding reader plan:
     - its gate item checked;
     - the implicit-outlet item's stripping sentence updated;
     - the 2026-12-03 booking told `dropped` exists.
   - [ ] Memory.
   - [ ] This file deleted, after a sweep for links into it.

## Open decisions (implementation --- plan only)

Plan-only: decisions made in order to implement the next slices. When one ships, its rule goes to calibration AGENT.md and the row is removed.

| ID | Decision | Blocks | Status |
| --- | --- | --- | --- |
| CA-1 | **Where the grade's `added` tally reads.**<br>- **Today:** `addedWords` runs on the built step, so words the rebuild drops (stray words) would vanish from the tally, hiding the very thoughts of Micro's it exists to show.<br>- **Decided (the user, 2026-12-06), as recommended (mine):** the reader returns the tally, read from the segment list in sentence order: `added` clause lead-ins and stray words, less joining words and the command's words. Implicit clauses are not tallied; they are counted under `implicit`, as now.<br>- **Why it matches today:** when nothing is stripped, that is exactly the text today's `addedWords` sees outside the handles, in the same order, so the grade is unchanged.<br>- **`addedWords` stays as it is** for the other triage arms. | Slice 3 | Decided |
| CA-2 | **Rebuild every reply, or only those with an implicit brace.**<br>- **Decided (the user, 2026-12-06), as recommended (mine): every reply.** It's one path, and the guarantee then holds for every `says`. The cost: stray words leave `says` in replies with no implicit brace (Slice 4 lists them), and CA-1 keeps them in the tally.<br>- **The alternative:** only replies with an implicit brace, which leaves G57 to G60's `says` untouched, at the price of two shapes of sentence. | Slice 2 | Decided |

## Verification

From `lambda/ephemera/`:
- `npx tsc --noEmit </dev/null`
- `npm run test -- --watchAll=false </dev/null`, all passing, `groundingSaved.test.ts` included.
- Slice 4's rejoin of G60: aspects identical or every difference named; `says` diffs listed.

## Progress

| Slice | Status |
| --- | --- |
| Open decisions | Done (2026-12-06): CA-1, CA-2 decided as recommended |
| 1. The utility | Done (2026-12-06): `clauses.ts`, 15 tests; full suite 6,131 pass, tsc clean |
| 2. The reader uses it | Not started |
| 3. The grade's `added` | Not started |
| 4. The rejoin | Not started |
| 5. Docs and close | Not started |

## When it finishes

The rules go to calibration AGENT.md's "The lines". The grounding reader plan's gate is checked, and G61 is unblocked. This file is deleted.
