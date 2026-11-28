//
// The assemblers of a composed render (the composition plan; calibration AGENT.md, Scene renders): one per entry of the scene, in walk
// order, each holding its line's clauses. A step changes a thing's line through its assembler's own methods, never its text.
//
import type { SceneEntry, SceneHandle, SceneModel } from '../../../positions/ludicCache/sceneModel'
import type { Parent } from '../renderSceneRegisters'

/**
 * A line's assembler, generic over its bookmarks (`B`) and the clauses it takes (`C`): a step that lands a clause at a bookmark the
 * line lacks doesn't compile. `Self` is the assembler's own interface, so an update keeps it. Immutable: an update returns a new one.
 */
export interface LineAssembler<B extends string, C, Self> {
    readonly entry: SceneEntry
    add(bookmark: B, priority: number, clause: C): Self
    render(): string[]
}

/** The assemblers of a list, one per entry in walk order, and how the list frames their lines. Immutable. */
export class Lines<A extends LineAssembler<string, unknown, A>> {
    private readonly assemblers: readonly A[]

    private readonly frame: (assemblers: readonly A[]) => string

    private constructor(assemblers: readonly A[], frame: (assemblers: readonly A[]) => string) {
        this.assemblers = assemblers
        this.frame = frame
    }

    static of<A extends LineAssembler<string, unknown, A>>(assemblers: readonly A[], frame: (assemblers: readonly A[]) => string): Lines<A> {
        return new Lines(assemblers, frame)
    }

    /** Updates the thing's line: its first entry's, where a thing's relations and gloss go. A thing with no entry has no line. */
    update(handle: SceneHandle, change: (assembler: A) => A): Lines<A> {
        const at = this.assemblers.findIndex(({ entry }) => entry.handle === handle && entry.first)
        return at < 0 ? this : new Lines(this.assemblers.map((assembler, index) => (index === at ? change(assembler) : assembler)), this.frame)
    }

    render(): string {
        return this.frame(this.assemblers)
    }
}

/** Where an entry sits: under the room or what is held, its parent, and its depth. */
export type Walked = { entry: SceneEntry; parent: Parent; depth: number; root: 'room' | 'held' }

/** Every entry, in walk order (the room's contents, then what is held), each with where it sits. */
export const walkEntries = (scene: SceneModel): Walked[] => {
    const walk = (entries: readonly SceneEntry[], parent: Parent, depth: number, root: Walked['root']): Walked[] => entries.flatMap((entry) => [
        { entry, parent, depth, root },
        ...walk(entry.children, { kind: 'thing', handle: entry.handle }, depth + 1, root),
    ])
    return [...walk(scene.contents, { kind: 'room' }, 0, 'room'), ...walk(scene.held, { kind: 'held' }, 0, 'held')]
}
