# Draft Fm1: the first focused match draft

The first match draft of [focusedGrounding](../../AGENT.focusedGrounding.planning.md), Slice 3. It runs on the match step: `triageGroundingOnParse` under `{ braceTexts: <tags only>, sentence: false, placement: 'textsFirst' }`. Each call shows the ask, then its tag's text, then the things, then `The phrase: <words>`. Its suitability partner is [Fs1](Fs1.notes.md).

**Status (2026-12-09):** inventory approved by the user; the draft is written ([Fm1.ask.txt](Fm1.ask.txt), [Fm1.texts.json](Fm1.texts.json)), with its rubric below, awaiting the user's review. No run yet.

## The inventory: Go2's lines, placed (FG-4: match starts from Go2)

The targets are:
- **ask:** the Fm shared ask, sent to every call;
- **named** and **class:** the tag texts, each shown only to its own tag's calls, examples included (FG-3: whole replies, two or three per text, no format example in the ask);
- **dropped.**

The placements are mine unless a row cites a decision.

### [Go2.ask.txt](Go2.ask.txt)

| Line | What | Goes to | Note |
| --- | --- | --- | --- |
| 1 | Role: matching a phrase against the things; "given a description of the scene … and after that the phrase on its own line, with how the phrase names a thing"; "settle only what the phrase settles: each thing judged by what it is, as a thing of its kind" | ask | **Reworded for FG-2's order (mine):** the call now shows how the phrase names a thing first, then the things, then the phrase. The kind clause is kept unchanged: it's a suspected cause of the teapot miss, and its own arm in Slice 4. Booked constraint: the Role names the braced phrase. |
| 3 | Task: a "- " line per thing judged, "as in the examples below" | ask | The examples now come in the text after the ask, so "below" still holds. |
| 5 | "Each '- ' line judges a thing against the phrase … alone" | ask | |
| 7 | the line form, the verdict rule, "describes each thing it fits, wherever it is", "as an ordinary thing of its kind" | ask | |
| 9 | at least the closest thing; "- nothing else here." | ask | |
| 11 | "These examples are not part of the scene below …" | dropped | It introduces single items, which are gone. |
| 13–17 | the jar (named): jar yes, basin "no, it is a basin, not a jar" | named | Rebuilt as a whole reply, with its scene as a list. Its kind-denial "no" now reaches named calls only, so a use phrase never sees it (one teapot cause, removed by structure). |
| 19–23 | the slate (a quality): slate yes, ball no | class | Rebuilt as a whole reply. |
| 25–30 | the flint and the lens (a use): both yes, the lens's an unusual use; the stone no | class | Rebuilt as a whole reply. It keeps the guard: an unusual use judged "yes" beside a usual one, neither ranked. |
| 32–36 | the pail (a use): pail yes, oar no | **dropped (mine)** | It was Gt1's vessel example, and its lesson ("lifted and turned out") is the vessel part's, which goes to Fs1's vessel text. That keeps class at three examples (FG-3). |
| 38–42 | the crowbar (named, nothing matches): poker "no, it is a poker, not a crowbar"; "- nothing else here." | named | Rebuilt as a whole reply: the example that ends "- nothing else here." |
| 44 | "For instance, two whole replies … Your reply is written as the reply inside an `<example>` is" | ask, reworded (mine) | It becomes the ask's last paragraph, the lead-in Slice 1 noted: "The text after this tells how the phrase names a thing, and teaches it with whole replies, each `<lesson>` followed by its `<example>`. Your reply is written as the reply inside an `<example>` is." So the tag text no longer reads as part of the ask's last example. |
| 46 | grain's lesson: judged against the phrase alone; two things each "yes"; "maybe" | named | Its first clause repeats line 5, so it's kept in the lesson as the example's point, and the rule stays stated in the ask. |
| 47–63 | the grain reply: grain1 and grain2 yes, chaff maybe, shovel no | named | **Its "How the phrase names a thing:" line is dropped (mine):** the example now sits inside the named text, so repeating the text within it is circular. |
| 65 | the lock's lesson: closest thing "no", then "- nothing else here." | class | |
| 66–76 | the lock reply: spade (held) no; "- nothing else here." | class | Its embedded tag-text line is dropped, as on line 57. It keeps a held thing in an example's scene. |

