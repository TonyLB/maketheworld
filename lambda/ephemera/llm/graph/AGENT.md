# Ephemera LLM graph library - AGENT

`lambda/ephemera/llm/graph/` is a **dataflow graph of prompt and code nodes**: one generic engine, and each pipeline a declarative **template** of typed nodes and the edges between them. Development probes a run from any point A to any point B; production runs the same templates. It is the graph harness's library ([AGENT.graphHarness.planning.md](../../../../taskPlanning/lambda/ephemera/AGENT.graphHarness.planning.md), whose [model](../../../../taskPlanning/lambda/ephemera/AGENT.graphHarness.model.md) it implements).

It borrows from charcoal-client's [state-seeking machines](../../../../charcoal-client/src/slices/stateSeekingMachine/documentation/README.md) the split between engine and template and the type inference (as `GraphFromNodes` infers a template's types from its nodes), not the executor: a state machine has one current state and one data bag, and this graph runs many nodes, each edge a typed handoff. For a linear chain of steps over one state object, [`../pipeline/`](../pipeline/AGENT.md) stays the lighter tool.

**It stays usable in production:** it depends only on `llm/` transport and Node's `crypto`, never on calibration code. Recording, freshness and grading are the harness's, outside it.

## Scope (key files)

- [`nodes.ts`](nodes.ts): the node types, list helpers, and a prompt's render and call (`renderPrompt`, `promptOutputMatches`, `callPrompt`).
- [`template.ts`](template.ts): `defineTemplate`, the typed wiring.
- [`slotsFor.ts`](slotsFor.ts): the structural walk, slot keys and shapes.
- [`run.ts`](run.ts): `runTemplate`, the executor (candidates, the dry run, the calibration setting); `bedrockConverse`, the default model call.
- [`canonical.ts`](canonical.ts): canonical JSON, by which shape records and `of` are compared, and the short hash shape ids and render hashes use.
- [`index.ts`](index.ts): the public surface; import from here.

## Node types

**Two node types, prompt and code, and one wrapper, list.**

