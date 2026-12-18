//
// The grounding's step, built from its reply's lines (AGENT.triageGroundingReader.planning.md, Slice 2): the block the contract reads,
// `says`, `matched` and `improvised`, made by code from what the reader returns (`groundingLines.ts`). Pure; no model call. Micro lists the
// candidates; code writes them into the step.
//
// Each slot's span in the `In full:` sentence is replaced by its entry's reference: its one handle, its candidates joined (`[cup1 | cup2]`),
// or, for an improvised entry, a handle code mints (GR-1), joined after its candidates where it has any: a mixed reference,
// `[hammer1 | something-sharp1]`, ambiguous and improvised at once (GR-6, the user, 2026-12-08). Whether an entry is improvised is what `Named:` says; a handle it names that the
// scene lacks is passed on as written, for the contract's checks to refuse against the things the prompt showed.
//
import type { ImproviseEntry } from '../../../dataSource/actions/actionPlan/actionPlan'
import type { SceneHandle } from '../../../dataSource/positions/ludicCache/sceneModel'
import type { GroundingLines, NamedEntry } from './groundingLines'

/** The block built: the step as said, each thing by its handle; the references the scene meets, each once; and the things improvised. */
export type BuiltGrounding = { says: string; matched: string[]; improvised: ImproviseEntry[] }

/** A minted handle's base: the words, a leading article dropped, lowercase, every other word kept and joined by hyphens (GR-1). */
const handleBase = (words: string): string =>
    words.toLowerCase().trim().replace(/^(the|a|an)\s+/, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'thing'

/** The base with the first number not taken: `something-sharp1`, else `something-sharp2`. */
const freeHandle = (base: string, taken: ReadonlySet<SceneHandle>, count = 1): SceneHandle =>
    (taken.has(`${base}${count}`) ? freeHandle(base, taken, count + 1) : `${base}${count}`)

/** An entry the scene meets, as one reference: its handle, or its candidates joined, in the order written, each once. */
const referenceOf = ({ candidates }: NamedEntry): string => `[${[...new Set(candidates)].join(' | ')}]`


/**
 * The step built from a reply's lines. An improvised entry's minted thing is glossed with the slot's words; its candidates, the things the
 * reply doubted, stay in the reference beside it, so the step is both ambiguous and improvised, and `matched` holds them without it. `taken` holds the handles a minted one must not be: the full scene's, shown or not, and the plan's
 * improvised things' (GR-1). Each entry is read once, so braces sharing one share its reference, a minted handle included.
 */
export const buildGroundingStep = ({ inFull, slots }: GroundingLines, taken: readonly SceneHandle[]): BuiltGrounding => {
    const entries = [...new Set(slots.map(({ entry }) => entry))]
    const { references, improvised } = entries.reduce<{ references: Map<NamedEntry, string>; improvised: ImproviseEntry[]; used: ReadonlySet<SceneHandle> }>(
        ({ references, improvised: minted, used }, entry) => {
            if (!entry.improvised) {
                return { references: new Map(references).set(entry, referenceOf(entry)), improvised: minted, used }
            }
            const words = slots.find((slot) => slot.entry === entry)?.words ?? entry.words
            const handle = freeHandle(handleBase(words), used)
            return {
                references: new Map(references).set(entry, `[${[...new Set(entry.candidates), handle].join(' | ')}]`),
                improvised: [...minted, { handle, gloss: words }],
                used: new Set([...used, handle]),
            }
        },
        { references: new Map(), improvised: [], used: new Set(taken) },
    )
    const says = [...slots].sort((a, b) => b.start - a.start)
        .reduce((text, { start, end, entry }) => `${text.slice(0, start)}${references.get(entry)}${text.slice(end)}`, inFull)
    const matched = [...new Set(slots.filter(({ entry }) => entry.candidates.length > 0).map(({ entry }) => referenceOf(entry)))]
    return { says, matched, improvised }
}
