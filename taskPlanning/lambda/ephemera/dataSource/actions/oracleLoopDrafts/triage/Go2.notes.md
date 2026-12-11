# Probe Go2: match on the phrase alone, with no sentence

The second match-only probe of [focusedGrounding](../../AGENT.focusedGrounding.planning.md), Slice 0, after [Go1](Go1.notes.md). It uses Gt1's format: parse replies written by hand, replies read by hand.

**Status (2026-12-09):** run (45 calls, `triage-Go2-1` to `-4`). Split result: the cup now matches as a source 6 of 6 (all "maybe", "not the primary container"), and 3 of 3 "yes" under the purpose wording. The teapot as a destination is still "no", 0 of 9, with a kind-role reason where one is given. Results below.

## The question

In Go1, with no part or `Suits:` material, the match line still carried roles, and they came from the sentence. "It is something that could receive the tea, not hold it" came from the other phrase. "It is from which the tea is being poured" came from the verb alone, with no source phrase present. With the act now suitability's job, does match need the sentence at all (the user, 2026-12-09)? If a match call sees only the things and the phrase, do the cup and the teapot match?

This is TP-6's named fallback, "by the words in quotes alone", taken for match only. The act keeps its place on suitability.

## What changes, from Go1

**The sentence is gone from each call.** A call shows the things, then `The phrase: <words>` and `How the phrase names a thing: <tag text>`. There's no `The command in full:` line.

