# Ephemera LLM --- practice

This file records **practice**: how to write prompts and design replies well for any LLM piece in this repository, each lesson as a rule with its reason. Repository-wide practice: [root `AGENT.practice.md`](../../../AGENT.practice.md). Rules the pipeline must obey: [`AGENT.contract.md`](AGENT.contract.md). Findings measured on Nova Micro, with their evidence: calibration's [Writing prompts for Nova Micro](../calibration/AGENT.md#writing-prompts-for-nova-micro).

## Prompts

- **A prompt's task sentence restates its piece's job: hold it to the design** (a pointer to root [`AGENT.practice.md`](../../../AGENT.practice.md), "A restatement of someone's design must keep its outcomes"; 2026-12-19). Write it from the piece's scope or contract section, not from memory, and find a case where your sentence and the design would differ before sending it.
- **State a test positively.** Write "do X, but do not Y" as one positive condition ("plausible that it would be present but not mentioned", not "do not suggest a detail that would have been mentioned"). Models handle a positive instruction qualified by a "do not" poorly.
- **A focused prompt is read literally, so each rule must be literally right.** Extra sections (a scene, a second task) spread a small model's attention thin, which in practice gives it leeway to do what it thinks right; that leeway can hide a badly written rule. Split into a focused prompt, the same rule is followed to the letter, and its wording taken as a frame. Read each rule's sentence for every way it parses, not for what you meant by it.
- **When a stated rule is steadily violated, look for a stronger competing instruction before rewording it.** A nearby lesson or worked example that says otherwise usually wins.
- **State each function where it applies.** When an instruction sits at the wrong level (a step rule in the Role) yet removing it hurts, list what it did for each step, check which steps already state that locally, and edit the clause of each uncovered step. A general sentence spreads into steps where it doesn't apply.

## Replies

- **Ask only for what the model alone can provide.** For each field of a reply form, ask whether code could derive it (the target, a verb a shape implies, that a list has one entry); if it can, drop it and rebuild it in code. Reproducing structure costs the model accuracy on the content that matters. A piece's reply may be a dialect that its contract translates into the shared language.
- **Never parse a model's prose by guessing its structure.** When code would have to peel something back out of a model's sentence (which words form "its clause"), give that content its own labelled line, so code reads delimiters only and a failure is a measurable miss rather than a parsing guess. Even a taught format is not reliably produced; state as guaranteed only what is deterministic (delimiters, counts). Parse with this directory's helpers ([`AGENT.md`](AGENT.md)).
