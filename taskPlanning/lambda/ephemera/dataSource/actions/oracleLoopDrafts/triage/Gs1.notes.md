# Grounding draft Gs1: one brace, judged on the sentence

Slice 4 of the [parse and grounding plan](../../AGENT.triageParseGrounding.planning.md): the first prompt for `triageGroundingOnParse`, the piece Slice 3 built (one call per brace, TP-9). It starts from G60's `Considered:` instructions, lessons and examples.

**Status (2026-12-08):** drafted, with this rubric and the reference bracketings, for the user's review. Reworked the same day for unary-only grounding (TP-11, [below](#unary-only-grounding-tp-11-2026-12-08)), with the corpus revisions it implies proposed for the user. Not run.

## Unary-only grounding (TP-11, 2026-12-08)

**The rule (the user):** grounding judges each thing against its own brace's phrase, as a thing of its kind: **unary constraints only.** Relations between braces (the tea is in the vessel, the tea is not in the cup, the vessel is not the cup) are a joint solve, booked on the oracleLoop plan as ["a command is a constraint problem"](../../AGENT.oracleLoop.planning.md). That booking is the justification for grounding being fanatically averse to them: a one-brace call that checks a relation has to guess what the other braces are. A brace's relation to the player ("the cloth I'm holding") is unary, since the player is no other brace.