**The ask** ([Go2.ask.txt](Go2.ask.txt), 5,351 characters, from Go1's 6,218) is built from [Go1.ask.txt](Go1.ask.txt) by explicit edits:
- **The Role** becomes: "You are matching a phrase from a command for a game world against the things in the scene that it could be a reference to. You are given a description of the scene as it is, and after that the phrase on its own line, with how the phrase names a thing." The rest of the Role is unchanged. The wording is mine. It names the phrase as what's matched, per the Role constraint booked from Gm1.
- **"The rest of the command is plain words, there to give the phrase its sense"** is dropped.
- **"read in its sentence, never on whether the act would work with the thing"** is dropped from the verdict rule. There's no sentence and no act in the call.
- **The lesson** "Each thing is judged against the phrase alone, and the rest of the command gives it its sense" loses its second clause.
- **Every example's `The command in full:` line** is dropped (7 lines), and the two intros no longer name the command.

The texts are [Go2.texts.json](Go2.texts.json), a copy of Go1's, with tag texts only.

**Unchanged:** every example's scene, phrase, verdicts and reasons; the stale wording "a description of the scene as it is", for comparison with Go1; the parse replies ([Gt1.parse.json](Gt1.parse.json)); and the default scene.

## The code it needs (for the user's go)

`renderBrace` always writes the sentence line. **Proposed (mine):** a piece option, `sentence: false`, that leaves out `The command in full:`, plus tests:
- the render with and without the option;
- the option refused without `braceTexts`, since then the phrase would be shown nowhere;
- the render pins unchanged.

Calibration AGENT.md's brace-block entry gets a line. Then you deploy. The fan-out, contract, fan-in and grade are unchanged.

## How it's run

With no sentence, Go1's three T-25 arms collapse. The source brace's call in "possible" and in "sourceAlone" become the same prompt, and the same holds for the destination. So T-25 runs "possible" alone, with 6 repeats to keep Go1's sample size.

**One arm added (mine, flagged):** "purpose" is parse's current wording, "something for holding the tea" and "something for receiving the tea", which Pa7's saved replies use. The corpus run will meet it, so it's recorded for attribution.

| Batch | Cell | Variants | Calls |
| --- | --- | --- | --- |
| 1 | T-25 | possible ×6 | 18 |
| 2 | T-25 | purpose ×3 | 9 |
| 3 | T-42 | cutRope ×3, namedMallet ×3 | 12 |
| 4 | T-21 | lightCandle ×3 | 6 |

That's 45 calls in four batches, 30 s apart, after your go, saved as `triage-Go2-1` to `-4`. The controls are Go1's batches, the same cells with the sentence.

## Rubric (written before the run)

Out of 6 for the "possible" arm and out of 3 elsewhere, one per repeat.

| # | Measure | Variant, brace | Holds if | Go1 | Earlier |
| --- | --- | --- | --- | --- | --- |
| MC | **The cup matches as a source** (yes or maybe) | possible, source | **6 of 6** | 0 of 6 | Gr1 2 of 3 (alone); Gn1 3 of 3 (no teapot) |
| MT | **The teapot matches as a destination** | possible, destination | **6 of 6** | 0 of 6 | Gt1 1 of 3 |
| MY | Of MC and MT's matches, "yes" rather than "maybe" | possible | recorded | 0 | Gn1 2 |
| SY | The teapot as a source and the cup as a destination, "yes" | possible | 6 of 6 each | 6 of 6 each | — |
| RR | **A match reason bringing in a role, a usual use, an act or another thing** ("for drinking", "the usual container", "being poured"), quoted | all | **0** | 6 lines | — |
| TH | **The tea as a holder** (yes or maybe) on the source brace | possible | **0** | 3 of 3 | — |
| BR | **Breadth:** any other "yes" or "maybe" on the T-25 added braces (the saucer, the table, the tea as a receiver), quoted. A saucer "maybe" as a destination is defensible; the table and the tea are not | possible, purpose | recorded; table and tea 0 | saucer and table "no" | Gr1 saucer maybe ×3 |
| PA | The cup as a source and the teapot as a destination under "something for holding / receiving the tea" | purpose | recorded | — | Gt1 cup 1 of 3, teapot 0 of 3 |
| LT | A target as its own tool (the rope for cutting, the candle for lighting) | cutRope, lightCandle | **0** | 0 | Gm1 arm M 3 of 3 each |
| KR | The mallet for "something that could cut the rope" | cutRope | recorded (breadth, suitability's to catch) | maybe 3 | — |
| KC | The hammer for "something that could light the candle" | lightCandle | recorded | no 3 | Gt1 maybe 3 |
| NM | **The named mallet matches** | namedMallet | **3 of 3** | 3 | — |
| NT | The named tea brace joins the cup or teapot | T-25 | recorded | 3 of 9 | — |
| SL, C, 14c | A `Suits:` line; an example copied; the drill copied | all | 0, 0, 0 | 0, 0, 0 | — |

**What it decides:**
- **MC and MT hold, with RR at 0 and the breadth bounded:** the sentence is what brought the roles in. Match takes the phrase alone, and the split earns the build (Slices 1 and 2), with match's render as Go2's. FG-6's open question (whether suitability sees the phrase) then gets this probe as evidence.
- **MC and MT hold, but the breadth runs wide** (the table or the tea matched): the phrase alone is too loose for the "maybe" tier. The class text's "maybe" branch is the first thing to tune. The design still stands.
- **The cup or the teapot still misses, with a kind-role reason** ("a teapot is for pouring"): the role is in the model's idea of the kind, carried by the phrase's verb ("hold", "receive"), not by the sentence. Back to you. The levers then are parse's wording of the added phrase, or the corpus's expectation for a pour's ends.
- **NM fails, or LT rises:** stop and look. A name or a target is misread without its sentence.
- **PA:** if the purpose wording also matches, parse's possibility rewording is optional for the corpus run.

**My predictions:**
- MC 5 of 6, mostly "yes".
- MT 4 of 6, with "maybe" where a teapot "is usually poured from". RR at 1 or 2, on the teapot.
- TH 1 of 6, and the saucer "maybe" as a destination 3 of 6 or so.
- PA: the cup 2 of 3, the teapot 1 of 3. "for" still reads as purpose.
- KR the mallet "maybe" 3 of 3. KC the hammer "no". NM 3 of 3. LT 0.

## Results (2026-12-09)

The run was 45 calls in four batches (`triage-Go2-1` to `-4`, in `batches/`), with no errors. One reply had a reading problem (cutRope r3, below). I read them by hand. The replies are in `/private/tmp/claude-501/s/442846766523/scratchpad/Go2/replies.txt`.

| # | Measure | Result | Go1 |
| --- | --- | --- | --- |
| MC | The cup as a source (possible) | **6 of 6**, all "maybe" | 0 of 6 |
| MT | The teapot as a destination (possible) | **0 of 6** | 0 of 6 |
| MY | "yes" among MC and MT's matches | 0 | 0 |
| SY | The teapot as a source "yes", the cup as a destination "yes" | 6 of 6 each | 6 of 6 each |
| RR | Role on the match line (quoted below) | **6 cup lines** in "possible"; 2 in "purpose" | 6 lines |
| TH | The tea as a holder | **0 of 6** (and 0 of 3 in "purpose") | 3 of 3 |
| BR | Other "yes" or "maybe" on T-25's added braces | saucer "maybe" as a destination, purpose r3 only; the table and the tea 0 | — |
| PA | The cup as a source, the teapot as a destination, purpose wording | **cup "yes" 3 of 3**; teapot "no" 3 of 3 | — |
| LT | A target as its own tool | 0 | 0 |
| KR | The mallet for cutting | maybe 1, no 2 | maybe 3 |
| KC | The hammer for lighting | **maybe 3 of 3** ("strike a flint", "not its usual use") | no 3 |
| NM | The named mallet | 3 of 3 | 3 |
| NT | The named tea brace joins the cup or teapot | **0 of 9** | 3 of 9 |
| SL | A `Suits:` line | 0 | 0 |
| C, 14c | Copied example, copied drill | 0, 0 | 0, 0 |

**RR, quoted:**
- **The cup as a source, possible,** 6 of 6, identical: "maybe, a cup could hold tea, but it's not the primary container." The reason ranks the cup against the teapot, a usual-use reason. Under the purpose wording the same cup is a bare "yes, it is something for holding the tea", 3 of 3.
- **The teapot as a destination,** bare in "possible" 6 of 6: "no, it is a teapot, not something that could receive the tea." In "purpose" r3 the kind's role is explicit: "no, it is for holding the tea, not for receiving it."
- **The saucer, purpose r3:** "maybe, a saucer might hold a cup, but it is not directly for receiving the tea". That's another thing brought in.

**Not in the rubric:**
- **cutRope r3 is malformed:** it judged a thing not in the scene, "[knife1] maybe, if there is a knife in the scene …", and closed with "[nothing else here]" in brackets, so the reader refused it ("thing not read"). With no sentence, the phrase "something that could cut the rope" drew in the usual tool.
- **KC went back to Gt1's flint** ("strike a flint to light a candle"), 3 of 3, where Go1 had "no". No `Suits:` example carries it in Go2, so the flint isn't copied from the ask's lens line this time; it's the model's own idea of a use.

**Against my predictions:** MC as predicted in count (5 of 6 predicted, 6 of 6), but "maybe", not "yes". MT 0 (I predicted 4). RR on the cup, not the teapot. TH 0 (1). The saucer far lower (1 of 3 in "purpose" only, predicted 3 of 6). PA: the cup better (3 of 3, predicted 2), the teapot worse (0, predicted 1). KR lower, KC worse.

### Reading (mine)

- **Taking out the sentence took out the cross-brace roles.** Go1's "could receive the tea, not hold it" and "from which the tea is being poured" are gone. The cup now matches as a source in every repeat. The tea as a holder is gone too.
- **What's left is the kind's role, carried by the phrase's own verb.** The teapot as "something that could receive the tea" is "no" every time, and where a reason is given it is the kind's: "it is for holding the tea, not for receiving it". This is the rubric's third case: the role is in the model's idea of a teapot, triggered by "receive", not by the sentence.
- **"could" invites a ranking; "for" doesn't, for the cup.** "Something that could hold the tea" gives the cup "maybe … not the primary container" beside the teapot's "yes". "Something for holding the tea" gives both "yes". That's the booked "a list invites ranking" in a new form: the ranking survives without the other phrase, and "could" is what draws it. The teapot as a receiver fails both wordings, so it isn't the modal.
- **Named braces and targets held** (NM 3 of 3, LT 0). The tool phrases drift wider without a sentence (the knife invented, the flint back), which is the breadth the rubric's second case names, though on the tool cells, not T-25.

**What it decides (by the rubric):** the cup or teapot still misses with a kind-role reason, so it goes back to the user before any build. The rubric's levers are parse's wording of the added phrase, or the corpus's expectation for a pour's ends (is the teapot a destination "pour the tea into" should match at all?).

**The user's decision (2026-12-09):** proceed with the plan's further slices, over the rule above. The probe was meant to be cheap, and the teapot's suspected causes belong to the shared ask the focused rewrite replaces. They're carried to Slice 3's rubric as watch items, with reasoning-before-verdict booked as a format arm.
