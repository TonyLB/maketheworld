# Fm3c: two fields, combined by code (Slice 4)

**Status (2026-12-10):** run on the corpus: grounding 29 of 42, route 30 of 40, 6 cells refused. [The corpus run](#the-corpus-run-2026-12-10) has the details. Built by [a script](#how-it-was-made).

## The idea (the user, 2026-12-10)

Fm3b didn't return two templates. It shuffled them into each other: one verdict, two labels side by side, and one merged reason (the user, reading Fm3b's examples). Fm3c frames each named line as two outputs, "Kind:" and "Description:", each with its own verdict, template and reason. Code combines them. It's an arm from Fm3, as Fm3b was, and reuses Fm3b's description templates.

## What changes from Fm3

**The named line:** `- [handle] Kind: verdict, template, reason. Description: verdict, template, reason.` For example:
- "- [jar3] Kind: yes, match by name, it is a jar. Description: maybe, partial match by description, its colour isn't given."
- "- [hat1] Kind: no, not the kind, it is a hat, not a jar. Description: no, not the description, it is straw, not blue."
- "- [grain1] Kind: yes, match by name, it is grain. Description: yes, no describing words."

**Kept apart (mine):**
- **The kind reason is about the kind alone** ("it is a jar", not "it is a blue jar"). The description's reason no longer repeats the kind ("it is glazed blue").
- **The description templates are Fm3b's:** "no describing words" first ("yes", with no reason), then match, not, and partial. Every thing takes one, whatever its kind.

**The ask (mine):**
- **No combining rule.** Micro never writes a combined verdict. This settles Fm3b's question 1 in favour of code.
- **The verdict paragraph now points to the texts for the line's form:** "Each "- " line gives a thing in the scene by its handle, then what the text after this asks of it, in the form that text gives." That keeps the two-field form out of the class call, where Fm3b's shared wording leaked ("kind, but not the description" on T-39).
- The rest of the ask is Fm3's, checked against it.

**The class text:** Fm3's, with one sentence added, since the ask no longer gives the form: "Each thing's line is "- [handle] verdict, template, reason"." Its "maybe" spread stays out of this arm.

## The converter

`scratchpad/S5/convertFm3c.mjs`, offline, for this what-if only. It is not the pipeline's reader.
- **Reading:** a line with both fields is read with "Kind:" and "Description:" as delimiters, and each field's leading verdict is read. That's delimiters only, with no guessed structure. Each field's template is then matched against its own closed set, only to count.
- **Combining, by template:** the line's verdict is looked up in [the table](Fm3b.notes.md#what-changes-from-fm3) by the two templates, so each template's fixed verdict decides (any "match by name" is a kind "yes"), not the verdict Micro writes in the field. My first converter combined Micro's field verdicts, which carried Micro's hedges through; the user caught it (2026-12-10). A field whose template is outside its set falls back to its own verdict, and is listed (mine). The line is rewritten in today's form, keeping both fields: "- [jar3] maybe, Kind yes, match by name, it is a jar; Description maybe, partial match by description, its colour isn't given."
- **Passed through unchanged:** lines without the fields, such as the class lines, and "- nothing else here."
- **Counted and listed:**
  - template pairs per tag;
  - swaps (a description template in "Kind:", or the reverse);
  - fields whose verdict disagrees with their own template;
  - lines where the table overrules Micro's field verdicts (the hedges code overrides), each read by hand for which is right;
  - lines that fell back to a field verdict;
  - named lines missing the fields;
  - unreadable fields;
  - every combined "maybe".
- **Output:** `triage-Fm3c-N-converted-results.json`, from which Fs2b2 is replayed on every cell. The join is then as usual.

I smoke-tested it on Fm3's saved lines put into field form, with three cases hand-made on T-23: a swap, a field whose verdict disagrees with its template, and a line missing the fields. It caught each one, and found Fm3's three self-disagreeing lines (T-35, T-36, T-41). It was retested after the switch to the table, and the table overruled those three and the hand-made T-23 hedge. The fake files were deleted.

