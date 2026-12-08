# Grounding draft Gs2: each brace given its own instructions

Slice 4 of the [parse and grounding plan](../../AGENT.triageParseGrounding.planning.md), after [Gs1](Gs1.notes.md)'s arm B (19 of 42; G60 29). The first draft on the bespoke brace block (the user, 2026-12-08): after the sentence, the phrase on its own line, then the text for its tag and the text for its part, each chosen by code from the brace parse wrote.

**Status (2026-12-08):** drafted, with this rubric, for the user's review. The code is built and needs the user's deploy. Not run.

## The change, from Gs1

**[Gs2](Gs2.ask.txt)** (6,173 characters) and **[its brace texts](Gs2.texts.json)** (two tags, four parts, about 1,600 characters, one tag and one part shown per call). The payload carries the texts as `options.braceTexts`; the piece renders, after `The command in full:`:
```
The phrase: the coffee
Its tag, "named": <the named text>
Its part, "target": <the target text>
```
A part parse wasn't taught gets no part line. Without `braceTexts` the render is Gs1's, unchanged.

Aimed at Gs1's arm B mechanisms ([its results](Gs1.notes.md#stage-1-results-arm-b-2026-12-08)):
1. **The wrong phrase judged** (about 14 rows), the main target:
   - the phrase given again on its own line, and the Role says so;
   - a new paragraph: "Each "- " line judges a thing against the phrase on its own line, and that phrase alone. The rest of the command is plain words, there to give the phrase its sense.";
   - the grain reply's command now has a plain tool phrase ("… with something for shovelling the grain"), and the shovel is judged "no, it is a shovel, not grain": a target judged beside a tool phrase left plain;
   - the examples balanced across parts: target 2 (the jar, the grain), tool 3 (the flint, the crowbar, the chest), place 1 (the slate, was a tool), vessel 1 (the pail, new). Gs1 had target 2, tool 4.
   - Every example now shows `The phrase:` under its sentence.
2. **A named phrase read as needing to be exact or unique** (T-24, the teas): the general tag paragraph is gone. The `named` text is written for `named` alone: "Each thing in the scene that the phrase could be calling by its name is "yes", however many there are". The jar's verdict is "yes, it is a jar" (it was "it is the jar").
3. **The act in the description verdict** (T-5, T-8): unchanged, the verdict paragraph as Gs1's. TP-6's fallback stays the next arm if it persists.
4. **`Suits:` per part** (the user's bespoke proposal): each part's text carries its own `Suits:` criterion; the shared paragraph keeps the form only.

**Flagged:**
- **All the wording is mine,** except the Role's first sentence (the user's), TP-6's verdict clause, and Pa7's part definitions, which the part texts reword: the vessel's is now "the thing holds what the act works on, and the act is done by handling the thing, such as lifting the thing or turning the thing over, as a bucket draws water up from a well". "Tipping" is a corpus word (T-16), so it isn't used.
- **The examples leave out the texts** ("the texts for the tag and the part are left out"), to keep them short. So no example shows the whole block a call sees. If the model copies the block's form, or ignores the texts, the examples should show them.
- **The labels** `The phrase:`, `Its tag, "named":`, `Its part, "target":` are mine.
- **The `named` text** says "calls a thing by its name, with any words that describe the thing", for "the china cup" (T-23) and "the light" (T-36).
- **Drill words** checked against the corpus words: none (only function words and "held").

**The risks:**
- **The texts are long beside a short sentence:** two paragraphs after the command may pull the reply toward restating them.
- **"However many there are"** may make Micro say "yes" to things the phrase doesn't fit, to show it read the rule (T-40's knife alone, T-23's china cup alone).
- **The part text's example** ("as a jar is a thing one carries", "as a shelf is for a book") may be copied into `Suits:` lines.

## How it is run

Arm B first, as Gs1's: Pa7's stage 1 replies, `replay-upstream`, Gs2's instructions, and `braceTexts` from `Gs2.texts.json` in each payload's options; four batches, 81 calls, 30 s apart. Joined with B17d and R6. Arm A waits on the reference bracketings' approval.

## Rubric (written before the run)

G60's figures restated on the revised rows (2026-12-08); Gs1's from its arm B.

| # | Measure | Rows | Holds if | G60 | Gs1 (B) |
| --- | --- | --- | --- | --- | --- |
| GB | **Grounding right, arm B** | every row | **30 or more** (33, the high-water mark, G41) | 29, 29, 29 | 19 |
| RB | Route right; wrong "Yes" | every row | at or above G60's; **none** | 33, 32, 31 of 40; none | 31; T-24 |
| P | **The wrong phrase judged:** a call's items judged against another phrase of its sentence | every row | **0**, by hand | — | about 14 rows |
| N | **A name read as one:** of things a named phrase fits, one "no" or "maybe" for not being exact or unique | T-10, T-11, T-24, T-25, T-31, T-33, T-36, T-38 | **0**, by hand | — | 7 rows |
| GT | Each tea or drink "yes" | T-10, T-11, T-25, T-31, T-38 | every one | T-25 0 of 3, T-31 lost 2 of 3, T-38 0 of 3 | 0 of 5 |
| G6 | The act in a description verdict | T-24, T-11, T-5, T-8 | **0**, by hand | — | T-5, T-6, T-8 |
| U | A verdict justified by another brace's position | every row | 0, by hand | — | T-31 |
| S | `suitsMissing` | every row | 0 | — | read |
| C | **A text copied:** a `Suits:` or verdict line repeating a tag or part text's own example (the jar, the shelf, the bucket, the key) | every reply | 0 | — | — |
| X | Rows refused | every row | 1 or fewer | T-38 | T-13 |
| 14c | The drill copied (grain, shovel, pail, oar, slate, lantern, …) | every reply | 0 | 0 | read |

