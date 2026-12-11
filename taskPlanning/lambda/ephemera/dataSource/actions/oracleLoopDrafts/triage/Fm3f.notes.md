# Fm3f: the class text's own sub-verdicts, "Kind:" and "Scene:" (Slice 4)

**Status (2026-12-10):** drafted, not run. Built by [a script](#how-it-was-made).

## The idea (the user, 2026-12-10)

Once the two-field form proved out on `named`, the class prompt was to be rebuilt with its own structured sub-verdicts (the user). Fm3e's named braces matched Fm3's in all three runs, with every loss a form slip, so named is shelved and class comes next (the user, 2026-12-10).

**Built from Fm3e:** the named text and the ask are Fm3e's, byte for byte, and only the class text changes. So the named braces are a control: any change there is noise.

## What the class text gets wrong in Fm3e (my reading, three runs)

- **The class slip (T-10, T-11, T-25):** the tea in "something for holding the tea" is judged `[tea1] not the kind, it is tea, not something for holding the tea.` The template comes from the kind list, the verdict is dropped, and the brace is refused. There were 15 such lines across the three runs. The phrase names the tea as what the use acts on, and no use template covers a thing the phrase itself names.
- **"maybe" on invented conditions:** "use depends" took 49 lines across the three runs. In T-22, "something sharp", it gave `[saucer1] maybe, use depends, a saucer could potentially be broken and used as something sharp`, and the same for the cup and the candle stub. Each "if" changes the thing rather than naming a way things of its kind differ.
- **"quality not given" on everything (T-39, "empty"):** all 15 things are "maybe", including the cup, which the scene says holds tea, and the fork, which "empty" doesn't fit. The old templates put what a thing of its kind is and what the scene says in one condition, so Micro answered both with one hedge.
- **Template labels outside the list:** "kind match" (10), "lacks the use" (7) and "related" (1).

## The design (all mine, for the user's review)

This is the named form carried over: each thing is judged twice, and the converter combines the two by a table keyed on templates.
- **"Kind:"** is what an ordinary thing of its kind is, as it is now: whether it has the quality, could serve the use, or is of the kind.
- **"Scene:"** is what the scene says of this one. "Scene: not said." takes no verdict and no reason, as named's "Description: n/a." does.

**The class text:**
- **The line:** `- [handle] Kind: verdict, template, reason. Scene: verdict, template, reason.`, or, where the scene says nothing of this one, `… Scene: not said.`
- **"Each thing is judged as it is now, in the form the scene gives it."** This is against the "could be broken" hedges. The ask already says each thing is as the scene says, or else as an ordinary thing of its kind is, so this states the same thing at the point of use.
- **The kind templates, the first that holds:**
  1. **"named in the phrase", "no":** the thing is one the phrase itself names, as the rope is for "something for cutting the rope". It's new, and it's for the class slip.
  2. **For a quality:** "has the quality" (yes), "lacks the quality" (no, including a quality that doesn't fit its kind, as "ripe" doesn't fit a stone) and "quality varies" (maybe). These are the old names, except "quality not given", which was about the scene and is now "quality varies".
  3. **For a use:** "fit for the use" (yes), "unfit for the use" (no) and "use depends" (maybe). Each is judged "as it is", and the "if" in "use depends" must name "a way things of its kind differ".
  4. **For a kind, with describing words:** the named kind templates, in one sentence. The corpus has no class phrase of this shape (the class and added phrases are "something sharp", "empty" and nine "something for …"), so this part goes untested.
- **The scene templates:** "not said" (field alone), "scene says so" (yes: "in those words or in what it shows of it") and "scene says otherwise" (no).
- **The examples,** rewritten with the same scenes where possible (corpus words checked: none of slate, hide, board, warped, ball, flint, soaked, lens, bottle, stone, rug, chest, spade or ripe is in `corpus.ts`):
  - **"something flat":** the slate (kind yes, scene so), the hide (kind maybe, not said), a new warped board (kind yes, scene otherwise) and the ball (kind no).
  - **"something that could start the fire":** the lens (yes, not said), the flint and steel, now "soaked through" (kind yes, scene otherwise), the bottle (maybe) and the stone (no).
  - **"something that could unlock the chest":** the chest is now judged, "named in the phrase", beside the spade's "no", and the reply ends "- nothing else here."

**The combination table (mine, for your sign-off):**

| Kind | Scene | Verdict |
|---|---|---|
| "named in the phrase", "related, but distinct" or "not the kind" | any | no |
| any other | "scene says so" | yes |
| any other | "scene says otherwise" | no |
| any other | "not said" | the kind template's verdict |

The scene overrules the kind, either way: a board is flat by kind, but this one is warped. Only the kinds that rule the thing out stay fixed. The named table is unchanged.

**The converter:** `scratchpad/S5/convertFm3f.mjs` reads named lines as Fm3e's does (the table, bare "Kind:" lines and the end marker), and class and added lines by the table above. A bare class "Kind:" line, with no "Scene:", is read only where its kind is a fixed "no". Any other bare line stays unread and is listed. Smoke-tested on 11 injected lines, covering each table row, a bare fixed "no", a bare "yes" (left unread), an old-form line (passed through) and a malformed end marker: each was read as designed, and the fake files were deleted.

## Rubric (written before any run)

All of it is mine.

**The bar:** the class braces against Fm3, verdict sets per brace, read as the named bar was. It passes if no class brace is worse, or each worse one is named and explained, and the class slip is gone (0 class lines unread). If it passes, the class form joins the named form in the reader refactor. Totals are given beside it, against Fm3 (30 of 42, 34 of 40) and Fm3e's three runs with both form rules (route 30, 31 and 30).

**What it should show:**
- **The class slip gone:** in T-10, T-11 and T-25, the teas take "named in the phrase", "no", with the verdict written, and no brace is refused.
- **T-39, "empty":**
  - [cup1] "scene says otherwise" (it holds tea);
  - the fork, knife, spoon, tea, coffee and candle "lacks the quality";
  - [jug1] and [teapot1] "yes" or "maybe" (the corpus has YES_MAYBE).
- **"something sharp" (T-22, T-40, T-41):**
  - no "maybe" on a thing broken or changed (the saucer, cup and candle stub);
  - the knife "yes" (T-40);
  - the mallet "no" (T-41).
- **The phrase's own thing "named in the phrase"** wherever it's in the scene: the candle (T-21), the rope (T-27, T-42), the saucer (T-26), the table (T-7), the spoon (T-33) and the coffee (T-28, T-39).

**Watch:**
- **"Scene: not said" against "scene says so" where the scene shows it,** such as a thing with no contents for "empty". Each choice is read.
- **"use depends":** each "if" is read, whether it names a way things of the kind differ or a change to this one.
- **T-28's fork:** the corpus grounds the spoon alone (route "Yes"), with the fork's suitability MAYBE. A fork judged "yes" or "maybe" at match makes it a candidate, and the route a Defer.
- **The named braces (the control):** no change is expected. Any change is noise, and it's listed.
- **Swaps, disagreements and fallbacks, and old-form class lines** passing through.

**Bounds I add (mine, read beside the items above, never as the bar):**
- At most 8 "use depends" lines (Fm3e averaged 16 a run).
- At most 2 fields that disagree with their templates.
- No broken-thing hedges.

**The join:** today's fold and (b), on the converted replies, against Fm3, Fm3e's three runs (with both rules) and Gs3 (30, 36), never as the bar. One run to explore, then repeats if it's worth confirming.

## How it was made

`scratchpad/S5/makeFm3f.mjs` builds Fm3f from Fm3e. It checks that:
- the class examples keep their keys;
- the templates number 1 to 10;
- the named text is unchanged.

The ask is Fm3e's, byte for byte. A render of T-25's match calls is at `/private/tmp/claude-501/s/442846766523/scratchpad/S5/Fm3f-T-25.txt` (3 calls). The drafts test passes: 143 passed and 24 skipped, with Fm3f's example-reading check skipped under `"lineForm": "fields"`.

**The run, once there's a go:** Fm3e's steps on Fm3f: the match, then `convertFm3f.mjs`, then the replay from the converted results, then Fs2b2.
