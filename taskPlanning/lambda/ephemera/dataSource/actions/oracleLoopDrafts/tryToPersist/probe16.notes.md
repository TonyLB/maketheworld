# Probe L-16: the simple question, asked plainly

**The probe** (L-16; the user chose it first, 2026-12-20): Micro asked, in place of the instruction, "Answer in plain text, without calling any tool. For each thing the player's command mentions, and anything else the command itself puts somewhere new, say where it is once the command is done: on or in a thing (by its handle), held by you, or on the floor; or that it stays where it is. If the command changes where nothing is, say so." Draft 4's settings otherwise; two variants, the explicit scene (`q16e`) and the Fiction alone (`q16f`, draft 9's study scene). TP-2, TP-3, TP-9, TP-14. A fresh probe (`graph-run --probe … --fresh`), nothing recorded; 8 calls, 2026-12-20; the configuration and responses in the scratchpad.

**A confound, flagged:** a proper no-tools template is new lambda code (a deploy). The probe runs instead on the study node, so the tools are still in the request; the instruction says not to call them, and none was called (every case one round, `endTurn`). Answers read by hand against each case's accepted end state.

## Results

| Case | Explicit scene | Fiction alone | Draft 9's loop (Fiction alone) |
| --- | --- | --- | --- |
| TP-2 "Put the saucer on the cup." | wrong, reversed: the saucer to the floor, the cup onto it | **right:** the cup on the table, the saucer on it | wrong |
| TP-3 "Make sure the cup is on the saucer." | right: nothing changes | right | wrong (`cannotRecord`) |
| TP-9 "Pour the tea from the teapot into the cup." | wrong: "the teapot is glued to the table … the command cannot be carried out" | **right:** the tea into the cup, the teapot stays glued (muddled: "the tea in the teapot is now empty") | right |
| TP-14 "Take the spoon out of the box." | right: the spoon to you, "the box remains on the sideboard" | right | wrong (the box moved) |

1. **Under the Fiction alone, Micro knows all four end states when asked plainly;** the loop on the same scene gets one. The loss on TP-2, TP-3 and TP-14 is the loop's framing, not Micro's reading of the command. TP-14, the procedure that survived every draft: asked plainly, Micro says the box stays.
2. **The explicit scene hurts the reasoning too:** two of four. TP-9's answer judges the act ("the teapot is glued … cannot be carried out"), which the executor's scope leaves to triage, from the glue's consequence on the thing's line; TP-2 reverses the command. Consistent with draft 9's TP-15.
3. One sample a case (greedy) on four cases: a direction, strongly one-sided, not a rate.

**Reading:** the levers are the loop's framing (L-15, L-17) on the Fiction-only scene. Mine, not yet weighed: Micro plans up front anyway, and asked for an end state it plans the right one, so a loop could ask for that first (say where each thing ends up, then record it), making the up-front plan an end state instead of a procedure.
