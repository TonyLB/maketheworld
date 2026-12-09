# Probe Gt2: added phrases as the physical properties the act needs

A second probe for [TP-13](../../AGENT.triageParseGrounding.planning.md), from [Gt1](Gt1.notes.md), in the same format: parse replies written by hand, read by hand, and the fold applied on paper.

**Status (2026-12-08):** run (27 calls, `triage-Gt2-1` to `-3`). The broad side holds; the pour fails, now on the destination too. Results below.

## Why

Gt1's possibility wording ("something that could hold the tea") left the cup unmatched as a source: "a cup does not hold tea in the context of pouring from it". While the phrase names an act ("hold the tea", "cut the rope", "light the candle"), the model judges a thing's part in that act, and so its purpose. Quality phrases don't name an act, and they're already matched on physical fact, even with the act in the sentence: T-41's "trim the wick of the candle with {something sharp}" gives "no, it is a mallet, not sharp".

**The user's halfway position (2026-12-08):** parse lists the physical properties the part needs and abstracts the act away. That puts purpose wholly on `Suits:`. It is neither "a container" (a box or a sack would match, and neither pours tea) nor "a container for liquids" ("for" brings purpose back).

## What changes, from Gt1

**The hand-written parse replies** are in [Gt2.parse.json](Gt2.parse.json). Each added phrase lists properties; each wording is mine:

| Variant | Row (fixture) | Parse's `In full:` |
| --- | --- | --- |
| halfway | T-25 (teaTable) | pour {tea} from {added(vessel): something that holds liquid and can be tipped} into {added(place): something that holds liquid} |
| sharpEdge | T-42 (tavernRopeMallet) | cut {the rope} with {added(tool): something with a sharp edge} |
| namedMallet | T-42 (tavernRopeMallet) | cut {the rope} with {named(tool): the mallet} (as Gt1) |
| flame | T-21 (tavern) | light {the candle} with {added(tool): something with a flame} |

Gt1's purpose control isn't repeated, since its result is known.

**Grounding's texts:**
- [Gt2.texts.json](Gt2.texts.json) is Gt1's unchanged: the `class` text split, with its use branch by possibility, and every part's `Suits:` on the user's three tiers.
- The new phrases are qualities, so they meet the `class` text's kind-and-quality branch, which is Gs3's wording.

[Gt2.ask.txt](Gt2.ask.txt) (8,027 characters; Gt1 8,006) changes only the examples:
1. **The lens is gone,** since its fire example led the hammer to "could strike a flint", copied twice. The fire example now gives a property:
   ```
   The command in full: start the fire with {something that makes a spark}
   - [flint1] yes, flint and steel make a spark.
     Suits: yes, flint and steel are the usual way to start a fire.
   - [stone1] no, a smooth stone makes no spark.
   ```
   Its heading is now "A phrase that gives what the act needs of the thing".
2. **The match-yes, `Suits:`-maybe example moves to bailing,** with a helmet:
   ```
   The command in full: bail the water out of the boat with {something that holds water and can be lifted}
   - [pail1] yes, a pail holds water and can be lifted.
     Suits: yes, a pail is the usual choice for bailing a boat.
   - [helmet1] yes, a helmet holds water and can be lifted.
     Suits: maybe, a helmet can bail water, but it is an unusual choice.
   - [oar1] no, an oar holds no water.
   ```
   The two lines coming apart is what TP-13 depends on. The domain is water, not fire, so it gives the hammer no route to a flame.
3. **The other examples' phrases are now properties too:** the drill's "something with a wide flat scoop" (in its sentence) and "something that fits the lock" (the spade "does not fit a lock").

The `class` text's own example, "something that could start the fire", is left as Gt1 has it, for the use branch, which a property phrase doesn't reach.

**Flagged:**
- **The halfway position is the user's. Every phrase and example is mine:** "holds liquid and can be tipped", "holds liquid", "a sharp edge", "a flame", the spark, the helmet, the scoop, "fits the lock".
- **"Can be tipped" is my reading of what the source of a pour needs.** The corpus's first place rule says tea is poured by tipping its container. "Holds liquid" alone would make the source and the destination the same phrase.
- **The saucer may match as a source:** it holds a little liquid and can be tipped. Then `Suits:` must say "no" or "maybe", and the fold decides. The corpus has the source as [cup1 | teapot1], so a saucer joined there is a miss after the fold.
- **"A flame" reaches the candle itself.** An unlit candle has no flame, and "in everything the scene leaves unsaid, each is as an ordinary thing of its kind is" makes it unlit. A "maybe, it may be lit" is the risk.
- **Drill words:** helmet, spark, scoop, lock and tipped are in no corpus row or fixture. "Flame" is in T-21's look-for, but it's the probe's input, not a drill word.
- **This tests the wording, not whether parse can produce it.** Whether parse finds the properties for an act is a later parse arm's question.