### [Go2.texts.json](Go2.texts.json)

| Key | Goes to | Note |
| --- | --- | --- |
| `tags.named` | named, first, as its rule | Unchanged. |
| `tags.class` | class, first, as its rule | **One word to check (mine):** its example "a small box" shares "box" with the sideboard's [box1]. Proposed: "a small crate". |
| `labels` (`phrase`, `tag`, `part`) | kept | The `part` label is never shown (no parts), but the reader still requires one (Slice 0's note). |

### What each text holds, then

- **named:** the rule; the jar (two lines, "yes" then "no"); the grain (four lines, two "yes", a "maybe", a "no"); the crowbar (led by a "no", ending "- nothing else here."). Three examples, three shapes.
- **class:** the rule; the slate (a quality, two lines); the flint and the lens (a use, two "yes" with neither ranked, then a "no"); the lock (a held thing, "no", then "- nothing else here."). Three examples.

### Corpus-word check (lines 13–76)

None of the examples' words is in `corpus.ts`: jar, basin, hat, honey, slate, ball, rug, flint, lens, stone, oar, boat, poker, crowbar, sack, barrel, shovel, grain, chaff, chest, spade. In the fixtures, "box" (sideboard's [box1]) appears only in the class rule's "a small box"; see above.

## Questions for the user

1. **Dropping the pail** from the class text, its lesson going to Fs1's vessel text.
2. **The lead-in paragraph** at the ask's end (line 44, reworded).
3. **The Role reworded** only for the new order, with the kind clause kept for Slice 4's arm.
4. **"a small box" to "a small crate"** in the class rule.

**The user's answers (2026-12-09):** yes to all four: the pail dropped from `class` (its lesson to Fs1's vessel text), the lead-in paragraph at the ask's end, the Role reworded for order only, and "a small crate".

## The draft (2026-12-09)

[Fm1.ask.txt](Fm1.ask.txt) and [Fm1.texts.json](Fm1.texts.json), built as the inventory placed them. A call is the ask, then `How the phrase names a thing:` with its tag's text (the rule, then three `<lesson>`/`<example>` pairs), then the scene, then `The phrase: <words>`. Each example copies that layout: `The things:`, then `The phrase:`, then the reply.

**What's mine, beyond the approved placements:**
- **Three new lessons**, for the examples that were single items in Go2: the jar ("A thing the phrase calls by its name is "yes", and a thing with another name is "no"."), the slate (a quality: "yes" whatever its kind), and the flint and lens (a use: "yes" for the usual and the unusual alike, each judged on its own). The grain's, the crowbar's and the lock's lessons are Go2's. The crowbar takes Go2's lock lesson, since both teach "- nothing else here."
- **The lead-in's wording:** "The text after this tells how the phrase names a thing, and teaches it with whole replies. Each <lesson> …". It keeps "These examples are not part of the scene below."

