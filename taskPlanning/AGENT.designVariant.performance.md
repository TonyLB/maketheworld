# Design-variant performance tally

**Durability: Keep** --- an instrument, not a task plan. **Delete it** if the [firing check](#is-this-instrument-firing) says it is not working.

Instrumentation for [`AGENT.designVariant.md`](AGENT.designVariant.md). Paired with [`AGENT.designVariant.tuning.md`](AGENT.designVariant.tuning.md), which holds the fixes this file motivates.

**This is a tally sheet, not a log. Its output is a rate.** An entry is a tally mark and is *deliberately* not self-explanatory: if it mattered, it recurred and was promoted to a pattern; if it did not, its illegibility six weeks on is the correct outcome, not a defect to fix by writing more. **The moment an entry starts explaining itself it is competing with the plans it exists to measure.**

**Why it exists.** Reconstructing process failures from committed documents is survivorship-filtered --- it can only see errors big enough that someone decided they warranted a plan edit, and misses entirely the ones generated and fixed inside a single commit. Those are the majority, and they are the class this file is for. **Bias toward the small and frequent, not the large and explained.**

## Rules

**Cap: 80 observations.** Adding the 81st **evicts the oldest**. Eviction is silent, needs no justification, and is the mechanism rather than a concession to it --- adding costs dropping, which is the only pressure here that does not depend on restraint.

**The trigger is an event, not a judgement.** Log when the user corrects a claim, or when something already written turns out to be false. **Not** when it merely *feels* like a mistake was made: a sensor running on self-assessment misses exactly what it should catch, since the errors that go unnoticed are the ones that do not get logged.

**Write at the moment of correction**, in one line, and move on. End-of-session passes are where entries acquire narrative.

**Positive observations must be counterfactually interesting.** *"Went fine"* is non-information that evicts signal. Log a good result only when it is attributable to a live tuning proposal (`win`), or when a live pattern predicted trouble and none arrived (`miss`) --- and the second is the most valuable entry type in this file.

**Format:** `YYYY-MM-DD | tag | one sentence`. For `miss` and `win`, name the pattern or proposal it bears on.

## Tags

Closed set. `other` accumulating three lookalikes mints a new tag; nothing else does.

| Tag | Means |
| --- | --- |
| `stale-premise` | A row or bullet asserted a fact about shipped code that was no longer true |
| `vocab-drift` | A verdict was read in a vocabulary later than the one it was written in |
| `framing-inherited` | A step was quantified over the shape of the document that raised it, not the structure the system uses |
| `fork-manufactured` | A question was opened as a choice when a convention or an answer already existed |
| `bulk` | A row or section grew past readability; edits to it hid each other |
| `overbroad-inheritance` | A restriction, blocker, or citation was carried at a coarser grain than its own stated justification supports |
| `source-unread` | A verdict about a cross-reference was formed without reading the referenced text in full --- not opened at all, or read truncated |
| `proxy-read` | A claim about a thing was asserted from a proxy for it --- its name, or a summary of it --- without opening the thing itself |
| `trigger-untested` | A re-open trigger or falsifier was attached without testing its condition against the thing it is supposed to trigger |
| `miss` | A live pattern predicted a failure that did not occur |
| `win` | A live tuning proposal demonstrably prevented or caught something |
| `other` | None of the above |

## Observations

*Empty. Entries start here, newest at the bottom. This buffer captures live corrections --- it is deliberately **not** seeded from document archaeology, which is the method it exists to replace.*

| Date | Tag | Observation |
| --- | --- | --- |
| 2026-09-09 | `bulk` | The presence plan's closed PH0 checklist still carried 16KB of superseded briefs --- a quarter of the corpus file it produced --- because the graduation litmus had only ever been applied to decision rows, never to a phase |
| 2026-10-07 | `other` | Rekeyed captures on (room, point) with the point named by action id; user: captures are steps in the kernel sequence, so position is the array's, not the id's. Ids are just unique; position matters only at insertion. |
| 2026-10-07 | `other` | Argued `put the coins hurriedly into the pouch` would carry manner on the fast path because `matchContainmentPreposition`'s word-boundary regex tolerates "hurriedly into"; user: deterministic templates don't recognize manner. Leniency of a match is not a route; manner is open language and moves with the LLM Plan fallback. |
| 2026-10-19 | `other` | Wrote a corpus whose stated form was S1 to S2, and in Groups 2 and 3 described operations and views ("X out of B as A sees it", "both chests stop seeing it") and folded in requests with no S2; the user pointed out those groups did not state start and end states. Wrote the form, then wrote cases in the shape of the moves they were meant to test |
| 2026-10-23 | `other` | Proposed QR-4's qualifier as a nested `objectSpan` field storing only the player's phrase, with the relation collapsed at evaluation; the user flagged it as painting into a corner (one qualifier per span, meaning not represented). |
| 2026-11-07 | `other` | Wrote a drive probe as predicting a specific winner ("high gives the sloths"); high drive drives something unpredictable on either polarity, so only the presence of exposition is gradeable. |
| 2026-12-09 | `other` | Said the saucer gap "belongs to the relational work"; the user asked whether it needs that work or the prompts must respect their unary limit. The latter: under TP-11 the unary answer is "no, it is a saucer", so the miss is match reasoning relationally, a prompt failure inside Slice 4. |
| 2026-12-09 | `other` | Read "draft Fm2b as the deletion" as deleting Fm1's whole holds sentence; the user meant my proposed second sentence, keeping the first clause. My own proposal had said "the sentence removed" without naming which; a run (156 calls) went on the misread. Name the exact text an edit removes. |
| 2026-12-10 | `other` | I proposed Fm3e as tightening "partial match by description" and sending doubt to "borderline kind", with "partial match by kind" booked for later; the user asked why the two kind templates wouldn't go together, since they're complementary. The misrouted lines (T-38's tea, T-36's lamp) weren't doubt about whether the thing is of the kind: they were a gap in specificity between the phrase and the thing, put in the description field. Mine sorted the templates by cost and evidence; the kind field's "maybe" templates define each other's boundaries, so they're one design change. |

## Patterns

**Minted at 3 hits.** On minting, the contributing observations are **deleted** from the buffer above --- consolidation is net-negative in lines or it did not happen. **Cap: 12.**

**Mint when the third hit lands, not when the buffer fills.** The 2026-09-15 pass found the buffer at 78 of 80 **because minting had been deferred four separate times** --- three entries wrote *"consolidation is the user's call"* and stopped, so the one mechanism that returns slots was gated on the one event that never arrives on its own. **The third hit is the trigger and it is self-announcing**, since the entry that reaches the threshold is the entry that notices it. **Aggregate by cause, not by tag.** That pass's larger mint had contributors scattered across five tags and no per-tag count ever reached three; the cross-tag cause was reachable only by reading the entries against each other, and [the Source-unread row had already named the failure](#patterns) --- *"tagged for its consequence rather than its cause."*

**Every row carries hits and misses.** A pattern written down creates a bias toward noticing it, which is useful for recall and is also how a minimal primitive accumulates post-hoc justification. A pattern at 12 hits / 40 misses is an availability effect. **Decay is by hit rate, not by age:** a pattern whose misses overtake its hits is deleted, not archived.

**Exit is deletion.** A pattern that clears the [admission bar](AGENT.designVariant.md#what-it-takes-to-add-a-rule) and becomes a rule is removed from here, with no copy retained.

*Empty since 2026-12-16: all seven rows exited to practice files (root, `taskPlanning/`, design variant) in the practiceDocs plan's slice 2.*

| Pattern | Hits | Misses | Since | Provenance |
| --- | --- | --- | --- | --- |

## Is this instrument firing?

**The check: patterns minted against observations logged.** Zero for a couple of weeks has two causes with opposite fixes --- **nothing genuinely recurs** (delete these two files; the hypothesis was wrong), or **the tags are too fine-grained to reach three** (merge tags). It never means the design work is going well.

**A quiet file is a failed instrument, not a clean bill of health.** The reasoning trails in `taskPlanning/lambda/ephemera/dataSource/positions/` are the worked example: 429 KB written, cited roughly ten times less densely per KB than any sibling companion class, and never a signal to anyone.
