# Fm3b: both templates, combined by rule (Slice 4)

**Status (2026-12-10):** run on the corpus: grounding 31 of 42, route 32 of 40, 3 cells refused. [The corpus run](#the-corpus-run-2026-12-10) has the details; the derived arm is not yet graded. Built by [a script](#how-it-was-made).

## The idea (the user, 2026-12-10)

In Fm3, the kind templates and the description templates fought for the line, and the kind step always won: no line took a description label, and T-23's description was judged inside a kind label. Fm3b returns both, one template from each step on every named line, and combines them by a fixed rule. The combination is measured offline first, so that the reader stays unchanged. It's an arm from Fm3, with the class text untouched.

## What changes from Fm3

**The named line:** `- [handle] verdict, kind template, description template, reason`. The verdict stays first, so the reader is unchanged.

**The rule (in the ask, mine as worded):** "A thing's verdict is "no" where any template it takes is "no", "maybe" where none is "no" and any is "maybe", and "yes" where every template it takes is "yes"." As a table:

| Kind | Description | Verdict |
|---|---|---|
| "related, but distinct" or "not the kind" | any | no |
| "match by name" or "match by kind" | "no describing words" or "match by description" | yes |
| "match by name" or "match by kind" | "not the description" | no |
| "match by name" or "match by kind" | "partial match by description" | maybe |
| "borderline kind" | "not the description" | no |
| "borderline kind" | any other | maybe |

**The description step (mine):**
- **Every thing takes a description template, whatever its kind.** That makes it a slot to fill, not a step reached only through the kind. A thing of another kind is "no" by its kind, whatever its description.
- **A new first template, "no describing words", "yes".** It's for phrases that are a name alone, so that "the cup" never meets a description "maybe".
- **The reason is built in two parts:** the kind template's reason, then the description's addition ("and it is …", "and it is …, not …", "and its … isn't given"). The Fm3 examples' reasons already had this shape.

**The ask (mine):** the verdict paragraph now says "the templates it takes", gives the line's form by pointing to the text after it, and adds the rule. "A thing's template depends" becomes "A thing's templates depend". The rest of the ask is Fm3's, checked against it.

**The examples:** Fm3's scenes, with both templates on each line:
- [jar3] "maybe, match by name, partial match by description, it is a jar, and its colour isn't given";
- [jar4] "no, match by name, not the description, it is a jar, and it is glazed green, not blue";
- [hat1] "no, not the kind, not the description, it is a hat, not a jar, and it is straw, not blue";
- the grain lines and the crowbar take "no describing words".

**Unchanged:** the class text, including its one-sentence kind templates. Its "maybe" spread (T-39, T-33) stays out of this arm, so the result reads cleanly.

## The offline tally

`scratchpad/maybe/lines3b.mjs` reads each named line's two templates. It matches them against the closed set, in order, after the verdict. This is a diagnostic reading, not the pipeline's. The script then:
- counts each pair of templates;
- derives the verdict by the rule;
- lists the lines where Micro's verdict differs from the derived one;
- lists the lines whose templates it can't read;
- writes `triage-Fm3b-N-derived-results.json`, the match results with the derived verdicts.

**Grading the derived verdicts:**
- **If nothing differs,** Micro's verdicts are the derived ones, and Fm3b's join grades both.
- **If some lines differ,** suitability (Fs2b2) is replayed from the derived results on the cells that differ, only after your go. That's a small batch, a few calls per cell. The join then counts those over Fm3b's own, as the refused-rows rerun did.

I smoke-tested the tally on Fm3's saved lines, with "no describing words" inserted after each kind label. It read all 459 named lines. It found the 3 lines where Micro's verdict breaks its own label:
- T-35's saucer: derived "no";
- T-36's lamp: derived "yes";
- T-41's candle: derived "no".

The fake files were deleted.

## Rubric (written before any run)

All of it is mine.

**What it should show:**
- **The description step is taken:** T-23's tin cup is "match by name, not the description", and the china cup is "match by name" or "match by kind" with "match by description". Any description template in use on the corpus's other phrases with describing words is read by hand.
- **Every named line carries both templates.** The lines the tally can't read are counted.
- **Micro's verdict agrees with the rule.** The lines where it doesn't are listed, and read by hand for which verdict is right.

**Watch:**
- **The description slot making "maybe"s:** "partial match by description" on a thing of the phrase's kind, where the phrase is a name alone (such as "the cup"). With "no describing words" first, this should be rare. Each one is listed.
- **The kind step holding Fm3's gains:**
  - members "yes" in T-36, T-37 and T-38;
  - holders "no";
  - "borderline kind" rare.
- **Longer lines** on the 14-thing scenes: refusals and replies that are cut short.

**Guards, no worse than Fm3:**
- both teas "yes" in T-10, T-11, T-25 and T-31;
- [cup1] "yes" for "the cup";
- T-24's two cups "yes";
- no saucer "maybe";
- refusals no more than Fm2e's first run (7), read beside Fm3's 2 (T-35, T-41).

**The join:** today's fold and (b), against Fm3 (30 of 42, 34 of 40) and Fm2e (30, 31), with Gs3 (30, 36) beside them, never as the bar. The derived arm is graded per the offline tally section.

**Bounds I add (mine, read beside the items above, never as the bar):**
- T-23's tin cup takes "not the description".
- At most 5 named lines the tally can't read.
- Micro and the rule differ on at most 3 lines (Fm3's mismatches).

## The corpus run (2026-12-10)

Batches `triage-Fm3b-1..4` (match) and `triage-Fs2b2-Fm3b-1..4` (Fs2b2 on Fm3b's replies) ran with no errors. They were joined with B17d and R6. The output is in the scratchpad's `F3mb/`, and the tally is `maybe/lines3b.mjs`.

**The join, today's fold and (b) alike: grounding 31 of 42, route 32 of 40** (Fm3 30 and 34; Fm2e 30 and 31). No "Yes" or "No" is wrong.
- **Route against Fm3:** lost T-28 and T-36, gained none.
- **Grounding:** gained T-10 and T-42, lost T-28.
- **Refused: 3,** T-35 and T-41 at suitability as before, and T-36 at match.

**What the named change did, and what's noise:** the class text is Fm3's, so T-10, T-28 and T-42 move on class and suitability replies alone. T-28's fork is "use depends" in both runs, but this time suitability kept it, so T-28 is a needless "Defer". T-10's teapot is "fit" here, and so is T-42's mallet ("unfit"). The only change that belongs to the named text is T-36: [lamp1] "maybe, match by kind, no describing words, it is a lamp, not a light", the only line, closed by the bracketed "- [nothing else here]", the slip Fm3 had cleared.

**The tally:**

| Pair | Lines |
|---|---|
| not the kind + no describing words | 374 |
| match by name + no describing words | 59 |
| match by kind + no describing words | 9 |
| match by kind + match by description | 1 (T-22) |
| related, but distinct + no describing words | 1 |
| unread | 2 (T-23) |

**Against the rubric:**
- **The description step is taken, where it matters, but in place of the kind template rather than beside it.** T-23: "- [cup1] no, not the description, it is a cup, and it is red tin, not china." and "- [cup2] yes, match by description, no describing words, it is a cup, and it is china." The tin cup's line has one template, and the china cup's has the description template in the kind slot, with "no describing words" after it. Both verdicts are right, and T-23's route is right. So the slots still fight: here, the description won the first slot.
- **Every named line carries both templates:** all but those 2.
- **Micro's verdict follows the rule on all but 6 lines,** each a "maybe" the rule makes "yes" or "no":
  - T-36's lamp, and T-38's tea and coffee, "match by kind, no describing words" with "maybe": the rule gives "yes". The reasons say why Micro hedged: "it is a lamp, not a light", "it is a drink, not fully described".
  - T-38's jug, "maybe, match by kind … it holds drink": the rule gives "yes", from a wrong kind template.
  - T-35's cup for "under the cup", "match by kind … it could be under the cup": the rule gives "yes".
  - T-41's candle, "related, but distinct" with "maybe": the rule gives "no".
- **Description "maybe"s on name-only phrases:** none.
- **Fm3's kind gains:** T-37 held (members "yes"). T-36 and T-38 went back to "maybe" under "match by kind", where Fm3 had "yes" for T-38. Holders: T-38's containers "not the kind" "no", except the jug.
- **Class leak:** T-39's "empty" took a label no list gives, "kind, but not the description", on 10 things, each "maybe". The class text is unchanged, so the ask's new verdict paragraph ("the templates it takes") reached the class call.
- **Guards:** both teas, [cup1] and T-24's cups "yes"; no saucer "maybe"; refusals 3 (Fm3 2, Fm2e's first run 7).

**Against my bounds:**
- T-23's tin cup takes "not the description": met.
- At most 5 unread lines: met (2).
- Micro and the rule differ on at most 3 lines: not met (6).

**The derived arm:** not yet graded. The derived verdicts change T-35, T-36, T-38 and T-41. T-36 stays refused at match, since the bracketed slip is still in the reply. Grading the other three needs a Fs2b2 replay from `triage-Fm3b-N-derived-results.json` on those cells, on the user's go.

**My reading:**
- **The two slots didn't stop the contest. They moved it.** The kind step still wins in 444 of 446 lines, and where the description mattered (T-23), it took the first slot instead of the second.
- **The rule exposes Micro's hedges rather than causing them.** In 6 lines, Micro wrote templates that give "yes" or "no" and then hedged the verdict, and the reasons carry the hedge ("not a light", "not fully described"). Code combining the templates would overrule those hedges. That's right for the lamp and the drinks, and wrong for the jug, whose template was wrong.
- **On the whole, Fm3b ties or trails Fm3.** Most of the movement is in the unchanged class text, and the named change's one clear cost is T-36.

## Questions for the user

1. **The rule is in the ask as well as in the tally (mine).** That way Micro's verdict, which the reader still takes, should follow the templates. Without it, Micro's verdict would be free, and the tally would measure how far apart the two are. With it, the tally measures whether Micro applies the rule. Keep it in the ask, or leave it out so the derived verdict is the code's alone?
2. **A description template on every thing, whatever its kind (mine).** The alternative is a description template only for things of the phrase's kind. That would put a gap in the slot, and the slot's gap is what Fm3 lost to.
3. **The class text's kind sentence** still describes the two steps in Fm3's "first … then" form. No corpus class phrase is a kind, so it's left as it is.

## How it was made

`scratchpad/S5/makeFm3b.mjs` reads Fm3's ask and texts, and checks the verdict paragraph and each example's phrase against Fm3. It replaces the verdict paragraph and the named text, and keeps the class text. The drafts test (`taughtDrafts.test.ts`) passes (135), including the corpus-word check. A T-25 render is in the scratchpad, at `S5/Fm3b-T-25.txt`. The run files are `F3mb/` (payloads from Fm1c's, with Fm3b's texts) and `S5/runFm3b.sh`. Both are built, and neither has run.
