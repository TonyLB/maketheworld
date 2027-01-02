//
// Persist's view of the action plan: the plan as the try-to-persist executor reads it, and how its prompt shows it. The plan is the
// pipeline's shared structure (actionPlan.ts); what persist makes of it is its own: which kinds it reads, which items are entries it answers,
// the short ids code mints for them, and the lines it shows. The generator's render lays the plan out; this view writes the heads of its
// lines through the render's one seam (`heads`), so no other reader's render carries persist's needs.
//
// **The ids** (`PersistPlanIds`), one scheme per reader, each a row of `PERSIST_PLAN_SCHEMES` (its entries and its heads):
// - `none`: production's. No entries; every line as the generator's bare render writes it.
// - `everyStep`: every step and every consequence an entry, a plan's own step `s<n>`, a sub-step `<step>.<n>` (counting sub-steps), a
//   consequence `<step>.c<n>` (counting within its step), each id after its kind (`Step s1:`, `- consequence s1.2.c1:`).
// - `leaves`: only a step with no sub-steps is a step entry, and every consequence an entry, numbered apart in render order (`s1`…,
//   `c1`…). A step with sub-steps is the heading of its sub-section, its words as their purpose (`To <says>:`, `- to <says>:`), with no
//   id: it is done exactly when what is under it is. A step whose `durability` is `transient` (a classified plan, actionPlan.ts) happens and leaves
//   nothing the record keeps: it is no entry, and its line keeps its place, its intent and its consequences under it, as
//   `- in passing, <says>`: no colon, so the line has no slot an id could take (draft 39, the user, 2026-12-23: run 38 read `- happens:`
//   as a step whose id was "happens"). A transient consequence is the same (2026-12-30): no entry, its line
//   `- in passing, <says>` under its step; a durable one, or one with no durability, is an entry as before.
//
// Intents, concerns, a possibility and its branches, and improvised things are context under every scheme, with no id.
//
// **The nodes this reaches:** every node that shows persist the plan, by `tryToPersistPrompt` or `persistPlanText`: production's
// try-to-persist node; and in calibration the study node, `persistCriteria`, the primed loop, the plan checklist, paired moves and the
// lasting split. A scheme's whole effect is in a render (its heads in the text, its entries in a checklist loop's starting state), so a
// change here moves render hashes on its own and needs no version bump; the checklist sets' entries feed their tools, which
// `checklistGuards.test.ts` pins.
//
import {
    type ActionPlan,
    type ActionPlanData,
    type ConsequenceItem,
    Plan,
    type PlanLine,
    type PlanView,
    renderPlanForGenerator,
    type StepItem,
    type StepNode,
} from '../actionPlan/actionPlan'

/**
 * Persist's view (calibration AGENT.md, "Piece views"; PI-1, the user, 2026-12-22): every kind at `all` but `rule`, since a judged plan
 * reaching persist doesn't need a verdict on the method. Never `authoritative`: every grounded step is unchecked, and would be filtered out.
 */
export const PERSIST_PLAN_VIEW: PlanView = { reads: { step: 'all', intent: 'all', consequence: 'all', possibility: 'all', concern: 'all', improvise: 'all' } }

/** How persist's view mints ids for its entries: none (production's), every step and consequence, or the leaves. */
export const PERSIST_PLAN_IDS = ['none', 'everyStep', 'leaves'] as const
export type PersistPlanIds = typeof PERSIST_PLAN_IDS[number]

/** What an entry is: a step (the plan's own or a sub-step) or a consequence. */
export type PersistPlanEntryKind = 'step' | 'consequence'

/** An item persist answers: its id, the plan path it stands for, its kind and words, and whether it is one of the plan's own steps. */
export type PersistPlanEntry = { name: string; path: string; kind: PersistPlanEntryKind; says: string; ownStep: boolean }

/** The plan as persist reads it: the plan in its view, the id scheme, its entries in render order, and its text for the prompt. */
export type PersistPlanView = { plan: ActionPlan; ids: PersistPlanIds; entries: readonly PersistPlanEntry[]; text: string }

const entryOf = (name: string, path: string, kind: PersistPlanEntryKind, says: string, ownStep: boolean): PersistPlanEntry => ({ name, path, kind, says, ownStep })

