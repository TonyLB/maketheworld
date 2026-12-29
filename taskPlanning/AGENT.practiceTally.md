# Practice tally

**Durability: Keep** --- an instrument, not a task plan. **Delete it** if the [firing check](#is-this-instrument-firing) says it is not working.

Instrumentation for the repository's **practice lines**: the bold rules in each `AGENT.practice.md`, and in the docs that hold practice by exception ([`taskPlanning/AGENT.md`](AGENT.md), [`AGENT.designVariant.md`](AGENT.designVariant.md), [`AGENT.architecture.codeOrganization.md`](../AGENT.architecture.codeOrganization.md)). The form of a practice file: [root `AGENT.md`, Practice files](../AGENT.md#practice-files).

**This is a tally sheet, not a log. Its output is a rate.** An entry is a tally mark and is *deliberately* not self-explanatory: if it mattered, it recurred and changed a line; if it did not, its illegibility six weeks on is the correct outcome, not a defect to fix by writing more. **The moment an entry starts explaining itself it is competing with the work it exists to measure.**

**Why it exists.** Reconstructing process failures from committed documents is survivorship-filtered --- it can only see errors big enough that someone decided they warranted a plan edit, and misses entirely the ones generated and fixed inside a single commit. Those are the majority, and they are the class this file is for. **Bias toward the small and frequent, not the large and explained.** It covers all work in the repository, not design plans alone.

**What it cannot see:** a mistake nobody corrects is never logged, so hits undercount how often a line fails to fire.

## Rules

**The trigger is an event, not a judgement.** Log when the user corrects a claim, or when something already written turns out to be false. **Not** when it merely *feels* like a mistake was made: a sensor running on self-assessment misses exactly what it should catch, since the errors that go unnoticed are the ones that do not get logged. Only corrections are logged; there is no positive entry type.

**Where a correction goes.** A correction is logged here, not in an agent's memory. Where it also corrects a fact about the system, the fact is fixed in its own doc (contract, concepts or implementation) as well. A lesson enters a practice file by minting or changing a line from these entries, or directly when the user decides one. An agent's memory holds only three things: how to work with its collaborator (asking, committing, attribution); pointers to plan status; and pointers to practice lines that a placement review found weren't firing where the work happens. It belongs to one login, so a lesson kept there reaches no one else; a pointer names the line and when it applies, and never restates it.

**Write at the moment of correction**, in one line, and move on. End-of-session passes are where entries acquire narrative.

**Format:** `YYYY-MM-DD | line | one sentence`. *line* names the practice line whose cause the correction shares, as the file's path from the repository root and the rule's opening words (`AGENT.practice.md: Answer the question that was asked`), or `new` when no line states its cause. Name the line by cause, not by wording: the same mechanism under different words is the same line.

**A hit on a line is evidence that it did not fire.** When the third entry since a line's last change names it, review that line: **its placement first, then its wording.** Placement means moving the line to where the work happens, or adding a pointer to it from where the work starts: a command, an area's `AGENT.md`, or an agent's memory, which is loaded at the start of every session. Hits keep counting on the line either way, so a pointer that doesn't help shows up as the next three entries. The written fixes that kept failing here failed by placement (a rule at the top of a long file did not fire where the claim was written). When the line changes, its entries are deleted. **The third entry is the trigger, and it is self-announcing:** whoever writes it does the review, or opens it with the user, then; deferring it is how this file once reached 78 of 80.

**Three `new` entries sharing a cause mint a line.** Write it in the practice file at the level where the failure happens, in the form that file takes, and delete the entries. **Aggregate by cause, not by wording:** contributors to one cause can read nothing alike, and only reading entries against each other finds them.

**A line is retired by argument, not by count.** No hit rate decides it.

**Cap: 80 entries.** Adding the 81st **evicts the oldest**, silently. It is a backstop: entries mostly leave by changing or minting a line.

## Entries

Newest at the bottom. Live corrections only --- never seeded from document archaeology, which is the method this file exists to replace.

| Date | Line | Entry |
| --- | --- | --- |
| 2026-09-09 | `new` | The presence plan's closed PH0 checklist still carried 16KB of superseded briefs --- a quarter of the corpus file it produced --- because the graduation litmus had only ever been applied to decision rows, never to a phase |
| 2026-10-07 | `new` | Rekeyed captures on (room, point) with the point named by action id; user: captures are steps in the kernel sequence, so position is the array's, not the id's. Ids are just unique; position matters only at insertion. |
| 2026-10-07 | `new` | Argued `put the coins hurriedly into the pouch` would carry manner on the fast path because `matchContainmentPreposition`'s word-boundary regex tolerates "hurriedly into"; user: deterministic templates don't recognize manner. Leniency of a match is not a route; manner is open language and moves with the LLM Plan fallback. |
| 2026-10-19 | `new` | Wrote a corpus whose stated form was S1 to S2, and in Groups 2 and 3 described operations and views ("X out of B as A sees it", "both chests stop seeing it") and folded in requests with no S2; the user pointed out those groups did not state start and end states. Wrote the form, then wrote cases in the shape of the moves they were meant to test |
| 2026-10-23 | `new` | Proposed QR-4's qualifier as a nested `objectSpan` field storing only the player's phrase, with the relation collapsed at evaluation; the user flagged it as painting into a corner (one qualifier per span, meaning not represented). |
| 2026-11-07 | `new` | Wrote a drive probe as predicting a specific winner ("high gives the sloths"); high drive drives something unpredictable on either polarity, so only the presence of exposition is gradeable. |
| 2026-12-09 | `new` | Said the saucer gap "belongs to the relational work"; the user asked whether it needs that work or the prompts must respect their unary limit. The latter: under TP-11 the unary answer is "no, it is a saucer", so the miss is match reasoning relationally, a prompt failure inside Slice 4. |
| 2026-12-09 | `new` | Read "draft Fm2b as the deletion" as deleting Fm1's whole holds sentence; the user meant my proposed second sentence, keeping the first clause. My own proposal had said "the sentence removed" without naming which; a run (156 calls) went on the misread. Name the exact text an edit removes. |
| 2026-12-10 | `new` | I proposed Fm3e as tightening "partial match by description" and sending doubt to "borderline kind", with "partial match by kind" booked for later; the user asked why the two kind templates wouldn't go together, since they're complementary. The misrouted lines (T-38's tea, T-36's lamp) weren't doubt about whether the thing is of the kind: they were a gap in specificity between the phrase and the thing, put in the description field. Mine sorted the templates by cost and evidence; the kind field's "maybe" templates define each other's boundaries, so they're one design change. |
| 2026-12-17 | `AGENT.practice.md: Trace an unclear field to the decision that made it` | Said the steel thread would answer JF-8 "in code nobody chose"; the user: the steel thread exists to start building the try-to-persist prompt, JF-8's option 3. |
| 2026-12-18 | `new` | Lifted the fixtures' whole-world fold into production-safe code as the command tools' world, and wrote that stage 4 would assemble it from every shard ("booked there", which it wasn't), without reading `ludicCache`'s direction; the user asked whether it would fight the stored-to-a-depth, attention-kept cache. It would have at the world seam, which is now recorded. Before building on another area's mechanism, read where that area is going, not only what it does today. |
| 2026-12-19 | `AGENT.practice.md: A restatement of someone's design must keep its outcomes` | Wrote L-9 as "carry out the command by moving the thing it acts on"; the user: the action happens in narration, and `move` updates the durable record, not enacts the command. |
| 2026-12-20 | `lambda/ephemera/calibration/AGENT.practice.md: A draft loop is expected to run long` | Counted thingOnAThing's draft budget down as a lifetime ("four of five spent", "the last draft"); the user: a budget is a review interval, and stopping is a review's decision. |
| 2026-12-20 | `AGENT.practice.md: A restatement of someone's design must keep its outcomes` | Draft 10's end test "the scene shows where the command leaves things" framed the job as positions; the user: TP-8's breaking-as-a-move is that sentence followed literally. |
| 2026-12-21 | `lambda/ephemera/llm/AGENT.practice.md: When a stated rule is steadily violated, look for a stronger competing instruction` | Read run 20's "can't show the action" refusals as my e20 sentence's and proposed a symptom fix; the user: diagnose the leak first; run 19 already had them, from e19's "the record shows the command". |
| 2026-12-21 | `lambda/ephemera/calibration/AGENT.practice.md: A draft budget is a review interval, not a lifetime` | Runs 22 to 26 each diagnosed from the latest run alone and proposed the next fix (four new pieces, 3 to 9 of 18); no cross-run review called. The user named the pattern. |
| 2026-12-22 | `AGENT.practice.md: A restatement of someone's design must keep its outcomes` | CS-1 answer proposed refusing a `criteriaMet` on a refused dependency and kept `finish`/`cannotRecord` as a third tier; the criteria-state design already said the criterion stays open and the outcome is code's. |
| 2026-12-22 | `taskPlanning/AGENT.md: Follow the root Getting Started pattern for complex tasks` | The criteriaState sub-plan was written without a Getting Started; the user noticed when asking me to follow it. |
| 2026-12-22 | `AGENT.practice.md: An empty search is not absence` | Said run 30's output had no traces from a compact-JSON grep on a pretty-printed file; built the reading on a fresh probe with different criteria; the user asked how to get the trace, and the traces were in the run's file. |
| 2026-12-23 | `AGENT.practice.md: A fact read from one case is not a claim about the shape` | Proposed that under LS-1 (b) the classifier's line becomes "changes a position", read off a corpus of mostly moves; the user named the cup's break, lasting with no position change, which that line would drop silently. |
| 2026-12-23 | `AGENT.practice.md: Find what a restriction, cost or structure was drawn against` | Argued (twice, and again today) that an ActionPlan class needs a codec at every node edge, from codeOrg's Costs (bus, Dynamo, Immer); the user asked whether plan data crosses at all: models get renders and give change blocks, plans pass in memory, and only the corpus roots and recorded outputs are JSON. |
| 2026-12-24 | `AGENT.architecture.codeOrganization.md: Judge growth by forward demand` | Called the plan's writers "only settings, no hidden family" from today's options bag and wrapper code; the user's restatement showed a fixed set of questions each writer answers (reply form, scope, permissions, author, after-checks, side outputs), with more writers booked. |
| 2026-12-26 | `new` | Wrote "a study variant runs its stored draft as it is, not laid over the built-in configuration"; the user asked why, and the code lays the draft over its base once, at writing, and stores it whole. |
| 2026-12-26 | `AGENT.architecture.codeOrganization.md: Which axis grows?` | Argued persist's id schemes as a class family; the user's questions showed two small answers, one consumer and a closed three-valued union, the table case; withdrawn. |
| 2026-12-26 | `AGENT.architecture.codeOrganization.md: Extend an existing primitive before adding one` | Proposed the checklist marks as one map keyed by path; the user: a field inline on the step, as `effect` already was, is the pattern in place. |
| 2026-12-29 | `lambda/ephemera/calibration/AGENT.practice.md: A run's facts come from its record` | Put a one-word call's ~550 ms down to reading ~1,500 prompt tokens; the user asked why a cached read would be slow, and the record's own sweep (1,554 uncached tokens, 162 out, 631 ms) shows reading is cheap: a fixed per-request floor, inferred. |

## Is this instrument firing?

**The check: lines minted or changed against entries logged.** Zero for a couple of weeks has two causes with opposite fixes --- **nothing genuinely recurs** (delete this file; the hypothesis was wrong), or **entries are being named by wording rather than cause**, so no line reaches three (reread the entries against each other). It never means the work is going well.

**A quiet file is a failed instrument, not a clean bill of health.** The reasoning trails in `taskPlanning/lambda/ephemera/dataSource/positions/` are the worked example: 429 KB written, cited roughly ten times less densely per KB than any sibling companion class, and never a signal to anyone.