## The drafts test

The drafts test (`taughtDrafts.test.ts`) fails Fm3c's three named examples on "its reply reads". Today's reader expects the verdict after the handle, and Fm3c's form is built not to give it there. The corpus-word check passes. Two ways to keep the suite green (for the user):
1. Add an opt-out field in the texts JSON (such as `"form": "fields"`) that skips the reply-reading check, keeping the corpus-word check. That's a small test change.
2. Have the test run the converter before reading. That means moving the converter into the codebase as TS, which is premature until Fm3c earns the reader change.

## Rubric (written before any run)

All of it is mine.

**What it should show:**
- **Two fields on every named line,** with no swaps. In T-23, the tin cup has "Kind: yes, match by name" and "Description: no, not the description", and the china cup has "Description: yes, match by description".
- **Fields that follow their own templates.** A field whose verdict disagrees with its template is listed. Fm3b had 6 such lines and Fm3 3. Each is a line the table overrules, read by hand for whether the template or the hedge was right.
- **Fm3's kind gains, and Fm3b's hedges gone:** members "yes" in T-36, T-37 and T-38, with the lamp's and the drinks' "Kind:" verdicts at "yes"; holders "no"; the jug "not the kind" or "related".
- **The bracketed "- [nothing else here]" gone** (back in Fm3b on T-36).

**Watch:**
- **The class call taking the fields** (the T-39 leak): fields on class lines are counted.
- **Combined "maybe"s from the description field on name-only phrases:** each one is listed.
- **Longer lines on the 14-thing scenes:** refusals and replies that are cut short.

**Guards, no worse than Fm3:**
- both teas "yes" in T-10, T-11, T-25 and T-31;
- [cup1] "yes" for "the cup";
- T-24's two cups "yes";
- no saucer "maybe";
- refusals no more than Fm2e's first run (7), read beside Fm3's 2 and Fm3b's 3.

**The join:** today's fold and (b), on the converted replies, against Fm3 (30 of 42, 34 of 40) and Fm3b (31, 32), with Gs3 (30, 36) beside them, never as the bar. The class text is unchanged from Fm3, so its cells (T-10, T-28, T-42) vary by chance, as they did between Fm3 and Fm3b. Those are read apart from the named change.

**Bounds I add (mine, read beside the items above, never as the bar):**
- No swaps in T-23.
- Fields disagreeing with their own templates on at most 3 lines.
- At most 5 named lines missing the fields.

## The corpus run (2026-12-10)