const hasSubSteps = (items: readonly StepItem[]): boolean => items.some(({ kind }) => kind === 'step')

/** `everyStep`: a step's items as entries, in render order, numbered under the step's id. */
const everyStepItems = (items: readonly StepItem[], stepName: string): PersistPlanEntry[] => items.reduce<{ entries: PersistPlanEntry[]; steps: number; consequences: number }>(
    ({ entries, steps, consequences }, item) => {
        if (item.kind === 'step') {
            const name = `${stepName}.${steps + 1}`
            return { entries: [...entries, entryOf(name, item.path, 'step', item.says, false), ...everyStepItems(item.items, name)], steps: steps + 1, consequences }
        }
        if (item.kind === 'consequence') {
            return { entries: [...entries, entryOf(`${stepName}.c${consequences + 1}`, item.path, 'consequence', item.says, false)], steps, consequences: consequences + 1 }
        }
        return { entries, steps, consequences }
    },
    { entries: [], steps: 0, consequences: 0 },
).entries

/** `leaves`: the plan's leaf steps and consequences that aren't transient, numbered apart in render order. */
const leafEntries = (plan: ActionPlanData): PersistPlanEntry[] => {
    const counts = { steps: 0, consequences: 0 }
    const visit = (step: StepNode, ownStep: boolean): PersistPlanEntry[] => [
        ...(hasSubSteps(step.items) || step.durability === 'transient' ? [] : [entryOf(`s${++counts.steps}`, step.path, 'step', step.says, ownStep)]),
        ...step.items.flatMap((item) => (
            item.kind === 'step' ? visit(item, false)
                : item.kind === 'consequence' && item.durability !== 'transient' ? [entryOf(`c${++counts.consequences}`, item.path, 'consequence', item.says, false)]
                    : []
        )),
    ]
    return plan.steps.flatMap((step) => visit(step, true))
}

/** The plan's own steps and every sub-step and consequence under them, each id under its step's (`everyStep`). */
const everyStepEntries = (plan: ActionPlanData): PersistPlanEntry[] => plan.steps.flatMap(({ path, says, items }, index) => [
    entryOf(`s${index + 1}`, path, 'step', says, true), ...everyStepItems(items, `s${index + 1}`),
])

/** A line's lead word: capitalized for one of the plan's own steps, a list item under it. */
const leadOf = (line: PlanLine) => (word: string): string => (line.depth === 0 ? `${word[0].toUpperCase()}${word.slice(1)}` : `- ${word}`)

/** An entry's line: its kind and id; `undefined` for a line that is no entry, which keeps the bare render's own head. */
const labelledHead = (labels: ReadonlyMap<string, string>, line: PlanLine): string | undefined => {
    if (line.kind === 'consequence') {
        const { path, says, intended } = line.consequence as ConsequenceItem
        const label = labels.get(path)
        return label === undefined ? undefined : `- consequence${intended ? ' (intended)' : ''} ${label}: ${says}`
    }
    const { path, says } = line.step
    const label = labels.get(path)
    return label === undefined ? undefined : `${leadOf(line)('step')} ${label}: ${says}`
}

/** Under `leaves`: a step with sub-steps the heading of its sub-section, a transient step or consequence its line with no slot for an id, else the entry's. */
const leafHead = (labels: ReadonlyMap<string, string>, line: PlanLine): string | undefined => {
    if (line.kind === 'step' && hasSubSteps(line.step.items)) {
        return `${leadOf(line)('to')} ${line.step.says}:`
    }
    if (line.kind === 'step' && line.step.durability === 'transient') {
        return `${leadOf(line)('in passing')}, ${line.step.says}`
    }
    if (line.kind === 'consequence' && (line.consequence as ConsequenceItem).durability === 'transient') {
        return `${leadOf(line)('in passing')}, ${line.consequence.says}`
    }
    return labelledHead(labels, line)
}

/**
 * An id scheme: the entries persist answers under it, in render order, and the heads it writes through the render's seam, given each
 * entry's id by path; a scheme without heads renders bare.
 */
export type PersistPlanScheme = {
    entries: (plan: ActionPlanData) => PersistPlanEntry[]
    heads?: (labels: ReadonlyMap<string, string>, line: PlanLine) => string | undefined
}

