# Ephemera LLM graph library - AGENT

`lambda/ephemera/llm/graph/` is a **dataflow graph of prompt and code nodes**: one generic engine, and each pipeline a declarative **template** of typed nodes and the edges between them. Development probes a run from any point A to any point B; production runs the same templates. It is the graph harness's library ([`calibration/graphHarness/`](../../calibration/graphHarness/AGENT.md)).

It borrows from charcoal-client's [state-seeking machines](../../../../charcoal-client/src/slices/stateSeekingMachine/documentation/README.md) the split between engine and template and the type inference (as `GraphFromNodes` infers a template's types from its nodes), not the executor: a state machine has one current state and one data bag, and this graph runs many nodes, each edge a typed handoff. For a linear chain of steps over one state object, [`../pipeline/`](../pipeline/AGENT.md) stays the lighter tool.

**It stays usable in production:** it depends only on `llm/` transport and Node's `crypto`, never on calibration code. Recording, freshness and grading are the harness's, outside it.

**A model pipeline wired into production runs on this library, whole** (the user's, 2026-12-11; a rule since 2026-12-18), so production runs what the harness measured. Triage and the try-to-persist executor do (`dataSource/actions/persistRung.ts`); the oracle, when it is wired into the command pipeline, goes onto it the same way. The Coyote Game's existing pipelines move only if one is tuned with the harness.

## Scope (key files)

- [`nodes.ts`](nodes.ts): the node types, list helpers, and a prompt's render and call (`renderPrompt`, `promptOutputMatches`, `callPrompt`, and `callToolLoop` for a prompt with tools).
- [`template.ts`](template.ts): `defineTemplate`, the typed wiring.
- [`slotsFor.ts`](slotsFor.ts): the structural walk, slot keys and shapes.
- [`run.ts`](run.ts): `runTemplate`, the executor (candidates, the dry run, the calibration setting); `bedrockConverse` and `bedrockConverseTools`, the default model call and tool-loop round.
- [`canonical.ts`](canonical.ts): canonical JSON, by which shape records, `of` and recorded outputs are compared and renders, configurations and corpus elements are hashed, and the short hash shape ids and render hashes use. **It walks each value's own form, or refuses it:** arrays and plain objects (a prototype of `Object.prototype` or `null`) as themselves, a value with a `toJSON` as what that returns, and any other object (a `Map`, a `Set`, a class without a `toJSON`) throws, naming its constructor. Read by its own keys such a value is `{}`, so two different values would share a hash silently: **a class that goes into a pipeline has a `toJSON`**, and its record and its hash then agree, since `JSON.stringify` calls the same method.
- [`index.ts`](index.ts): the public surface; import from here.

## Node types

**Two node types, prompt and code, and one wrapper, list.**

- **Prompt node** (`promptNode`): renders its inputs under its configuration and makes one model call. Its output (`PromptOutput<Form>`) is the raw reply, never edited; the render, joined as one text; its delivery (`user`, or `system` where `render` returns `{ system, user }`); **a render in cached segments** (`{ segments }`, `RenderedSegments`; the durabilityFanOut plan's DF-1, the user, 2026-12-28): the user message sent as text blocks with a Bedrock `cachePoint` between each two, under user delivery, its text the segments joined with no separator (each carries its own blank lines, so the text is the blocks' exactly), a draft's instructions at the head of the first segment, and its hash covering the segments, only where they are present, so a render without them hashes as it did and a segmented render never shares entries with its joined twin; a tool-loop node refuses one; `renderHash`, a hash of what the model was shown, delivery included; the `form` tag (below); and the model and temperature. **The render lives only during a run:** the nodes downstream read it (a reader checking quotes against what the model was shown), and the run drops it, with `body`, from every output it returns (`recordedOutput`, `RecordedPromptOutput<Form>`). `renderHash` is the prompt's identity: a render rebuilt later from the same inputs and configuration is what was sent exactly when its hash matches, and once the builder code changes, it no longer can be. A reused reply gets its render back from the render check's own render. **Instructions** (`instructions(config)`, optional): a draft's instructions, sent before the render as calibration's piece probe sends a draft (before the text under user delivery, before the system part under system delivery, a blank line between), so they are part of what `renderHash` covers. A node that names them also gives `body`, the render without them, which, like the render, lives only during a run: a downstream reader that checks quotes against what the model was shown reads `body ?? render`, since the instructions are no part of the scene it quotes. Its configuration extends `PromptConfigBase` (`model`, `temperature`, `maxTokens`; temperature 0.1 by convention, `DEFAULT_TEMPERATURE`). **It has no reader:** reading a reply is a separate code node, so a reader's change costs no model call and a refusal is a recorded output.
- **A prompt node with tools** (`toolLoopNode`): a prompt node whose call is a tool loop ([`../toolLoop.ts`](../toolLoop.ts), `runToolLoop`) rather than one call. It is not a node kind of its own: its slot is a `prompt` slot everywhere the library and harness branch on kind (planning, candidates, reuse, recording, staleness, coverage, grading); only the call and the render hash know about tools.
  - **Its tools** (`PromptTools`): `{ version, initial, tools, result? }`. `tools` is a list of `LoopTool<State>`, each a spec and a pure handler `(state, input) => step`; the loop owns the state. It is fixed, or a function of the node's configuration (`toolsFor`, 2026-12-18), so a tool's wording can be configured like a prompt's (the try-to-persist node's `wording`); the render hash covers the specs the slot's configuration gives. `initial(inputs, config)` **picks the starting state out of the node's inputs, it doesn't construct it**: usually one port (the scene the render renders), at most a few assembled into one record, and pure. A handler reads its state and its call's input, so nothing of the node's inputs reaches it but the starting state. `version` is bumped by hand whenever a handler's answers or end state could differ, as a code node's is. `remind(state)`, optional, answers the model's first turn's end with a reminder (`runToolLoop`'s `remind`, 2026-12-22): given text, the loop sends it as the next user turn and goes on, once; a reminder changes what the handlers can reach, so it goes with a `version` bump. `rank(call)` and `done(state)`, optional (2026-12-22), are `runToolLoop`'s: the order a round's calls run in, and a stop once the state needs no more rounds, recorded as stop `done`; each goes with a `version` bump as `remind` does, unless, as on the try-to-persist study's primed node, it changes nothing for any configuration already recorded. `result(endState)`, optional, is what the output keeps of the end state, where the state carries more than a consumer should read or a record should hold (the try-to-persist node's state carries the world; its result is the moves and how the command ended). It is not in the render hash: the end state is computed, not shown.
  - **Its configuration** (`ToolLoopConfig`): `PromptConfigBase` with `maxRounds` and an optional `topK`. For Nova, temperature 0 and `topK` 1 by convention (greedy decoding, Nova's tool-use guidance), not by code.
  - **Its output** (`ToolLoopOutput<Form, State, Result>`): a prompt's output, `reply` the last answered round's text, raw, with the loop's `endState` (or, where `result` is given, `result` in its place, typed by it), its `stop` (`endTurn`, `otherStop` or `roundCap`) and its `rounds`. An unfinished loop (`roundCap`, `otherStop`) is an output, not a refusal: what it is worth is the reader's call, as a reply's form is. A failed round, the call cap included, refuses the slot (`model call: <error>`), as a failed call does; settings outside Nova's schema subset refuse it with `tool loop: <problem>`.
  - **The trace is never in the output.** It rides on the slot's outcome (`traces`, below), for diagnosis in the run's response, and is never recorded: a record is built from named fields. So nothing downstream reads a trace; a past loop's is gone, and diagnosing it means rerunning.
- **Code node** (`codeNode`): a deterministic transform returning `{ value }` or `{ problems }`. It carries a **code version**, bumped by hand whenever its output could differ (type or behaviour); configuration alone misses a code edit.
  - **Optional ports** (`optional: [<port>, …]`, each optional in `run`'s parameter): where the slot feeding one refused or was blocked, the node runs anyway, the port `undefined`, as triage's `join` leaves out an arm with no answer and says whether that matters. Every other port's missing input blocks the node. What it consumed records the difference: a refused input is an entry (a refusal is an output), a blocked one is `{ missing: <slot key> }`, since it read nothing.
- **List node** (`list(body, over, when?)`): the body runs once per element of its `over` port's list, the other ports passed whole to each run; elements run in parallel. (A warm-first order, the first element alone and then the rest, was added for the durabilityFanOut plan's DF-2 and retired after its Slice 3 runs, the user, 2026-12-29: through the cross-region profile it wrote as many cache tokens as parallel, and it always cost a serial round trip.) Its output is the whole list, one entry, never updated an element at a time. **A node outputs what it computed:** an element carries only what is its own, and what every element shares reaches the body on its own port, whole, rather than copied into each element (its output is stored, so a copy is stored once per element, per row). The harness's size sensor counts copies (calibration/graphHarness/AGENT.md, "Size").

**Tuning a tool node: its language or its code** (the user, 2026-12-19). Two ways to try a change to a tool node on the harness, for different changes:
- **Its language, by configuration:** a translation layer between the prompt's interface and the code. The instruction, the tools' descriptions and the names the model sees for their arguments are the node's configuration, so each is a free draft (no deploy), and production runs the built-in language until a kept draft becomes it. Names go through `renamedTool` ([`../toolLoop.ts`](../toolLoop.ts)): the schema shows the new names, a call's input is mapped back before the handler runs, and a tool whose own messages name an argument builds them with `shownName` from the same map. The names reach inside an array's object items (JSON Schema's `items`) by dotted path, `changes.thing` for `thing` in each element of `changes` (2026-12-20); a flat map renames the top level as before. The try-to-persist executor's `PersistWording` is the worked case ([`tryToPersist/AGENT.md`](../../dataSource/actions/tryToPersist/AGENT.md)).
- **Its code, by a study variant:** where the change is to the tool handling itself (a different argument shape, a new tool, different answers), the study's template runs a study version of the node or its tools, and production keeps its own until a new high-water mark is kept; then production takes the change and the study version is retired. Each change is a code change and a deploy, and the study version is a fork to keep in step with production's while it lives, so prefer the language layer where it reaches. **Wrap, don't fork:** where the change sits in front of production's handling (a different argument shape that maps onto production's), the study's tool wraps production's handler, exported for it, so nothing is kept in step; a study tool set is chosen by a field of the study node's configuration, in calibration code, never an option in production's. The worked case is the try-to-persist study's required `how` ([`studyNode.ts`](../../calibration/graphRun/tryToPersist/studyNode.ts), 2026-12-19).

**The cost rule:** a code change never costs a model call unless it changes what a model is shown. Keeping readers out of prompt nodes is how.

**Reading logic is code, not payload:** a node's reading tables (the two-field reader's, say) live with the node, in code; production gets no payload to carry them.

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

