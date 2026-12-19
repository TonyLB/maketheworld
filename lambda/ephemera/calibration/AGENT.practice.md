# Ephemera calibration --- practice

**Read [`llm/AGENT.practice.md`](../llm/AGENT.practice.md) first:** anything true of prompts and replies in general is there. This file records **practice** specific to measuring and tuning: running drafts, reading batches, and deciding what to keep, each lesson as a rule with its reason. Repository-wide practice: [root `AGENT.practice.md`](../../../AGENT.practice.md). Findings measured on Nova Micro, with their evidence: [Writing prompts for Nova Micro](AGENT.md#writing-prompts-for-nova-micro), whose *Running and reading a batch* holds the batch rules not repeated here (one change per draft; independent arms from a common base; name each failure's mechanism).

## Running drafts

- **A draft loop is expected to run long.** Prompts here have reached their forty-fifth draft. Each draft finds out *what* a failure is, not whether the approach survives: two drafts exposing two different mechanisms are the loop working. Raise an exit only when the levers are exhausted or a batch shows a structural impossibility, never on a count of failures, and don't move to a downstream piece until its inputs are what it needs.
- **Keep runs small; the reading is the cost.** Pick the fewest cells and repeats that can separate the thing tested; model calls are cheap, reading and grading the results is not. Results go to a file, read with `jq` and by hand only where the rubric points, never pasted into the conversation. Iterate on single runs against the mark; sample more broadly only when deciding a keep ([graph harness](graphHarness/AGENT.md)).
- **A first tuning of an optional feature needs no verdict.** Report what a batch shows, without a keep-or-drop framing, and offer further probes as things to try. Only a change to a built prompt faces the replacement rule.

## Grading

- **A rubric or look-for restates what its piece is responsible for: hold it to the design** (a pointer to root [`AGENT.practice.md`](../../../AGENT.practice.md), "A restatement of someone's design must keep its outcomes"; 2026-12-19). Write it from the piece's scope or contract section, and find a case where your criterion and the design would differ: a case graded on a job that is another piece's is a departure.
- **Generators are read by hand.** The more creativity a piece is asked for, the less a closed rubric can read it, and a rubric code can grade pulls the prompt toward what it can see. Write the look-fors before the batch; code checks only form. "By hand" means Claude reads the replies against the look-fors and writes the aggregate as prose in the draft's notes (counts per aspect, the mechanisms, a verdict marked for review), and the user reviews it. Closed-answer pieces are still tallied by code.
- **Your own added bounds stay marked beside the reviewed look-fors.** List them separately, grade both, and lead with the reviewed one. A self-added bound read as the bar steers every diagnosis and draft toward your criterion. When a piece outgrows its parity bar, propose handing it back with the new failures booked rather than another draft.
- **Grade a method by how the thing is ordinarily done.** Lifting a glued teapot to pour is the right method; a scene rule that would stop it is the rule cell's business, not the method's. Before counting a defect, check it for a scene rule being silently enforced, and don't grade a piece on proposals outside its authority.
- **A composition's grade counts the whole's outcomes.** An arm's own health (its malformed replies, its accuracy) belongs to its piece-wise batch. In the whole's output an arm appears only as attribution beside a specific miss. Don't add counts by analogy with neighbours.

## Keeping

- **Keep a whole fix of a small problem.** A draft that takes a named mechanism to zero, worsens nothing else and leaves the remaining misses named is kept as the prompt to beat, even when its totals tie: a small problem can't move totals, and the noise rule judges totals, not mechanisms.
- **One keep per configuration.** A keep stands for a nameable decision; reruns of one configuration teach what the notes already hold. Record their spread in the notes, or measure it fresh with a sample.
- **Confirming and recording are different acts.** A sample confirms (is it luck?) and its summary is written beside the run; a kept run records the mark later drafts compare with. Before keeping anything, ask which act it serves, and check a record's new field against the record's stated principle.
