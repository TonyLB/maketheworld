# Fm3h: the class text in two fields, Quality and Use

Fm3g's ask, named text and added text, with the class text replaced (the user, 2026-12-10). It's built by `scratchpad/S5/makeFm3h.mjs`, and needs no deploy.

## Why

Once Fm3g gives `added` braces their own text, `class` braces are only the player's own phrases. The parse leaves nothing that says whether such a phrase gives a quality or a use, so both are judged, with one usually "n/a" (the user, 2026-12-10). The corpus has four class braces, all qualities:
- "something sharp" in T-22, T-40 and T-41;
- "empty" or "something empty" in T-39.

**What Fm3g's three runs show on them:**
- **"something sharp" is judged as a use on about half its lines.** T-22's hammer is "no, unfit for the use, a hammer could not be described as something sharp". T-40's knife is "yes, fit for the use, it could cut or pierce". T-40's fork is "maybe, use depends, a fork could pierce …".
- **T-22's hammer got "yes, has the quality, it is a hammer, and it is sharp" in r3.** In r2, T-40's fork was "yes, sharp". T-40 routes wrong in every run (a needless Defer: knife and fork joined).
- **T-41's class reply is clean in every run:** the mallet "no, lacks the quality". T-41's refusal, "no thing judged", comes from another brace.
- **T-39 "empty" is all "maybe, quality not given".** See "What the scene can't show" below.

## The class text (all mine)

**The line:** `- [handle] Quality: verdict, template, reason. Use: verdict, template, reason.` A field the phrase gives nothing for is "n/a", as "Use: n/a." for "something sharp". The phrase may give a quality ("something sharp", "empty"), a use ("something that could start the fire"), or both ("something heavy enough to hold the gate shut"). "Each thing is judged as it is now, in the form the scene gives it."

**The Quality templates:**
1. **"has the quality", "yes":** the scene shows this one has it, or, where the scene doesn't say, an ordinary thing of its kind has it.
2. **"lacks the quality", "no":** the scene shows this one lacks it, or, where the scene doesn't say, an ordinary thing of its kind lacks it, or the quality doesn't fit a thing of its kind, as "ripe" doesn't fit a stone.
3. **"quality varies", "maybe":** ordinary things of its kind differ in it, and the scene doesn't say which this one is.

The scene comes first in each condition, so a warped board lacks flatness though boards are flat.

**The Use templates** are Fm3g's added text's three, word for word.

**No kind templates, and no "named in the phrase"** (the user, 2026-12-10).

**The examples** keep Fm3e's slate and flint scenes, with the reply reworked:
1. **"something flat":** "Use: n/a." on every line. The slate "has", the hide "varies", the warped board "lacks" (the scene shows it), and the ball "lacks".
2. **"something that could start the fire",** a use the player typed without "for": "Quality: n/a." on every line. Flint and lens are "fit", the bottle "use depends" on clear glass, and the stone "unfit".
3. **"something heavy enough to hold down the map":** both fields judged on the held quill, then "- nothing else here."

**Corpus words:** the drafts test passes. It caught "round" and "light" from fixture glosses, which became "a sphere" and "slight".

