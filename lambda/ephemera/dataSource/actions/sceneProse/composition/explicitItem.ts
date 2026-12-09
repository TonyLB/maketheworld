//
// The explicit render's line for one thing (calibration AGENT.md, Scene renders). Its skeleton, in order: where
// it is, what is on it or in it, the carry sentence, and "in everything the scene doesn't say". Steps add clauses between them: a
// securing's fact after where it is, a drag or a take after the carry sentence. The carry sentence is held as data and worded when the
// line renders, from the thing's contents less the children a securing step marked as carried by it.
//
import type { SceneEntry, SceneHandle, SceneModel } from '../../../positions/ludicCache/sceneModel'
import { carrySentence, childGroups, groupSentence, ordinary, placed, refuseUnprobed, type Placed } from './explicitWording'
import { relationSentences } from '../renderSceneRegisters'
import { bracket, headText, relationPhrasesOf } from '../sceneWording'
import { ClauseList, wordLineClauses, type LineClause } from './clauses'
import { Lines, type LineAssembler } from './lines'

/** The line's fixed sections, in order: the bookmarks a clause can land at. */
export type ExplicitBookmark = 'place' | 'contents' | 'carry' | 'ordinary'

const EXPLICIT_SECTIONS: readonly ExplicitBookmark[] = ['place', 'contents', 'carry', 'ordinary']

/**
 * A skeleton section a render can drop or narrow: `omitted` renders nothing there, and its bookmark stays, so a clause after it lands as
 * before; `plain` renders the carry sentence as the fact alone, without its exception (`carrySentence`). `placement` is the place and
 * contents sections: `stated`, where each thing is and what is on it or in it; `held`, neither, but a thing the player holds still says
 * so, since the player is no other thing in the scene (the parse and grounding plan's TP-11: what is in what is a relation between
 * things, which a piece judging one thing at a time is shown none of). A render with placement `held` drops the carry sentence too.
 */
export type ExplicitItemOptions = { hostingConsequences: 'stated' | 'plain' | 'omitted'; placement: 'stated' | 'held' }

const STATED: ExplicitItemOptions = { hostingConsequences: 'stated', placement: 'stated' }

/** The explicit line as its steps see it. */
export interface ExplicitLine extends LineAssembler<ExplicitBookmark, LineClause, ExplicitLine> {
    /** Leaves `child` out of the carry sentence: a securing carries it. */
    markCarried(child: SceneHandle): ExplicitLine
}

export class ExplicitItem implements ExplicitLine {
    readonly entry: SceneEntry

    private readonly scene: SceneModel

    private readonly place: string

    private readonly held: boolean

    private readonly clauses: ClauseList<ExplicitBookmark, LineClause>

    private readonly carried: ReadonlySet<SceneHandle>

    private readonly options: ExplicitItemOptions

    private constructor(scene: SceneModel, { entry, place, held }: Placed, clauses: ClauseList<ExplicitBookmark, LineClause>, carried: ReadonlySet<SceneHandle>, options: ExplicitItemOptions) {
        this.scene = scene
        this.entry = entry
        this.place = place
        this.held = held
        this.clauses = clauses
        this.carried = carried
        this.options = options
    }

    static of(scene: SceneModel, item: Placed, options: ExplicitItemOptions = STATED): ExplicitItem {
        return new ExplicitItem(scene, item, ClauseList.of(EXPLICIT_SECTIONS), new Set(), options)
    }

    private with(clauses: ClauseList<ExplicitBookmark, LineClause>, carried: ReadonlySet<SceneHandle>): ExplicitItem {
        return new ExplicitItem(this.scene, { entry: this.entry, place: this.place, held: this.held }, clauses, carried, this.options)
    }

    add(bookmark: ExplicitBookmark, priority: number, clause: LineClause): ExplicitItem {
        return this.with(this.clauses.insert(bookmark, priority, clause), this.carried)
    }

    markCarried(child: SceneHandle): ExplicitItem {
        return this.with(this.clauses, new Set([...this.carried, child]))
    }

    render(): string[] {
        const { handle } = this.entry
        const groups = childGroups(this.entry.children)
        const fixed = (bookmark: ExplicitBookmark): string[] => {
            switch (bookmark) {
                case 'place': return this.options.placement === 'stated' || this.held
                    ? [`${headText(this.scene, this.entry)} is ${this.place}.`]
                    : [`${headText(this.scene, this.entry)}.`]
                case 'contents': return this.options.placement === 'stated' ? groups.map(groupSentence) : []
                case 'carry': return this.options.hostingConsequences === 'omitted'
                    ? []
                    : groups.flatMap(({ hostingKind, handles }) => carrySentence(handle, hostingKind, handles, this.carried, this.options.hostingConsequences === 'plain'))
                case 'ordinary': return [`In everything the scene doesn't say, ${bracket(handle)} is as ${ordinary(this.scene, handle)} is.`]
            }
        }
        const words = this.clauses.render(fixed, (run) => wordLineClauses(run, (relations) => relationSentences(handle, relationPhrasesOf(relations))))
        return [`- ${words.join(' ')}`]
    }
}

/**
 * The explicit render's list of things, `The things:`, a line per thing in walk order. It refuses the shapes the explicit render
 * doesn't render yet (Concepts, a join, a spread thing), as the explicit render does.
 */
export const explicitThings = (scene: SceneModel, options: ExplicitItemOptions = STATED): Lines<ExplicitLine> => {
    refuseUnprobed(scene)
    return Lines.of<ExplicitLine>(
        placed(scene).map((item) => ExplicitItem.of(scene, item, options)),
        (items) => ['The things:', ...items.flatMap((item) => item.render())].join('\n'),
    )
}
