//
// The judge render's Graph (the composition plan; calibration AGENT.md, Scene renders), as `sceneListLines` words it in the `subjected`
// style, in a code fence: an indented row per entry, placed by its depth, its relations added by steps. A second implementation of the
// line interface, for a different skeleton from the explicit line's.
//
import type { SceneEntry, SceneModel, SceneRelation } from '../../../positions/ludicCache/sceneModel'
import { relationText, rowHead } from '../renderSceneTree'
import type { Parent } from '../renderSceneRegisters'
import { conceptText, relationPhrasesOf, roomRef } from '../sceneWording'
import { ClauseList } from './clauses'
import { Lines, walkEntries, type LineAssembler, type Walked } from './lines'

/** A row's one fixed section, its head (the thing, where it sits, its notes); its relations follow it. */
export type GraphBookmark = 'row'

/** A row holds relations only. */
export type GraphClause = { kind: 'relation'; relation: SceneRelation }

export interface GraphLine extends LineAssembler<GraphBookmark, GraphClause, GraphLine> {
    readonly root: Walked['root']
}

const STEP = '  '

export class GraphRow implements GraphLine {
    readonly entry: SceneEntry

    readonly root: Walked['root']

    private readonly scene: SceneModel

    private readonly parent: Parent

    private readonly depth: number

    private readonly clauses: ClauseList<GraphBookmark, GraphClause>

    private constructor(scene: SceneModel, { entry, parent, depth, root }: Walked, clauses: ClauseList<GraphBookmark, GraphClause>) {
        this.scene = scene
        this.entry = entry
        this.parent = parent
        this.depth = depth
        this.root = root
        this.clauses = clauses
    }

    static of(scene: SceneModel, walked: Walked): GraphRow {
        return new GraphRow(scene, walked, ClauseList.of(['row']))
    }

    add(bookmark: GraphBookmark, priority: number, clause: GraphClause): GraphRow {
        const { entry, parent, depth, root } = this
        return new GraphRow(this.scene, { entry, parent, depth, root }, this.clauses.insert(bookmark, priority, clause))
    }

    render(): string[] {
        const words = this.clauses.render(
            () => [rowHead(this.scene, this.entry, this.parent)],
            (run) => relationPhrasesOf(run.map(({ relation }) => relation)).map((phrase) => relationText(this.entry, phrase, 'subjected')),
        )
        return [`${STEP.repeat(this.depth)}- ${words.join('')}`]
    }
}

/** The Graph, `Graph:` and its fenced list, its rows built from the model with no relation yet. */
export const graphOf = (scene: SceneModel): Lines<GraphLine> => Lines.of<GraphLine>(
    walkEntries(scene).map((walked) => GraphRow.of(scene, walked)),
    (rows) => {
        const rooted = (root: Walked['root']): string[] => rows.filter((row) => row.root === root).flatMap((row) => row.render())
        const room = roomRef(scene)
        return [
            'Graph:',
            '```',
            ...(scene.contents.length === 0 ? [`Contents of ${room}: nothing.`] : [`Contents of ${room}:`, ...rooted('room')]),
            ...(scene.concepts.length === 0 ? [] : ['Concepts here:', ...scene.concepts.map((handle) => `- ${conceptText(scene, handle)}`)]),
            ...(scene.held.length === 0 ? ['You are holding: nothing.'] : ['You are holding:', ...rooted('held')]),
            '```',
        ].join('\n')
    },
)
