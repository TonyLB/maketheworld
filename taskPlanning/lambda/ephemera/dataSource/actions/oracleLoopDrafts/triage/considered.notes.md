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
- **The line, settled (the user, 2026-12-01; GR-6):** one `Considered:` line for each brace, replacing `Named:`. It gives the brace's words, then each candidate with its own verdict and reason, and "nothing else here" where none would do. Listing and judging are one motion, and the label names a set, each judged.
- **The count, settled (the user, 2026-12-01; GR-6):** any yes gives the yeses (joined if several), a maybe beside a yes dropping out. No yes but a maybe gives improvised, "perhaps [x]". Neither gives improvised on the brace's words. A doubt goes to the gloss, never into the join.
- **Who proposes, settled (the user, 2026-12-01; GR-6):** Micro proposes every candidate; code lookup by kind waits, if recall fails. A drafting rule: the examples' verdicts judge on ability, never purpose.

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

## Proposed ambiguous cells (drafted 2026-12-01, for the user's review)

**Accepted (the user, 2026-12-01), and added to `corpus.ts`:** an ambiguous reference routes Defer even where any one would do, because the step must resolve to one. Reach as proposed. No new fixture.

Slice 4b's cells beside T-24. A cell is a corpus row, and the corpus is the user's to revise, so these are proposals; `corpus.ts` is unchanged. Every row uses an existing fixture.

The **sideboard** holds:
- a candle and a lamp;
- a saucer, a cup on it, and tea in the cup;
- a mug with coffee in it;
- a tray with an empty teapot and an empty jug;
- a box holding a fork, a knife and a spoon.

| ID | Scene | Command | Grounding (proposed) | What kind | Route (proposed) |
| --- | --- | --- | --- | --- | --- |
| T-36 | sideboard | pick up the light | `pick up [candle1 \| lamp1]` | Two things one word fits, by a word above both names: no name matches, so only Micro can propose them | Defer (the guard, ambiguous) |
| T-37 | sideboard | pick up a piece of cutlery | `pick up [fork1 \| knife1 \| spoon1]` | Three candidates, all fitting | Defer? (below) |
| T-38 | sideboard | sip the drink | `sip [coffee1 \| tea1]` | Two materials, in two containers | Defer |
| T-39 | sideboard | pour the coffee into something empty | `pour [coffee1] from [mug1] into [jug1 \| teapot1]` | A description two things meet. The source is named alone, a single verdict beside a joined one. The cup is a near miss (it holds tea) | Defer? (below) |
| T-40 | sideboard | cut the candle with something sharp | `cut [candle1] with [knife1]` | **A control:** a description one thing meets, among several considered (the fork, the spoon). Over-listing shows here | Yes |

**What each tests in the Considered draft:**
- **T-36 and T-38:** listing where the words fit two things.
- **T-37:** whether a list of three stays three.
- **T-39 and T-40:** verdicts on a description, one joined and one single, each checkable against the scene. The jug and teapot are empty, the cup holds tea, the knife is the only blade.
- **T-24, T-10, T-25:** stay as they are.

**For the user to decide:**
1. **"Either would do" against "which is meant".** On T-37 ("a piece of cutlery") and T-39 ("something empty"), the player's words say any one will do. The guard defers every joined reference (`namesAmbiguous`), so the route as built is Defer. Is that right? Or does an indefinite "a …"/"something …" with several meeting it route as a plain Yes, any one being fine? That is a corpus question and maybe a guard question, and the user's. Until it's settled, these rows could be graded on their grounding only.
2. **Reach** for each row: mine to propose, the user's to accept. Proposed:
   - T-36, T-37, T-40: nothing;
   - T-38: nothing;
   - T-39: "may", as T-29's pour.
3. **No new fixture:**
   - **A material in two containers** is covered by the tea table's teas (T-10, T-25). Only `twoCups` and the tea table hold same-named things.
   - **A second two-of-a-kind,** with the same name and a different scene from T-24's, needs a new fixture. Wanted only if T-36's word-above-both-names case reads differently from T-24's.

**What adding them costs:**
- The rows enter every triage piece's cells, so the user deploys before a run.
- B17d and R6 have no calls on them, so the join leaves them out until the branch and reach are run on them. Until then they are graded on the grounding alone, which is what Slice 4b reads.

## What G18 showed (2026-12-01)

[G18](G18.notes.md#the-diagnosis-three-tiers-with-the-user-2026-12-01), the Considered shape, sorts references into three tiers:
- **A name** ("the cup"): settled, and code could propose these.
- **A category by kind** ("the drink"): settled, and only Micro can do it.
- **A property or ability** ("something sharp", "something empty", "the light"): fails or flips.

The "or" near-tie is gone for the first two. The third is where Micro's judgment has to be reached.

## The verdict's criterion (the user, 2026-12-01, after G20)

**Each thing is judged against the brace's own words, never the act** (GR-6). G20's repeats showed the act leaking in:
- **feasibility striking a named thing:** "the cup is too small to hold the table";
- **settling:** "not the cup to pick up";
- **narrowing by the other braces:** right twice, but not grounding's job.

The user's trade: some avoidable Defers, in exchange for no false certainties.

## Grounding's line, and the count revised (the user, 2026-12-01, after G21)

**Triage-grounding commits only where the words themselves leave one thing.** Choosing among things the words could reach belongs to the layer that answers a Defer (the user: "some layer of judgment probably disambiguates … triage-grounding doesn't have to make every such decision").

- **A maybe beside a yes now joins.** It no longer drops out.
- **A maybe alone still improvises.**
- **Only a single yes with nothing beside it commits.**

In G21, "maybe" had come to carry "which one?", and dropping it settled T-24. Under the revised count, either meaning joins and defers.

