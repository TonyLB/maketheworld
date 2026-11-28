//
// A line's clauses in order (the composition plan's assembler; calibration AGENT.md, Scene renders): the line's skeleton, its fixed
// sections, with the clauses a render's steps add between them. A clause enters at its bookmark, the fixed section it follows, just
// before the next fixed section, and moves forward past clauses of lower priority until it meets one of equal or higher priority, or a
// fixed section. A priority belongs to a kind of clause, declared beside its wording, so ties keep the order they arrived in.
//
import type { SceneRelation } from '../../../positions/ludicCache/sceneModel'

type Slot<B extends string, C> = { kind: 'fixed'; bookmark: B } | { kind: 'clause'; priority: number; clause: C }

/** A run of clauses between two fixed sections, or a fixed section, in the line's order. */
export type ClausePart<B extends string, C> = { kind: 'fixed'; bookmark: B } | { kind: 'clauses'; clauses: readonly C[] }

/** Immutable: an insert returns a new list, and the old one is unchanged. */
export class ClauseList<B extends string, C> {
    private readonly slots: readonly Slot<B, C>[]

    private constructor(slots: readonly Slot<B, C>[]) {
        this.slots = slots
    }

    /** The skeleton alone: its fixed sections, in order, with no clause yet. */
    static of<B extends string, C>(sections: readonly B[]): ClauseList<B, C> {
        return new ClauseList<B, C>(sections.map((bookmark) => ({ kind: 'fixed', bookmark })))
    }

    insert(bookmark: B, priority: number, clause: C): ClauseList<B, C> {
        const at = this.slots.findIndex((slot) => slot.kind === 'fixed' && slot.bookmark === bookmark)
        if (at < 0) {
            throw new Error(`No section "${bookmark}" in this line`)
        }
        const next = this.slots.findIndex((slot, index) => index > at && slot.kind === 'fixed')
        let position = next < 0 ? this.slots.length : next
        while (position > at + 1) {
            const before = this.slots[position - 1]
            if (before.kind !== 'clause' || before.priority >= priority) {
                break
            }
            position -= 1
        }
        return new ClauseList([...this.slots.slice(0, position), { kind: 'clause', priority, clause }, ...this.slots.slice(position)])
    }

    /** The line in order: each fixed section, and each run of clauses between them (a run is never empty). */
    parts(): ClausePart<B, C>[] {
        return this.slots.reduce<ClausePart<B, C>[]>((parts, slot) => {
            if (slot.kind === 'fixed') {
                return [...parts, { kind: 'fixed', bookmark: slot.bookmark }]
            }
            const last = parts[parts.length - 1]
            return last?.kind === 'clauses'
                ? [...parts.slice(0, -1), { kind: 'clauses', clauses: [...last.clauses, slot.clause] }]
                : [...parts, { kind: 'clauses', clauses: [slot.clause] }]
        }, [])
    }

    /** The line's words: each fixed section's, and each run's. */
    render(fixed: (bookmark: B) => readonly string[], clauses: (run: readonly C[]) => readonly string[]): string[] {
        return this.parts().flatMap((part) => (part.kind === 'fixed' ? fixed(part.bookmark) : clauses(part.clauses)))
    }
}

/**
 * What a step adds to a line: a sentence, already worded, or a relation, held as data. A line words its relations together when it
 * renders, since relations with the same wording join their targets ("tied to [a] and [b]"), so how a clause is held is the line's own
 * concern.
 */
export type LineClause = { kind: 'sentence'; text: string } | { kind: 'relation'; relation: SceneRelation }

/** A run of line clauses in words: each sentence as it is, and each stretch of relations worded together by `relations`. */
export const wordLineClauses = (run: readonly LineClause[], relations: (stretch: readonly SceneRelation[]) => readonly string[]): string[] => {
    const { words, stretch } = run.reduce<{ words: string[]; stretch: SceneRelation[] }>((acc, clause) => (
        clause.kind === 'relation'
            ? { words: acc.words, stretch: [...acc.stretch, clause.relation] }
            : { words: [...acc.words, ...(acc.stretch.length === 0 ? [] : relations(acc.stretch)), clause.text], stretch: [] }
    ), { words: [], stretch: [] })
    return [...words, ...(stretch.length === 0 ? [] : relations(stretch))]
}