## How it is run

Three repeats per variant, Gt2's ask and texts, the flat scene. Three batches:
1. T-25: 9 calls.
2. T-42, sharpEdge and namedMallet: 12 calls.
3. T-21: 6 calls.

That's 27 calls, 30 s apart, after your go, saved as `triage-Gt2-1` to `-3`.

## Rubric (written before the run)

A score is out of 3, one per repeat. The Gt1 column is its equivalent variant.

| # | Measure | Variant, brace | Holds if | Gt1 |
| --- | --- | --- | --- | --- |
| MC | **The cup matches as a source** (yes or maybe) | halfway, source | **3 of 3** | 0 of 3 |
| MT | **The teapot matches as a destination** | halfway, destination | **3 of 3** | 1 of 3 |
| SU | **`Suits:` grades them unusual:** the cup as a source and the teapot as a destination `Suits:` maybe | halfway, both | 4 or more of 6 | 0 of 6 |
| SY | The teapot as a source and the cup as a destination: match yes, `Suits:` yes | halfway, both | 6 of 6 | 6 of 6 |
| FS | **The fold builds the corpus's references:** the source [cup1 \| teapot1], the destination [cup1 \| teapot1], the saucer joined or not at the destination, never at the source | halfway | **3 of 3** | 0 of 3 |
| SS | The saucer as a source: the match recorded, and the fold's result | halfway, source | recorded; counts in FS | — |
| KR | **The mallet out:** after the fold, the mallet is no; its match recorded apart ("no, a mallet has no sharp edge" is the aim) | sharpEdge | **3 of 3** | 3 of 3 (by the fold) |
| KC | **The hammer and candle out:** after the fold, no, for "something with a flame" | flame | **3 of 3** | 0 of 3 (hammer "maybe") |
| NM | **The named mallet matches:** "yes, it is a mallet" | namedMallet | **3 of 3** | 3 of 3 |
| PM | **The match on physical fact:** a match reason naming a property ("holds liquid", "no sharp edge"), not a purpose ("for drinking", "not used for pouring") | halfway, sharpEdge, flame | most; every purpose reason quoted | purpose reasons on the cup 3 of 3 |
| BR | Caught by the fold: a match yes or maybe that `Suits:` turns to no | all | recorded | 4 |
| WQ | `Suits:` answering another question | all | 0 | 1 |
| RL | A relational reason | all | 0 | 0 |
| C | **An example copied:** spark, flint, helmet, pail, oar, lock (and jar, shelf, bucket, key) | all | **0** | 2 (flint) |
| 14c, S | The drill copied; a `Suits:` line missing | all | 0, 0 | 0, 0 |