**The shapes (FG-3's guards):**
- **named:** 2 lines ("yes", "no"); 4 lines (two "yes", a "maybe", a "no"); 1 line led by a "no", then "- nothing else here."
- **class:** 2 lines; 3 lines, an unusual use "yes" beside a usual one; 1 line led by a "no", then "- nothing else here."

**Corpus-word check:** the inventory's list holds, and "crate" (the class rule) is in no fixture the corpus uses. Checked against `corpus.ts`'s commands and the names and glosses of `teaTable`, `tavern` and `sideboard` with their variants.

## Rubric (written before any run)

The targeted run: Go2's layout, on `Gt1.parse.json`'s replies: T-25 possible ×6 and purpose ×3; T-42 cutRope ×3 and namedMallet ×3; T-21 lightCandle ×3. About 45 calls, against Go2's batches.

**The reviewed watch items (from Slice 0):**
- **The teapot as a destination** on T-25 (Go2: 0 of 9). One suspected cause is now gone by structure alone: the kind-denial "no" lines sit only in the `named` text, and T-25's place brace is `added`, so it reads the `class` text. The Role clause and the verdict-first order are unchanged (Slice 4's arms).
- **The cup's ranking** on "something that could hold the tea" (Go2: "maybe, … not the primary container" 6 of 6 under "possible"; "yes" 3 of 3 under "for holding").
- **Tool-phrase breadth** (Go2: a [knife1] judged that isn't in the scene, refused; the hammer argued in by a flint). A thing not in the scene is match's to answer.
- **The guards T-42 and T-21:** the target matched as its own tool (Gm1 arm M's leak).
- **Copying (C, 14c):** an example's reason carried into a reply, such as "it is a X, not a Y" on a `class` or `added` call, or "by focusing the sun".
- **The form:** replies the contract refuses.

**Bounds I add (mine, read beside the items above, never as the bar):**
- No cell worse than Go2's.
- The teapot as a destination "yes" or "maybe" in at least 1 of 9 would show the structural change reached it. At 0 of 9, the kind-denial examples are cleared as the cause, and the Role clause and verdict order stay the suspects.
- Kind-denial reasons ("it is a teapot, not …") counted on the `class`/`added` calls: their source was the named examples, so any that remain come from elsewhere.

**The texts as records (the user, 2026-12-09):** `Fm1.texts.json` now gives each tag as `{ instruction, examples }`, each example `{ lesson, things, phrase, reply }`. Its render is unchanged. The corpus-word check and a reading of each example's reply are now `taughtDrafts.test.ts` (it passes).

**The jar example replaced (the user, 2026-12-09, before the run):** Go2's jar ("[basin1] no, it is a basin, not a jar") taught name literalism ("a mug is not a cup"), and gave no "maybe" for a named phrase. Now "the blue jar":
- [jar1] Blue jar, "yes" by its name;
- [jar2] a jar of cobalt glass, "yes" by reasoning from its gloss;
- [jar3] a crockery jar, "maybe", its colour not given;
- [jar4] a green-glazed jar, "no";
- [hat1] gets no line.

The example and the two routes to "yes" are the user's. Mine, from the discussion: the lesson's wording, scoped to things of the phrase's kind and leaving the three verdicts to the instruction (the user's concern: a three-way lesson invites sorting everything into it); handles `[jar1]`–`[jar4]`, so the gloss decides and not the handle's text; green for red ("red" is a fixture word); and the jam jar dropped. The draft checks pass.

**Shapes now (a departure from FG-3's guard, mine to flag):** the jar and the grain now have the same shape, four lines of "yes", "yes", "maybe", "no". They differ only in why: a describing word, against two things of one name. The crowbar is still the one led by a "no".

**A watch item added (mine):** lines per `named` reply, and whether things of another kind (such as the tea call's table and saucer) get lines. Go2 judged six things on T-25's tea phrase, the comparison.

## The targeted run (2026-12-09)

Batches `triage-Fm1-1..4` (in `calibration/oraclePieces/triage/batches/`): 18 rows, 45 calls, no errors, no replies refused. Go2's layout and parse replies, under `placement: 'textsFirst'`.

**The reviewed watch items:**
- **The teapot as a destination:** "maybe" in 2 of 9 (possible r2 and r3), against Go2's 0 of 9. The other seven say "no", most often as "it holds the tea, not receives it".
- **The cup's ranking:** the cup as a source is "yes" in 7 of 9 (possible r1, r2, r5, r6; purpose 3 of 3). Go2 had "maybe, … not the primary container" in 6 of 6 under "possible". The two "maybe"s (possible r3, r4) both list the teapot first. Under "for holding", the teapot as a source falls to "maybe" 3 of 3 ("its usual purpose is to brew the tea").
- **Tool-phrase breadth:** nothing judged that isn't in the scene (Go2 had a [knife1]). On cutRope, every thing is "no", the mallet included (Go2: one "maybe").
- **The guards T-42 and T-21:** on cutRope, the rope is "no" as a tool, 3 of 3; that holds unary too, since rope can't cut rope. On T-21, the candle is "maybe" against "something that could light the candle", 3 of 3; Go2 had "no" 3 of 3 ("not something that could light itself"). The own-tool guard is relational (corrected 2026-12-09, the user's question): it judges [candle1] in the tool brace against [candle1] in the target brace, a constraint between braces, which TP-11 keeps out of grounding. Judged on its own, a candle against "something that could light the candle" is a fair "maybe", since a lit candle is an ordinary way to light another; that it is the same candle is the solve's to find. The corpus row never lists the candle (its tool `suits` is the hammer's "no" alone). So Go2's "no" was the relational answer, and Fm1's verdict stands. **The defect is the reason**, invented: "it is a stub and already lit", against its gloss "a stub of tallow in a pewter dish".
- **Copying:** no example's reason was carried in that I can find. The cutRope tool lines quote each thing's gloss ("a long oak trestle cannot cut rope").
- **The form:** nothing was refused. One line (possible r4, brace 1) wrote "nothing else here." without its "- ".

**My bounds:**
- No cell worse than Go2: met. (First read as missed on T-21; corrected, the guard there was relational, above.)
- The teapot as a destination at least 1 of 9: met (2 of 9).
- Kind-denial reasons on `class`/`added` calls: still there. On the place phrase, "it is a teapot, not something that could receive the tea" (possible r4; purpose r1, r3) and "it is a table, not something that could receive tea" (possible r1). They no longer come from the examples (those sit in `named` only), so they come from elsewhere: the Role's "judged by what it is, as a thing of its kind" stays the suspect (Slice 4's arm).

