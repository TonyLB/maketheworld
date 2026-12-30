//
// The durability classifier's templates: a plan's leaf steps, each judged durable or transient.
//
// - **The fan-out** (LS-10): `leaves` lists the plan's leaves by path, each followed by its consequences (classified too, the user,
//   2026-12-29); `judge` runs the classifier once per entry, its render in the user's
//   cached shape (2026-12-27): the instruction and its reply form, a cache point, the plan's render where the configuration asks for it
//   (`planContext`), a cache point, the leaf; and `durability`, the fan-in, reads each reply into a verdict. The leaves run at once
//   (`durabilityFanOut`); a warm-first template, the first leaf alone and then the rest, was measured and retired (the
//   user, 2026-12-29; calibration AGENT.md, "Prompt caching and latency").
// - **The sweep**, the comparison point: one call, every leaf numbered, a verdict per line, read onto the same list. Out of the study since
//   consequences are graded (the user, 2026-12-29: its comparison, LS-10, is settled); kept until the study retires, since its reply form
//   is part of the wording every recorded `judge` reply was sent under.
//
// Each template's readout is `durability`, a verdict per leaf by path (`expectations.ts`). The study only grades the verdicts: writing
// them onto `PersistPlan` and placing the classifier (LS-7) are the lastingSplit plan's: its Slice 3c reuses these nodes in the try-to-persist
// study (`tryToPersist/template.ts`, `tryToPersistDurability` and `tryToPersistClassified`), and retires this study. Study code.
//
import { type ActionPlan, type ActionPlanData, Plan, STEP_DURABILITIES, type StepDurability, type StepNode } from '../../../dataSource/actions/actionPlan/actionPlan'
import { persistPlanText } from '../../../dataSource/actions/tryToPersist/tryToPersistNode'
import {
    codeNode, defineTemplate, list, listed, mapListed, promptNode, type Listed, type PromptConfigBase, type PromptOutput,
} from '../../../llm/graph'
import { DEFAULT_DURABILITY_WORDING, type DurabilityWording } from './wording'

export type DurabilityRoles = { plan: ActionPlanData }

/** A plan's steps without sub-steps, in plan order: the steps that carry a durability (LS-10). */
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

/** The sweep's render: the same instruction, the plan under `planContext`, every leaf numbered, and the sweep's reply form last. */
export const durabilitySweepRender = ({ leaves: given, plan }: { leaves: Listed<Leaf>; plan: ActionPlanData }, config: DurabilityConfig): string => {
    const { instruction, sweepReply } = wordingOf(config)
    const steps = given.flatMap((element) => ('absent' in element ? [] : [element.value]))
    return [
        instruction,
        ...(config.planContext === true ? [planSegment(plan).trimEnd()] : []),
        `The steps:\n${steps.map(({ says }, index) => `${index + 1}. ${says}`).join('\n')}`,
        sweepReply,
    ].join('\n\n')
}

export const durabilitySweepNode = promptNode({
    config: { model: 'NovaMicro', temperature: 0, maxTokens: 512 } as DurabilityConfig,
    render: durabilitySweepRender,
})

/**
 * The sweep's reply read onto the leaves, in the order they were numbered: a line `<n>: <word>` each, its word read as a leaf's is. A
 * leaf with no such line, or a second, is unread; other lines are not read.
 */
export const readSweepReply = (reply: string, given: Listed<Leaf>): Listed<DurabilityReading> => {
    const lines = reply.split('\n').flatMap((line) => {
        const found = /^\s*(\d+)\s*:\s*(.*)$/.exec(line)
        return found === null ? [] : [{ number: Number(found[1]), word: found[2] }]
    })
    let index = 0
    return mapListed(given, () => {
        index += 1
        const mine = lines.filter(({ number }) => number === index)
        return mine.length === 1 ? readDurabilityWord(mine[0].word) : { unread: mine.length === 0 ? `no line ${index}` : `${mine.length} lines ${index}` }
    })
}

/** The sweep's fan-in: its one reply read onto the leaves list, so each verdict carries its leaf's `of`, as the fan-out's do. */
const sweepDurability = codeNode({
    version: 1,
    run: ({ leaves: given, judgeAll }: { leaves: Listed<Leaf>; judgeAll: PromptOutput }) => ({ value: readSweepReply(judgeAll.reply, given) }),
})

/** The fan-out, its leaves run at once. */
export const durabilityFanOutTemplate = defineTemplate<DurabilityRoles>()({
    leaves: { node: durabilityLeaves, inputs: { plan: { root: 'plan' } } },
    judge: { node: list(durabilityLeafNode, 'leaf'), inputs: { leaf: { node: 'leaves' }, plan: { root: 'plan' } } },
    durability: { node: durabilityFanIn, inputs: { judge: { node: 'judge' } } },
})

/** The sweep: every leaf in one call. */
export const durabilitySweepTemplate = defineTemplate<DurabilityRoles>()({
    leaves: { node: durabilityLeaves, inputs: { plan: { root: 'plan' } } },
    judgeAll: { node: durabilitySweepNode, inputs: { leaves: { node: 'leaves' }, plan: { root: 'plan' } } },
    durability: { node: sweepDurability, inputs: { leaves: { node: 'leaves' }, judgeAll: { node: 'judgeAll' } } },
})