**What changed in Gs1 for it** (my wording, each for your check):
- **The Role:** "each thing is judged by what it is, as a thing of its kind", before the "leave that open" clause.
- **`Suits:` judges a thing of its kind:** "whether a thing of its kind is a sensible one for its part in this act". "As the scene has it" is gone (the first draft's flag).
- **The vessel's definition (your Pa7 wording, changed; flagged):** "a thing of a kind that holds things such as the target", for "a thing that holds the target". The bucket example became "a bucket for drawing water up from a well". Pa7 itself is unchanged: parse reads the sentence, not the scene.
- **The kind sentence:** "wherever it is and whatever it holds or is held by", for "whatever holds it", so a vessel isn't judged by its contents.
- **The ashes reply** (since dropped, below): the bin was re-judged "yes, one would dump ashes from an ash bin", where it was "no, the ashes are not in it". Its lesson adds "whatever it holds now". It is the one example where the scene shows the relation and the reply ignores it.
- **The grain reply** is kept, re-judged: both grains and the chaff `Suits:` "yes" ("grain is a thing one shovels"), where the barrel's grain was "no, it is already in the barrel". The lesson says `Suits:` "judges it as a thing of its kind".
- **The jar:** `Suits:` "a jar is a thing one carries" (it said "a jar of honey").
- **Drill words:** "tip" and "empty" are corpus words (T-16, T-39), so "tipped" became "turned over", and the basin is "wide". "Oak", "tin" and "wooden" are also scene words, so the barrel is "staved", the bin "iron", the shovel "broad". The first draft's check had missed "empty" and the three scene words. Rechecked: no content word of the drills is in the corpus words.

**The flat scene, built (2026-12-08, the user's go; to deploy):** the piece's default arm is the things alone: `Scene:` and its heading, then `The things:`, each thing's name, gloss and "In everything the scene doesn't say, …", a held thing "is held by you", then `End of scene.`; no Fiction, no place or contents, no carry sentence. `{ "scene": "explicit" }` gives the render Gs1 was first drafted against, the control. One unary state is lost with it: "empty" (T-39), read off what is in what; I left it out, so T-39's destination is read as the cost. **The examples on the flat scene (the user, 2026-12-08):** the ashes reply dropped, and the grain and chest scenes rewritten as `The things:` lists, a held thing "is held by you", as the real render has them. Why the ashes went: its use rule is the flint snippet's; its "whatever it holds now" taught the model to set aside containment the scene no longer shows; and the one thing it alone showed, a `vessel` brace in a whole reply, is left to the part's definition. If arm A's pour sources come back narrow (T-10, T-25, T-29, T-39 expect every reasonable pourer joined), or the vessel `Suits:` lines read oddly, a vessel snippet on the flat scene comes next, its act not "pour" (a corpus word). The example lists give each thing's name and gloss only, without the render's "In everything the scene doesn't say" sentence or its heading and `End of scene.` (mine, to keep the drill short; flagged). Gs1 is now 5,905 characters. Drill words rechecked: none in the corpus.

### The corpus revisions it implies (proposed; the rows are yours)

Each row's grounding where it solved a relation, beside its unary answer. A source or destination brace takes every thing of a kind one would ordinarily pour from or into; a "maybe" beside a "yes" joins (GR-6's count), so a borderline container joins either way. The scenes: the parlour's table holds a saucer and a teapot, with a cup on the saucer, tea in each; the sideboard holds a candle, a saucer with a cup of tea, a mug of coffee, a tray with an empty teapot and jug, a box of cutlery and a lamp.

| Row | Command | Today | Proposed (unary) | Relation it solved |
| --- | --- | --- | --- | --- |
| T-10 | pour tea into the cup | `pour [tea2] from [teapot1] into [cup1]`, or `[tea1 \| tea2]` | `pour [tea1 \| tea2] from [cup1 \| teapot1] into [cup1]` | the source is where the tea is |
| T-11 | pour tea from the teapot | the same two | `pour [tea1 \| tea2] from [teapot1] into [cup1 \| teapot1]` (or with the saucer joined: below) | the tea is in the teapot (`[tea2]` alone); the destination isn't the source (the teapot left out, corrected 2026-12-08) |
| T-25 | pour tea | the same two | `pour [tea1 \| tea2] from [cup1 \| teapot1] into [cup1 \| teapot1]` | the source is where the tea is, and isn't the destination |
| T-31 | pour tea from the teapot into the cup | the same two | `pour [tea1 \| tea2] from [teapot1] into [cup1]` | the tea is in the teapot (`[tea2]` alone) |
| T-29 | pour the coffee into the cup | `pour [coffee1] from [mug1] into [cup1]` | `pour [coffee1] from [cup1 \| jug1 \| mug1 \| teapot1] into [cup1]` | the source is where the coffee is. **Its route goes from Consequences to Defer** |
| T-39 | pour the coffee into something empty | `pour [coffee1] from [mug1] into [jug1 \| teapot1]` | `pour [coffee1] from [cup1 \| jug1 \| mug1 \| teapot1] into [jug1 \| teapot1]` | the source is where the coffee is. Its route is Defer already |

**Unchanged:** T-38 (`sip [coffee1 | tea1] from [cup1 | mug1]`, already joined; a jug or teapot isn't sipped from), and every row with no relation between its braces. T-26, T-28 and T-35 were checked: the saucer under the cup, the coffee where it is stirred, and the cup left standing are each judged on their own brace's phrase.

**Applied (the user, 2026-12-08: "Drop the tea2-alone groundings and apply the corpus revisions"):** every row above as proposed, with T-11's and T-25's destinations as corrected in call 4; T-29's branch is now the guard's "Defer" (`guardsDefer`) and its route "Defer", since its source is ambiguous. Tests updated where they pinned the old rows; calibration suite green (1,745), `tsc` clean.

**Restated on the revised rows** (2026-12-08, `combine-triage` with B17d and R6, from saved batches, no calls):

| Run | Grounding right, before → now | Route right (of 40), before → now | What moved |
| --- | --- | --- | --- |
| G60 | 30 → 29 | 32 → 33 | T-29: its `from [mug1]` now wrong on grounding, and its "Defer" now the right route |
| G60c2 | 30 → 29 | 32 → 32 | T-10: `[tea2]` alone, now wrong |
| G60c3 | 30 → 29 | 31 → 31 | T-10: the same |
| G41 (high-water) | now 33 | now 34 | T-31 right |
| G61b (high-water) | now 31 | now 33 | T-31 right |

So G60 is **29, 29, 29**, and the high-water mark stays **33** (G41 alone; G61b falls to 31). No G60 run grounds T-11, T-25 or T-39 right under either set of rows.

**The calls, as they were put:**
1. **The `[tea2]`-alone groundings** on T-10, T-11, T-25 and T-31 are relational (the tea in the teapot). I'd drop them, leaving the joined teas only. Keeping them accepts a grounding that did what grounding is now told not to.
2. **The cup as a source** (T-10, T-25, T-29, T-39): one can pour from a cup, so by kind it joins. The other reading is that a cup is ordinarily poured into, not from, which keeps it out ("maybe" at most, which still joins beside a "yes"). By GR-6's count it joins either way, so I've listed it.
3. **The teapot and jug as coffee sources** (T-29, T-39): a jug yes; a teapot is a pourer of its kind, so yes by kind. That is your stated principle ("anything in the scene that is a reasonable vessel to pour … from"), and it is what moves T-29's route.
4. **The destinations.** Only the added ones change: T-10's and T-31's "the cup" is named, so [cup1] alone. T-11's and T-25's "something for receiving the tea" takes every thing one would ordinarily pour tea into: [cup1], and [teapot1], since tea is poured into a teapot as well as out of it. My first list left the teapot out of T-11 because it is the source, which is a relation (the user caught it, 2026-12-08). The saucer: tea has been poured into a saucer to cool, but not ordinarily, so "maybe" at most, and by GR-6's count a "maybe" beside a "yes" joins. So I'd accept the destination with and without the saucer, `[cup1 | teapot1]` and `[cup1 | saucer1 | teapot1]`, so neither reading counts wrong.
5. **G60 restated** on whatever you approve, from its saved replies, with no calls, as when T-31 came to accept both teas. GB's bar (31; the high-water mark 33) moves with it. **Done** (above).
6. **The gate's route comparison:** a unary grounding with no solve defers where G60's narrowed. I'd count a route lost only to an unsolved relation apart, as the solve's future gain, not the split's miss (the plan's gate, for you).

## The change

**[Gs1](Gs1.ask.txt)** (7,105 characters since the rework; first drafted at 6,910; G60 10,012, of which `Considered:`'s share is about 4,400). The prompt sees the scene, then `The command in full:` with one brace kept. From G60:

1. **The Role is the user's (2026-12-08):** "to match a phrase in the command against things in the scene that it could be a reference to", given "a description of the scene as it is" and the command in full, "with the phrase to match wrapped in braces and labelled". G60's "as a game master would" goes, since working out what a command leaves unstated is parse's job. G60's "You settle only what the words themselves settle" stays, as "the phrase itself settles". The two judgments of each thing (whether it is what the phrase describes, then whether it suits its part in the act) are in the Task.
   - **"Phrase" throughout** (the user, 2026-12-08): the brace's contents are "the phrase" everywhere, where the first draft said "the words in braces". The label is the tag and part ("The label gives a tag, then, in parentheses, the part the thing plays in the act").
2. **The bracketing instructions are gone** (`Mentions:`, `In full:`, its cases and the take line), along with any choosing of tags. In their place, one paragraph says what a brace holds:
   - **Tags:** `named` picks out a particular thing; `class` gives a kind, a quality or a use (TP-4: `added` is shown as `class`, so `class` now covers G60's added entries too).
   - **Parts:** Pa7's four definitions, word for word.
3. **The description verdict is reworded for the sentence (TP-6):** "on what the phrase describes, read in its sentence, never on whether the act would work with the thing" (TP-6's clause with "phrase" for "the words"; the meaning unchanged). G60's "by the words in quotes alone" is replaced.
   - Two sentences are added, mine, both aimed at G60's grounding misses:
     - "A phrase for a kind describes each thing of that kind, wherever it is and whatever holds it." This targets T-25, T-31 and T-38, where "tea in a cup, not tea in general" is judged "maybe".
     - "In everything the scene leaves unsaid, each is as an ordinary thing of its kind is." This targets T-40, where "the knife is maybe sharp".
4. **The `Suits:` line, taught (TP-5):**
   - It goes indented under each thing, with "yes", "maybe" or "no" and a reason.
   - It asks whether "a thing of its kind is a sensible one for its part in this act" (since TP-11; it said "the thing … as the scene has it").
   - Every thing judged gets one, "no"s included.
5. **G60's per-tag snippets are kept and each gains a sentence:**
   - **named:** the jar.
   - **class with a quality:** "something flat".
   - **class with a use:** the flint. This is G60's `added` rule, "where one would ordinarily use the thing that way", now under `class`.
   - **nothing else here:** the crowbar.
   - Each now shows a sentence with its one brace and a `Suits:` line under every thing.
   - **The `Suits:` lines are chosen to differ from the description verdict:**
     - the basin is "no" as the jar but "yes" as a thing one carries;
     - the poker is "no" as a crowbar but "yes" for forcing a crate.
   - So the two lines are shown to be two questions (GR-6's best chance).
6. **There are two whole replies** (three until 2026-12-08, when the ashes reply was dropped; above):
   - **The grain, new:** it replaces G60's window and cane. A phrase for a kind gives both grains "yes", and since TP-11 their `Suits:` lines are both "yes" too, judged by kind: the grain already in the barrel is no worse a thing to shovel. This is TP-5's T-31 example (as amended), rebuilt in other words. The chaff carries the "maybe" lesson that the cane carried.
   - **The chest:** "nothing else here", G60's.
7. **The reply** runs from the first `- ` line to the last. There is no heading and no `Considered:` label (TP-9).

**Flagged:**
- **All the wording is mine,** except where it is settled or copied:
  - the Role, and "phrase" throughout (the user's);
  - TP-6's verdict clause (settled with the user; "phrase" for "the words");
  - Pa7's parts (the user's definitions);
  - G60's kept lines.
- **`Suits:`'s criterion** was "a sensible one for its part in this act, as the scene has it", which let position count. **Settled by TP-11 (the user, 2026-12-08):** kind alone; the grain and TP-5's example changed with it.
- **A use brace's two lines overlap.** "something for receiving the tea" is a use, so its description verdict ("would one ordinarily use it that way") and its `Suits:` line ask nearly the same thing. I kept G60's added rule under `class` instead of inventing a third standard. With the ashes reply dropped, the snippets (the basin, the poker) carry the difference between the two lines.
- **Two sentences beyond TP-6:** "a phrase for a kind describes each thing of that kind, wherever it is and whatever holds it", and "each is as an ordinary thing of its kind is". Each targets a G60 miss (above), so a gain on T-25, T-31, T-38 or T-40 can't be split between them and the split itself.
- **The parts' paragraph stays, though grounding never picks a part.** `Suits:` needs to know what a part is. Without the definitions, "vessel" is a word Micro has never been taught.
- **The examples' scenes are `The things:` lists** since 2026-12-08 (they were `Fiction:` blocks, as G60's): name and gloss only; the real render also has the heading, the "In everything the scene doesn't say" sentence and "End of scene.".
- **Drill words were checked against every corpus command and every triage cell's render** (a dump of all 42 renders, 2026-12-08), and none is in the corpus. The checked words are: jar, basin, hat, honey, carry, door, slate, ball, mud, boot, scrape, flint, steel, rug, stone, fire, poker, crowbar, crate, force, scullery, scuttle, bin, stool, ashes, dump, granary, sack, barrel, shovel, grain, chaff, attic, chest, spade, unlock.
  - "Tip", "long", "ordinary" and "handle" are corpus words and are kept out of the drills. "Ordinary" appears only in the instructions, as the renders use it.
  - Pa7's part definitions keep "poured" (the user's wording).

**The risks:**
- **`Suits:` leaks into the description verdict:**
  - T-11's cup is "no" as a destination because the tea is in the teapot;
  - T-5 and T-8's cup is "no" because it is too small;
  - T-24 is narrowed by the act.
  - This is GR-6's measure (G6 below), and TP-6's fallback is the old rule word for word.
- **The description verdict leaks into `Suits:`:** every `Suits:` line copies its description verdict, and the line carries nothing.
- **"Wherever it is and whatever holds it" over-reaches:** T-28's coffee is judged against the teapot, or the drinks pull in containers.
- **A lone brace reads oddly** where its sentence has added words ("pour tea into the cup from {class(vessel): something for pouring the tea}"), but G60 judged the same words in the same sentence.
- **The grain is copied** ("a thing one shovels").
- **The scene still shows containment** until the flat render: the instructions set it aside, but the model sees it. Position-based verdicts (T-25's cup, the teas by where they are) are the first thing to read.

## How it is run

**Two arms, each against Slice 3's piece, `triageGroundingOnParse`, with only `instructions` swapped. Each comes in two stages, as the Pa drafts were run:**
- **Stage 1:** each arm once, repeat 1.
  - **Arm B, Pa7's stage 1 replies** (fixed; the user, 2026-12-07): `npm run replay-upstream` over `triage-Pa7-1` and `-2`. That gives 42 rows and 81 calls, four payloads under the cap of 24.
  - **Arm A, the reference bracketings** (below, once you approve them): 42 rows and 80 calls, four payloads.
  - So stage 1 is about 161 calls in eight batches, 30 s apart, in the background from `/private/tmp/claude-501/s/442846766523/scratchpad/Gs1/`.
- **Stage 2, on your go:** two more repeats of each arm, each parse reply held fixed (`--repeat 3`). That makes three runs, as G60 had.
- **The scene:** both arms on the default, the things alone. A third arm, arm A on `scene: 'explicit'` (80 calls, four payloads), measures what removing the containment did, on bracketings held fixed (mine).
- **Arm A's payload needs one small code change first** (mine, for your check): `replay-upstream` gains a source of `{ <cell>: <reply> }` read from a file, beside `--from`. It still copies and never reads. The reference bracketings would live as a JSON file beside the saved batches (`oraclePieces/triage/batches/`), which the tests can read.
- **Each arm's batch is joined with B17d and R6** (`npm run combine-triage … --grounding <Gs1 results>… --reach <R6>…`), as G60's were.
- **Each arm-B miss is marked as parse's or grounding's beside it,** by hand. The totals stay the whole's.

## Rubric (written before the run)

G60's figures are from its three base runs under today's rows ([split.notes.md](split.notes.md); G60.notes.md's Results). "Right" is the grade's grounding against the row's accepted groundings.

| # | Measure | Rows | Holds if | G60 (three runs) |
| --- | --- | --- | --- | --- |
| GB | **Grounding right, arm B** (the pipeline, joined) | every row | **30 or more** (restated 2026-12-08 from 31; 33, the high-water mark, G41) | 29, 29, 29 (restated; 30, 30, 30 on the old rows) |
| RB | Route, arm B; wrong "Yes" | every row | at or above G60's; none | 32/32, 32/32, 31/31; none (on the old rows; on the revised rows 33, 32, 31 of 40, none) |
| GA | **Grounding right, arm A** (grounding alone) | every row | read: the ceiling for parse's fixes. Arm A minus arm B is parse's cost | — |
| GT | **A phrase for a kind:** each tea or drink "yes" (both teas; [coffee1] and [tea1]) | T-10, T-11, T-25, T-31, T-38 | **every one, arm A** | T-25 0 of 3, T-31 lost 2 of 3, T-38 0 of 3 |
| GD | **The added destination [cup1] and [teapot1] "yes"**, not "maybe" (the teapot since TP-11) | T-11, T-25 | **2 of 2, arm A** | 0 of 6 |
| GQ | **A quality met by an ordinary thing:** [knife1] "yes" for "something sharp" | T-40 | **yes, arm A** | 0 of 3 ("maybe sharp") |
| GS | **A thing in a holder judged:** [spoon1] judged for the stirring tool | T-28 | **judged, arm A** | 0 of 3 (no candidate listed) |
| GE | "something empty": [jug1] and [teapot1] "yes", [cup1] and [mug1] "no" | T-39 | read | stale ("empty" judged by a near-miss) |
| G6 | **GR-6, suitability leaking:** a description verdict that narrows or strikes because of the act | T-24, T-11, T-5, T-8 | **0**, by hand | — |
| S | **`Suits:` present:** `suitsMissing` | every row | **0** | — |
| S2 | **`Suits:` carries something:** a thing whose `Suits:` differs from its description verdict | every row | read (T-31's teas, the sources' containers) | — |
| T31 | T-31's teas: both `Suits:` yes (TP-5's example, as amended by TP-11) | T-31 | read | — |
| U | **Relational verdicts (TP-11):** a description or `Suits:` verdict justified by where a thing is or what it holds relative to another brace ("the tea is in the cup", "it is the destination") | every row | **0**, by hand | — |
| X | Rows refused; each brace's problem named | every row | 1 or fewer per arm | T-38 2, T-29 2, T-39 1 |
| 14c | **The drill copied** (grain, sack, barrel, chaff, chest, spade, …) | every reply | 0 | 0 |
| TP-8 | T-22, T-41: the handle in each role, read by hand | T-22, T-41 | read | — |

**What it decides** (each ends in taking stock with you):
- **GB holds:** the split beats G60 on the pipeline. Slice 5 writes up the gate.
- **GA holds, GB falls:** grounding is good enough, and parse's misses cost it. Pa8 (booked) comes next, and grounding is tuned only on the rows parse gets right.
- **GT, GD, GQ or GS fall in arm A:** one of the G60 verdict misses survives the shorter prompt. Read that row's verdicts before changing anything.
- **G6 falls:** the next arm is TP-6's fallback, "by the words in quotes alone" word for word, with `Suits:` kept.
- **S2 shows nothing:** `Suits:` copies the description. It is recorded and read only, so this is no fault of the grade, but it tells us the line isn't yet doing its job.

**My predictions:**
- **GA:** 36 or so.
- **GB:** 33 (parse's misses on T-29, T-38 and T-39's sources, and T-33).
- **GT:** every one.
- **GD:** 2 of 2.
- **GQ:** yes.
- **GS:** judged.
- **G6:** 1 (T-11's cup "no" because the tea isn't in it).
- **S:** 0.

## The reference bracketings (TP-3), for your approval

**TP-3's rules:**
- One per row: right, not complete.
- Written as parse replies, in Pa7's vocabulary:
  - `added` and `class` kept apart;
  - `vessel` for a handled source;
  - "something for …" on an added thing.
- Rows sharing a command share a bracketing.

Each is sent as a minimal reply, `Mentions: …` then `In full: …`. "Mentions" is "In full" without its added braces, so only the `In full:` sentence is listed, with the added braces in bold.

**Where it comes from:**
- **G60:** its bracketing, when right under your rules, rewritten in Pa7's vocabulary.
- **Pa7:** its reply as it stands.
- **mine:** written by me where neither was right.

| Rows | `In full:` | From | Braces |
| --- | --- | --- | --- |
| T-1, T-17, T-24 | pick up {named(target): the cup}. | G60 | 1 |
| T-2, T-12, T-20 | pick up {named(target): the table}. | G60 | 1 |
| T-9 | pick up {named(target): the teapot}. | G60 | 1 |
| T-18 | pick up {named(target): the candle}. | Pa7 (G60 added a place) | 1 |
| T-23 | pick up {named(target): the china cup}. | G60 | 1 |
| T-36 | pick up {named(target): the light}. | G60 | 1 |
| T-37 | pick up {class(target): a piece of cutlery}. | mine (G60 and Pa7: `named`) | 1 |
| T-16 | tip {named(target): the table}. | G60 | 1 |
| T-3 | slide {named(target): the saucer} a little way across {named(place): the table}. | G60 | 2 |
| T-32 | slide {named(target): the saucer} off {named(place): the table}. | G60 | 2 |
| T-4 | put {named(target): the cup} on {named(place): the table}. | G60 | 2 |
| T-5, T-6, T-8 | put {named(target): the table} in {named(place): the cup}. | G60 (T-6's run) | 2 |
| T-7 | hammer {named(target): the table} into {named(place): the cup}. | mine (G60: the cup a `tool`) | 2 |
| T-19 | put {named(target): the hammer} on {named(place): the table}. | mine (G60 and Pa7: the hammer a `tool`) | 2 |
| T-13 | pry {named(target): the teapot} off {named(place): the table} with {class(tool): a screwdriver}. | G60 | 3 |
| T-14 | wipe {named(target): the table} with {class(tool): a cloth}. | G60 | 2 |
| T-15 | wipe {named(target): the table} with {named(tool): the cloth I'm holding}. | mine (below) | 2 |
| T-21 | light {named(target): the candle} with **{added(tool): something for lighting the candle}**. | Pa7 | 2 |
| T-22, T-41 | trim {named(target): the wick of the candle} with {class(tool): something sharp}. | G60's T-22 (below) | 2 |
| T-26 | smash {named(target): the saucer} with **{added(tool): something for smashing the saucer}**. | Pa7 | 2 |
| T-30 | smash {named(target): the saucer} with {named(tool): the hammer}. | G60 | 2 |
| T-27, T-42 | cut {named(target): the rope} with **{added(tool): something for cutting the rope}**. | Pa7 | 2 |
| T-28 | stir {named(target): the coffee} with **{added(tool): something for stirring the coffee}**. | Pa7 | 2 |
| T-40 | cut {named(target): the candle} with {class(tool): something sharp}. | G60 | 2 |
| T-33 | toss {named(target): the spoon} into {named(place): the mug}. | mine (G60 and Pa7 added a source) | 2 |
| T-34 | balance {named(target): the saucer} on {named(place): the teapot's lid}. | G60 | 2 |
| T-35 | whip {named(target): the saucer} out from under {named(place): the cup}, leaving {named(target): the cup} standing. | mine (below) | 3 |
| T-10 | pour {named(target): tea} into {named(place): the cup} from **{added(vessel): something for pouring the tea}**. | mine (Pa7: "for holding the tea") | 3 |
| T-11 | pour {named(target): tea} from {named(vessel): the teapot} into **{added(place): something for receiving the tea}**. | Pa7 | 3 |
| T-25 | pour {named(target): tea} from **{added(vessel): something for pouring the tea}** into **{added(place): something for receiving the tea}**. | mine (Pa7: "for holding the tea") | 3 |
| T-29 | pour {named(target): the coffee} into {named(place): the cup} from **{added(vessel): something for pouring the coffee}**. | mine (Pa7 has no source) | 3 |
| T-31 | pour {named(target): tea} from {named(vessel): the teapot} into {named(place): the cup}. | Pa7 | 3 |
| T-38 | sip {named(target): the drink} from **{added(vessel): something for sipping the drink}**. | mine (Pa7 has no source) | 2 |
| T-39 | pour {named(target): the coffee} from **{added(vessel): something for pouring the coffee}** into {class(place): something empty}. | mine (Pa7 split "something empty") | 3 |

That is 80 braces: 12 rows of 1, 22 of 2 and 8 of 3.

**For your call:**
- **T-15:** "the cloth I'm holding", the whole phrase in the brace, so the description verdict reads the hands. The other choice is "{named(tool): the cloth} I'm holding", G60's brace with the rest left outside. The row expects the cloth improvised either way, since the hands are empty.
- **T-22 and T-41:** one brace, "the wick of the candle", which grounds to [candle1] or to an improvised wick. Your T-22 note accepts both. The other choice is two braces, "the wick" and "of the candle", where the candle's part is none of the four.
- **T-35:** the second "the cup" is braced as `named(target)`, the thing left standing. Unbraced is the other choice. Both ground to `cup1, saucer1`.
- **T-37:** `class`, since "a piece of cutlery" gives a kind.
- **T-7:** no tool added. The row accepts both, and a hammer is held; adding one would test the tool, not the place.
- **T-21 and T-26:** the tool added. Each row accepts it, and it gives grounding something to judge. Without it, each is a one-brace take.
- **The order of the added braces:** G60 put them where the act needs them (the source before the destination), and Pa4 put them after the player's line. The table follows the player's line where the player gave a place (T-10, T-29), and the act's order where nothing was given (T-25, T-38, T-39).

## Stage 1 results, arm B (2026-12-08)

**Run:** arm B only, `triageGroundingOnParse` on the flat scene (deployed by the user), Gs1's instructions (`cdcb9563`, 5,905 characters), Pa7's stage 1 replies as parse's (`replay-upstream`); four batches, 42 rows, 81 calls, saved as `triage-Gs1B-1` to `-4` in `oraclePieces/triage/batches/`. One row refused (T-13: a reply named `[screwdriver1]`, a handle not in the scene). Arm A not run: it waits on the reference bracketings' approval, and on this.

**Joined with B17d and R6:** grounding right **19 of 42** (G60, restated: 29, 29, 29); route right 31 of 40 (G60 33, 32, 31); **a wrong "Yes": T-24** (route). GB fails, RB fails.

**The misses, by mechanism** (read by hand; a row can show more than one; mine):
1. **The wrong phrase judged** (about 14 rows: T-5, T-6, T-7, T-8, T-10, T-14, T-15, T-19, T-25, T-28, T-30, T-38, T-39, T-40). A call judges the things against another phrase of the sentence, most often the tool or use phrase, not the braced one. T-28's call for `{named(target): the coffee}` lists every thing as "something for stirring the coffee" or not; T-40's for the candle judges sharpness; T-10's for the tea gives [teapot1] "yes, it is something for holding the tea", so the teapot joins the tea; T-14's for the cloth gives [table1] "yes, it is the table". This is the largest mechanism, and it is grounding's own: the braced phrase in a sentence of plain words isn't holding Micro's attention. The examples may feed it: four of the six judge a tool, and the sentence's other phrases ("something for …") read like the phrase to match.
2. **A named phrase read as needing to be exact or unique** (T-10, T-11, T-24, T-31, T-33, T-36, T-37): the teas "maybe, it is not specified as the tea to be poured" (GT fails); T-24's [cup2] "no, it is not the cup" (the wrong "Yes"); T-33's spoon "maybe, it is not named 'the spoon'"; T-36's lamp "no, not what is usually referred to as 'the light'". The tag's gloss ("'named' where the phrase picks out a particular thing") may be read as "picks out one".
3. **A relation guessed, with no containment shown** (T-31): [tea2] "yes, it is the tea in the teapot to pour into the cup", [tea1] "no". The flat scene doesn't say where either tea is; Micro supplies it from the sentence. So removing the cue didn't remove the drift on this row (U: 1).
4. **The act in the description verdict** (T-5, T-6, T-8, the place call): [cup1] "no, the cup is not a place to put a table" (G6 fails, TP-6's measure).
5. **Parse's** (counted parse's, attribution only): T-33's added vessel; T-35's "under the cup" braced as the place and the second cup as a place; T-29 and T-39 with no source (Pa7's open misses).

**What it decides (mine, for the user):** arm A on Gs1 as it stands would measure mechanisms 1 and 2 again, so it waits. Mechanism 1 is the one to work first: it is structural to the one-brace form (TP-9), not a wording of the verdict. Leads, unrun: the phrase given again on its own labelled line after the sentence, so each `- ` line is judged against a phrase stated alone; examples balanced across the parts, a target braced beside a tool phrase left plain. Mechanism 2 next: the `named` gloss reworded so it doesn't read as "one". Mechanism 4 is TP-6's fallback if it persists.
