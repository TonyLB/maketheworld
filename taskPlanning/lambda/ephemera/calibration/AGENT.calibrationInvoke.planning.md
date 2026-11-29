# Calibration invoke: a least-privilege path for the agent to run probe batches

**Status (2026-11-29): reviewed with the user; Slice 1, the entry point and its bundle, is built. Slice 2, the template, is done (2026-11-29), with every function on `nodejs26.x` and a play session checked. CI-1, CI-2, CI-3 and CI-6 shipped with it and are recorded in calibration's [Access](../../../../lambda/ephemera/calibration/AGENT.md#access). Slice 3, the identity, is done: the smoke invoke ran and `EphemeraFunction` refused the profile. Slice 4, the runner, is built and run live (2026-11-29). Next: Slice 5, the sweep.**

Task plan framework: [`taskPlanning/AGENT.md`](../../../AGENT.md), an implementation plan.

## The idea

**The user's** (2026-11-29): probe batches (the [Piece probe](../../../../lambda/ephemera/calibration/AGENT.md#piece-probe), the [Composition probe](../../../../lambda/ephemera/calibration/AGENT.md#composition-probe) and the rest) are assembled by the agent and run by the user, by hand, in the Lambda console. That round trip is the slowest part of a draft loop. Instead, give the agent a narrow AWS identity that can run the batches itself:
- an IAM group, defined in the SAM template, with very limited permissions;
- a single `developmentAgent` user, created by hand and put in that group;
- its credentials kept by the agent outside the repository.

**The constraint:** the identity must not be able to do substantive damage in the AWS environment, by mistake or by a confused payload.

## Why not invoke rights on `EphemeraFunction`

Mine, from reading [`app.ts`](../../../../lambda/ephemera/app.ts) (2026-11-29). `lambda:InvokeFunction` lets the caller send **any** payload, and the calibration route is one early return in a handler that goes on to take:
- **EventBridge-shaped events,** `source` and `detail-type` set by the caller, through the real `mtw.connections`, `mtw.players` and `mtw.diagnostics` deserializers: DynamoDB writes, `PutEvents` and bus traffic;
- **API Gateway-shaped events,** `requestContext` taken from the payload, so any connection id, including the message that starts the sync Step Function.

Invoke rights on that function are its whole execution role: CRUD on four tables, `events:PutEvents` on `*`, SNS, Step Functions, WebSocket `ManageConnections` and Bedrock. The boundary would be "the agent never sends those payloads", which is a promise, not a permission.

## The design

Mine, unless marked; for the user's review.