Batches:
- `triage-Fm3c-1..4` (match, raw);
- `triage-Fm3c-N-converted-results` (the converter's output);
- `triage-Fs2b2-Fm3c-1..4` (Fs2b2 replayed from the converted replies).

There were no errors. Match's own reader refused every call, as expected, since the form is the converter's. The converter's report is `F3mc/convert.txt`.

**The join, today's fold and (b) alike: grounding 29 of 42, route 30 of 40** (Fm3 30 and 34; Fm3b 31 and 32; Fm2e 30 and 31). No "Yes" or "No" is wrong.
- **Route against Fm3:** lost T-10, T-11, T-25 and T-36, all refusals, and gained none.
- **Grounding against Fm3:** gained T-42, lost T-22 and T-34.
- **Refused: 6.**
  - T-35 and T-41 at suitability, as in every arm.
  - T-10, T-11 and T-25 at match, from the class text: the "not the kind" lines for "something for holding (or receiving) the tea" dropped their verdict ("- [tea1] not the kind, it is tea, …"). That's new. The class text's form moved from the ask into the text in this arm, so it belongs to Fm3c's change, not to chance.
  - T-36 at match: the closing line came back as "- - nothing else here.", a new variant of the closing-line slip.

**The fields themselves (the converter):**
- **Fields on every named line** (458; 0 missing, 0 unreadable).
- **0 swaps, and 0 fields whose verdict disagrees with its template.** The table overruled nothing. Fm3b's hedges are gone: the drinks in T-38 and the cutlery in T-37 are "Kind: yes".
- **The description field restates the kind.** Every "Kind: no" line (389) has "Description: no", never "no describing words": 344 under "not the description", 45 with no template ("Description: no, it is not coffee"). That holds even where the phrase is a name alone, such as "the coffee" and "the candle". "No describing words" went only to things of the phrase's kind (49). The table makes these harmless, since a kind "no" is "no" whatever the description, but the field has stopped being about describing words.
- **Where that restatement does harm:**
  - **T-36:** "- [lamp1] Kind: yes, match by name, it is a lamp. Description: no, not the description, it is a lamp, not light." "The light" has no describing words, and the description field carried the kind's doubt. The table gives "no".
  - **T-34:** "the teapot's lid", "Description: maybe, partial match by description, its lid isn't given". Grounding was lost.
- **Kind labels:**
  - T-38's drinks are "match by name, it is a drink", where "match by kind" was meant.
  - T-41's candle is "match by kind, a candle has a wick", where "related" was meant.
  - The verdicts are right for T-38, but T-41 is refused at suitability anyway.
- **T-23:** right. [cup2] is "Kind: yes, match by name. Description: yes, match by description, it is a china cup". The tin cup is "Kind: no, not the kind, it is a red tin cup, not a china cup", so the kind field still took in the description there, though the verdict is right.

**Against the rubric:**
- No swaps in T-23 (bound): met.
- Fields disagreeing with their templates, at most 3 (bound): met (0).
- At most 5 named lines missing the fields (bound): met (0).
- Fm3b's hedges gone: met.
- Bracketed slip gone: not met (T-36's "- - nothing else here.").
- Class call taking the fields: no, but the class call lost its verdict on "not the kind" lines (3 cells).
- Guards: the teas and [cup1] are "yes" where judged, but T-10, T-11 and T-25 are refused. Refusals are 6, under Fm2e's first run (7) and over Fm3's 2.

**For the follow-up on the field verdict:** the table overruled nothing, so in this run Micro's field verdicts never differed from their templates. Two fields with their own verdicts ended the hedging that Fm3b showed. That's no evidence either way for dropping the verdict.

**My reading:**
- **Two named fields ended the swaps and the hedges.** That part of the form did what it was built for.
- **The description field now has the problem the kind step had in Fm3: it answers "is this the thing?" again.** The examples likely taught it. [hat1]'s "Description: no, not the description, it is straw, not blue" shows a thing of another kind failing the description. With no example of an other-kind thing under "no describing words" in a phrase with describing words, Micro generalised "no" for every other-kind thing. In name-only phrases, the grain example's sack and shovel do take "no describing words", but Micro followed the hat. The cost is T-36 and T-34.
- **Moving the line form out of the ask cost the class text 3 cells.** That's a cost of this arm's scaffolding, not of the two fields.
- **Net, Fm3 stays the prompt to beat.** Two changes would let the two-field form be judged on its own:
  - the class form kept in the ask, or in both places;
  - an example where a thing of another kind takes "no describing words", or a description condition that's about the phrase's words, not the thing.

## Follow-up: drop the field verdict? (the user, 2026-12-10)

Since the template decides, the verdict in each field is read only to count the hedges. It's kept for this run as a diagnostic. Dropping it, so each field is "template, reason", would leave Micro no slot to hedge in except a different template. That's an important follow-up, to decide on this run's overruled lines.

## How it was made

`scratchpad/S5/makeFm3c.mjs` reads Fm3's ask and texts. It checks the verdict paragraph, the class text's first sentence and each example's phrase against Fm3, then replaces the verdict paragraph and the named text, and adds the class text's form sentence. A T-25 render is in the scratchpad, at `S5/Fm3c-T-25.txt`. The run files are `F3mc/` (payloads from Fm1c's, with Fm3c's texts) and `S5/runFm3c.sh`. That script runs match, then the converter, then the Fs2b2 replay from the converted results. All of it is built, and none of it has run.