- **Prompt node** (`promptNode`): renders its inputs under its configuration and makes one model call. Its output (`PromptOutput<Form>`) is the raw reply, never edited; the render, joined as one text; its delivery (`user`, or `system` where `render` returns `{ system, user }`); `renderHash`, a hash of what the model was shown, delivery included; the `form` tag (below); and the model and temperature. **The render lives only during a run:** the nodes downstream read it (a reader checking quotes against what the model was shown), and the run drops it, with `body`, from every output it returns (`recordedOutput`, `RecordedPromptOutput<Form>`). `renderHash` is the prompt's identity: a render rebuilt later from the same inputs and configuration is what was sent exactly when its hash matches, and once the builder code changes, it no longer can be. A reused reply gets its render back from the render check's own render. **Instructions** (`instructions(config)`, optional): a draft's instructions, sent before the render as calibration's piece probe sends a draft (before the text under user delivery, before the system part under system delivery, a blank line between), so they are part of what `renderHash` covers. A node that names them also gives `body`, the render without them, which, like the render, lives only during a run: a downstream reader that checks quotes against what the model was shown reads `body ?? render`, since the instructions are no part of the scene it quotes. Its configuration extends `PromptConfigBase` (`model`, `temperature`, `maxTokens`; temperature 0.1 by convention, `DEFAULT_TEMPERATURE`). **It has no reader:** reading a reply is a separate code node, so a reader's change costs no model call and a refusal is a recorded output.
- **Code node** (`codeNode`): a deterministic transform returning `{ value }` or `{ problems }`. It carries a **code version**, bumped by hand whenever its output could differ (type or behaviour); configuration alone misses a code edit.
  - **Optional ports** (`optional: [<port>, …]`, each optional in `run`'s parameter): where the slot feeding one refused or was blocked, the node runs anyway, the port `undefined`, as triage's `join` leaves out an arm with no answer and says whether that matters. Every other port's missing input blocks the node. What it consumed records the difference: a refused input is an entry (a refusal is an output), a blocked one is `{ missing: <slot key> }`, since it read nothing.
- **List node** (`list(body, over, when?)`): the body runs once per element of its `over` port's list, the other ports passed whole to each run; elements run in parallel. Its output is the whole list, one entry, never updated an element at a time. **A node outputs what it computed:** an element carries only what is its own, and what every element shares reaches the body on its own port, whole, rather than copied into each element (its output is stored, so a copy is stored once per element, per row). The harness's size sensor counts copies (calibration/graphHarness/AGENT.md, "Size").

**The cost rule:** a code change never costs a model call unless it changes what a model is shown. Keeping readers out of prompt nodes is how.

## Lists carry `of`

A list passed between nodes is `Listed<T>`: each element `{ of, value }`, or `{ of, absent: true }`. `of` is the identity of the input element it came from, declared once by the node that starts the list (`listed(items, identity)`, as `braces` declares each brace's key and words) and copied unchanged onto every list computed from it, through lists of lists. A list node copies `of` itself; a code node that maps a list keeps it with `mapListed`.

- **Absent** marks an element a list node's predicate (`when`) skipped, or whose input was absent, so every list stays aligned with the one it came from.
- **Two lists line up** when their `of` sequences match (`listsAlign`).
- **The rule for nodes: a node that reads two lists together pairs them by `of`, never by index alone.** It uses `zipListed` for two lists, or `zipWithItems` for a list beside the plain items it came from (`buildGrounding` reading the parse's braces beside the fold's list, given the identity `braces` declared). Both refuse where the lists do not line up, naming the first element that differs.
  - In production every list comes from one live chain, so they always line up; a refusal there is a defect.
  - In a calibration run that holds one list to a golden while what it came from varies, this is the check that refuses a row whose lists no longer match. The structural pairing check only warns (below).
- So any reader of a list knows which element is which from the element alone.

## Tagged payloads

Where an edge's contract has variants, the producer tags its payload and the consumer dispatches on the tag, so each fact is declared once, by the node whose configuration chooses it. A prompt node's `form(config)` gives its tag (`'twoField'`, say); its reader switches on `payload.form`. Because the tag is a union in the type, `defineTemplate` refuses a consumer that does not take every variant its producer can emit.

## Templates

`defineTemplate<Roles>()({ <id>: { node, inputs: { <port>: { node: <id> } | { root: <role> } } }, … })`. `Roles` types the corpus roles the template reads (`scene`, `command`).

- **Type inference:** a node's input types come from its `run` or `render` parameter, its output from its return. Every edge is checked: a port fed by a node or role whose type it cannot take, a port left unwired, and a port the node does not have are type errors. A code node's output is read from the `{ value }` branch of what `run` returns, so a reader returning `cond ? { problems } : { value }` types as its value alone.
- **Port order** in the wiring is the order the walk visits a node's inputs.
- The type checks are proven in [`template.types.test.ts`](template.types.test.ts) (ts-jest type-checks tests; `tsc` does not see them).

## `slotsFor`: the structural walk

For one run request (`terminals`, `combinations`, `pins`, `variants`), which nodes run, for which combinations, under which slot keys, in what order. It reads the template and the request, and asks a `SlotsContext` for the facts neither holds: a combination's roles; a pin's record for a combination (`pin`: undefined where never provided, else its version and, for a list's, the list it was written over); and the variants the arm holds. It reads no records itself, judges no freshness, and runs nothing. The real context, over a study's records, is the harness's ([`calibration/graphHarness/`](../../calibration/graphHarness/AGENT.md)).

- **A slot key** is node + variant + combination + **shape**. A shape (`Shape`) is each port's source, recursively back to the roots and pins: `{ root }`, `{ golden }`, `{ named, name }`, or `{ node, variant?, shape }`; `readableShape` gives a form for people (`payload <- suitability@7c (brace <- matched (…))`). **The key holds the shape's id, not the shape:** a `ShapeRecord` is the shape one level deep, an upstream node named by its shape id (`{ node, variant?, shape: <id> }`), and the id (`shapeId`) is the short hash of the record's canonical JSON, so it stands for the whole tree above the node, and two shapes are one exactly when their ids are equal. A planned slot carries its nested `shape` and its `record`; `slotId` gives `node[@variant]|combination|<shape id>`. A shape changes only with the wiring (a variant, a pin, a rewired port), and that gives every slot below it a new id, so a variant's results never land in the base's slots; a new prompt or code under the same shape is the same slot.
- **A variant upstream changes every shape below it**, so each downstream node gets its own slot. **A golden is named without its version**: a new version changes what downstream renders, and the rerun replaces the entry in the same slot. **A named input is named by its name.** Corpus elements are not in the shape: the combination is its own part of the key.
- **The walk:** per combination, from each terminal, inputs first; a node reached by two paths, or needed by two terminals, is one slot; a pin stops the walk and gets no slot (a pinned terminal gives none). The list returned is already an order to run in. Each planned slot names each port's input as `{ slot }` (another planned slot) or the root or pin it reads.
- **Refusals, before any walk, all reported together:** a terminal, pin, variant or wire naming a node not in the template; a pin naming a different node than the one it is on; a variant the arm does not hold; a combination that does not exist; a combination missing a role any node of the template reads; a pin a combination has no golden or named input for; a cycle.
- **The pairing check** (`unpairedPins`), after the walk and before anything runs, **reported, not refused** (`slotsFor`'s and `runTemplate`'s `unpaired`; the user, 2026-12-11). A list node's golden or named input is written over one list, recorded as its `over`: the port, that port's source, and the versions of the goldens in it.
  - It reports the pin where the source this run would give that port differs from the recorded one, goldens compared by version too, and the run reaches some node of that source: as a slot, or as a pin that something reads.
  - Example: a golden `readMatch` written over golden `readParse` v2, in a run where `buildGrounding` reads `readParse` v3.
  - Where nothing in the run reads any of that source, nothing is paired with the golden, and nothing is reported.
  - **`overFor(template, request, context, node, combination)`** gives the `over` a list node's output is written over in a run: what a golden or named input promoted from its entry records (the harness's promotion), in the same form the check compares.
  - **Why it only warns:** structure cannot tell whether the lists will line up. Holding a golden match while a parse draft varies is a real test where the draft keeps its braces, and meaningless where it changes them, and only the data says which, per combination. So the refusal is the nodes' data check (`zipListed`, `zipWithItems`, above), per row. In production nothing is pinned, so this never arises.
  - The coverage report calls the same function, and reports these pins as `unpaired`.

## `runTemplate`: the executor

The one executor, for production and the harness alike (GH-6). It executes `slotsFor`'s plan in order, per combination (combinations in parallel), and labels each slot's outcome by its key. Beside the outcomes it returns the pins the pairing check reported (`unpaired`).

**Outcomes:**
- `done`, with its output;
- `refused`, with its problems;
- `stale`: a dry run's prompt slot that would need a call;
- `blocked`, by the input slots that refused, were blocked, or were stale.

**What a run returns:**
- **Production passes only the roots**, and gets the terminals' outcomes.
- **The calibration setting** (`calibration: true`) returns every slot.

**Each slot that ran carries its provenance:**
- `origin`: `new` (a model call), `reused` (a candidate's reply), or `code` (code nodes always run, the cost rule);
- `observedAt`: a reused output keeps its candidate's;
- `consumed`, port by port: `{ entry: key, observedAt }` for an upstream slot, `{ missing: key }` for an optional port whose input was blocked, a golden and its version (`pinVersions`), a named input, or a root's element and version (`elements`);
- `configHash`;
- `codeVersion`, for code nodes;
- `cost`, for new calls: wall time, plus Bedrock's latency and tokens where it reported them.

**Candidates and the render check (GH-4):**
- `candidates` are recorded prompt outputs, by slot id, each `{ observedAt, output }`.
- A prompt slot renders under its configuration (`renderPrompt`) and compares the render with the candidate (`promptOutputMatches`): the same render hash, model and temperature.
  - On a match it reuses the reply, with no call.
  - Otherwise it calls (`callPrompt`).
- **A list prompt is checked element by element, matched by `of`:** an element whose render matches reuses its reply, and only the changed ones cost calls. The entry is still the whole list. It is `reused` only if every element matched; otherwise it is `new`.
- So an upstream change costs no call where it changes nothing a model is shown. For example, a reader that reads the same things from a new reply form leaves the next prompt's render, and its reply, as they were.

**Dry run** (`dryRun: true`):
- It renders and compares with model calls off.
- A fresh candidate is reused and flows on.
- A prompt slot that would need a call is `stale`, and what reads it is blocked.
- A `stale` outcome carries the `renders` it compared (`PromptRender`: the text and its hash): one, or a list prompt's changed elements', each with its `of`. A dry run's fresh prompt slot carries its renders too (every element's, for a list): the text its recorded reply was sent, since none is recorded. The harness's render preview reads them.
- Code slots run as usual.

**Other behaviour:**
- **A refusal refuses the row, not the batch:** it blocks only what reads it, in its own combination, and not a code node that reads it on an optional port. A code node's throw and a failed model call are refusals. A list element's refusal refuses the list, each problem prefixed by the element's `of`.
- **Pinned outputs** are supplied by value (`pinned[combination][node]`) and never run.
- **Configuration** (`configurationFor`): a node runs under its built-in configuration, or `configurations[node].base` where given, or the named variant's (`configurations[node].variants[name]`) where the request names one. These are what an arm's `config/` holds. `codeVersionOf` gives a code node's version, a list's its body's. `configHash` hashes a configuration's canonical JSON.
- **The call cap** (`maxCalls`): a call past it refuses its slot. Lists make the count unknowable before the run.
- **The model call** is injected (`converse`), with `bedrockConverse` by default; tests pass a fake.
- **It never records.** Recording and the local side's walk are the harness's ([`calibration/graphHarness/`](../../calibration/graphHarness/AGENT.md)). The calibration event that runs it in the lambda is `GraphRun` ([calibration AGENT.md](../../calibration/AGENT.md#graph-run)).

## Tests

From `lambda/ephemera/`: `npm run test -- --watchAll=false llm/graph </dev/null`. [`slotsFor.test.ts`](slotsFor.test.ts) holds the model's worked example (template Fm3h, T-10, to `join`: fifteen slots in order) as its fixture, which fixes Fm3h's port names.

## Navigation

- Parent: [`../AGENT.md`](../AGENT.md) (ephemera LLM utilities).
- The plan it serves: [AGENT.graphHarness.planning.md](../../../../taskPlanning/lambda/ephemera/AGENT.graphHarness.planning.md).