1. **A separate function, `EphemeraCalibrationFunction`.** Same `CodeUri` (`lambda/ephemera/build/`), its own entry point and bundle, `calibration/lambda.ts` to `build/calibration.js`, handler `calibration.handler`.
   - The entry point clears `internalCache` and `messageBus` as `app.ts` does (warm containers), routes a calibration event through [`routeCalibrationEvent`](../../../../lambda/ephemera/calibration/routeCalibrationEvent.ts), and imports nothing from `app.ts`. Anything else is refused by the router's own default (400, with `supportedTypes`), so EventBridge-shaped, API Gateway-shaped and non-object payloads need no check of their own.
   - **It loads none of `app.ts`'s side-effect imports,** the data sources' `messageBus` listeners. **Calibration depends on no published chain or registered listener** (the user, 2026-11-29): those listeners would break out of the sandbox the function is constrained to, so a dependence on one is a defect in the probe, not a gap in the entry point. No two-handler equivalence test (the user's).
   - The Bedrock client needs nothing from startup: it is built on first call from `AWS_REGION` and the role's credentials ([`invokeBedrockConverseText.ts`](../../../../lambda/ephemera/llm/invokeBedrockConverseText.ts), `getDefaultClient`).
   - **Its execution role is Bedrock and logs only:** `bedrock:InvokeModel` (and `...WithResponseStream`) on the Nova Micro and Nova Lite inference profiles and foundation models, and Titan Embed Text v2. No table, bus, topic, state machine or WebSocket environment variables.
   - Worst case for a bad payload: Bedrock spend.
2. **The group** (the user's): `lambda:InvokeFunction` on `EphemeraCalibrationFunction`'s ARN only, and read access to that function's log group (CI-2, shipped: [Access](../../../../lambda/ephemera/calibration/AGENT.md#access)).
3. **A spend bound:** `ReservedConcurrentExecutions` on the function (CI-3, shipped: [Access](../../../../lambda/ephemera/calibration/AGENT.md#access)). A runaway loop on the agent's side is then slow. **No budget alert** (the user, 2026-11-29): Bedrock bills by model, not by caller, so a budget can't single out this function, its data lags by hours, and the account's own alert, outside this template, already covers monthly spend.
4. **The credentials** (departs from the user's sketch; [CI-4](#open-decisions-implementation--plan-only)):
   - **access keys, not a password:** the CLI and SDK use a key pair, and the user needs no console access;
   - **a named profile in `~/.aws/credentials`** (say `[mtw-dev-agent]`), not the agent's memory. Memory files are loaded into context every session, so a secret there is in every transcript. With a profile, the agent only ever knows the profile's name, and memory records that name;
   - optionally, a Claude Code permission rule allowing only invokes of that function under that profile. IAM is the boundary; the rule stops mistakes earlier.
5. **A runner, `npm run invoke-probe`** ([Tooling in codebase](../../../../lambda/ephemera/calibration/AGENT.md#8-running-and-reading-a-batch)): `-- <payload.json> <out.json>`. It invokes the calibration function with the AWS SDK v3 Lambda client under `AWS_PROFILE` (required, so the default credential chain is never used by accident), naming the function from `CALIBRATION_FUNCTION`, with one attempt only (an SDK retry would run a Bedrock batch twice) and a 150 s request timeout. It writes the response payload to `<out.json>`, and prints the function name, duration, status and any `FunctionError`. A tested TS module and CLI beside `assemble-draft`, read afterwards with `jq` and the existing readers.

### What the code already shows

- **Calibration code calls no store.** No file under `calibration/` imports DynamoDB, EventBridge, Step Functions or the API Gateway management client (grep, 2026-11-29).
- **Its bundle still contains them, transitively.** A calibration-only esbuild of `routeCalibrationEvent` (2026-11-29, scratch) pulls in `mtw-utilities` `dynamoDB`, `eventBridge`, `messageBus` and `apiClient` through production imports, and reads `TABLE_PREFIX`, `WEBSOCKET_API`, `EVENT_BUS_NAME` at module level. Unset, these are `undefined` and harmless unless called. If a probe does reach a store at run time, the Bedrock-only role fails it with `AccessDenied`, loudly: that is the sensor, and [Slice 5](#recommended-order) runs every probe type once to read it.
- **`CAPABILITY_IAM` is what [`samconfig.toml`](../../../../samconfig.toml) grants.** An unnamed group (CloudFormation-generated name) deploys under it; a fixed `GroupName` would need `CAPABILITY_NAMED_IAM`. **The group is unnamed** (the user, 2026-11-29): IAM names are account-wide, so a fixed name would stop two instances of the stack coexisting. Its generated name is a stack `Output`, so the user can find it to add the user. Deleting a stack whose group still has a member fails until the member is removed.
- **The Bedrock statements on `EphemeraFunction`** ([`template.yaml`](../../../../template.yaml), its `Policies`) are three inline statements. The calibration role needs the same model list (CI-1, shipped: [Access](../../../../lambda/ephemera/calibration/AGENT.md#access)).

## Getting Started

1. Read this plan's [The idea](#the-idea) and [The design](#the-design).
2. Read calibration's [Access](../../../../lambda/ephemera/calibration/AGENT.md#access) and [Running and reading a batch](../../../../lambda/ephemera/calibration/AGENT.md#8-running-and-reading-a-batch): what the probes are, and the tools a run sits beside.
3. Read the code it builds on:
   - [`app.ts`](../../../../lambda/ephemera/app.ts), the handler's prelude and its early calibration return;
   - [`calibration/routeCalibrationEvent.ts`](../../../../lambda/ephemera/calibration/routeCalibrationEvent.ts), `CALIBRATION_EVENT_TYPES` and the router;
   - [`template.yaml`](../../../../template.yaml), `EphemeraFunction` (its `Policies`, `Timeout`) and [`samconfig.toml`](../../../../samconfig.toml);
   - [`lambda/ephemera/package.json`](../../../../lambda/ephemera/package.json), the `build` scripts and the calibration CLIs (`assemble-draft` and the readers).
4. Testing doc: [`lambda/ephemera/AGENT.md`](../../../../lambda/ephemera/AGENT.md); if commands conflict, follow it. From `lambda/ephemera/`, `npm run test -- --watchAll=false </dev/null` and `npx tsc --noEmit </dev/null`. Both pass before any edit.
5. Deployment and the IAM user are the user's. The agent never runs `sam deploy`, and never creates or alters IAM identities.

## Recommended order

Pending work uses `[ ]` and completed work uses `[X]`; mark nested lines `[X]` as they are done.

1. [X] **The entry point and its bundle** (2026-11-29).
   - [X] `calibration/lambda.ts`: the prelude, the route, the refusal; a unit test for a calibration type routed and an EventBridge-shaped, an API Gateway-shaped and an unknown payload each refused.
   - [X] `build` and `build:dev` also emit `build/calibration.js` (one esbuild call, `name=path` entries, `--outdir=build`); `.gitignore` names it beside `lambda.js`.
2. [X] **The template** (agent edits, user deploys; done 2026-11-29).
   - [X] The Bedrock models as one managed policy, `BedrockModelsPolicy`, attached to `EphemeraFunction` in place of its three inline statements (CI-1, shipped: [Access](../../../../lambda/ephemera/calibration/AGENT.md#access)).
   - [X] `EphemeraCalibrationFunction`: that policy and logs only, timeout 120 s (CI-6, shipped: [Access](../../../../lambda/ephemera/calibration/AGENT.md#access)), reserved concurrency 2 (CI-3, shipped: [Access](../../../../lambda/ephemera/calibration/AGENT.md#access)), logging to its own `/mtw/${TablePrefix}/calibration` group (14 days).
   - [X] The group, unnamed: invoke on that function, and log read on its log group (CI-2, shipped: [Access](../../../../lambda/ephemera/calibration/AGENT.md#access)). The function, group and log group names as stack `Outputs`.
   - [X] **Every function on `nodejs26.x`** (the user, 2026-11-29), and the `DeployClientSource` layer's compatible runtime. Lint found `nodejs18.x` can no longer create a function (creation disabled 2026-02-03), so the new function couldn't deploy on it. Build targets stay `node18`, which runs unchanged on 26.
   - [X] Before deploying (the user's): `aws lambda get-account-settings` shows `AccountLimit.ConcurrentExecutions` of at least 12, since Lambda keeps 10 unreserved (1,000, all unreserved); and `brew upgrade aws-sam-cli`, since 1.151's bundled linter didn't know `nodejs26.x` (on 1.174.1, `sam validate --lint` shows only the 7 older warnings, `W3005` and `W3011`).
   - [X] The user deploys (2026-11-29).
   - [X] A play session still runs on `EphemeraFunction` (every function's runtime changed; the user, 2026-11-29).
3. [X] **The identity** (the user's, by hand, except the last line; done 2026-11-29).
   - [X] IAM console, Users, Create user: `developmentAgent`, **console access left unchecked**; add it to the group named in the stack's `Outputs`.
   - [X] The user's Security credentials tab, Create access key, use case "Command Line Interface (CLI)". Copy the key id and secret; the secret is shown only once.
   - [X] In a terminal: `aws configure --profile mtw-dev-agent`, then paste the key id and secret, give the stack's region, and output format `json`. This writes `[mtw-dev-agent]` to `~/.aws/credentials` (the keys) and `[profile mtw-dev-agent]` to `~/.aws/config` (region, format); the default profile is untouched.
   - [X] Check it: `aws sts get-caller-identity --profile mtw-dev-agent` names `user/developmentAgent`.
   - [X] The agent: one smoke invoke, `{ "type": "EmbeddingCompare", "left": "broom", "right": "sweeping tool" }`, and one refused invoke of `EphemeraFunction` under the same profile. (2026-11-29: 200, similarity 0.158 from Titan v2; `AccessDeniedException`, no identity-based policy allows the invoke.)
   - Rotating later: create a second key, `aws configure --profile mtw-dev-agent` again, then deactivate and delete the old one.
4. [X] **The runner,** `npm run invoke-probe`, with its tests on a mocked Lambda client (payload read, response written, `FunctionError` surfaced, timeout set past the function's) (2026-11-29).
   - [X] `@aws-sdk/client-lambda` as a devDependency: only the local CLI uses it.
   - [X] [`calibration/invokeProbe.ts`](../../../../lambda/ephemera/calibration/invokeProbe.ts) and its test: the payload checked as JSON before any call, the response bytes written verbatim (an error payload too), the `REPORT` line's durations read from the log tail, `maxAttempts: 1`, and a 150 s request timeout.
   - [X] [`calibration/invokeProbeCli.ts`](../../../../lambda/ephemera/calibration/invokeProbeCli.ts) and the `invoke-probe` script: it refuses without `AWS_PROFILE` or `CALIBRATION_FUNCTION`, and exits 1 on a `FunctionError`.
   - [X] Live (2026-11-29): the smoke payload gave status 200 and similarity 0.158; an unknown type gave status 200 with the router's 400 body; with `AWS_PROFILE` unset, the runner refused before any call.
5. [ ] **The sweep:** each calibration event type once on the new function, read for `AccessDenied` or any store call. A finding is fixed at its import, not by widening the role.
6. [ ] **Graduation.**
   - [ ] Calibration [Access](../../../../lambda/ephemera/calibration/AGENT.md#access): the runner. (The function, its role, cap, timeout and log group, the group's rights, the outputs, why it's separate, and the no-listener rule went in with Slice 2's deploy.)
   - [X] The agent's memory: the profile name and the runner, no secret. (Done with Slice 4, 2026-11-29, because the next triage run uses it.)
   - [ ] The calibration route removed from `app.ts` ([CI-5](#open-decisions-implementation--plan-only)), and calibration's console instructions pointed at the new function.
   - [ ] The profile setup steps from Slice 3 moved into calibration's Access section, so they outlive this plan.
   - [ ] Delete this plan.

## Open decisions (implementation --- plan only)

Plan-only: decisions we are making in order to implement the next slice(s). Do not copy into package `AGENT.concepts.md`. When a decision ships, record it in `AGENT.contract.md` / `AGENT.implementation.md` and remove the row here.

| ID | Decision | Blocks | Status |
| --- | --- | --- | --- |
| CI-4 | **The credentials: an access key in a named profile,** memory holding only the profile's name; no password, no console access ([The design](#the-design), 4). The setup steps are in [Slice 3](#recommended-order) | 3 | Decided (the user, 2026-11-29) |
| CI-5 | **The route on `EphemeraFunction`: removed,** once Slice 5 has proven the new function, so the player-facing function takes no operator payloads at all ("probably smarter", the user) | 6 | Decided (the user, 2026-11-29) |

## Verification

From `lambda/ephemera/`:
- `npm run test -- --watchAll=false </dev/null` and `npx tsc --noEmit </dev/null` pass.
- After Slice 1, `npm run build` writes both `build/lambda.js` and `build/calibration.js`.
- After Slice 3: the smoke invoke returns a similarity, and an invoke of `EphemeraFunction` under the profile returns `AccessDeniedException`.
- After Slice 5: every type in `CALIBRATION_EVENT_TYPES` has run once on the new function with no `AccessDenied` in its response or log.

## Progress

| Slice | State |
| --- | --- |
| 1. Entry point and bundle | Done (2026-11-29) |
| 2. Template | Done (2026-11-29), play session checked on `nodejs26.x` |
| 3. Identity | Done (2026-11-29) |
| 4. Runner | Done (2026-11-29), run live |
| 5. Sweep | Not started |
| 6. Graduation | Not started |