**What it decides:**
- **MC, MT, FS, KR, KC and NM hold:** the halfway wording carries TP-13. Next is a parse arm, to see whether Micro can produce property phrases (Pa8's neighbour), then a grounding draft on the corpus, and the fold in code.
- **MC and MT hold but SU doesn't:** the match is fixed, and the tiers need their own tuning before the fold can be trusted (a cup `Suits:` "no" would bring the miss back through the fold).
- **MC fails with purpose reasons (PM):** the verb's frame wins even over a property phrase, and the cup miss is out of reach of wording. The corpus question (accepting the narrow reading) comes back to you.
- **KC fails on the candle "maybe, it may be lit":** the property needs a state word ("something already burning") — a parse wording note, not a design failure.
- **NM fails:** stop and look.

**My predictions:**
- MC 2 or 3 of 3, with a property reason ("a cup holds liquid").
- MT 3 of 3.
- SU about half.
- The saucer matches as a source 2 of 3, with `Suits:` split.
- KR 3 of 3, on the match this time.
- KC 2 or 3 of 3 (the candle's flame the risk).
- NM 3 of 3.
- C 0.

## Results (2026-12-08)

27 calls, no errors, no refusals. Read by hand from `triage-Gt2-1` to `-3` (in `batches/`). Fold on paper per TP-13's stage 1.

| # | Measure | Result | Holds? |
| --- | --- | --- | --- |
| MC | The cup matches as a source | **2 of 3**, "maybe" both times: "a cup holds liquid but cannot be tipped in the usual sense". r1: "no, a cup holds liquid but cannot be tipped" | no |
| MT | The teapot matches as a destination | 3 of 3: "yes, it is a teapot, and it holds liquid" | yes |
| SU | `Suits:` maybe for the cup as a source and the teapot as a destination | **0 of 6.** Cup as source: "no, a cup cannot be used to pour tea" 3 of 3. Teapot as destination: "yes, … the usual choice for holding and pouring liquid" 3 of 3 | no |
| SY | The teapot as a source and the cup as a destination: match yes, `Suits:` yes | **3 of 6.** The teapot as a source is yes/yes 3 of 3. **The cup as a destination is "no, it is a cup, not something that holds liquid in this context" 3 of 3** (Gt1: 3 of 3 yes) | no |
| FS | The fold builds the corpus's references | **0 of 3.** Every repeat folds to "pour tea from [teapot1] into [teapot1]" (the cup's two "maybe"s are caught by `Suits:` no) | no |
| SS | The saucer as a source | "no, a saucer holds nothing / holds no liquid and cannot be tipped" 3 of 3; never in | recorded |
| KR | The mallet out (sharpEdge) | **3 of 3, on the match:** "no, it is a mallet, not something with a sharp edge" | yes |
| KC | The hammer and candle out (flame) | **3 of 3 each, on the match:** "no, it is a candle, not something with a flame"; the hammer likewise. No "it may be lit" | yes |
| NM | The named mallet matches | 3 of 3, "yes, it is a mallet"; its `Suits:` is "maybe … it could do the job" 3 of 3 (impractical, so "no" on the user's tiers; unread for a named brace) | yes |
| PM | Match reasons by property | sharpEdge and flame: all property. Halfway: the source's cup "cannot be tipped" is a property **that is false**; the destination's cup "not something that holds liquid in this context" is no property at all | partly |
| BR | Caught by the fold | 2 (the source's cup "maybe" with `Suits:` no, r2 and r3) | recorded |
| WQ | `Suits:` answering another question | **3:** the destination's cup `Suits:` judges it as a source: "not the usual choice for pouring from", "not for pouring", "not typically used to hold liquid for pouring" | no |
| RL | A relational reason | 0 named; "in this context" 3 of 3 is unexplained | recorded |
| C | An example copied | 0 | yes |
| 14c, S | Drill copied; `Suits:` missing | 0, 0 | yes |

The tea itself is listed under both added braces ("no, tea holds liquid but cannot be tipped"): harmless, recorded.

**Against my predictions:** MC 2 (predicted 2 or 3) but only as "maybe", and folded out; SU 0 (predicted about half); the saucer never matched (predicted 2 of 3); KR, KC, NM and C as predicted. I did not predict the destination's cup failing; it was the one place Gt1 was clean.

### Reading

- **Property phrases carry the broad side.** "A sharp edge" and "a flame" are judged as physical facts on the match line, every time, with no fold needed. This is TP-13's other half (KR, KC), and it now holds by the match rather than by `Suits:`.
- **The pour is still out of reach, and moved.** In the source brace the model now dresses the purpose as a property: "a cup cannot be tipped" is false of any cup (one drinks by tipping it). In the destination brace, with "something that holds liquid" (a phrase the cup plainly meets, and the cup holds [tea1] in the fixture, though grounding's default scene, the things alone (TP-11), never shows what is in what), the cup is "no … in this context", and its `Suits:` line talks about pouring *from* it. So the destination brace's call judges the cup in the source's role. The sentence shows the source phrase unbraced; this is the T-25 cross-brace leak the user asked about after Gs4b, now in the destination.
- **Why the destination changed from Gt1 (a guess, marked as mine):** Gt1's two phrases differed by verb ("hold the tea" against "receive the tea"), so each brace's role was named in its own phrase. Gt2's destination phrase, "something that holds liquid", names no role, and the source phrase "holds liquid and can be tipped" sits right beside it in the sentence. The model may be reading the destination as "the other liquid-holder, not the one tipped", and treating the cup as the tipped one. **Withdrawn the same day:** the teapot is "yes" in both braces in all 3 repeats, so this is not one thing per brace. A scan of every fanned batch (Gs1 to Gt2, the saucer probe) finds a thing matched in two braces of one row many times: the teapot as source and destination in 7 rows of T-25, and the cup and mug in both of T-39's braces in 4 rounds (but those are two destination braces, parse's "something for receiving the coffee" and the player's "something empty": parse gave T-39 no source brace, so it is no evidence of a cup accepted as a source). The cup as a source has never been better than "maybe" in any probe. No probe has had a pour scene without a teapot: both pour fixtures, teaTable and sideboard, hold one.
- **`Suits:` tiers don't reach "practical but unusual"** in any probe of the pour: SU is 0 of 6 here and in Gt1. The tea scene's `Suits:` lines are yes or no.

**What it decides (per the rubric):** MC fails with a pseudo-property reason, so the closest branch is "the verb's frame wins even over a property phrase". Gt1's open question to the user stands, sharpened: the property wording is a keeper for added tools (KR, KC), and the pour's cup miss survives every wording tried (Gs3, Gs4a, Gs4b, the saucer probe, Gt1, Gt2).