The one executor, for production and the harness alike. It executes `slotsFor`'s plan in order, per combination (combinations in parallel; a combination's slots one after another, even where independent, which costs production triage its designed parallel calls, booked on the [triage plan](../../../../taskPlanning/lambda/ephemera/dataSource/actions/AGENT.triage.planning.md)'s step 8), and labels each slot's outcome by its key. Beside the outcomes it returns the pins the pairing check reported (`unpaired`).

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
- `cost`, for new calls: wall time, plus Bedrock's latency and tokens where it reported them, the prompt cache's read and written tokens among them (`cacheReadInputTokens`, `cacheWriteInputTokens`). A list's is its elements' summed, with its own wall time beside them (`wallMs`, from its start to its last element's end: its latency, where the sum of parallel calls' times is not), set only where an element made a call. Beside them, `calls` (the durabilityFanOut plan, Slice 3): each element that made a call, its `of`, its start and end as offsets from the list's start (`startMs`, `endMs`) and its own cost, so which calls hit the cache, how long each took and how they overlapped are read call by call. Not hashed, as no cost is.
- **A sample's cold-start marker** (`RunOptions.cacheMarker`; the durabilityFanOut plan's DF-3): where given, each call of a segmented render carries `[trial <marker>:<combination>]` at the head of its first segment, so every trial and combination writes its prompt cache afresh. It is in the call only: the render, its hash and the output are unchanged, so the harness sends it only with a sample, which records nothing (`runGraph` refuses it otherwise).

