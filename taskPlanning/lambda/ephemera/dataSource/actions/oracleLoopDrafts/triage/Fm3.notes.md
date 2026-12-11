# Fm3: match as classification (Slice 4)

**Status (2026-12-10):** run on the corpus: grounding 30 of 42, route 34 of 40 on its first run, with 2 cells refused. [The corpus run](#the-corpus-run-2026-12-10) has the details. Built by [a script](#how-it-was-made).

## The idea (the user, 2026-12-10)

Fm2e gave the output templates in examples, while the instructions stayed in prose that didn't line up with them. Fm3 turns the instructions into the templates: each thing takes the first template, in order, whose condition holds, and the template gives the verdict and the shape of the reason. Matching becomes classification. It's a new base, drafted whole rather than as the smallest change, so that no useful template is left unstated (the user). It will go head to head with Fm2e (30 of 42, 31 of 40 after the rerun) and Fm1c.

## The templates

The template wording, the order, and the templates marked "mine" are mine.

### Named text: two steps

**First, the kind.** Each thing takes the first of these whose condition holds:

| # | Label | Verdict | Condition | Reason shape | Aimed at |
|---|---|---|---|---|---|
| 1 | match by name | yes | the scene calls the thing by the phrase's name | "it is …" | the teas for "tea", [cup1] for "the cup" |
| 2 | match by kind | yes | the thing is one of what the phrase names ("as a hawk is a bird") | "a … is a …" | the steady "maybe"s: fork, knife and spoon (T-37), candle and lamp (T-36), coffee and tea (T-38); the mug for "the cup" (your mug-as-cup) |
| 3 | related, but distinct (the template mine; the label the user's, 2026-12-10, replacing my "related, not the kind") | no | it holds, carries or covers what the phrase names, or has it as a part, and is itself something else | "it holds …, and is a …, not …" ("carries", "covers" or "has" as fits; "and is" mine, to avoid a second "but") | the holders: the saucer for "the cup", the box and mug for "the coffee", the containers for "the drink"; the candle for "the wick" (T-41) |
| 4 | not the kind | no | the thing is something else | "it is a …, not a …" | the kind-denial "no" |
| 5 | borderline kind (the user's pick, 2026-12-10, replacing "loose match by kind"; the wording mine) | maybe | like what the phrase names in some ways that matter, and unlike it in others, as chaff is to grain | "it is like … in …, but differs in …" | chaff for "grain"; last, as the fallback |

**Then, the describing words.** Where the phrase has them, they settle each thing that took 1 or 2:

| # | Label | Verdict | Condition | Reason shape | Aimed at |
|---|---|---|---|---|---|
| 6 | match by description | yes | the scene says the thing is as the words describe, in those words or others | "it is a …, and …" | cobalt glass is blue |
| 7 | not the description | no | the scene says the thing is otherwise | "it is a …, but …, not …" | T-23's tin cup for "china" |
| 8 | partial match by description | maybe | the scene leaves the described detail open | "it is a …, and its … isn't given" | jar3; last, as the fallback |

**The order, and why (mine):**
- **The confident "yes" tests come first** (name, then member), so a thing of the phrase's kind never has to pass a "no" test to reach its "yes".
- **Related comes before "not the kind"** so that holders get their own reason rather than drifting into "maybe".
- **Each step's "maybe" is last,** taken only where nothing else holds.

### Class text: three groups

The text covers quality and use, and kind (also used for added braces):

| # | Label | Verdict | Condition | Reason shape |
|---|---|---|---|---|
| 1 | has the quality | yes | the scene says it has it, or an ordinary thing of its kind has it | "it is …" |
| 2 | lacks the quality | no | the scene says it lacks it, an ordinary thing of its kind lacks it, or the quality doesn't fit its kind (mine) | "it is a …, not …" |
| 3 | quality not given | maybe | things of its kind differ in it, and the scene doesn't say which | "a … may or may not be …, and the scene doesn't say" |
| 4 | fit for the use | yes | it could be used that way, usual use or not | "it could …" |
| 5 | unfit for the use | no | a thing of its kind could not, or the scene says this one could not | "a … could not …" |
| 6 | use depends | maybe | things of its kind differ in whether they could, and the scene doesn't say which | "a … could … if …, and the scene doesn't say" |
| — | the kind templates | | the named text's 2–8 in one sentence, without examples | |

**Aimed at:**
- T-39's "empty", where Fm1c had 5 "maybe"s: the scene gives each vessel's contents, so its things should take 1 or 2. "Doesn't fit its kind" is for a tray or a box.
- T-33's "something for holding the spoon" (5 "maybe"s) and T-10's and T-25's "something for holding the tea": these take 4 or 6, decided by whether things of the kind differ.
- T-22's and T-40's "something sharp".

## What else changes from Fm1

**The ask (mine, for review):**
- The verdict paragraph becomes: "Each "- " line gives a thing in the scene by its handle, then its verdict, the template it takes, and why, as "- [handle] verdict, template, reason". Each thing takes the first template, in the order listed below, whose condition holds of it, and that template gives its verdict and the shape of its reason."
- **The general yes/maybe/no sentence is gone.** Its "maybe" ("where it might be but might not") is the wording "loose match by kind" took over in Fm2e. For that reason, no template's condition says "might or might not" (the user, 2026-12-10). The borderline template names a likeness and a difference in the thing's kind, which a holder can't fill. "Thematic similarity" was considered and set aside, since it describes Fm2c's drift (the saucer as "a table setting").
- **The holds sentence is now "A thing's template depends on the thing alone, wherever it is and whatever it holds or is held by."** The subject is the thing's template, so it no longer parses as "the phrase describes whatever it holds".
- **The "ordinary thing" sentence stays.** The quality templates rest on it. Fm2c's reading suspected it of feeding the unsaid "maybe"s, but here only the templates whose conditions say "the scene doesn't say" can take that route.
- **The lead-in to the texts** now says each `<lesson>` names the templates its example shows.

**The examples (each template shown at least once, except the class text's kind templates):**
- **The jar:** jar1's reason is now "it is a jar, and it is glazed blue", so the description templates always follow the kind. [hat1] is judged ("not the kind").
- **The grain:**
  - [sack1] now holds grain and is "related, but distinct";
  - [barley1] is "match by kind";
  - chaff is "borderline kind", "it is like grain in coming from the ear, but differs in being the husk";
  - the barrel is dropped from the things, since it was never judged (mine).
- **The slate:** gains [hide1], "quality not given" (mine).
- **The fire:** gains [bottle1], "use depends", "could focus the sun if its glass is clear" (mine). [flint1]'s reason is "it could strike sparks into the fire".
- **The crowbar and the chest** keep their lessons, with labelled replies.

## Questions for the user

1. **The related template (3)** calls a holder "no" for the thing it holds. That matches the corpus (the box isn't "the coffee"). It runs against FG-8's point that a player naming "my coffee" may mean the cup, but FG-8 is deferred to relational constraints. Should holders be "no" here, or a "maybe" template of their own?
2. **The class text's kind templates** are given in one sentence, without examples. No corpus class phrase is a kind (the corpus's kinds, such as "a piece of cutlery", come tagged named). Should they stay in one sentence, get an example, or be left to the named text?
3. **Templates not yet stated** that I can see in the corpus:
   - a position phrase such as T-35's "under the cup", tagged named, which none of the templates fits;
   - a typo, booked.
   Should either get a template now?
4. **Label first:** the line keeps verdict, then template. Classification would put the template first; that's a reader change, left for a later arm.

## Rubric (written before any run)

All of it is mine except the first item under "Watch", which is the user's question. Fm3 runs once on the 42 rows, as Fm2e did, with Fs2b2 on its replies, and is set beside Fm2e (30 of 42, 31 of 40 after its rerun) and Fm1c (24, 32).

**What it should show:**
- **Members take "match by kind", "yes":** [fork1], [knife1] and [spoon1] for "a piece of cutlery" (T-37); [candle1] and [lamp1] for "the light" (T-36); [coffee1] and [tea1] for "the drink" (T-38). In Fm2e these were the "loose match by kind" "maybe"s.
- **Holders take "related, but distinct", "no":** the containers for "the drink" (T-38) and for "the coffee" (T-39), and the saucer for "the cup" where it's judged.
- **"Borderline kind" stays rare,** on things whose kind really is in doubt. It's read by hand: a member or holder there is the Fm2e bin again under a new name.
- **The bracketed "- [nothing else here]" slip goes,** since it closed all-"maybe" lists (T-36, T-37).

**Watch:**
- **Kind and description competing for attention (the user's question).** Where the phrase has describing words, does each thing reach the second step? T-23, "the china cup": the tin cup should be "no, not the description". A kind label ("match by name" or "match by kind") on it, with or without the description in its reason, means the second step was skipped. Also read the other way: a description label on a thing that failed the kind step (a saucer "not the description") means the steps were mixed.
- **Label and verdict agree on each line;** labels outside the eight (and the class text's six) are counted, not refused (the reader takes the verdict only).
- **The class phrases:** T-39's "empty" by "has" or "lacks the quality", not "quality not given", where the scene gives contents; T-33's, T-10's and T-25's "something for holding …", "fit" or "unfit" unless things of the kind really differ.

**Guards, no worse than Fm2e:**
- Both teas "yes" in T-10, T-11, T-25 and T-31; [cup1] "yes" for "the cup"; T-24's two cups "yes".
- The saucer "maybe" stays gone.
- No thing outside the scene judged; refusals no more than Fm2e's first run (7 cells).

**The join:** today's fold and (b), against Fm2e and Fm1c, with Gs3 (30, 36) beside them, never as the bar.

**Bounds I add (mine, read beside the items above, never as the bar):**
- At least 2 of T-36, T-37 and T-38 with every expected member "yes".
- T-23's tin cup "no".
- "Borderline kind" on at most 3 lines in the run.

## The corpus run (2026-12-10)

Batches `triage-Fm3-1..4` (match) and `triage-Fs2b2-Fm3-1..4` (Fs2b2 on Fm3's replies) ran with no errors, and judged nothing outside the scene. They were joined with B17d and R6. The output is in the scratchpad's `F3m/`, and the line tally is `maybe/lines3.mjs`.

**The join, today's fold: grounding 30 of 42, route 34 of 40, first run, no rerun.** Fm2e scored 30 and 31 after its rerun, Fm1c 24 and 32, and Gs3 30 and 36. Under (b), Fm3 scores 30 and 34. No "Yes" or "No" is wrong.
- **Route against Fm2e:** gained T-23, T-36 and T-37, lost none.
- **Grounding against Fm2e:** gained T-23 and T-37, lost T-10 and T-42 (below).
- **Refused cells: 2**, T-35 and T-41, both at suitability, the same mismatches as in every earlier arm. Fm2e's first run refused 7, Fm1c 2. The bracketed "- [nothing else here]" is gone.

**Labels:** every line carries one of the fourteen, and none falls outside them. Named lines:

| Label | Lines |
|---|---|
| "not the kind" (no) | 389 |
| "match by name" (yes) | 59 |
| "match by kind" | 8 yes, 1 maybe |
| "related, but distinct" | 2, both "maybe" |
| "borderline kind" | 0 |
| any description label | 0 |

**Against the rubric:**
- **Members, "match by kind", "yes":** met for T-37 (fork, knife, spoon) and T-38 (tea and coffee, "it is a beverage, and a drink is a beverage"). In T-36, [lamp1] is "maybe, match by kind, it is a lamp, not a light, but lamps provide light", and [candle1] is "no, not the kind".
- **Holders, "related, but distinct", "no": not met as labelled.** T-38's containers are "no, not the kind", so the verdict is right under the next template. "Related" was used twice, both as "maybe": T-35's saucer for "under the cup" and T-41's candle for "the wick".
- **"Borderline kind" rare:** never used.
- **The bracketed slip:** gone.
- **Kind and description competing (the user's question): they compete, and the kind step always wins.** No line took a description label. T-23's tin cup is "no, not the kind, it is a red tin cup, not a china cup", and the china cup is "yes, match by kind, it is a cup, and china teacups are china cups". Both verdicts are right, and T-23 is now right for the first time since Fm1c. But Micro folded the description into the kind step: the description test landed under a kind label rather than its own. T-34's "the teapot's lid" does the same thing ("match by kind, it is a teapot, and its lid is what the phrase describes"). The templates fight for the line, and the kind step wins every time (the user's phrasing, 2026-12-10, correcting my "didn't fight").
- **Label and verdict agree:** they disagree on 3 lines (T-35, T-36, T-41), each a "maybe" under a label whose verdict is "yes" or "no".
- **Class phrases: not met.**
  - T-39's "empty": every thing in the scene is "quality not given", fourteen lines, including tea, coffee and the fork ("a fork may or may not be empty").
  - T-33's "something for holding the spoon": seven "use depends", each with an invented condition ("a cup could hold a spoon if it has a lid").
  - Both routes are still right.
- **Guards:** the teas are "yes" in T-10, T-11, T-25 and T-31. [cup1] is "yes" for "the cup". T-24's two cups are "yes". There's no saucer "maybe". Refusals are under Fm2e's.

**The two grounding losses:**
- **T-10:** the source vessel's brace ("something for holding the tea") dropped out of the grounding. Match judged the teapot "unfit for the use, a teapot is used for brewing tea, not holding it", and the saucer and cup "fit". The route is still right.
- **T-42:** the mallet is "use depends, … could potentially cut rope if swung with enough force", which gives "improvised | mallet1" where Fm2e gave improvised alone. The route is still right.

**Against my bounds:**
- At least 2 of T-36, T-37 and T-38 with every member "yes": met (T-37, T-38).
- T-23's tin cup "no": met.
- "Borderline kind" on at most 3 lines: met (0).

**My reading:**
- **Classification moved the named "maybe"s.** Members became "match by kind" "yes", and the only named "maybe"s left are three lines whose label says otherwise. That's what cleared the bracketed slip and gave route its three gains.
- **The templates Micro uses are the kind step's.** Within it, the order holds, but "related" lost to "not the kind" where the holder plainly isn't the thing (T-38), and was reached only where the thing is tied to the phrase by place or part (T-35, T-41), where it took "maybe". The description step, and "borderline kind", were never reached. Where a description mattered (T-23), Micro still judged it, inside the kind label.
- **The class text's "maybe" templates are the new spread.** "Quality not given" and "use depends" carry "the scene doesn't say", and a reason shape with "if …" invites inventing a condition (a lid, a rim, a broad head). Here, that wording takes the role "might or might not" had in the named text. It cost T-42's grounding and none of the routes.

## How it was made

`scratchpad/S5/makeFm3.mjs`: Fm1's Role, Task, line 5 and closing-line paragraph are kept, each checked against Fm1. The verdict paragraph and the lead-in are rewritten, and the texts are written whole, reusing Fm1's jar, crowbar and chest scenes. The drafts test reads every example (`taughtDrafts.test.ts`), including the corpus-word check, and each passes. A T-25 render (one named call, two class) is in the scratchpad, at `S5/Fm3-T-25.txt`.
