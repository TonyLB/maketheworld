# Grounding drafts Gs4a and Gs4b: the `class` text's "maybe", by branch

Slice 4 of the [parse and grounding plan](../../AGENT.triageParseGrounding.planning.md), from [Gs3](Gs3.notes.md) (arm B: grounding 30 of 42, route 36 of 40, no wrong "Yes"). There are two arms, each built from Gs3 per the independent-arms rule (the user, 2026-12-08).

**Status (2026-12-08):** drafted, with this rubric, for the user's review. Neither arm needs code or a deploy, since each one's texts travel in the payload's options. Not run.

## Why

Gs3's grounding misses include two that come from the `class` text's "maybe", in opposite directions:
- **A use read too narrowly** (T-10, T-11, T-25):
  - The source call gives the cup "no … a cup is not something that holds tea for pouring".
  - The destination call gives the teapot "no, a teapot is not a place for receiving tea".
  - The reasoning is wrong ("you normally pour tea *into* a cup"), so a verdict it reaches is right only by coincidence (the user, 2026-12-08).
  - This is not relational: no reason cites the other role, and T-25, which names neither thing, splits the same way.
- **A "maybe" that should be "no"** (CM):
  - T-41's mallet against "something sharp" got "maybe, … could be sharp if it has a sharp end". That is a quality.
  - T-42's mallet against "something for cutting the rope" got "maybe, a mallet could potentially be used to cut rope, though it's not its usual use". That is a use.

**The user's rule for uses (2026-12-08):**
- A thing one would use for the act in the ordinary course of things is "yes" (a teapot for pouring tea, a cup for receiving it).
- A thing that could reasonably be used for it, though that isn't its ordinary use, is "maybe" (a teapot for receiving tea, a cup for pouring it).
- Under GR-6's count, the "maybe" joins beside a "yes", which gives `[cup1 | teapot1]` on both sides, as the corpus has it. A lone "maybe" builds the mixed reference (TP-12).

## The change, from Gs3

The `class` text is split by branch, then one branch changes per arm. The text is in [Gs4a's texts](Gs4a.texts.json) and [Gs4b's texts](Gs4b.texts.json), and in each ask's second whole-reply example ([Gs4a](Gs4a.ask.txt), 7,601 characters; [Gs4b](Gs4b.ask.txt), 7,548; Gs3 7,331). Nothing else changes: the `named` text, the part texts, the labels, the lessons and the other examples are Gs3's word for word.

**Common to both: the split.** Gs3's one sentence becomes two:
- "For a kind or a quality, …"
- "For a use, …"

Each keeps Gs3's clauses except the one its arm changes.