**The converter, `S5/convertFm3h.mjs`** (offline, not the pipeline's reader). It reads named lines as `convertFm3eBN` does, including both form rules. A class line's verdict is looked up by its templates, not by Micro's written verdicts. **The combination (mine, for your sign-off):**

| Quality | Use | Verdict |
|---|---|---|
| a template | n/a | the Quality template's verdict |
| n/a | a template | the Use template's verdict |
| a template | a template | the lower of the two (no < maybe < yes), since the phrase asks for both |
| n/a | n/a | unread, and listed |
| off the list | any | unread, and listed |
| any | off the list | unread, and listed |

A field whose verdict disagrees with its template is listed, and the template wins. A smoke test on ten injected lines read each one as the table says. The test files are deleted.

**A render of T-40's two calls** is at `/private/tmp/claude-501/s/442846766523/scratchpad/S5/Fm3h-T-40.txt`. The named call is unchanged, and the class call shows the new text.

## What the scene can't show (for the user)

The match step's scene is the things alone (TP-11, the user, 2026-12-08): each thing and its gloss, with nothing of what is in or on what. T-39's corpus row turns on contents: "the empty [jug1] and [teapot1] … [cup1] holds tea, so isn't empty". From the scene a call is shown, no vessel's emptiness can be told, so "quality varies" is the right answer to what it sees.
- TP-11's reason was that grounding judges each thing against its own phrase, never a relation between braces.
- "Empty" is a quality of one thing, but the scene can only show it through a relation (what is in it).

So the TP-11 restriction keeps out information that a quality phrase needs. Whether class calls should see what is in what is your call. This arm doesn't change the scene, and its rubric grades T-39 against what the call is shown.

## The rubric

Written before any run.

**The run:** Fm3h on Pa7's saved replies, all 42 rows, the same four batches as Fm3g. Suitability is Fs2b2, replayed. The join reads match replies through `convertFm3h.mjs`. One exploratory run, with repeats only on your go.

**The bar:** the whole system against Fm3g's three runs (grounding 29, 31 and 28 of 42; route 33, 33 and 32 of 40). It has three parts:
- no class cell (T-22, T-39, T-40, T-41) worse than in all three Fm3g runs, unless the change is named and explained;
- no unread class line;
- the family mixing gone: no "Use:" verdict on a "something sharp" or "empty" line, only "n/a".

**Look-fors, from the corpus:**
- **T-41:** the mallet "Quality: no, lacks the quality" (the corpus's NO), as in every Fm3g run.
- **T-22:** the claw hammer "maybe" or "no" ("maybe is fair", the user, 2026-12-02), not r3's "yes, it is a hammer, and it is sharp".
- **T-40:** the knife "yes". The fork and spoon are "considered and not joined", so not "yes". A "maybe" on the fork joins it, as in Fm3g's runs. Whether "quality varies" fits a fork is the question to read.
- **T-39 "empty", graded against what the call is shown:**
  - **Vessels** (cup, mug, jug, teapot, box, tray): "quality varies", the scene doesn't say.
  - **Things emptiness doesn't fit** (fork, knife, spoon, lamp, candle, tea, coffee): "lacks the quality", as "ripe" doesn't fit a stone. Fm3e and Fm3g gave all fifteen "maybe".

**Form:** every class line has both fields. A field verdict that disagrees with its template is listed.

**Bounds I added, read beside the look-fors and never as the bar:**
- at most 2 class field verdicts that disagree with their templates;
- no "if" in a Quality reason, which has no conditional template.

**Untested:** a phrase giving both a quality and a use, and a use the player typed. The corpus has neither on a class brace.

## The run (2026-12-10, one exploratory run, after the user approved the table)

Batches: `triage-Fm3h-1..4` and `triage-Fs2b2-Fm3h-1..4` (the scratchpad's `F3mh`), joined with `fold/join-b.cjs` on B17d r1 and R6.

| Run | Grounding / 42 | Route / 40 | Refused |
|---|---|---|---|
| Fm3h | 30 | 32 | 3 (T-10, T-35, T-41) |
| Fm3g r1, r2, r3 | 29, 31, 28 | 33, 33, 32 | 2, 2, 2 |

**The bar.**
- No class cell is worse than in all three of Fm3g's runs. T-22 is GR (Fm3g: -R, GR, --). T-39 is -R (as in all three). T-40 is G- (grounding right for the first time; Fm3g: -- ×3). T-41 is refused (as in all three).
- No class line is unread.
- No Use verdict appears on a "something sharp" or "empty" line: every class line is `Use: n/a`.

**My bounds.** 0 field verdicts disagree with their templates. There is no "if" in a Quality reason.

**The look-fors.**
- T-41: the mallet is "no", lacks the quality. That's right. The refusal is the same as Fm3g's, and the class line isn't its cause.
- T-22: the hammer is "no", lacks the quality, "it is a hammer, not sharp". The corpus allows that (it improvises alone). Grounding is right.
- T-40: the knife is "yes", the fork and spoon "no", "blunt". The fork isn't joined, which is what the corpus wants. Grounding is right, but the route is still Defer, from branch.
- T-39: still wrong. The sideboard fixture has no glosses below the sideboard, so the call is shown names only. Even so, it wrote "full of tea" for the teapot, "full of tea leaves" for the tea and "full of coffee grounds" for the coffee, all invented. It also gave "yes, empty" to the candle, saucer, cup, mug and lamp, where the "doesn't fit the kind" clause was meant to give "lacks". Only the tray, jug and box got "quality varies". So the template's scene-first condition was read as licence to fill the scene in, and the kind-fit clause wasn't applied.

**Cells off the class text that moved.**
- T-10 was refused: suitability's first reply left a `<thing>` unclosed. That's a form slip in suitability, not in match.
- T-24 lost grounding. The named cup lines hedged "partial match by description". The named text is unchanged from Fm3g, so that's noise.
- T-42 lost grounding, as in Fm3g r3.

**Reading.** The class arm did its job on "something sharp": all three cells are judged as a quality only, with no use mixed in, and the hammer and fork come out as the corpus wants. "Empty" is the open problem, and part of it (the vessels) is TP-11's, which is the user's call. The other part (non-vessels judged "empty", contents made up) is a judging miss in this text.

**The Use field is untested** (the user, 2026-12-10). Every class line wrote `Use: n/a`, which is right for the corpus's phrases (all qualities). But a model that always wrote n/a would score the same, so the run shows nothing about Use. Every class brace in the saved parse batches is a quality or a kind. If parse turns a player's use phrase into `added`, that's an error to train out of parse (booked on the parse plan), not a reason to drop Use. Class keeps both fields. Use gets tested when a corpus row has a player-typed use, which is the user's to write.

## The base (the user, 2026-12-11)

Fm3h is focused grounding's base while prompt work is paused for the harness work. It isn't the prompt to beat until it reaches grounding 32 and route 36. Its standing and the state for the return are in the plan's [Paused section](../../AGENT.focusedGrounding.planning.md#paused-2026-12-11-the-state-left-for-the-return). Rejoined with the repo's `combine-triage` (2026-12-11): 30 / 32 / 3 refused / 0 wrong "Yes", the same as the scratchpad join.

**Read in the pipeline (2026-12-11):** `form: "twoField"` in the texts, `matchForm: "twoField"` on the suitability batch ([`twoFieldLines.ts`](../../../../../../../lambda/ephemera/calibration/oraclePieces/triage/twoFieldLines.ts)). The saved replies read as the converter's rewrites did, on every row, and the rewired join gives the same 30 / 32 / 3 / 0.

**Live run on the reader (r2; 2026-12-11, after the deploy, one run; batches `triage-Fm3h-{1..4}-r2` and `triage-Fs2b2-Fm3h-{1..4}-r2`):** grounding 32/42, route 34/40, 0 wrong "Yes"; refused T-35 (cup listed but not judged, saucer judged but not listed) and T-41 (no thing judged), both already booked. Against the first run: T-10 now read (it was refused), T-24 and T-28 grounding right; T-33 grounding wrong. The reader raised no new problems; the two malformed suitability calls are T-35 and T-41.