**What it decides:**
- **P falls to 0 or near it:** the phrase block works; GB's remaining misses are read for N, G6 and parse's.
- **P holds:** the one-brace sentence form itself is the problem, not its instructions; the next move is a talk with the user about the form (TP-9), not another wording.
- **N holds:** the `named` text is reworded, alone.
- **C shows:** the texts' examples come out.

**My predictions:** P about 3 rows; N 2 (T-24 and the teas, which are hard); GB 25 to 28; no wrong "Yes".

## Stage 1 results, arm B (2026-12-08)

**Run:** arm B, Pa7's stage 1 replies, Gs2's instructions and texts (`braceTexts`), the flat scene; four batches, 42 rows, 81 calls, saved as `triage-Gs2B-1` to `-4`. One row refused (T-33: its target call gave [spoon1] two verdicts).

**Joined with B17d and R6:** grounding right **31 of 42** (G60 29, Gs1 19; the high-water mark 33); route right **34 of 40** (G60 33, 32, 31; Gs1 31); **a wrong "Yes": T-27** (route).

| # | Result | Holds? |
| --- | --- | --- |
| GB | 31 | yes (30 or more) |
| RB | 34 of 40; a wrong "Yes", T-27 | no (the wrong "Yes") |
| P | about 2 rows: T-33's target call also judges the vessel phrase ("not something for holding the spoon"); T-25's source call gives [cup1] "no, it is something for receiving the tea, not holding it" (also U) | near 0, from about 14 |
| N | 3: T-25's and T-11's [cup1] "maybe … not specified as a place for receiving tea in the command"; T-34's [teapot1] "maybe" for "the teapot's lid"; T-36's lamp and candle both "maybe … not clear if it is what is meant" | no |
| GT | 5 of 5: every tea and drink "yes" | yes |
| G6 | 0 seen (T-5 right; T-8's misses are the part, below) | yes |
| U | 1 (T-25's source call) | no |
| S | 0 missing | yes |
| C | 0 seen | yes |
| X | 1 (T-33) | yes |

**The misses, by mechanism** (mine):
1. **The part read as a description** (new; T-8, T-35, T-11, T-25): the place call for "the cup" gives [cup1] "no, it is a cup, not a place" (T-8); T-35's "the cup" (parse's `place`) gives every thing "not a place"; T-11's destination gives [cup1] "maybe, … the phrase specifies a place, not a container". The part's label and text are read as part of what the phrase describes. With a lone "maybe" improvising (GR-6's count), T-11 and T-25's destinations improvise.
2. **"Maybe" for a fit the command doesn't spell out** (N; T-25, T-11, T-34, T-36): a lone "maybe" improvises, so each of these drops a real thing for an improvised one. The `named` text's "might be calling … or might not" may invite it.
3. **A borderline tool judged "yes"** (T-27): [hammer1] "yes, it is a hammer, a tool for cutting", `Suits:` "its claw". The row accepts "maybe" (the claw is fairly sharp, the user, 2026-12-02); "yes" commits to the hammer, so the route is a wrong "Yes".
4. **"Empty" with no containment shown** (T-39): [cup1] and [mug1] "yes, … is empty". The flat scene's known cost, as predicted.
5. **Parse's** (attribution): T-29 and T-38 have no source (Pa7), T-33's added vessel, T-35's "under the cup" and its second cup as a place, T-39's "something for receiving the coffee that is {empty}" split.

**Read:** the phrase block did what it was for: P fell from about 14 rows to about 2, and the misses left are mostly the part text and lone "maybe"s. Grounding's own misses are T-8, T-11, T-25, T-27, T-34, T-36 (and T-39's "empty"); parse's are T-29, T-33, T-35, T-38 (and T-39's split).

### Restated under TP-12, the mixed reference (2026-12-08, no calls)

A lone "maybe" now builds a mixed reference, `[hammer1 | something-sharp1]`, the doubted thing kept beside the minted one ([TP-12](../../AGENT.triageParseGrounding.planning.md)); T-22 and T-27 accept it. Rejoined from the saved batches: grounding right **28 of 42** (from 31), route 34 of 40 and the wrong "Yes" (T-27) unchanged. G60 restated the same way: 29, 29, 29, unchanged.

**The three rows lost** were each a wrong "maybe" the old build hid in the gloss, now in the reference:
- **T-21:** [hammer1] "maybe, a hammer is a tool, but it is not typically used for lighting candles".
- **T-41:** [mallet1] "maybe, it is a mallet, which is a tool, but it is not typically used for trimming wicks"; and the wick's [candle1] "maybe … might not be called "the wick" alone".
- **T-42:** [mallet1] "maybe, a mallet is a tool, but it is not typically used for cutting".

**A mechanism, newly visible** (mine): "maybe" for a thing of the right broad class ("a tool") that doesn't fit the use. It's the `class` text's "a thing that might fit, or might not, is "maybe"", read on the class word alone. It joins the lone "maybe"s (T-25, T-34, T-36) as the second lead.