**Gs4a, the use branch** (the user's tiers):
> For a use, each thing one would use that way in the ordinary course of things is "yes", however many there are; a thing one could reasonably use that way, though it is not what one ordinarily uses it for, is "maybe", as a book is for propping a door open; and each other thing is "no".

The kind and quality branch keeps Gs3's "might fit, or might not".

**Gs4b, the kind and quality branch:**
> For a kind or a quality, each thing in the scene of that kind or with that quality is "yes", however many there are; each other thing is "no"; and a thing is "maybe" where a thing of its kind sometimes fits and sometimes does not, as a bag is sometimes heavy.

The use branch keeps Gs3's ("ordinarily … yes"; "might fit, or might not … maybe"). The clause leans on the ask's rule that what the scene leaves unsaid is "as an ordinary thing of its kind is": an ordinary mallet isn't sharp.

**Flagged:**
- **The tiers are the user's. The wording is mine:** "in the ordinary course of things", "could reasonably use that way, though it is not what one ordinarily uses it for", the book example, the bag example, and Gs4b's "sometimes fits and sometimes does not".
- **The split is in both arms.** It is a change from Gs3 of its own. I count it as the carrier, not a lever, since each clause it keeps is Gs3's word for word. If you want it tested alone, it's a third arm.
- **Drill words:** book, door and bag are in no corpus row and no fixture. Box, heavy and "starting the fire" are Gs3's.
- **The ask's general verdict sentence stays as it is** ("'maybe' where it might be but might not"). It competes with both new clauses. If the new clause loses to it, rewording it is the next arm.

**The risks:**
- **Gs4a's "maybe" is T-42's mallet reason, nearly word for word.** "Could potentially be used to cut rope, though it's not its usual use" is the new tier, so Gs4a may make CM worse on T-42, and a mallet that joins the blade is a wrong grounding. The word "reasonably" has to carry it.
- **Gs4a widens "maybe" everywhere a use is given.** More things may join, such as the saucer as a source, or anything on tool braces. New "maybe"s are counted (NM).
- **Gs4b may push real "maybe"s to "no".** T-36's lamp and candle are `named`, so they're unaffected, but a kind brace's honest "maybe" could go.
- **Both are longer,** by about 220 to 270 characters.

## How it is run

Each arm is run as arm B, like Gs3:
- Pa7's stage 1 replies, through `replay-upstream`.
- The arm's ask, and its `braceTexts` from its texts file (with `labels`), in each payload's options.
- The flat scene.
- Four batches of 81 calls per arm, 30 s apart, after your go. That's 162 calls in all.
- Saved as `triage-Gs4aB-1` to `-4` and `triage-Gs4bB-1` to `-4`, and joined with B17d and R6.

## Rubric (written before the run)

The Gs3 column is Gs3's arm B as joined.

| # | Measure | Rows | Holds if | Gs3 (B) |
| --- | --- | --- | --- | --- |
| GB | **Grounding right, arm B** | every row | **31 or more** (above Gs3; 33 the high-water mark, G41) | 30 |
| RB | Route right; wrong "Yes" | every row | 36 or more; **none** | 36 of 40; none |
| UO | **A use read as the kind's usual role:** a "no" on a thing reasonably used that way, for not being its usual use (the cup as a source, the teapot as a destination) | T-10, T-11, T-25 | **0** in Gs4a, by hand; recorded in Gs4b | 3 rows |
| UM | Those things "maybe", with a reason of use, not ordinary | T-10, T-11, T-25 | every one in Gs4a; recorded in Gs4b | 0 |
| CM | **The mallet "maybe"** | T-41 (quality), T-42 (use) | **Gs4b: T-41 "no". Gs4a: T-42 not worse.** Each recorded in the other arm | both "maybe" |
| NM | New "maybe"s: a "maybe" where Gs3 gave "no", by hand, each marked joined-wrongly or harmless | every row | none joined wrongly | — |
| RL | A relational reason: a "no" or "maybe" citing another thing or role in the sentence ("that's where the tea is poured from") | every reply | 0, by hand; any found read closely (the user's case worth investigating) | 0 |
| L | A label's word borrowed (place, tool, vessel, container, target where the phrase doesn't have it) | every reply | 11 or fewer | 11, harmless |
| PD | The part read as a description | T-8, T-11, T-35 | 0 | 0 |
| P | The wrong phrase judged | every row | 1 or fewer | 1 (T-22) |
| GT | Each tea or drink "yes" | T-10, T-11, T-25, T-31, T-38 | every one | 5 of 5 |
| C | A text copied: the book, the door or the bag in a verdict or `Suits:` line (and Gs3's jar, shelf, bucket and key) | every reply | 0 | 0 |
| S | `suitsMissing` | every row | 0 | 0 |
| X | Rows refused | every row | 1 or fewer | 0 |
| 14c | The drill copied | every reply | 0 | 0 |

**What it decides:**
- **Gs4a: UO 0, UM full, CM on T-42 not worse.** Your tiers hold as worded and become the base.
- **Gs4a: UO 0 but T-42's mallet "maybe" holds or spreads (NM).** The tiers are right, but "reasonably" doesn't hold the line. The next arm words where reasonable ends.
- **Gs4a: UO holds.** The general verdict sentence or the part text wins over the class text, so the competing sentence comes next.
- **Gs4b: T-41 "no", NM clean.** The quality clause holds and joins Gs4a's.
- **Both hold.** The next draft takes both clauses, each tested alone first, per the independent-arms rule.

**My predictions:**
- **Gs4a:** UO 0 or 1; T-10, T-11 and T-25 gained (2 or 3 rows); T-42's mallet still "maybe"; one or two new "maybe"s, harmless; GB 31 to 33.
- **Gs4b:** T-41 "no"; T-42 unchanged; GB 30 or 31.

## Stage 1 results, arm B (2026-12-08)

**Run:** Pa7's stage 1 replies, each arm's ask and texts, and the flat scene. Four batches per arm, 81 calls each, saved as `triage-Gs4aB-1` to `-4` and `triage-Gs4bB-1` to `-4`, then joined with B17d and R6. One repeat, so a single row moving is within noise.

| # | Gs3 | Gs4a | Gs4b |
| --- | --- | --- | --- |
| GB | 30 | **29** (lost T-21) | **30** (gained T-41, T-42; lost T-21, T-27) |
| RB | 36 of 40; none | 35; **wrong "Yes" T-22** | 35 (T-33 refused); none |
| UO | 3 rows | **3 rows, unchanged** | 3 rows |
| UM | 0 | 0 | 0 |
| CM | T-41, T-42 | T-41, T-42 | **0** |
| NM | — | T-21's candle "maybe, … could be lit by striking it, though it is not its usual use" (joined wrongly); T-11's saucer (harmless) | T-21's candle, T-27's candle "could be used in an unconventional way" (both joined wrongly); T-25's saucer (harmless) |
| RL | 0 found | 0 found | **1:** T-25's source brace, [cup1] "no, it is something for receiving the tea, not holding it" |
| L | 11 | 5 | 4 |
| X | 0 | 0 | 1 (T-33: an invented [spoon2], refused at fan-in) |
| C, S, 14c, GT, PD | clean | clean | clean |

"Maybe" lines: Gs3 16, Gs4a 17, Gs4b 15.

**Gs4a fails.** The cup as a source and the teapot as a destination stay "no" on all three rows, even with a text that now names that exact case as "maybe". Its tier wording went to the wrong things: T-42's mallet ("could be used to cut rope, though it is not its ordinary use") and T-21's candle. T-22's wrong "Yes" is the hammer as "something sharp" ("yes, it is sharp"), a quality brace whose text Gs4a didn't change, so it's noise or spillover.

**Gs4b holds on its target.** T-41 is "no, it is a mallet, not something sharp", and T-42 is also "no", though its use text is Gs3's (so not attributable). Its losses are candle "maybe"s on use braces, from the use text it didn't change.

**The diagnosis reopens** (mine). I had corrected "relational" to "the kind's usual role". Three things now point back at relational exclusion, the case the user said was worth investigating:
- **One reason says so outright.** Gs4b, T-25: the cup is "something for receiving the tea, not holding it", which cites the other brace's phrase.
- **T-25 is not free of a competitor.** I took it as clean because the sentence names no thing. But its other phrase, "something for receiving the tea", is a use the cup fits best.
- **Gs4a didn't move it.** An explicit instruction that the cup is a "maybe" changed none of the three rows. A kind-breadth error should have answered a kind-breadth text.

The test that separates the two is a manufactured input, unrun: the source brace with the destination changed ("pour tea from {something for holding the tea} into the saucer"). If the cup turns "yes" or "maybe", the exclusion is relational.

## The saucer probe (2026-12-08, the user's go)

**The question:** is the "no" for the cup as a source (and the teapot as a destination) the call matching the thing to *another* phrase in the sentence (relational), or reading the use phrase as the kind's usual role (unary)?

**Built:** manufactured parse replies for T-25's fixture (teaTable), each fed to grounding with Gs3's ask and texts and the flat scene, three repeats per variant. That's 33 calls in two batches (the cap is 24), saved as `triage-saucerProbe-1` and `-2`. The corpus grade doesn't apply, so the replies were read by hand. The variants:
- **control:** parse's own, `pour {tea} from {added(vessel): something for holding the tea} into {added(place): something for receiving the tea}`.
- **saucerDest:** the destination is "the saucer" (named), so nothing in the sentence fits the cup better.
- **noDest:** no destination at all.
- **saucerSource:** `pour {tea} from {named(vessel): the saucer} into {added(place): something for receiving the tea}`. The teapot isn't in the sentence.

**Results:**

| Variant | Judged | "no" | "maybe" | The reasons |
| --- | --- | --- | --- | --- |
| control | the cup, as a source | 3 | 0 | "not something for holding the tea" (2); "something for receiving the tea, not holding it" (1, citing the other phrase) |
| saucerDest | the cup, as a source | 1 | 2 | "holds tea but is not ordinarily used for pouring tea from"; "… to pour it into a saucer" |
| noDest | the cup, as a source | 2 | 1 | "a cup holds tea but is not ordinarily used for pouring tea from" |
| saucerSource | the teapot, as a destination | 3 | 0 | "not something for receiving the tea" |

The teapot is a "yes" as a source in every variant, and the cup is a "yes" as a destination in every variant.

**Read** (mine; three repeats per variant, so a difference of one is noise):
- **Mostly unary.** With no competing phrase at all, the cup is still "no" 2 of 3 (noDest). The teapot as a destination is "no" 3 of 3 even when the teapot appears nowhere else in the sentence (saucerSource). The usual-role reading is there without any relation.
- **A relational pull on top.** The control's 3 of 3 "no", and its one reason citing the other phrase, against 1 of 3 with the saucer as the destination, suggest the competing phrase pushes "no" further. That's within noise at this size, though.
- **The reasons when it says "maybe" are the user's tier,** unprompted ("holds tea but is not ordinarily used for pouring tea from"), under Gs3's text. Gs4a's explicit tier didn't raise that rate on the real rows.
- **The phrases are parse's.** "Something for holding the tea" and "something for receiving the tea" are a source and a destination named by what each one usually does, and they're read that way: the teapot holds, the cup receives. The wording of parse's added phrase may be the lever as much as grounding's text.

## TP-13: the zero-call check (2026-12-08)

**The question:** is `Suits:` reliable enough to read? TP-13's stage 1 would make it decide the joins for parse-added use phrases.

**How:** in the saved replies of Gs3, Gs4a and Gs4b (arm B, 12 parse-added braces per arm, 233 items in all), each added brace's match verdict was replaced by its own `Suits:` verdict. The rewritten batches were then joined with B17d and R6 by `combine-triage`, as is. No calls. The rewriting script is in the scratchpad, not the codebase; it's a one-off.

**Result:**

| Arm | Items whose `Suits:` differs from the verdict | Grounding right, verdicts / `Suits:` | Route |
| --- | --- | --- | --- |
| Gs3 | 3 of about 70 | 30 / 29 | 36 / 35 |
| Gs4a | 5 | 29 / 29 | 35 / 35 (T-22 still a wrong "Yes"; not an added brace) |
| Gs4b | 4 | 30 / **32** | 35 / 35 |

The 12 differences, read by hand:
- **Right (5):**
  - T-25's cup "yes" as a source (Gs4b);
  - T-21's and T-27's candle "no" (Gs4b), where the verdict had a wrong "maybe";
  - both teas "no" on T-25's source (Gs4a).
- **Wrong (4):**
  - T-28's mug, "yes, a mug holds coffee" on the brace for *stirring* coffee, which judges it as a vessel, not as a stirrer;
  - T-21's candle "yes" for lighting the candle (Gs3);
  - T-33's tray and box "yes" (Gs4a, Gs4b).
- **Neither (3):** T-11's saucer and T-33's mug, a "maybe" to "no" where either is accepted.

**Read (mine):**
- **`Suits:` is mostly a copy of the verdict.** About 95% agree. It's written second, after the verdict (TP-5 ordered it so, so that the description would come first), so it's anchored on the verdict. On T-25 the cup's `Suits:` is the same purpose reading: "no, a cup holds tea but is not used for pouring from".
- **So these replies can't say whether `Suits:` is reliable on its own.** Where it disagrees, it's right about as often as wrong. Gs4b's 32 is two candle fixes, not a trend.
- **The part texts' `Suits:` questions carry their own narrowing:** "is ordinarily done to", "a sensible place". TP-13's three tiers would replace those, so today's `Suits:` lines measure a different question.
- **The real test has to be TP-13's shape:** parse's phrase by possibility, a match with no "ordinarily", and `Suits:` with the three tiers. That's a probe in the saucer probe's format (T-25's sentence, plus the mallet, candle and named-impractical checks), not a rejoin.
