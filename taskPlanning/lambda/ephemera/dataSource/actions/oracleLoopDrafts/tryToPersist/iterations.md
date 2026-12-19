# Try-to-persist drafts: problems, proposals and what was tried

Owned by the [oracle loop plan](../../AGENT.oracleLoop.planning.md), like the drafts beside it, so it carries across episodes of tuning the try-to-persist executor. An episode's plan pulls from the library and writes to the ledger. The first episode is the [thing-on-a-thing plan](../../AGENT.thingOnAThing.planning.md) (2026-12-18). The shape is the exploratory one the oracle drafts trialled ([`../iterations.md`](../iterations.md)).

- **Problems** say what is wrong, where it shows, and what "solved" means. A problem is solved when its cases come out right and no other case of the `tryToPersist` study does worse than the mark. A draft that turns up a new problem adds a row.
- **Library** entries are one change each, so one entry is one draft (or, for a probe, one run that changes no wording). Add ideas freely, with their source; don't argue an entry before trying it.
- **Ledger:** one line per run. The detail is in the draft's `.notes.md`; a run read for its traces keeps them, trimmed (the scene after each move cut), as `<draft>.traces.json`.
- **A draft** is `<draft>.wording.json`, the executor's whole wording (instruction and tool descriptions), put in arm `onThing`'s `attempt` configuration by `graph-arm tryToPersist onThing draft attempt <draft> --variant <name>`. Start from [`persist1.wording.json`](persist1.wording.json), today's wording.
- **Runs** are on the harness's `tryToPersist` study, arm `onThing` (branched from `persist1`, 2026-12-18). Decoding is greedy (temperature 0, `topK` 1), so one run a case shows its behaviour, and any change of wording is a new prompt for every case: every draft runs all the cases.

## Problems

| ID | Problem | Shows on | Solved when | Status |
| --- | --- | --- | --- | --- |
| PR-1 | **A thing on a thing is not moved directly.** The executor moves the thing under it first (the saucer), or decides the tools can't do it. The belief is stated outright in round 1's thinking, before any tool has answered: "the tools do not allow for direct movement of one object onto another" (TP-2), "the tools do not directly support moving an object from one object to another" (TP-7), "the tools do not have a direct way to pick up an object, so I will move the saucer to me first, and then the cup will follow" (TP-6), "the cup is on the saucer which is on the table. Therefore, I need to move the saucer to the table" (TP-1) | TP-1, TP-2, TP-6; stated on TP-7, which acts rightly anyway (run 0). TP-14 and TP-15, `In` (run 1). Not TP-12 ("Take the cup", moved directly) or TP-13 | TP-2 and TP-6 right; TP-1 with no move of the saucer; TP-14 and TP-15 with no move of the container; no case worse than run 1 (TT-2) | Open |
| PR-2 | **`how` left out on a move to a thing.** Each costs a refused call and a round ("Say whether [cup1] goes on or in [table1], with how."). It matters to the bar: TP-1's best is three rounds (the move, `finish`, the closing turn), so TT-2's "3 or fewer" leaves no room for a refused call | TP-1: 2 of its 4 moves (run 0); TP-13: 1 of 2 (run 1) | No `how` refusal on any case | Open |
| PR-3 | **A refusal's reason isn't acted on.** Told "[saucer1] cannot go onto or into [cup1], because [cup1] is [saucer1] itself or is on or in it.", the executor gives up rather than taking the cup off first; the case accepts the cup to you or the floor, then the saucer onto it | TP-2 (run 0), after PR-1's move of the saucer to the floor | TP-2 right | Open: may go with PR-1, since TP-2's first move is PR-1's |
| PR-4 | **The grade misses a host moved and put back.** `placed` leaves out a thing whose last move returns it to the host it started on, comparing the host but not on or in. TP-14 moved the box to you and back *in* the sideboard (it began *on* it), and is graded right | TP-14 (run 1) | A host moved at all, or returned the wrong way, shows in the grade; or the by-hand reading keeps it, as now | Fixed in code (the user chose option (a), 2026-12-18): `placed` v2 lists every thing moved, one put back too; no `persist1` case changes. Takes effect on the next deploy (the readout runs in the lambda); then TP-14 grades wrong and run 1 is 10 of 16 |

## Library

| ID | Try | For | Source | Status |
| --- | --- | --- | --- | --- |
| L-1 | `move`'s carry sentence from the mover's side: "What is on or in the moved thing goes with it" reworded so it also says the thing on top can be moved alone ("Moves one thing, and whatever is on or in it, from where it is to a new place …") | PR-1 | Mine (the plan) | Untried |
| L-2 | The carry sentence out of `move`'s description: the scene already states it. Measures whether the description is the competing instruction | PR-1 | Mine (the plan) | Untried |
| L-3 | The instruction names the method: "Move the thing the command names." or "Move each thing to where the command says, starting from where it is now." | PR-1 | Mine (the plan) | Untried |
| L-4 | An example in `move`'s description: "such as move [cup1] to [table1] with how on, taking [cup1] off [saucer1]" | PR-1, PR-2 | Mine (the plan) | Untried |
| L-5 | The refusal's wording: the answer to a refused move names what to move instead | PR-3 | Mine (the plan) | Untried. Run 0 shows the belief before any refusal, so a refusal doesn't feed PR-1; this is now PR-3's. Not a draft as things stand: the tools' answers are code, not wording (Slice 1), so it needs them made configurable, or a deploy |
| L-6 | The scene's consequence line ("When [saucer1] changes its position or orientation, [cup1] moves with it."), through a piece view of the executor's own, never a change to the shared render | PR-1 | Mine (the plan); only after exit (c), TT-4 | Held |
| L-7 | `how` asked with `to`: `to`'s description says a thing's handle goes with `how` ("the handle of a thing, such as [table1], with how on or in"), since the model fills `to` and stops | PR-2 | Mine, from run 0 | Untried |
| L-8 | **The task as an end state, not a procedure.** The instruction says what the job is: record where the command leaves things, one `move` per thing it names, straight to where it ends up; the tools work out where it comes from and carry what is on or in it; whether the act can happen is already decided. Today's "Carry out the player's command with the tools" leaves the method open, and round 1 plans a physical procedure (hold the box to get the spoon, move the bag to reach the coin, check nothing glues the cup), whose first step the verb chooses | PR-1, perhaps PR-3 | The user's question (2026-12-18: is the prompt focused on its task?); the wording mine | Untried. Proposed as the first draft, ahead of L-1 |

## Ledger

| Run | Draft | Change | Cases | Result |
| --- | --- | --- | --- | --- |
| 0 | `persist1`'s wording | None: a fresh probe for traces ([notes](0.notes.md), [traces](0.traces.json)) | TP-1, TP-2, TP-6, TP-7; 2026-12-18, 17 calls | Reproduced `persist1` on all four (ends, rounds, TP-2's reason word for word). PR-1's belief is in round 1's thinking before any answer; PR-2 and PR-3 added |
| 1 | `persist1`'s wording | None: the new cases recorded ([notes](1.notes.md), [traces](1.traces.json)) | TP-12 to TP-16; 2026-12-18, 18 calls; graded all 16 | **11 of 16** (measurement `20261219T021326Z-run-1-…`). By hand 10: TP-14 is PR-1 the grade misses (PR-4). TP-12 moves the cup directly where TP-6 doesn't; TP-15 states the belief for `In`; TP-16's guard holds |
