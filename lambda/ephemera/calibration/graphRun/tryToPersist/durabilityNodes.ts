//
// The durability classifier's nodes (one call per line: tryToPersist/AGENT.md, "The lasting split"): a plan's leaf steps and their consequences, each judged durable or
// transient. `durabilityLeaves` lists the plan's leaves by path, each followed by its consequences (classified too, the user, 2026-12-29);
// `durabilityLeafNode` runs once per entry, under `list`, its render in the user's cached shape (2026-12-27): the instruction and its reply
// form, a cache point, the plan's render where the configuration asks for it (`planContext`), a cache point, the entry; and
// `durabilityFanIn` reads each reply into a verdict. The entries run at once; a warm-first order, the first alone and then the rest, was
// measured and retired (the user, 2026-12-29; calibration AGENT.md, "Prompt caching and latency").
//
// The try-to-persist study's templates use them (`template.ts`: `tryToPersistDurability` and `tryToPersistClassified`), their verdicts
// graded on the `durability` readout (`expectations.ts`) and bound onto the plan (`durabilityBinder.ts`). They were the durability study's
// until it retired (2026-12-31); one call over all the leaves, the sweep, was its comparison point, settled for
// one call per line and retired with it. Study code.
//
import { type ActionPlan, type ActionPlanData, Plan, STEP_DURABILITIES, type StepDurability, type StepNode } from '../../../dataSource/actions/actionPlan/actionPlan'
import { persistPlanText } from '../../../dataSource/actions/tryToPersist/tryToPersistNode'
import {
    codeNode, listed, mapListed, promptNode, type Listed, type PromptConfigBase, type PromptOutput,
} from '../../../llm/graph'
import { DEFAULT_DURABILITY_WORDING, type DurabilityWording } from './durabilityWording'

/** A plan's steps without sub-steps, in plan order: the steps that carry a durability. */
export const leavesOf = (plan: ActionPlan): StepNode[] => plan.allSteps().filter(({ items }) => !items.some(({ kind }) => kind === 'step'))

/**
 * An entry as the classifier is given it: its path, its identity in every list, its words alone, and whether it is a leaf step or one of
 * a leaf's consequences (a consequence's path is its step's, then its own, so unique in the plan).
 */
export type Leaf = { path: string; says: string; kind: 'step' | 'consequence' }

/** A plan's entries for the classifier: each leaf, then its consequences, in plan order. */
export const entriesOf = (plan: ActionPlan): Leaf[] => leavesOf(plan).flatMap(({ path, says, items }): Leaf[] => [
    { path, says, kind: 'step' },
    ...items.flatMap((item): Leaf[] => (item.kind === 'consequence' ? [{ path: item.path, says: item.says, kind: 'consequence' }] : [])),
])

/** A verdict as read from a reply, or the reply that couldn't be read (a measured miss, never a guess). */
export type DurabilityReading = { durability: StepDurability } | { unread: string }

/**
 * The classifier's configuration: Micro at temperature 0; a draft's `wording` in place of draft 1's; and `planContext`, the plan's render
 * shown before the leaf (draft `1p`), left out where it is not; and `cachePoints: false`, the same text sent as one block with no cache
 * points (the no-cache baseline, draft `1pn`), which hashes apart from the cached render.
 */
export type DurabilityConfig = PromptConfigBase & { wording?: DurabilityWording; planContext?: true; cachePoints?: false }

const wordingOf = (config: DurabilityConfig): DurabilityWording => config.wording ?? DEFAULT_DURABILITY_WORDING

/** The plan's render as the classifier is shown it: the plan as the executor sees it (`persistPlanText`). */
const planSegment = (plan: ActionPlanData): string => `The plan the step is part of:\n${persistPlanText(plan)}\n\n`

/** The plan's leaves and their consequences, listed by path. v2 (2026-12-29): consequences listed after their step. */
export const durabilityLeaves = codeNode({
    version: 2,
    run: ({ plan }: { plan: ActionPlanData }) => ({ value: listed(entriesOf(Plan.from(plan)), ({ path }) => ({ path })) }),
})

/**
 * The per-leaf render, in segments: the instruction and its reply form; the plan, under `planContext`; the leaf, ending `Answer:` as the
 * examples do. Only the leaf differs from one call to the next.
 */
export const durabilityLeafRender = ({ leaf, plan }: { leaf: Leaf; plan: ActionPlanData }, config: DurabilityConfig): { segments: string[] } | string => {
    // A consequence is shown as a step under draft 1, its baseline (the user, 2026-12-29); its own wording is draft 2's.
    const { instruction, leafReply } = wordingOf(config)
    const segments = [
        `${instruction}\n\n${leafReply}\n\n`,
        ...(config.planContext === true ? [planSegment(plan)] : []),
        `Step: ${leaf.says}\nAnswer:`,
    ]
    return config.cachePoints === false ? segments.join('') : { segments }
}

/**
 * The classifier: Micro in the lambda's own region (`NovaMicroInRegion`; the user, 2026-12-29, after the prototype's runs: about 100 ms a call
 * faster than the US cross-region profile, and every later call of a plan read its cache).
 */
export const durabilityLeafNode = promptNode({
    config: { model: 'NovaMicroInRegion', temperature: 0, maxTokens: 8 } as DurabilityConfig,
    render: durabilityLeafRender,
})

/** A word read as a verdict: the text lowercased with everything but its letters dropped, exactly one of the two values. */
export const readDurabilityWord = (text: string, reply: string = text): DurabilityReading => {
    const word = text.toLowerCase().replace(/[^a-z]/g, '')
    return (STEP_DURABILITIES as readonly string[]).includes(word) ? { durability: word as StepDurability } : { unread: reply }
}

/**
 * A leaf's reply read as a verdict: its first line, read as one word of the pair (the user, 2026-12-29, after the smoke: a reply running on
 * past its word, `transient` then an explanation, is read by the line the word is on). Unread, with the whole reply, otherwise.
 */
export const readDurabilityReply = (reply: string): DurabilityReading => readDurabilityWord(reply.trim().split('\n')[0], reply)

/** The fan-in: each leaf's reply read into its verdict, its `of` kept. v2 (2026-12-29): the reply's first line is read, not the whole reply. */
export const durabilityFanIn = codeNode({
    version: 2,
    run: ({ judge }: { judge: Listed<PromptOutput> }) => ({ value: mapListed(judge, ({ reply }) => readDurabilityReply(reply)) }),
})