**Candidates and the render check:**
- `candidates` are recorded prompt outputs, by slot id, each `{ observedAt, output }`.
- A prompt slot renders under its configuration (`renderPrompt`) and compares the render with the candidate (`promptOutputMatches`): the same render hash, model and temperature.
  - On a match it reuses the reply, with no call.
  - Otherwise it calls (`callPrompt`, or `callToolLoop` for a node with tools).
- **A prompt with tools hashes more than its text:** its render hash covers the sent text with the tool specs, `tools.version`, `maxRounds`, `topK` and the starting state (`initial` of the inputs). The starting state is needed because a candidate is offered whatever its inputs and the check compares only the hash, so a part of the state the text doesn't show (a scene's hidden parts) could change and the old loop be reused; it is enough because it is all a handler sees of the inputs. A plain prompt's hash leaves the `tools` key out, so it is what it always was. A reused loop has no trace, as a reused prompt has no render of its own.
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
- **The call cap** (`maxCalls`): one budget for the whole run, shared by single calls and tool-loop rounds (`callBudget` wraps both). A call or round past it refuses its slot; for a loop, mid-loop. Lists and loops make the count unknowable before the run. It is one counter, not a share handed to each loop, because combinations and list elements run in parallel.
- **The model call** is injected (`converse`), with `bedrockConverse` by default, and so is a tool loop's round (`converseTools`, `ConverseToolsCall` in, a round's reply out), with `bedrockConverseTools` by default; tests pass fakes.
- **Traces:** a slot that ran a tool loop carries `traces` on its `done` or `refused` outcome (`SlotTrace`: `{ of?, trace }`, one per loop, a list's named by `of`, as `renders` are), every round as it happened. A refused slot carries them too, since a failed loop is the case diagnosis most needs. They are never part of `output`.
- **It never records.** Recording and the local side's walk are the harness's ([`calibration/graphHarness/`](../../calibration/graphHarness/AGENT.md)). The calibration event that runs it in the lambda is `GraphRun` ([calibration AGENT.md](../../calibration/AGENT.md#graph-run)).

## Tests

From `lambda/ephemera/`: `npm run test -- --watchAll=false llm/graph </dev/null`. [`slotsFor.test.ts`](slotsFor.test.ts) holds a worked example (template Fm3h, T-10, to `join`: fifteen slots in order) as its fixture, which fixes Fm3h's port names.

## Navigation

- Parent: [`../AGENT.md`](../AGENT.md) (ephemera LLM utilities).
- The harness it serves: [`calibration/graphHarness/`](../../calibration/graphHarness/AGENT.md).
