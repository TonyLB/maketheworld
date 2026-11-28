# Scene render composition

**Status (2026-11-28): every open decision settled with the user (SC-1 to SC-6); nothing built. Slice 1 next.** An implementation plan. The [triage plan](AGENT.triage.planning.md)'s reach arm holds behind it: its next batch wants a render without the carry sentence, and that render is to be a composition, not another option.

## Goal

Build the explicit scene render by **functional composition** (the user's design, 2026-11-28): factories that assemble functions, so a piece's wording is a function built from functions, and a change to one part of the render is a change to one argument.

```ts
const reachSceneRender = sceneRenderFactory({ /* … */, perItem: itemRenderFactory({ /* … */, hostingConsequences: bareHosting }) })
```

SC-1 refines the levels below this sketch: a detail orchestration at the list level, and an atomic item assembly.

**Why** (the user's diagnosis): the [piece views](../../../../../lambda/ephemera/calibration/AGENT.md#piece-views) refactor made each wording a callback (`SceneRenderer`), but every explicit arm is a thin wrapper that passes an enum back into one function:

```ts
export const consequencesCausedExplicitScene: SceneRenderer = ({ model }) => renderSceneExplicit(model, { rules: 'consequencesCaused' })
```

Inside, [`renderSceneExplicit`](../../../../../lambda/ephemera/dataSource/actions/sceneProse/renderSceneExplicit.ts) branches on the wording in several places at once: which securing sentences a thing's line has, whether the `secured` set is emptied, which extra sentences follow (`takenSentences`, `dragSentences`), and which model the Fiction is rendered from. The callback gives a piece **selection** among arms, not **composition** of them. So each new view is a new enum value plus branches in the shared function: four securing wordings in three days, and the reach arm now wants a variation on a second axis (the carry sentence).

**Done when:** every explicit and judge render the code makes today is built by composition and renders byte for byte as before, every caller is on the target pattern, and neither render takes a wording enum.

**Out of scope:**
- `renderScene`'s formats in `sceneProse/index.ts` (D, the registers renders, the rules renders), which keep their code and share only line-level helpers with the new assemblers (SC-6);
- reach's render without the carry sentence, and reach's view of a securing, to be tuned for the classed output (the triage plan's pin, 2026-11-28). Both stay on the triage plan, built there as compositions once this plan lands.
Both are built there as compositions once this plan lands.

## Getting Started

1. Skim [`taskPlanning/AGENT.md`](../../../../AGENT.md) once, for the plan's shape and its governance.
2. Read the testing doc, [`lambda/ephemera/AGENT.testing.md`](../../../../../lambda/ephemera/AGENT.testing.md); if commands conflict, it wins. Commands run from `lambda/ephemera/`, with `npm run test` (Jest), not `npm test`.
3. Read calibration's [Scene renders](../../../../../lambda/ephemera/calibration/AGENT.md#scene-renders) and [Piece views](../../../../../lambda/ephemera/calibration/AGENT.md#piece-views): what each wording says, and how a piece picks its arm (`SceneWording`, `sceneRendererOf`).
4. Read the code:
   - [`sceneProse/renderSceneExplicit.ts`](../../../../../lambda/ephemera/dataSource/actions/sceneProse/renderSceneExplicit.ts): its header lists every wording; `thingLine` is the item level, a fixed sequence of sentence kinds (where it is, its securings, its other relations, its contents, the carry sentence, the extra securing sentences, "in everything the scene doesn't say"); `renderSceneExplicit` is the scene level (heading, Fiction, the things, the end);
   - [`calibration/pieceProbe/sceneRenders.ts`](../../../../../lambda/ephemera/calibration/pieceProbe/sceneRenders.ts): `SceneRenderer`, `ViewedSceneModel`'s use, `explicitScene`, `taggedExplicitScene`;
   - the piece arms: [`triageBranch.ts`](../../../../../lambda/ephemera/calibration/oraclePieces/triageBranch.ts) (`actsEnabled`, `consequencesSuppressed`) and [`triageReach.ts`](../../../../../lambda/ephemera/calibration/oraclePieces/triageReach.ts) (`consequencesCaused`).
5. Read the guards: [`renderSceneExplicit.test.ts`](../../../../../lambda/ephemera/dataSource/actions/sceneProse/renderSceneExplicit.test.ts), and [`pieceProbe/renderPins.test.ts`](../../../../../lambda/ephemera/calibration/pieceProbe/renderPins.test.ts), whose pins hash every piece's rendered inputs. A composition that renders byte for byte as before leaves them all green, unchanged.
6. **Baseline** (2026-11-28, uncommitted tree on `iss8431-triage-reach-arm`): from `lambda/ephemera/`, `npx tsc --noEmit </dev/null` clean; `npm run test -- --watchAll=false calibration dataSource/actions/sceneProse </dev/null`, 1,592 pass.

**The callers today** (non-test): `explicitScene` and `taggedExplicitScene` in `sceneRenders.ts`, which the play-by-play, triage, triage's grounding and branch, and scene reading take as arms; `actsEnabledExplicitScene` and `consequencesSuppressedExplicitScene` in `triageBranch.ts`; `consequencesCausedExplicitScene` in `triageReach.ts`. `ruleTagHandles` is imported from the same module by `playByPlay.ts` and `triage.ts`. Tests call `renderSceneExplicit` directly in `sceneProse` (`renderSceneExplicit`, `viewedSceneModel`) and in calibration (`sceneReading`, `nonRuleCell`, `trial/verdict`, `trial/against`, `trial/ruling`). The judge render (SC-6): `renderSceneJudge` (the oracle probe, `renderScene`'s `judge` format), `judgeSceneSections` (`judgeScene` and `judgeSceneWithRules` in `sceneRenders.ts`, `renderProposedOutcome`), and `renderProposedOutcome` (the oracle loop's inputs, the proposed-outcome blocks).

## Open decisions (implementation --- plan only)

Plan-only: decisions we are making in order to implement the slices below. Do not copy into package `AGENT.concepts.md`. When a decision ships, record it in calibration's [Scene renders](../../../../../lambda/ephemera/calibration/AGENT.md#scene-renders) and remove the row here.

| ID | Decision | Blocks | Status |
| --- | --- | --- | --- |
| SC-1 | **The levels** (the user's design, 2026-11-28). **An item assembler per thing:** a class instance, built when the render starts from the thing's place and contents, holding a list of clauses. Its skeleton sections (its place, its contents, the carry sentence, "in everything the scene doesn't say") are fixed points. It takes changes by returning an updated copy of itself (the immutable class-update pattern), and renders its own line at the end. **A detail orchestration** at the list level is a reduce over the **details**, not over the things: for each detail, it applies the right updates to the right things' assemblers, through their own methods, deciding which thing's line voices a fact and how it is expressed. Different orchestrations exist for different expressions. Today the only details are the securings; taking further kinds of detail later is its future-proofing. **Where a clause lands:** it enters at a bookmark (a skeleton section) and moves forward past clauses of lower priority until it meets one of equal or higher priority, or a fixed section. Priority belongs to a kind of expression (a securing's fact, a drag sentence), declared beside its wording; ties keep the order they arrived in. So today's positions are a bookmark and a priority per kind (the fact after the place; the taken and drag sentences after the carry sentence), and within a kind the order of arrival reproduces today's order. **Not showing a securing is the view's filter**, which already exists (`securing: 'omitted'`, `withoutSecuring` before the render): it clears the Fiction, the tags and the details at once. No family needs a step that expresses a securing as nothing, since no reader wants the Fiction's fact words with silence on the lines. The effects family isn't that case: it renders its Fiction from the filtered model and still orchestrates the securings into effects. **Agreed (the user, 2026-11-28), from my proposals:** the bookmarks a closed, typed set, the skeleton's sections: a discipline to start from, hard to change without intent, so the orchestrations don't drift (it may not last forever); the carry clause held as data and worded when the line renders, from the thing's contents less the children a securing step marked as carried on it, so leaving out a secured child is a securing step's doing (`consequencesCaused`'s doesn't mark it), and omitting the carry sentence is a setting a family gives the assembler. More broadly (the user's): whether the assembler stores a clause as text or as data worded on demand is the assembler's own concern, never a promise to a consumer; the other relations ("leans against") as details too, a second set of data for the detail reducer; an orchestration as a map from a detail's kind to its steps (`Record<DetailKind, Step>`): a family missing a kind doesn't compile, families share entries, and a new kind adds an entry to each family without changing the reducer. Supersedes the slot-per-sentence-kind item factory of the Goal's sketch | 1 | Decided |
| SC-2 | **The context between levels** (the user, 2026-11-28): the `ViewedSceneModel`, `{ model, rules }`, and nothing else. Lookups derived from the model (its hosts, the model without its securing) come from helpers that the steps needing them call; they're caches of the model, not context. The secured set isn't context either. *Amended by SC-1 (2026-11-28):* the item level is assemblers and orchestration steps, so the producer signature first recorded here, `(viewed, item) => string[]`, no longer applies; a step takes the context and the assemblers. Which children the carry sentence leaves out becomes state on the host's assembler, set by the securing steps (my proposal, SC-1) | 1 | Decided |
| SC-3 | **What a family is** (the user's, 2026-11-28). The families are `constraintsAsFacts` (a constraint given as a fact to reason from: the default, `handles`, `conditions`, `actsEnabled`) and `constraintsAsEffects` (only its effects, already derived: `consequencesSuppressed`, `consequencesCaused`). **A family is a configuration:** its kind map (SC-1) and its choice of assembler constructors, one for the Fiction and one for the items, run by one shared scene renderer. So a preset is a configuration, not a renderer. **The Fiction is an assembler too:** the full and loose Fictions differ only by the securings' fact lines (T-9: "[teapot1] is glued to [table1]."; T-12: that and "[table1] is chained to [wall1].", checked 2026-11-28), so which model the Fiction comes from is a securing step's doing: the facts family's step adds the fact line to the Fiction, the effects family's doesn't. The fact line sits among the hosting lines (T-2: after [cup1]'s, before [teapot1]'s), so the Fiction assembler has bookmarks and priorities of its own, keyed to the things. **Assemblers implement interfaces,** and the steps call only the interface; an interface is generic over its bookmark set, so a kind map paired with an assembler that lacks one of its bookmarks doesn't compile. (The secured set is answered by SC-1: the securing steps' doing, on the assemblers.) | 2 | Decided |
| SC-4 | **What an omitted part is** (the user, 2026-11-28). A family that shows nothing of a detail adds no clause (SC-1). A skeleton section a family drops, such as the carry sentence for reach's next arm, is an **option given to the shared item assembler on construction** (e.g. `{ hostingConsequences: 'omitted' }`), never a missing key: the section stays a fixed point and its bookmark survives, rendering nothing, so steps that land after it (reach's drag sentences) don't change. A different assembler is for a different skeleton (a Graph assembler for the judge render), not one section switched off | 1 | Decided |
| SC-5 | **The callers, and the old entry point** (the user, 2026-11-28). No translator: a `renderSceneExplicit` that mapped the enum onto a family would keep the enum alive, two ways to ask for a render with only one able to say anything new. Through slice 2 the old `renderSceneExplicit` stays untouched, as the reference each family is compared against. In slice 3 every caller moves onto a family (five renderer wrappers in calibration; the tests that call `renderSceneExplicit` directly); the shared families and their wordings live in `sceneProse`, a piece's own composition in its module. Then `renderSceneExplicit`, `ExplicitRenderOptions` and the comparison tests go together. `ruleTagHandles` (imported by the play-by-play and triage) moves to wherever the tagging step lives | 3 | Decided |
| SC-6 | **The judge render's scope** (the user, 2026-11-28). The judge render moves onto the same machinery, as a family: the shared Fiction assembler, a **Graph assembler** (a second implementation of the item interface: a different skeleton, its line an indented tree row placed by depth, in a code fence) and a **Rules assembler** (a third list: the judge family's securing step writes a rule line there beside the Fiction's fact line). `JudgeRulesWording` (`'v45' | 'violation' | 'inForce'`, used by the oracle probe and `renderProposedOutcome`) becomes variants of the judge family's kind map, retired as SC-5 retires the explicit enum. **The boundary:** the judge render and its consumers (`renderSceneJudge`, `judgeSceneSections`, `renderProposedOutcome`, the two judge arms in `sceneRenders.ts`). The judge Fiction's lines are `placeLines` (the registers render's) and its Graph's `sceneListLines` (the tree render's), which also feed `renderScene`'s eight formats in `sceneProse/index.ts`, among them D, the production render (`baseClasses.ts`, the scene test harness, the scene-test command). So the assemblers own order and placement, and the wording of each line stays in line-level helpers that the assemblers and the older formats both call; the older formats render unchanged, from one wording. Moving `renderScene`'s formats onto the machinery is out of scope. **Unchecked:** whether `placeLines` and `sceneListLines` split cleanly into one-thing helpers; slice 1 looks first, and the boundary is revisited if they don't | 1 | Decided |

## Recommended order

Pending work is `[ ]`, done is `[X]`; mark each nested line as it lands.

1. [X] **Settle SC-1 to SC-6 with the user** (all decided, 2026-11-28), before any code.
2. [ ] **Slice 1, the assembler and the default orchestration:**
   - [ ] the item assembler (SC-1): its skeleton, its clauses, bookmarks and priority, its updates, its render;
   - [ ] first, whether `placeLines` and `sceneListLines` split into one-thing helpers the older formats keep calling (SC-6); if not, back to the user on the boundary;
   - [ ] the Fiction assembler (SC-3): its lines, bookmarks and priorities keyed to the things, and its render byte for byte against `judgeSceneSections`' Fiction;
   - [ ] the Graph assembler and the Rules assembler (SC-6), each against `judgeSceneSections`' Graph and Rules byte for byte;
   - [ ] the scene level: the heading, the Fiction from a model, the assemblers built, the orchestration's reduce over the details, the lines, the end, with the context of SC-2;
   - [ ] the default orchestration renders `renderSceneExplicit(model)` byte for byte: on every fixture `renderSceneExplicit.test.ts` renders, and every render pin unchanged;
   - [ ] tests of the assembler itself: a clause lands by its bookmark and priority, ties keep arrival order, a fixed section isn't passed, a dropped section (SC-4) writes nothing.
3. [ ] **Slice 2, the wordings as orchestrations in their families** (SC-3), each byte for byte against its enum render before the enum goes:
   - [ ] `handles` and `conditions` (the rule handles from the context);
   - [ ] `actsEnabled`;
   - [ ] `consequencesSuppressed`;
   - [ ] `consequencesCaused`.
   - [ ] the judge family: `v45`, `violation` and `inForce`, each against `judgeSceneSections` with that `JudgeRulesWording`;
4. [ ] **Slice 3, the callers** (SC-5):
   - [ ] `explicitScene` and `taggedExplicitScene`;
   - [ ] the triage branch's and reach's arms;
   - [ ] the tests that call `renderSceneExplicit` directly;
   - [ ] the judge render's consumers: `renderSceneJudge`, `judgeSceneSections`, `renderProposedOutcome`, `judgeScene` and `judgeSceneWithRules`, the oracle probe; `renderScene`'s `judge` format onto the judge family;
   - [ ] `renderSceneExplicit`, `ExplicitRenderOptions` and the comparison tests deleted together, and `JudgeRulesWording` with the judge family's comparison tests; `ruleTagHandles` moved beside the tagging step.
5. [ ] **Docs:** calibration [Scene renders](../../../../../lambda/ephemera/calibration/AGENT.md#scene-renders) rewritten for composition (the assembler, the orchestrations and their families, how a piece composes its own); `renderSceneExplicit.ts`'s header; the triage plan's hold lifted.
6. [ ] **Retire this plan:** grep for inbound links and pointers, then delete it.

## Verification

From `lambda/ephemera/`, after each slice:
- `npx tsc --noEmit </dev/null`, clean;
- `npm run test -- --watchAll=false calibration dataSource/actions/sceneProse </dev/null`, all pass, with **no render pin edited**: `git diff --stat -- calibration/pieceProbe/renderPins.test.ts` shows nothing but an import or a renamed constant;
- the production renders unchanged: `npm run test -- --watchAll=false dataSource/actions/sceneProse </dev/null` (its golden and shapes tests pin `renderScene`'s formats), with no golden edited;
- slice 2: each preset compared with its enum render on every fixture, by a test that is deleted with the enum;
- slice 3: `grep -rn "renderSceneExplicit\|ExplicitRenderOptions\|JudgeRulesWording" --include='*.ts' .` from `lambda/ephemera/` finds nothing (SC-5);
- `git diff --check`; no bare decision IDs in code or tests.

## Progress

| Slice | Status |
| --- | --- |
| Open decisions | SC-1 to SC-5 drafted (2026-11-28); SC-2 decided; SC-1 decided (the assembler, the reduce over details, bookmarks and priority, the kind map, omission by the view's filter); SC-2 amended and SC-4 narrowed by it; SC-3 decided (a family is a kind map and its assembler constructors; the Fiction an assembler); SC-6, the judge render's scope, opened; SC-4 decided (an option on the shared item assembler); SC-5 decided (no translator; the old render the reference through slice 2, deleted in slice 3); SC-6 decided (the judge render as a family, Graph and Rules assemblers, line wording in shared helpers) (2026-11-28) |
| 1. Factories | Not started |
| 2. Presets | Not started |
| 3. Callers | Not started |
| Docs and retirement | Not started |
