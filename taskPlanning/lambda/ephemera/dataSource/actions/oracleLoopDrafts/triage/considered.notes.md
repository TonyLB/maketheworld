# Triage grounding: why the listing flips, and the Considered proposal

From the [triageGroundingReader plan](../../AGENT.triageGroundingReader.planning.md), after [G15](G15.notes.md) and [G16](G16.notes.md) (2026-12-01). This is a diagnosis written with the user, after G16's test failed. It replaces drafting change after change to see what moves T-24. The reading is mine, on the user's questions. The proposal it leads to is GR-6 on the plan, open for the user.

## What the data can tell us

- **Temperature is 0.1** (`PROBE_TEMPERATURE`, fixed in code). Repeats are mostly, not fully, identical (calibration AGENT.md), so "4 of 4 against 0 of 4" is closer to one observation per draft than four.
- **T-24 is the only cup-ambiguity cell.** So each draft gave about one bit on the question at stake.
- **Each draft changed more than one thing:** the block, the examples and the Task's wording. That is why the drafts read as fidgety, and why no draft told one cause from another.

## Where the decision happens

The first handle on T-24's `Named:` line, and what follows it:

| Draft | `"the cup":` |
| --- | --- |
| G15a, G16 (8 replies) | `[cup2]`, and stop |
| G15b (4 replies) | `[cup2] or [cup1]` 3, `[cup1] or [cup2]` 1 |
| G13b, G14 (11 written) | `[cup1]`, and stop |
| G11 (4 replies) | `[cup1] or [cup2]` and the like |

**Settling is not a judgment that one cup is meant. It is whether "or" follows the first handle.** At temperature 0.1, generation nearly always takes the likeliest next token. If "or" and ";" are close at that point, any change to the prompt can flip all 4 replies at once, and the flip says little about the change.

**The hypothesis:** the listing rests on a near-tie between two tokens. A test of it is open, pending a temperature option: at a higher temperature, the rate of listing both cups should sit between the extremes on G15a and on G15b alike.

**Not settled:** why a block or a finished-step sentence would tip the tie. "Reasoning before an answer converges" is a guess about Micro's training I can't check (the user's challenge). The local pulls that can be checked sit in every draft:
- the Role's "as the player ordinarily means it";
- the examples settling 7 entries of 8;
- the Task's entry sentence, singular first.

## The proposal: code counts the verdicts (the user's framing, 2026-12-01)

If the listing hangs on a near-tie, no wording holds it steadily. So change what Micro is asked to decide.

- **Each candidate gets its own verdict,** a yes or a no with a reason, so that continuing the list commits Micro to nothing.
- **Code counts the yeses into the entry:**
  - one yes gives the handle;
  - several give the joined form;
  - none gives an improvised handle.

  That counting is the same mechanical work code does building `says`.
- **Every link between words and things stays Micro's.** Code never connects "something sharp" with a knife (the user's point).
- **For a reference by kind** ("the cup"), code may propose the candidates by looking up the kind in the scene, over-generating, and Micro's verdicts strike them.
- **For a description** ("something sharp", "something to pour it from"), the candidates and the verdicts are both Micro's.
- **The set is bounded by what one might reach for,** not by the whole scene (the user: no cross product of every thing against every brace).

## The reread: what the remarks show (no calls)

**What was read:** every `Named:` line (and G11's `Needs:` lines) in the saved batches of G11, G13b, G14a, G15a, G15b and G16, about 240 lines. 37 distinct remarks name a thing struck ("not [x]", "neither … nor …"): 36 on `Named:` lines, one on a G11 `Needs:` line.

**1. Recall is good.** On the rows at stake, the right candidates come up every time, chosen or struck:
- T-24's other cup: `[cup2] (not [cup1], which is on [table1])`;
- T-25's `[cup1]` and `[teapot1]` on every reply;
- T-10's `[teapot1]` wherever a source is written.

**2. The set stays small.** Most remarks name one thing, a few two. Only T-27 in G15b drifted towards the whole scene, striking the candle, cup, saucer and table one by one. But remarks come unprompted on only about 15% of entries, so a considered set has to be asked for.

**3. The verdicts are the weak point, in one pattern: a thing is judged by what it is for, not by whether it could do it.**
- "not [teapot1], which holds tea but is not used for pouring"
- "neither [cup1] nor [teapot1], which hold it": holding the tea is taken as a reason it can't be poured from, the exact inverse.
- "not [cup1], which is for drinking"; "not [candle1], which is for lighting"
- "not [cloth1], which is not mentioned"; "not [spoon1], which is not mentioned"
- "not [cup1], which is on [table1]", for T-24: a scene fact with no bearing on what is meant.

This is the chest example's remark used as a template: "not [spade1], which is for digging". It teaches striking a thing for its usual purpose. **The pour-source regression of G15 and G16 is likely this same mechanism.** G15's chest example became `improvised (not [spade1], which is for digging)`, and the containers were then struck "for" what they hold.

**4. The remarks contradict their own entries, so they are filled from the template, not judged:**
- `[cup1] or [teapot1] (not [teapot1], …)`
- `[mug1] (not [mug1], which holds it)`
- `[teapot1] (lid of [teapot1]) or improvised (not [teapot1], …)`

## What follows for the experiment

- **The premise holds:** asking for a considered set should not invite the whole scene, and the right candidates come up.
- **The verdicts will be only as good as the criterion the examples teach.** Code would faithfully count wrong verdicts, so the examples must model verdicts on ability to do the need:
  - `[cup1]: yes, it holds tea, so tea can be poured from it`;
  - `[spade1]: no, it cannot turn a lock`.

  No example should strike a thing for its usual purpose.
- **The rubric grades the verdicts, not only the listing:** whether each yes or no is right against the scene. That is a rubric part no draft has had.
- **One cheap test sits inside this:** the chest remark alone, reworded on G15b to strike the spade on ability. It tests whether "which is for digging" is the pour-source regression's single cause.