/** The id schemes, one row each: production's (`none`), the plan checklist's (`everyStep`), and paired moves' and the lasting split's (`leaves`). */
export const PERSIST_PLAN_SCHEMES: Readonly<Record<PersistPlanIds, PersistPlanScheme>> = {
    none: { entries: () => [] },
    everyStep: { entries: everyStepEntries, heads: labelledHead },
    leaves: { entries: leafEntries, heads: leafHead },
}

/**
 * The plan as persist reads it under an id scheme: its view (`PERSIST_PLAN_VIEW`), its entries, and its text, rendered bare (PI-1): no
 * paths, standing tags or `already answers`, no intent restating its step, and the scheme's heads.
 */
export const persistPlanView = (plan: ActionPlanData, ids: PersistPlanIds = 'none'): PersistPlanView => {
    const viewed = Plan.from(plan).view(PERSIST_PLAN_VIEW)
    const { entries: entriesOf, heads } = PERSIST_PLAN_SCHEMES[ids]
    const entries = entriesOf(viewed)
    const labels = new Map(entries.map(({ path, name }) => [path, name]))
    const text = renderPlanForGenerator(viewed, {
        restatedIntents: 'omitted', bookkeeping: 'omitted', ...(heads === undefined ? {} : { heads: (line: PlanLine) => heads(labels, line) }),
    })
    return { plan: viewed, ids, entries, text }
}

/** The entries persist answers under an id scheme, in render order: the view's, without its text. */
export const persistPlanEntries = (plan: ActionPlanData, ids: PersistPlanIds): PersistPlanEntry[] => (
    PERSIST_PLAN_SCHEMES[ids].entries(Plan.from(plan).view(PERSIST_PLAN_VIEW))
)

/** A step's lead under `leaves` when its own entry is answered but something under it is still open: `Done, <says>`, `- done, <says>`. */
const answeredHead = (labels: ReadonlyMap<string, string>, open: ReadonlySet<string>) => (line: PlanLine): string | undefined => (
    line.kind === 'step' && labels.has(line.step.path) && !open.has(line.step.path) ? `${leadOf(line)('done')}, ${line.step.says}` : undefined
)

/**
 * A step with what is answered left out, or `undefined` where nothing under it is open: its sub-steps pruned the same way, its
 * consequences kept only while open, and its context (intents, concerns, possibilities) kept with it.
 */
const openStep = <S extends StepNode>(step: S, open: ReadonlySet<string>): S | undefined => {
    const items = step.items.flatMap((item): StepItem[] => {
        if (item.kind === 'step') {
            const kept = openStep(item, open)
            return kept === undefined ? [] : [kept]
        }
        return item.kind === 'consequence' && !open.has(item.path) ? [] : [item]
    })
    const stillOpen = open.has(step.path) || items.some(({ kind }) => kind === 'step' || kind === 'consequence')
    return stillOpen ? { ...step, items } : undefined
}

/**
 * The plan under an id scheme with what is answered left out (the lasting split as a prompt machine, draft 45, the user, 2027-01-01): a line goes once
 * nothing under it is still open (`open`, the entries' paths). A line that stays for what is still open under it is a heading with no
 * id: `- done, <says>` for an answered step, and the scheme's own `- in passing, <says>` and `- to <says>:`. The ids are the whole
 * plan's, as first minted, so an entry keeps its id as others drop out. A study's render: production shows the whole plan.
 */
export const persistOpenPlanText = (plan: ActionPlanData, ids: PersistPlanIds, open: ReadonlySet<string>): string => {
    const viewed = Plan.from(plan).view(PERSIST_PLAN_VIEW)
    const { entries: entriesOf, heads } = PERSIST_PLAN_SCHEMES[ids]
    const labels = new Map(entriesOf(viewed).map(({ path, name }) => [path, name]))
    const steps = viewed.steps.flatMap((step) => {
        const kept = openStep(step, open)
        return kept === undefined ? [] : [kept]
    })
    const answered = answeredHead(labels, open)
    return renderPlanForGenerator({ ...viewed, steps }, {
        restatedIntents: 'omitted', bookkeeping: 'omitted', heads: (line: PlanLine) => answered(line) ?? heads?.(labels, line),
    })
}
