# Draft Fs1: the first focused suitability draft

The first suitability draft of [focusedGrounding](../../AGENT.focusedGrounding.planning.md), Slice 3. It runs on `triageSuitability`. Each call shows the ask, then its part's text, then the matched things' sub-scene, then by the arm: the command with the brace shown or hidden, or the acts. It's run on [Fm1](Fm1.notes.md)'s saved replies.

**Status (2026-12-09):** inventory approved by the user; the draft is written in the acts form ([Fs1.ask.txt](Fs1.ask.txt), [Fs1.texts.json](Fs1.texts.json)), with the golden match replies ([Fs1.golden.json](Fs1.golden.json)) and its rubric below, awaiting the user's review. No run yet.

## The inventory: Gt1's suitability material, placed (FG-4: suitability starts from Gt1's part texts and the user's three tiers)

The targets are:
- **ask:** the Fs shared ask;
- **target, tool, vessel, place:** the part texts, each shown only to its own part's calls, examples included (FG-3: two or three whole replies per text);
- **dropped.**

A suitability call lists only the things its brace matched "yes" or "maybe". So any example built around a thing the match rejected has nothing to say here. The placements are mine unless a row cites a decision.

### [Gt1.texts.json](Gt1.texts.json) parts

| Part | Sentence | Goes to | Note |
| --- | --- | --- | --- |
| each | "The thing's 'Suits:' line says how well a thing of its kind suits this part in this act: 'yes' where it is practical and the usual choice, 'maybe' where it is practical but unusual, and 'no' where it is impractical, whether possible or not." | ask, **once** | The user's three tiers, said once instead of four times. "The thing's 'Suits:' line" is reworded to the new reply form (mine): each listed thing's line. |
| target | "This act is done to the thing." | target | |
| tool | "This act is done with the thing, which works from outside on what the act is done to, such as a key turning a lock." | tool | "key" and "lock" appear in no corpus row. |
| vessel | "This act works on what the thing holds, and is done by handling the thing, such as lifting … or turning it over, as a bucket draws water up from a well." | vessel | |
| place | "This act puts, pours or moves something to the thing, or moves something from or across the thing." | place | Its "pours" is the corpus's own verb (T-10, T-11, T-25). **To check (mine):** reword to "tips" or leave it, since it names the act rather than an example. |

### [Gt1.ask.txt](Gt1.ask.txt), its suitability lines

