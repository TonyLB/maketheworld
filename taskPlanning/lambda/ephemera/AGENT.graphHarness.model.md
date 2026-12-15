# Graph harness: the model on paper (step 1)

Step 1 of the [graph harness plan](AGENT.graphHarness.planning.md): the decided GH-1 to GH-11 worked against triage's real cases before any code. Drafted by me (2026-12-11) and reviewed by the user, who approved it the same day; a decision a later case breaks is reopened on the plan, not patched here. Read from the code as it stands: `fannedPiece.ts`, `upstream.ts`, `groundingOnParse.ts`, `suitability.ts`, `combine.ts`, `join.ts`, `corpus.ts`.

**Status: approved by the user (2026-12-11); step 1 done.** Every finding is resolved and every new point approved; the record of who decided what is kept inline. Changes from here are made by reopening a decision on the plan.

## The vocabulary, as decided

- **Prompt node:** renders its inputs and makes one model call (GH-1). Its output is the raw reply, the render it was sent, and the variant of the reply form its texts teach. **Its reader is a separate code node** (the user, 2026-12-11): a reader change stales only the reader's entries, reader drafts are ordinary variants compared with no calls, the raw reply is a probe point, and a refusal is a recorded output.
- **Code node:** a deterministic transform (GH-1). **Every node records its outputs**, code nodes included (the user, 2026-12-11; finding 1).
- **The cost rule** (TP-2's purpose, kept): a code change never costs a model call unless it changes what a model is shown.
- **List elements carry `of`** (the user, 2026-12-11): each output element of a list node names the input element it came from, by the identity the list's producer declares, carried through lists of lists. Like the form tag, what a consumer needs to understand a payload travels with it.
- **Variant-tagged payloads** (the user, 2026-12-11): where an edge's contract has variants, the producer tags its payload with the variant and the consumer dispatches on the tag, so each fact is declared once, by the node whose configuration chooses it. In the library the payload is a discriminated union, so template type inference can check that a consumer handles every variant its producer can emit (mine, approved). The contract version (GH-3) covers the union's shape; adding a variant is a contract change.
- **List node:** `list(node)`, the body run once per element, the results collected inside it; its entry holds the whole list (GH-1, GH-2).
- **Edges:** one output feeding several nodes, or several inputs feeding one (GH-2).
- **Slot key:** node + combination + shape + variant (GH-4, GH-11).
- **Supplied outputs:** goldens and named inputs, by ID (GH-4); a GH-6 call names its supplied and terminal outputs.
- **Graders:** outside the graph; verdicts derived by code or recorded by hand (GH-1).

## The corpus, as elements and combinations (GH-11)

Triage's `CorpusRow` splits three ways:

| Field today | Goes to | As |
| --- | --- | --- |
| `fixture` | corpus element | a `scene` element (`teaTable`, `tavern`, … nine today) |
| `command` | corpus element | a `command` element |
| (the row itself) | corpus combination | `T-10 = { scene: teaTable, command: <T-10's command> }` |
| `grounded` | expectation | on the grounding (built) node: accepted groundings |
| `branch` | expectation | on the branch node (`shown`, `alone`); `after` on the guard where the single call runs |
| `reach` | expectation | on the reach node |
| `route` | expectation | on the join node: the whole-system expectation |
| `suits` | expectation, per element | on suitability: matcher by brace part, rubric by handle |
| `lookFor` | notes | read by hand; not a verdict |
| `from` | lineage note | the oracle case it came from |

## The shared nodes

| Node | Kind | Inputs | Output | Configuration (GH-9) |
| --- | --- | --- | --- | --- |
| `parse` | prompt | scene, command | reply, render | instructions, model, temperature |
| `readParse` | code | parse's payload, scene, command | `TriageParse` (`inFull`, `braces`), or problems | reader variant |
| `braces` | code | readParse | the brace list, one element per brace (`BraceInputs` without `form`) | none |
| `branch` | prompt | scene, command | reply, render | B17d's instructions, model, temperature |
| `readBranch` | code | branch's payload | `BranchKind`, or problems | reader variant |
| `reach` | prompt | scene, command | reply, render | R6's instructions, model, temperature |
| `readReach` | code | reach's payload | `ReachKind`, or problems | reader variant |
| `buildGrounding` | code | parse, the per-brace entries, scene, the calls' renders | the grounding (`Involves`) | none |
| `join` | code | branch, grounding, reach, scene | `TriageKind` and the rules that applied | none |

`buildGrounding` is today's `groundingFromEntries`, which both fan-ins call. It reads the calls' rendered texts (`results.map(({ rendered }) => rendered)` in `fanInSuitability`), so a prompt node's render is part of what it outputs, not only its reply.

## Template Gs3B: one call per brace

```
scene, command ─┬─> parse ─> readParse ─> braces ─> list(groundingOnParse) ─> list(readGrounding) ─┐
                │                                                                                   ├─> buildGrounding ─┐
                ├─> branch ─> readBranch ────────────────────────────────────────────────────────────────────────────────┼─> join
                └─> reach ─> readReach ──────────────────────────────────────────────────────────────────────────────────┘
```

- `groundingOnParse`: prompt; one brace in, its reply out, tagged with the form its texts teach. Configuration: instructions, `braceTexts` (tags, parts, labels, form), `scene`, `placement`, `sentence`, model, temperature.
- `readGrounding`: code; a brace's reply read by its tagged form into a `NamedEntry` with the Suits line (TP-5). The same reader node as Fm3h's `readMatch`.

## Template Fm3h: focused match, then suitability

```
scene, command ─┬─> parse ─> readParse ─> braces ─> list(match) ─> list(readMatch) ─> matched ─> list(suitability) ─> list(readSuits) ─┐
                │                                                        │                                                             ├─> fold ─> buildGrounding ─┐
                │                                                        └─────────────────────────────────────────────────────────────┘                          │
                ├─> branch ─> readBranch ──────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────┼─> join
                └─> reach ─> readReach ────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────┘
```

- `match`: the same prompt node as Gs3B's `groundingOnParse`, under Fm3h's configuration (match-only texts teaching `form: 'twoField'`); its payload carries the tag.
- `readMatch`: code; reads each reply by its tag (`readTwoFieldItems` for `twoField`). Suitability reads `readMatch`'s entries, never match's replies, so `matchForm` has no place to exist.
- `matched`: code; per brace, the things matched yes or maybe (`matchedThings`). A brace with none gets no suitability call (finding 3).
- `suitability`: prompt; a brace and its matched things in, its reply out, tagged with `texts.form` (the render also reads it: `isBounded(form)` bounds the examples). Configuration: `texts` (parts, labels, form), `phrase`, `shows`, `others`, model, temperature.
- `readSuits`: code; reads each reply by its tag (`readSuitsReply`) into `Verdict[]`.
- `fold`: code; each brace's entry folded with its verdicts by `FOLD_BY_TAG` (today inside `fanInSuitability`).

**Fm3h and Gs3B are different templates**, so different arms (the plan's variants rule: an architecture draft gets its own arm). They share `parse`, `braces`, `branch`, `reach`, `buildGrounding` and `join`. Within Fm3h's arm, match drafts (Fm3e, Fm3g, Fm3h) are variants of `match`.

## The acceptance runs as GH-6 calls

Step 7 reproduces three marks with no calls. As shapes:
- **Fm3h r2 (32 / 34):** `join` from `branch` (recorded entries imported from B17d r1), `reach` (from R6), and `buildGrounding` from `fold` from `suitability` and `match`, both on live `parse`. Supplied: parse's, match's and suitability's recorded replies, imported from the r2 batches.
- **Fm3h r1 (30 / 32):** the same shape, match read under the converter's output, as the twoField reader reproduces it (the saved-batch test already shows the two agree).
- **Gs3B (30 / 36):** `join` from the same branch and reach, and `buildGrounding` from `list(groundingOnParse)` on its parse.

Each is a run with every prompt node supplied, so only code runs: the reproduction is a check of the graph, the readers and the grading together.

## `slotsFor`: the structural walk both sides share

Decided with GH-6 (the user, 2026-12-11). The contract below is mine, **approved by the user (2026-12-11)**, including the points marked *(new)*. Booked on the plan's step 4, built with the library in step 2.

### What it answers, and what it leaves to others

For one run request: which nodes will run, for which combinations, under which slot keys, in what order. It reads only the template and the request.

It does **not**:
- read the working set (the local side looks entries up by the keys it returns);
- judge freshness (the lambda renders and compares, GH-4);
- run, render or read anything.

It can work from structure alone because every part of a slot key is known before anything runs: the node and its variant from the template and the request, the combination from the request, and the shape from where each input comes from. GH-2 took the one data-dependent part (which brace) out of the key.

### Types (a sketch, in the library's terms)

```ts
type NodeId = string
type Port = string                          // an input's name on its node: match's 'brace', join's 'branch'
type Role = string                          // a corpus role: 'scene', 'command' (GH-11)

type TemplateNode = {
    kind: 'prompt' | 'code'
    list?: true                             // list(node): one slot per combination, elements inside (GH-2)
    inputs: Record<Port, { node: NodeId } | { root: Role }>
}
type Template = { nodes: Record<NodeId, TemplateNode> }

type Pin = { golden: NodeId } | { named: NodeId; name: string }   // GH-4: goldens and named inputs, per node and combination

type RunRequest = {
    terminals: NodeId[]
    combinations: string[]                  // combination ids (GH-11); a run is split by combination (GH-6)
    pins: Record<NodeId, Pin>               // which node outputs are supplied, not run
    variants: Record<NodeId, string>        // a node's variant; absent means the base (the plan's variants rule)
}

// Where one input comes from, as the shape records it.
type Source =
    | { root: Role }
    | { golden: NodeId }
    | { named: NodeId; name: string }
    | { node: NodeId; variant?: string; shape: Shape }

type Shape = Record<Port, Source>           // a node's shape: each of its ports' sources, recursively

type SlotKey = { node: NodeId; variant?: string; combination: string; shape: string }   // shape in canonical form

type PlannedSlot = {
    key: SlotKey
    kind: 'prompt' | 'code'
    list: boolean
    inputs: Record<Port, SlotKey | Source>  // the input's slot key where it runs; its source where it is root or pinned
}
```

### Shapes and their canonical form

- **A shape describes a node's inputs, not the node.** The node and its own variant are separate parts of the key; the shape says where each port's value comes from, recursively, back to the roots and pins.
- **A variant upstream changes every shape below it.** `suitability@7c` appears inside `readSuits`'s shape, `fold`'s, and so on down, so each gets its own slot (the plan's variants rule).
- **Canonical form *(new)*:** the shape as JSON with every object's keys sorted, ports included. Two shapes are the same key exactly when their canonical strings are equal. The library also gives a readable rendering for people (as in the examples below); the key is the canonical string, or a hash of it where length matters.
- **A golden is named without its version *(new)*.** The shape says `{ golden: 'readParse' }`, not `v2`. A new golden version changes what downstream renders, so the render check (GH-4) stales the entry and the rerun replaces it in the same slot. Putting the version in the shape would make each version a new slot and leave the old one orphaned. The pairing check (a list node's golden against its source list) still compares versions, as a refusal, not as a key.
- **A named input is named by its name,** which is its identity (GH-4).
- **Corpus elements are not in the shape.** The combination is its own part of the key; element versions reach freshness through the render (GH-11, GH-4).

### The walk

```
slotsFor(template, request):
    refuse what is malformed (below), before anything else
    slots = []
    for each combination c in request.combinations:
        visited = {}                                   // node -> its Source, per combination
        visit(n):
            if n in visited: return visited[n]         // a node reached by two paths is one slot
            if n in request.pins:
                source = resolve the pin for (n, c)    // refused if c has no such golden or named input
                visited[n] = source
                return source                          // pinned: not run, no slot; the walk stops here
            ports = {}
            for each (port, input) of template.nodes[n].inputs:
                ports[port] = input is root ? { root: input.root } : visit(input.node)
            key = { node: n, variant: request.variants[n], combination: c, shape: canonical(ports) }
            slots.push({ key, kind, list, inputs: each port's key where it runs, or its Source })
            visited[n] = { node: n, variant: request.variants[n], shape: ports }
            return visited[n]
        for each terminal t: visit(t)
    return slots                                       // each node after all its inputs: an order to run in
```

- **Order:** a node is pushed only after every input it runs on, so the list is already an order the lambda can execute in.
- **Several terminals** share one `visited` per combination, so a node they both need is one slot.
- **A pinned terminal** gives no slot; the run computes nothing for it.

### Refusals, before any work

- a terminal, pin or variant naming a node not in the template;
- a variant not in the arm's `config/`;
- a pin that a combination has no golden or named input for (also what the coverage report counts as "never provided");
- a combination missing a role a root node reads (GH-11);
- a cycle in the template;
- a shape pairing a list node's golden with a different source list (the pairing check, GH-4).

### Who calls it

- **The local side, building a call:** for each planned slot, look up the entry in the arm's working set; send prompt slots' entries as candidates (a reused reply saves a call); code slots are not sent (they run anyway, the cost rule).
- **The lambda:** runs the slots in the order given, and labels each output with its key.
- **The local side, filing the return:** each output goes to the slot its key names; its `inputs` keys let GH-4's consumed-input check run later as a lookup.
- **The coverage report** (step 3): the same plan, run in dry-run mode.

### A worked example: Fm3h, T-10, to `join`

Request: `terminals: ['join']`, `combinations: ['T-10']`, `pins: {}`, `variants: { suitability: '7c' }`.

The walk from `join` visits, and pushes in this order (inputs first):

| # | Slot | Kind | Its ports' sources (readable) |
| --- | --- | --- | --- |
| 1 | `branch` | prompt | scene: root, command: root |
| 2 | `readBranch` | code | payload: branch |
| 3 | `parse` | prompt | scene: root, command: root |
| 4 | `readParse` | code | payload: parse |
| 5 | `braces` | code | parse: readParse |
| 6 | `match` | prompt, list | brace: braces |
| 7 | `readMatch` | code, list | payload: match |
| 8 | `matched` | code | entries: readMatch |
| 9 | `suitability@7c` | prompt, list | brace: matched |
| 10 | `readSuits` | code, list | payload: suitability@7c |
| 11 | `fold` | code | entries: readMatch, verdicts: readSuits |
| 12 | `buildGrounding` | code | parse: readParse, entries: fold, renders: match and suitability@7c, scene: root |
| 13 | `reach` | prompt | scene: root, command: root |
| 14 | `readReach` | code | payload: reach |
| 15 | `join` | code | branch: readBranch, grounding: buildGrounding, reach: readReach, scene: root |

(The port names are illustrative; step 2 fixes them.) Fifteen slots; the local side sends candidates for the five prompt slots (1, 3, 6, 9, 13). `readSuits`'s readable shape: `payload <- suitability@7c (brace <- matched (entries <- readMatch (payload <- match (brace <- braces (parse <- readParse (payload <- parse (scene, command)))))))`.

**The same request with `pins: { readParse: { golden: 'readParse' } }`:** `parse` and `readParse` are not visited (the walk stops at the pin), so slots 3 and 4 drop out, and every shape below them says `golden readParse` where it said `readParse (payload <- parse (…))`. These are different slots from the first request's: correct, since a match run on the golden parse is a different measurement from one on live parse (GH-4's C1 and C2).

## The three layers' records

The corpus layer is drawn above (elements and combinations). This section sketches the other two, results and expectations, and the measurement that grading leaves behind. **Drafted by me (2026-12-11) and approved by the user the same day**, including the points marked *(new)*; it records what the decisions already say. The types use `SlotKey`, `Port` and `Source` from [`slotsFor`](#slotsfor-the-structural-walk-both-sides-share).

### A result entry (the working set)

One per slot (GH-4), written by the local side from what the lambda returns, kept in the arm's ignored `workingSet/` (GH-7).

```ts
type Entry = {
    key: SlotKey
    observedAt: string                       // when the lambda produced it; with the key, the entry's id
    kind: 'prompt' | 'code'
    output: PromptOutput | CodeOutput        // a list node's: one per element, aligned with its input (below)
    consumed: Record<Port, ConsumedRef>      // what it actually read, for the consumed-input check (GH-4)
    build: string                            // the deployed build's stamp (GH-9's sensor)
    configuration: ConfigRef                 // code: compared for freshness; prompt: kept for reading only
    codeVersion?: number                     // code nodes only (GH-9)
    cost?: CallCost                          // prompt nodes only, as batches record today
}

type PromptOutput = {
    reply: string                            // what the model wrote, never edited
    render: string                           // the full text it was sent (new: kept locally, below)
    renderHash: string                       // what a candidate carries to the lambda (GH-6)
    form?: string                            // the variant tag its texts teach (the tagged-payload rule)
    model: string
    temperature: number
}
type CodeOutput = { value: unknown } | { problems: string[] }   // a refusal is an output (a reader's, say)

type ConsumedRef =
    | { entry: SlotKey; observedAt: string } // a live upstream entry
    | { golden: NodeId; version: number }    // a golden, at the version read
    | { named: NodeId; name: string }
    | { root: Role; element: string; version: number }   // a corpus element, at the version read (GH-11)

type ConfigRef = { variant?: string; hash: string }      // a hash of the configuration it ran under
```

- **The full render is kept in the entry *(new)*.** The working set is local and pruned, so the text costs little there, and it answers "why did this go stale?" with a diff. Calls carry only the hash (GH-6).
- **A list node's entry** holds an array aligned with its input list, each element carrying **`of`, the identity of the input element it was computed from** (the user, 2026-12-11): `{ of, output }`, or `{ of, absent: true }` where the predicate skipped it (finding 3). The node that produces a list declares its elements' identity (`braces`: `{ key, tag, part, words }`); the list wrapper copies it onto every output element, and a list over a list carries the same `of` through, so every list in a chain names its elements alike. Two lists line up when their `of` sequences match, so the pairing check is checked, not assumed. A prompt list's elements each have their own render and hash; the entry is fresh only while every element's render matches (GH-2: the list is one entry). Today's code already did this by hand: the old fan-in's `BraceSuits` is `{ key, tag, part, verdicts }`.
- **A golden or named input pinned in a run is not an entry.** It lives in `expectations/` and is named in `consumed` by version or name.

**Worked on T-10, Fm3h r2 (illustrative values):**
- `parse`: `output.reply` is parse's reply; `render` the scene and command as parse's prompt showed them; `consumed: { scene: { root: 'scene', element: 'teaTable', version: 1 }, command: { root: 'command', element: 'T-10', version: 1 } }`.
- `readParse`: `output.value` is the `TriageParse`; `consumed: { payload: { entry: <parse's key>, observedAt: … } }`; `codeVersion: 1`.
- `match`: one element per brace (three for "pour tea into the cup": the tea, the unnamed source, the cup), each with its reply, render and `form: 'twoField'`.

### An expectation (`expectations/`)

Sparse, per node and combination; on a list node, found per element by a matcher (GH-2). Committed, edited deliberately (GH-5, GH-7).

```ts
type Expectation = {
    id: string
    node: NodeId                             // the node whose output it grades
    combination: string
    version: number                          // bumped on every edit; verdicts are cached by it (GH-2)
    matcher?: Matcher                        // list nodes only
    rubric: { name: string; params: unknown }    // a named rubric, in code (new: below)
    note?: string                            // what a reader looks for (today's lookFor)
    from?: string                            // lineage (today's from)
}

type Matcher = {
    where: Record<string, unknown>           // field values an element must have, by path (`'of.part'`): read from the output element alone
    cardinality: 'one' | 'each'              // finding 6
}
```

- **Rubrics are code, named, with parameters in the record *(new)*.** As with readers' tables (reading logic is code, not payload), a rubric's logic lives in the library or the piece; the record names it and holds its data. A new kind of rubric is new code; a new expectation of an existing kind is data. Hand-graded expectations are a rubric too, `byHand`, whose verdicts are recorded, not derived (GH-1).
- **A matcher reads the output element alone *(new)*.** It can, because list elements carry `of` (above): `readSuits`'s verdict lists name their brace's part in `of.part`, where today's grade looked it up in `parse.braces[brace].part`. (Drafted first as a matcher reading each element paired with its input element; replaced by `of`, the user, 2026-12-11, since every reader of a list, not only matchers, needs to know which element is which.)

**Today's T-10 row as expectations:**

| Node | Matcher | Rubric | Params |
| --- | --- | --- | --- |
| `buildGrounding` | none | `acceptedGrounding` | `says: ['pour [tea1 \| tea2] from [cup1 \| teapot1] into [cup1]']` |
| `readBranch` | none | `oneOf` | today's `guardsDefer` values |
| `readReach` | none | `oneOf` | `['may']` |
| `join` | none | `oneOf` | `['Defer']`: the whole-system expectation |
| `readSuits` | `{ 'of.part': 'vessel' }`, `each` | `perHandle` | `{ teapot1: ['yes'], cup1: ['yes', 'maybe'] }`, unlisted tallied |
| `readSuits` | `{ 'of.part': 'place' }`, `each` | `perHandle` | `{ cup1: ['yes'] }`, unlisted tallied |
| (none) | | `byHand` | the `lookFor` text, as a note on the combination |

`TEA_SOURCES` and its kin stay as shared constants where the expectations are written, as today.

### A measurement (an arm's `measurements/`)

What a graded run or a sampling leaves (GH-8, GH-10). Committed, pruned deliberately. **Persistence is by layer, not by kind of measurement (GH-12, restated 2026-12-15; built in 8d1d):** outputs live in the working set (a run's) or scratch (a sample's); verdicts persist for a run and are scratch for a sample; a summary persists for both. So a measurement is one of two kinds.

```ts
type Measurement = RunMeasurement | SampleMeasurement

type MeasurementBase = {
    id: string
    arm: string
    takenAt: string
    label?: string                           // 'Fm3h r2'
    template?: string
    request: Omit<RunRequest, 'combinations'>    // terminals, pins, variants
    combinations: string[]
    build: string
    totals: Record<string, Tally>            // by summary name: 'grounding', 'route', 'wrongYes', …; a sample's summed over its samples
    keep?: { reason: string; kind?: KeepKind }   // a deliberate keep (GH-8): runs only
}

type RunMeasurement = MeasurementBase & {
    kind: 'run'
    graded: Record<string, Record<string, { observedAt: string; renderHash?: string }>>  // combination -> slot id -> which entry
    unfilled: Record<string, SlotKey[]>      // combination -> slots graded with no entry (noEntry)
    verdicts: RecordedVerdict[]
}

type SampleMeasurement = MeasurementBase & {  // a summary: it confirms, it is never kept
    kind: 'sample'
    samples: number
    extent: 'node' | 'chain'                 // GH-10
    perSample: Record<string, Tally>[]       // each sample's totals: the spread
    cells: { combination: string; expectation: string; element?: number; version: string
             outcomes: Partial<Record<Verdict['outcome'], number>>; of: number }[]   // "right in 4 of 6"
}

type Verdict = {                             // grading's, in memory
    combination: string
    expectation: string; version: string
    element?: number                         // a list node's element, as matched
    sample?: number                          // sampling only
    outcome: 'right' | 'wrong' | 'ungraded' | 'noMatch' | 'severalMatches' | 'refused' | 'noEntry'
    given?: unknown                          // what the node gave, for reading a miss while grading: never recorded
    note?: string                            // the rubric's, or a byHand expectation's
}

type RecordedVerdict = Omit<Verdict, 'given' | 'sample'>   // what a run's measurement holds

type Tally = { right: number; wrong: number; ungraded: number; refused: number; of: number }
```

- **A sample's verdicts and outputs are scratch** (`SampleScratch`): written only on request (`graph-grade --scratch`) to the arm's ignored `sampleScratch/<measurement id>.json`, read by hand, and deleted (`graph-arm prune` deletes them all; the size sensor names any left).
- **Provenance is by reference *(new)*.** `graded` names the entries graded, not copies; once the working set replaces them, the measurement can't be re-graded, which is GH-8's trade (keep grades, not outputs). A keep that needs re-grading goes to the archive with its lineage copied (GH-8).
- **Totals are named summaries in code**, as rubrics are, counted from grading's verdicts (with `given`) before they are recorded: `route` counts the join's verdicts, `wrongYes` counts a given "Yes" where the expectation isn't one, `grounding` counts `buildGrounding`'s. Whole-system totals stay on the whole; node totals sit beside them (the carried rule).

**Fm3h r2 as a measurement:** `label: 'Fm3h r2'`, `kind: 'run'`, `request: { terminals: ['join'], pins: {}, variants: {} }` over the 42 combinations, `totals: { grounding: { right: 32, of: 42, … }, route: { right: 34, refused: 2, of: 42, … }, wrongYes: { wrong: 0, … } }`, with T-35 and T-41 among `verdicts` as `refused`. Step 7's acceptance check is exactly this: the imported entries graded into a measurement whose totals equal these.

## Findings: where the cases strain the decisions

Each is mine unless marked; the recommendation is mine.

**1. TP-2 said code nodes are never recorded; the decisions assumed every node has entries. Resolved (the user, 2026-12-11): every node records.** Under TP-2 (save a node's output, always rerun the edges), finding what a code change affected means recomputing everything below it; with recorded outputs, a code change stales its node's entries and downstream learns by GH-4's consumed-input check, a lookup. Expectations sit on code nodes (`grounded` on `buildGrounding`, `route` on `join`), and the multimeter reads every point. TP-2's purpose is kept as the **cost rule**: a code change never costs a model call unless it changes what a model is shown. The reader became its own code node (the user) so the rule needs no special case, and the reply form travels as a **variant-tagged payload** (the user's general rule) so it is declared once. Superseding note on the plan's carried TP-2.

**2. Freshness. Resolved (the user, 2026-12-11): (B), freshness by render for prompt nodes.** A reply can change only if the model is shown something different, or the model or temperature changes, so a prompt node's entry is fresh while rendering its recorded inputs now gives the text it was sent, with the same model and temperature. Every cause GH-4 and GH-9 tracked one by one (configuration edits, upstream values, golden and element versions, render code) reaches the reply only through the render; a revert revives old entries. With finding 1, rendering uses recorded inputs, so nothing upstream is recomputed; it needs the deployed render code, so it runs in the lambda inside the GH-6 call. Code nodes: consumed-input check, and recorded configuration and code version compared with current (mine, following from the same choice). The user: code changes are deployed before runs, ending the hybrid of lambda calls plus local massaging with newer code. Recorded on GH-4 and GH-9. **How the check gets the old render** (the user's questions, 2026-12-11): an entry records the render its call was sent; the local side finds the slots by a structural walk (`slotsFor`) and sends their entries as candidates carrying that render's hash; the lambda compares its new render with it. Recorded as GH-6.

**3. A list node over part of a list. Approved (the user, 2026-12-11).** Suitability calls only braces matched yes or maybe; the rest pass through as match left them. The list node takes an optional per-element predicate in code; an element it skips gets no call and a marked absence in the list, so the output stays aligned with its input (the pairing check holds).

**4. The fan-out's `row` disappears.** Today a fan-out hands its reading of the row to the fan-in (2026-12-09), so a row with no calls is still fanned in. In the graph, the fan-in's needs are edges: `fold` takes `match`'s list and `suitability`'s list directly. Nothing to decide; noted as a simplification.

**5. `form` and `matchForm` stop being declared twice.** Today suitability re-reads match's replies, so it needs match's reader named in its own options. In the graph, suitability takes `readMatch`'s entries, and `readMatch` reads the form from match's tagged payload. The "edges stitched by hand" instance is gone by construction. Nothing to decide.

**6. A suits matcher matches several braces on purpose. Approved (the user, 2026-12-11).** Today two braces of one part are graded on one set (`corpus.ts`, `suits`). GH-2 says several matches is a fault in the expectation. **Recommend:** a matcher declares its cardinality: `one` (several is a fault, as GH-2 says) or `each` (the rubric applies to every match). Triage's suits use `each`.

**7. Repeats pair across batches today; the graph has one entry per slot.** `combine-triage` pairs branch, grounding and reach calls by cell and repeat. In the graph, `join` reads the one entry each input slot holds, and repeats are sampling (GH-10). Step 7's import keeps one repeat per slot (r1 for B17d), as the marks were measured. Nothing to decide.

**8. Branch, reach and parse share the root inputs, and nothing in triage reads only the scene.** GH-11's deferred case (sharing results across combinations) does not arise here. Nothing to decide.

## What the user decided

- The two templates and the node table: approved (the user, 2026-12-11).
- `slotsFor`, its contract and its two new points (shapes in canonical form; goldens named without their version): approved (the user, 2026-12-11).
- The three layers' records and their four new points (the full render kept in the entry; rubrics as named code with parameters; list elements carrying `of`, so a matcher reads the output alone; measurements' provenance by reference): approved (the user, 2026-12-11).