**My watch item, lines per `named` reply:** the tea phrase judges all six things in every call (as Go2 did), each other-kind thing "no, it is a X, not tea".

## The corpus run (2026-12-09)

Batches `triage-Fm1c-1..4`: Gs3B's cells and Pa7's saved parse replies, 42 rows, 81 calls, no errors. One row refused: T-37, a brace that wrote "[nothing else here]" in brackets. Match alone grounds 23 of 42 (Gs3B's whole call: 30). That figure isn't comparable on its own, because Gs3B's `Suits:` lines narrowed in the same call. The pipeline's figure is the join, in [Fs1's notes](Fs1.notes.md#the-corpus-run-2026-12-09).

**The main cause: "maybe" for a detail the scene leaves open, spread past its lesson.** Of Fm1's 44 "maybe" lines, 17 give that reason; Gs3B's had 1.
- **On "the cup",** the saucer is "maybe" because "the scene does not specify what is on the saucer, so it might contain a cup" (T-1, T-4, T-5, T-10, T-31, T-35). That widens each grounding to `cup1|saucer1`. It's relational reasoning, too: the saucer judged by what it might hold (TP-11).
- **T-24, "the cup" in a scene with two cups:** both "maybe", "the phrase does not specify if it is a red tin cup". The lesson is applied backwards, the phrase's silence read as the scene's.
- **T-38, "something to drink":** every drink and every container is "maybe", "its contents aren't specified".
- **T-29 and T-39:** the box "might contain coffee".

The lesson behind it, my wording on the jar example: "Where the scene leaves a described detail open, the thing is \"maybe\"." It was meant for a thing of the phrase's kind and a describing word the phrase gives ("the blue jar", a jar of no stated colour). Micro reads it as "anything not ruled out is maybe". This is a reading, not tested.

**Also:**
- T-40, "something sharp": the fork is "maybe, it could be sharp". A fair unary verdict; the grounding widens to `fork1|knife1`.
- T-21: the candle as a "maybe" lighter again (`candle1|improvised`). The corpus grades the grounding wrong. Under TP-11 that identity is the solve's, so the row is the corpus's to look at (the user's).