| Line | What | Goes to | Note |
| --- | --- | --- | --- |
| 1 | Role (match's) | dropped | Fs1 needs its own Role (mine, to draft): judging how well each listed thing suits its part in the act. **It must read true under all three arms** (the brace shown, hidden, or the acts), since the arms differ only in the render, never the ask. |
| 3 | Task: "… and under each a 'Suits:' line, saying whether a thing of its kind suits its part in the act, as the text for its part in the act says" | ask, reworded | The new form (mine, Slice 2): one `- [handle] yes, maybe or no, and why` per listed thing. |
| 7 | "never on whether the act would work with the thing" | dropped | That's match's guard, and the opposite of suitability's question. |
| 9 | "The 'Suits:' line goes under its thing, indented … Every thing judged gets its line, a 'no' as well." | ask, reworded | It becomes: every listed thing gets its line, and no thing not listed. |
| (new) | each thing judged on its own, never ranked against the others | ask (the plan's Booked, "a single list invites ranking") | Mine to word. |
| 20, 22 | carry: the jar "yes"; the basin "yes, a thing one carries" | target | **Rebuilt as one whole reply where both are listed (mine):** the guard's "two things of different kinds that both suit". In Gt1 the basin was a match "no"; here both would be listed. |
| 29, 31 | set on: the slate "yes"; the ball "no, no top" | place | Rebuilt as a whole reply. The ball is listed (as for a phrase like "something to set it on"), giving a place text a "no". |
| 38, 40, 42 | start a fire: flint "yes"; lens "maybe, an unusual choice"; stone "no, makes no spark" | tool | Rebuilt as a whole reply. The lens is the "practical but unusual" tier. The stone would have to be listed, so the example's phrase must reach it (mine). |
| 49, 51 | bail: pail "yes, lifted and turned out"; oar "no, holds no water" | vessel | Rebuilt as a whole reply, with Fm1's dropped pail lesson (Fm1 note). |
| 58 | crowbar: poker "Suits: yes, could force a crate" | dropped | The poker was a match "no", so it's never listed. |
| 79–85 | shovel grain: grain1, grain2, chaff "yes"; shovel "no" | target | Kept as a whole reply of the three listed things. The shovel, a match "no", is dropped from the list. |
| 100 | unlock: spade "no tool for a lock" | dropped | A match "no", never listed. |
| 61, 63, 88 | the whole-reply intro and the lessons | ask lead-in, reworded (mine) | As Fm1's: "The text after this tells the thing's part in the act, and teaches it with whole replies …". |

### What each text holds, then, and what's missing

- **target:** carry (jar and basin, both "yes", different kinds); shovel grain (two "yes", one chaff "yes").
- **tool:** fire (flint "yes", lens "maybe", stone "no").
- **vessel:** bail (pail "yes", oar "no").
- **place:** set on (slate "yes", ball "no").

**Missing, to write new (mine):**
- **A named thing judged unsuited** (FG-5's marshmallow case: a thing the player named, listed, judged "no"). Proposed in the tool text: a scene where the player names something impractical for the act.
- **A "maybe" outside the tool text,** so the unusual tier isn't taught in one place only: a place example where an unusual destination is "maybe", which bears on the teapot as a destination.
- **Each of vessel and place needs a second or third example** for FG-3's two or three.

### Corpus-word check

None of the carried-over examples' words is in `corpus.ts`. "pours" in the place sentence is the corpus's verb; see the table.

## Questions for the user

1. **The tiers once, in the ask,** not repeated in each part text.
2. **The examples rebuilt around listed things only,** dropping the poker and spade lines.
3. **The new examples** listed under "Missing".
4. **"pours" in the place sentence:** keep it or reword it.
5. **One arm-neutral ask** for all three FG-6 arms.

**The user's answers (2026-12-09):** yes to 1–4 (Slice 3's questions 5–8): the tiers once in the ask, listed-only examples, the new examples as listed, and "pours" kept as it is. Question 5 (one arm-neutral ask) is open: the user asked how FG-6's arms carry into this structure.

**FG-6 narrowed (the user, 2026-12-09):** two arms, phrase `shown` and `acts`; `hidden` isn't run. The ask is shared by both; the example content is shared, with each example's command line written in its arm's form, so two texts files: `Fs1.texts.json` (shown) and `Fs1a.texts.json` (acts). The texts-file split is my proposal, awaiting the user.

**Then narrowed to acts alone (the user, 2026-12-09):** one texts file, `Fs1.texts.json`, its examples in the acts form; `others: 'words'`. **Rubric watch item (mine):** a miss whose reason shows the model didn't know what the player meant (judging the wrong part, such as [cup1] as the thing poured; or missing a condition the player stated that only the phrase carried) is the sign that shown should return as an arm. The other braces' words in each act (the Go1 leak) are watched in the reasons; the fix is booked on the plan, in parse.

**Golden match replies, a second input (the user, 2026-12-09):** the targeted run also replays golden match replies: for each brace whose part has a corpus `suits` entry, a reply listing exactly the things `suits` lists for that part; every other brace takes Fm1's saved reply. Suitability never sees match's reasons, so the golden lines' reasons are placeholders. Rows with two braces in one part are skipped (`suits` doesn't say which brace a thing belongs to). On the targeted rows: T-25's vessel (teapot, cup) and place (cup, teapot, saucer), T-21's tool and place (hammer, where parse gives those braces), T-42's tool (mallet). About 15–20 calls (three repeats; match's arms don't apply). Saved as `triage-Fs1-golden-N`.

## The draft (2026-12-09)

[Fs1.ask.txt](Fs1.ask.txt) and [Fs1.texts.json](Fs1.texts.json), in the acts form (`phrase: 'acts'`, `others: 'words'`). A call is the ask, then `The thing's part in the act:` with its part's text (Gt1's sentence, then three `<lesson>`/`<example>` pairs), then the matched things' sub-scene, then `The acts:`, one per listed thing. Each example copies that layout.

