//
// The Fiction, the place in sentences (calibration AGENT.md, Scene renders), as `placeLines` words it: a block
// per entry, in walk order, after the group sentences of the room's contents and of what is held. A block is the thing's relations,
// added by steps, then the group sentences of what is on it or in it. Whether a securing's fact is in the Fiction is a step's doing.
//
import type { SceneEntry, SceneModel } from '../../../positions/ludicCache/sceneModel'
import { childGroupSentences, itemText, listWords, relationSentences } from '../renderSceneRegisters'
import { exitsLine, relationPhrasesOf, roomRef } from '../sceneWording'
import { ClauseList, wordLineClauses, type LineClause } from './clauses'
import { Lines, walkEntries, type LineAssembler, type Walked } from './lines'

/** A block's fixed sections: the thing, which writes nothing of its own (the group sentence above names it), and what it holds. */
export type FictionBookmark = 'thing' | 'contents'

const FICTION_SECTIONS: readonly FictionBookmark[] = ['thing', 'contents']

export interface FictionLine extends LineAssembler<FictionBookmark, LineClause, FictionLine> {
    readonly root: Walked['root']
}

export class FictionBlock implements FictionLine {
    readonly entry: SceneEntry

    readonly root: Walked['root']

    private readonly scene: SceneModel

    private readonly clauses: ClauseList<FictionBookmark, LineClause>

    private constructor(scene: SceneModel, entry: SceneEntry, root: Walked['root'], clauses: ClauseList<FictionBookmark, LineClause>) {
        this.scene = scene
        this.entry = entry
        this.root = root
        this.clauses = clauses
    }

    static of(scene: SceneModel, { entry, root }: Walked): FictionBlock {
        return new FictionBlock(scene, entry, root, ClauseList.of(FICTION_SECTIONS))
    }

    add(bookmark: FictionBookmark, priority: number, clause: LineClause): FictionBlock {
        return new FictionBlock(this.scene, this.entry, this.root, this.clauses.insert(bookmark, priority, clause))
    }

    render(): string[] {
        const { handle } = this.entry
        return this.clauses.render(
            (bookmark) => (bookmark === 'contents' ? childGroupSentences(this.scene, this.entry.children, { kind: 'thing', handle }) : []),
            (run) => wordLineClauses(run, (relations) => relationSentences(handle, relationPhrasesOf(relations))),
        )
    }
}

/**
 * What a family changes of the Fiction: `held`, the held sentence, given what is held as the group sentence lists it ("nothing" when
 * empty) and how many things; without it, "You are holding …".
 */
export type FictionOptions = { held?: (list: string, count: number) => string }

/** The held sentence a family words, or the group sentence (`You are holding …`); then the held things' own blocks. */
const heldLines = (scene: SceneModel, rooted: string[], held: FictionOptions['held']): string[] => {
    if (held !== undefined) {
        const list = scene.held.length === 0 ? 'nothing' : listWords(scene.held.map((entry) => itemText(scene, entry)))
        return [held(list, scene.held.length), ...rooted]
    }
    return scene.held.length === 0 ? ['You are holding nothing.'] : [...childGroupSentences(scene, scene.held, { kind: 'held' }), ...rooted]
}

/** The Fiction, `Fiction:` and the place, its blocks built from the model with no relation yet. */
export const fictionOf = (scene: SceneModel, options: FictionOptions = {}): Lines<FictionLine> => Lines.of<FictionLine>(
    walkEntries(scene).map((walked) => FictionBlock.of(scene, walked)),
    (blocks) => {
        const rooted = (root: Walked['root']): string[] => blocks.filter((block) => block.root === root).flatMap((block) => block.render())
        return [
            'Fiction:',
            ...(scene.contents.length === 0
                ? [`In ${roomRef(scene)} there is nothing.`]
                : [...childGroupSentences(scene, scene.contents, { kind: 'room' }), ...rooted('room')]),
            ...heldLines(scene, rooted('held'), options.held),
            ...(exitsLine(scene) !== undefined ? [exitsLine(scene) as string] : []),
        ].join('\n')
    },
)
