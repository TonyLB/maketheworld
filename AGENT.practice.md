# Repository practice

This file records **practice**: how to reason and judge well anywhere in this repository, each lesson as a rule with its reason. Facts about the system: each area's `AGENT.contract.md` and `AGENT.concepts.md`. Code shape: [`AGENT.architecture.codeOrganization.md`](AGENT.architecture.codeOrganization.md). The form of this file: [root `AGENT.md`, Practice files](AGENT.md#practice-files).

## Claims rest on their source

- **Answer a question about a mechanism from the mechanism.** Read the structure's type, its writers and its readers, and let the docs' vocabulary check out against that, never the reverse. A fluent answer in a plan's own terms reads as authoritative and gets built on; the tell is an answer whose load-bearing nouns all come from a doc and none from the code.
- **A phrase you coined is not evidence.** A compact label for a mechanism you haven't confirmed has no upstream definition to check it against, and later uses reuse the label instead of re-deriving it. When a justification's force comes from a contrast between two labels ("dispatch vs search") rather than a named field or code path, check what actually differs before it goes in a doc. Echo a mechanism someone else described back mechanically (what value, when, computed by whom), so a misreading fails in one sentence.
- **A hazard you can't ground in a field or a write path is not a hazard.** Before elaborating an objection, check that the question is defined on the type at all. Restating the same worry in new words after each correction is the sign it isn't.
- **An empty search is not absence.** An error and a real zero-match look the same once piped: check the command ran (quote globs, avoid backticks in patterns), then search by what the thing would do (its usage shape), including packages not yet opened. If you can't vouch for the search, say what was searched rather than claim a negative.
- **Trace an unclear field to the decision that made it.** Use `git log --follow` or blame, and the planning corpus, rather than inventing a plausible worked example; the reason a field exists is almost always recorded here.

## The design, not the present state

- **Today's code is evidence about the present, never authority over the design.** A code comment's rationale is not a decision; "nothing reads it yet" may be an absence you produced; today's cardinality ("exactly one plan") is not architecture. Questions of what something should be are answered from the concept docs and recorded principles. When an architectural argument is a list of field names, it has swapped the checkable question for the asked one.
- **Deciding to supersede a mechanism is always available.** That two mechanisms differ is a finding; whether one replaces the other is the author's choice, and the finding doesn't settle it.
- **Find what a restriction was drawn against before applying it to a new case.** Thorough docs make a scoped exclusion read like a founding rule. Name the thing it excluded and check whether the new case shares its properties. When a capability grows, ask whether each old check refused the unrepresentable (retire it) or the illegal (keep it); a validation step whose inputs are all outputs of the builder it follows is the smell.
- **A retired mechanism doesn't retire its questions.** When Y replaces X, split each open question about X into clauses and ask which recur in Y's shape: the carrier changes, the addressing question usually survives. A carry rule safe for the old payload can turn unsafe for the new one without changing.
- **"Degenerate" or "a singleton since X" may mean residue.** If the mechanism returns its input unchanged and its only effect is duplicated elsewhere, it is a retired concept to remove with its code, not a live one in a simple case. Grade the claim by what the code does, not the word used.
- **Tests passing unchanged don't prove a branch is covered.** If every test of the untouched branch lands where two different mechanisms coincide (a single-host case), green masks the gap. Ask what the right mechanism for that branch is before claiming it is unified with the one you changed.

## Choosing the work

- **Name the decision a measurement would change.** If every possible result leads to the same action, don't take it; record the limitation instead. A row's requested metric is not by itself a reason to collect it.
- **Fix a shared-code bug at its source.** A caller-side workaround hides the symptom at one call site and leaves it live at every other. Look for the existing idiom nearby, extend it, and run every downstream consumer's suite afterwards.
- **Search the house tooling before offering options.** Options built without it are manufactured alternatives. Grep by behaviour, and read the owning area's `AGENT.md` (for LLM output, [`lambda/ephemera/llm/AGENT.md`](lambda/ephemera/llm/AGENT.md)) first.

## Scripted sweeps

- **Every substitution in a sweep is scoped to the lines it targets.** A whole-file cleanup pass after a targeted regex rewrites content the sweep was never meant to touch (arrow functions, test fixture padding). Dry-run the script on one file to stdout and diff it before running it in place over many; for prose, hand edits are safer.