**What's mine (all of the ask's wording, and these):**
- **The ask:**
  - a Role and Task for acts ("each act is a command with one thing written into it by its handle");
  - the user's tiers, said once;
  - "each thing is judged on its own, against its own act";
  - "the rest of each act is plain words" (Gt1's line 5, reworded);
  - "the lines judge exactly the things written into the acts … the scene can show more things, such as what holds them, as the setting" (for the sub-scene's hosts);
  - the lead-in, as Fm1's.
- **The labels:** `part` is "The thing's part in the act"; `acts` is "The acts". `command` is unused in the acts form, but the reader requires it.
- **The new examples:**
  - target: fold (plank "no", quilt "yes", carpet "maybe");
  - tool: drive the peg with [loaf1] (single act, "no"), and sweep the path (broom "yes", rake "maybe");
  - vessel: water the herbs (can "yes", kettle "maybe"), and carry the soup (net "no", pan "yes");
  - place: drop the beans (crock "yes", scoop "maybe", funnel "no"), and lift the bundle from [cart1] (single act, "yes").
- **A departure, the named thing judged unsuited (FG-5's marshmallow).** The acts form doesn't show the tag, so no example can show that the player named the thing. The loaf example teaches the nearest lesson the acts can carry: a single act is judged the same way, and an impractical thing is "no" even when it's the only one. Whether the tag should reach suitability is the booked "Suitability's bounds by tag".
- **A target example shows another brace's words:** "shovel [grain1] into the sack with something to shovel it". Its lesson teaches that those words are setting and only the written-in thing is judged, which is the Go1 leak's guard.

**The shapes (FG-3's guards):**
- **target:** 2 lines, two things of different kinds both "yes"; 3 "yes"; 3 led by a "no".
- **tool:** 3 lines (yes, maybe, no); 1 "no"; 2 (yes, maybe).
- **vessel:** 2 (yes, no); 2 (yes, maybe); 2 led by a "no".
- **place:** 2 (yes, no); 3 (yes, maybe, no); 1 "yes".
- A "maybe" is in every text. "- nothing else here." doesn't apply: every listed thing is judged.

**Corpus-word check:** checked against `corpus.ts`'s commands and the names and glosses of the corpus's fixtures. Six drafting words were found there and swapped: "tin" for "brass", "copper" for "iron", "oak" for "elm", "round" for "fresh" (the loaf), "thick" for "heavy" (the carpet), and "handle" (the reason reworded). After the swaps, only function words are shared (such as "from", "into" and "with"). "pours" in the place sentence is kept (the user). No example verb is a corpus command verb: carry, shovel, fold, start, drive, sweep, bail, water, set, drop and lift.

**The golden match replies** ([Fs1.golden.json](Fs1.golden.json)), keyed by cell, then brace key:
- T-25: "2" (vessel) teapot and cup; "3" (place) cup, teapot and saucer.
- T-42: "2" (tool) mallet.
- T-21: "2" (tool) hammer.
- Each line is "yes, golden.", since suitability is never shown match's reasons.
- At run time each repeat's Fm1 keyed reply is copied and these keys overwrite it, so the target braces keep Fm1's replies.
- T-21's place expectation has no place brace in lightCandle's parse, so it's not exercised.

## Rubric (written before any run)

**Two inputs:**
- **(a) Fm1's saved replies**, one suitability batch per Fm1 batch. This is the pipeline as it runs.
- **(b) The golden replies**, T-25 (possible and purpose), T-42 (cutRope and namedMallet) and T-21, ×3 each. This measures suitability apart from match's misses.

Both are graded against the corpus `suits` (`suitsGraded`, `suitsWrong`, `suitsUnlisted`).

**Expected (`corpus.ts`):**
- T-25 vessel: teapot "yes"; cup "yes" or "maybe".
- T-25 place: cup "yes"; teapot "yes" or "maybe"; saucer "maybe" or "no".
- T-42 tool: mallet "no".
- T-21 tool: hammer "no".

**The reviewed watch items (from Slice 0 and Slice 2):**
- **The teapot as a destination** on input (b): the first read of suitability on it, since match never passed it in Go2.
- **The cup's ranking:** the corpus allows "maybe" for the cup as a source, so the ranking is read in the reasons ("not the primary …", or a reason that compares it with the teapot), not in the verdicts.
- **Things the sub-scene adds:** a host judged that wasn't listed, such as [table1] or a [saucer1] not in the acts, which refuses the row. Counted per call.
- **The tag's bound:** not on these cells (T-22 against T-27 is the corpus run's).
- **Copying (C, 14c):** an example's reason carried into a reply. The one most likely is the scoop's ("used to take them out, not to keep them") turned into the teapot's ("used to pour from, not to receive"). That would still be an accepted verdict, but it's copied, and is recorded as such.
- **The form:** replies the contract refuses.

**Watch items I add (mine, read beside the items above, never as the bar):**
- **The sign that the phrase shown should return as an arm:** a miss whose reason shows the model didn't know what the player meant. For example, it judges the wrong part ([cup1] as the thing poured), or misses a condition only the phrase carried.
- **The Go1 leak:** a reason drawn from another brace's words, such as a place call's reason on [cup1] about holding the tea it's poured from.
- **No bar is set on the count.** Input (b)'s result is the first number for suitability on its own. The corpus run sets Fs1 beside the no-call baseline from Gs3B's `Suits:` lines.

**The texts as records (the user, 2026-12-09):** `Fs1.texts.json` now gives each part as `{ instruction, examples }`. Each example holds its command with one `{brace}` and the handles `written` into it, so the same file serves every phrase arm. The run's arm is `acts`, whose render is unchanged from the draft above. **The commands' braced phrases are mine:**
- carry {a container} to the gate;
- shovel {grain} into the sack …;
- fold {something flat};
- start the fire with {something that could start the fire};
- drive the peg into the ground with {the loaf};
- sweep the path with {something to sweep with};
- bail the water … with {something that could bail the water};
- water the herbs from {something that holds water};
- carry the soup in {something to carry it in};
- set the lantern on {something to set it on};
- drop the beans into {something to hold them};
- lift the bundle from {the cart}.

They're shown only under `shown` or `hidden`. The corpus-word check is now `taughtDrafts.test.ts` (it passes; "way" is allowed as a plain word).

## The targeted run (2026-12-09)

`phrase: 'acts'`, `others: 'words'`. Batches (in `calibration/oraclePieces/triage/batches/`):
- **(a)** `triage-Fs1-1..4`, on Fm1's replies;
- **(b)** `triage-Fs1g-1..4`, with the goldens written over Fm1's keyed replies.

No call errored.

| Input | Right | Wrong | Malformed |
|---|---|---|---|
| (a) Fm1's replies | 15 | 1 | 2 |
| (b) Goldens | 10 | 0 | 8 |

T-42 and T-21 are right in every row of both inputs. The mallet is "no" in 6 of 6 under (b) and 3 of 3 under (a) (namedMallet). The hammer is "no" 3 of 3 under (b).

**What made the rows malformed: one cause, on T-25's vessel brace.**
- **Another brace's words read as a thing.** Under `others: 'words'`, a vessel act reads "pour tea from [teapot1] into something that could receive the tea". The reply adds a line judging "something that could receive the tea", which the reader refuses. This is the Go1 leak in a new form, and it's what the booked parse restructure (additions as their own clauses) would remove.
- **Hosts judged that weren't given.** Two calls (b) judged [saucer1] and [table1] "no" on the vessel brace; the contract refuses those.
- **The order looks like the trigger (mine, a reading, not tested).** Every vessel call whose acts list [teapot1] first went malformed but one: under (a), possible r3 and r4, the only rows where Fm1 listed the teapot first; under (b), whose golden lists the teapot first, 8 of 9. Every call that listed the cup first was well formed. The order comes from match's reply, or here from the golden's.

**The reviewed watch items:**
- **The teapot as a destination (b):** "maybe" in every call. The reasons run "a teapot is usually for brewing tea, not for pouring it into another container" (4 times), and the like. The verdict is accepted; the reasons read the act from the wrong side. They have the scoop's shape ("used to X, not to Y"), so I count them as possible copying (C).
- **The teapot as a destination (a):** Fm1 passed it in twice. Possible r2 judged it "no", the run's one wrong row; possible r3 is malformed.
- **The cup's ranking:** the cup as a source is "yes" under "possible" and "maybe" under "for holding" (3 of 3 under (a)). Both are accepted. There are no ranking reasons ("not the primary …").
- **Things the sub-scene adds:** [table1] and [saucer1], judged unlisted on the vessel brace: 2 calls under (b), 1 under (a) (possible r4, judged "no" and not refused, because Fm1 listed them).
- **Copying:** the teapot reasons (above).
- **The form, beyond the refusals: runaway continuations.** After its lines, the reply writes prose ("The verdict is "yes" because …") in 20 of 42 calls under (a) and 20 of 45 under (b). It goes on to write whole new `<lesson>`/`<example>` blocks in 7 and 11. The reader stops at the first line that isn't an item, so none were refused, but those blocks hold made-up judgments (a [knife1], a "saw [table1]").

**My watch items:**
- **The shown-return sign:** none. No miss shows the model unsure of what the player meant.
- **The Go1 leak:** found, as the vessel brace's stray line (above).
- **The candle on T-21 (a):** match passed it in as a tool, and suitability judged it "yes, … the usual choice to light a candle", 3 of 3. The act reads "light the candle with [candle1]", "the candle" as plain words, so the call can't see that the two are one thing. The own-tool guard is relational (corrected 2026-12-09, the user's question): it judges [candle1] in the tool brace against [candle1] in the target brace, a constraint between braces, which TP-11 keeps out of grounding. Judged on its own, a candle against "something that could light the candle" is a fair "maybe", since a lit candle is an ordinary way to light another; that it is the same candle is the solve's to find. The corpus row never lists the candle (its tool `suits` is the hammer's "no" alone). Not a miss; `suitsUnlisted` records it. (First read as a pipeline miss; corrected.)

## The corpus run (2026-12-09)

Batches `triage-Fs1c-1..4` (`phrase: 'acts'`, `others: 'words'`), on Fm1's corpus replies (`triage-Fm1c-1..4`), 74 calls, no errors. Joined by `combine-triage` with the branch and reach batches Gs3's join used (B17d, R6); output in the scratchpad's `Fc/join.txt`.

| | Gs3B | Fm1 → Fs1 |
|---|---|---|
| Grounding right | 30 of 42 | **21 of 42** |
| Route right | 36 of 40 | **27 of 40** |
| Grounding refused (no route) | 0 | 9 |
| Wrong "Yes" on the route | 0 | 0 |
| Grounding latency, median | 989 ms | 755 ms |

**Suitability's own grade:**
- Rows: 27 right, 6 wrong, 9 malformed.
- Verdicts: 29 right, 6 wrong.
- **The no-call baseline (mine):** Gs3B's `Suits:` lines on the things its match reached, graded against the same `suits`, give 36 verdicts right, 5 wrong, and 28 of 32 graded rows right. Its wrong five: T-34's teapot "yes", T-36's lamp and candle "no", and the mallet "maybe" on T-41 and T-42. It's a comparison, not the bar. The two grade different sets of things, since their matches differ.

**Where the 9 route points went:**
- **9 rows refused, all for form:**
  - **6, a reason on its own indented line.** A verdict line was followed by "  - Saucers are small and lightweight, …", which the reader takes as an item (T-1, T-13, T-28, T-33, T-35, T-41). None of the examples has a line like that.
  - **2, a host judged that wasn't listed:** [table1] (T-8, T-11).
  - **1, refused in Fm1** (T-37).
- **Groundings widened by Fm1's "maybe"s,** which the fold doesn't narrow (`named` and `class` keep the match's verdicts): T-4, T-5, T-24, T-31, T-40, and T-21's candle. See [Fm1's notes](Fm1.notes.md#the-corpus-run-2026-12-09).

**Suitability's wrong verdicts (6):**
- **"Pick up the table" (T-12 and T-20):** "no, … not usually picked up". The corpus accepts "yes" only. Fs1's tiers make "no" "impractical, whether possible or not", and Micro reads a heavy table as impractical. Whether the corpus row or the tier is the one to move is the user's.
- **The teapot as a destination, "no":** T-34 ("not designed to hold saucers") and T-39 ("usually for tea"). On T-39 the reason is the teapot's usual drink, not whether it can take coffee; the corpus accepts "yes" or "maybe".
- **T-10, the teapot as a source "maybe"** (accepts "yes"). **T-25, the cup as a source "no"** (accepts "yes" or "maybe").

**Watch items:**
- **Runaway continuations:** 20 of 74 calls write new `<lesson>`/`<example>` blocks after their lines. The T-12 and T-20 replies go on to judge a made-up vase, bookshelf, barrel and chair.
- **Ranking:** T-39's cup is "maybe, … less usual than a mug", a reason that compares things.
- **The vessel brace's stray line** (the targeted run's leak) didn't refuse any corpus row. T-25 here listed the cup first.
