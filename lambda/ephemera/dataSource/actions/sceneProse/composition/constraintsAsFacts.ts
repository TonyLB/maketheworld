//
// The `constraintsAsFacts` family (the composition plan; calibration AGENT.md, Scene renders): a constraint given as a fact to reason
// from. Its default orchestration is the explicit render's default wording: each securing's fact on its subject's line, with its carry
// (`securedSentence`), and in the Fiction; a child secured to its host left out of the host's carry sentence; every other relation on
// its subject's line and in the Fiction.
//
import type { SceneRelation } from '../../../positions/ludicCache/sceneModel'
import { securedSentence } from '../renderSceneExplicit'
import { hostsOf } from '../sceneRules'
import type { ViewedSceneModel } from '../viewedSceneModel'
import type { LineClause } from './clauses'
import { withoutMark, type Orchestration } from './details'
import { explicitThings, type ExplicitItemOptions, type ExplicitLine } from './explicitItem'
import { fictionOf, type FictionLine } from './fiction'
import type { Lines } from './lines'
import type { SceneFamily } from './sceneRenderer'

export type ExplicitAssemblers = { fiction: Lines<FictionLine>; things: Lines<ExplicitLine> }

/** Where each kind of clause lands on a thing's line, and its priority there: a securing's fact before the thing's other relations. */
export const SECURING_FACT = { bookmark: 'place', priority: 2 } as const
export const OTHER_RELATION = { bookmark: 'place', priority: 1 } as const

/** A relation in the Fiction, after the thing its group sentence names: one priority, so the relations keep the model's order. */
export const FICTION_RELATION = { bookmark: 'thing', priority: 1 } as const

const relationClause = (relation: SceneRelation): LineClause => ({ kind: 'relation', relation })

export const explicitAssemblers = (options?: ExplicitItemOptions) => ({ model }: ViewedSceneModel): ExplicitAssemblers => ({
    things: explicitThings(model, options),
    fiction: fictionOf(model),
})

export const explicitSections = ({ fiction, things }: ExplicitAssemblers): string[] => [fiction.render(), things.render()]

export const CONSTRAINTS_AS_FACTS_ORCHESTRATION: Orchestration<ExplicitAssemblers> = {
    securing: ({ model }, { fiction, things }, { subject, relation, words }) => {
        const hosts = hostsOf(model)
        const { target } = relation
        const carried = target.kind !== 'thing'
            ? undefined
            : hosts.get(subject)?.has(target.handle)
                ? { host: target.handle, child: subject }
                : hosts.get(target.handle)?.has(subject) ? { host: subject, child: target.handle } : undefined
        const sentence: LineClause = { kind: 'sentence', text: securedSentence(subject, relation, words, hosts, undefined, 'default') }
        const stated = things.update(subject, (line) => line.add(SECURING_FACT.bookmark, SECURING_FACT.priority, sentence))
        return {
            things: carried === undefined ? stated : stated.update(carried.host, (line) => line.markCarried(carried.child)),
            fiction: fiction.update(subject, (block) => block.add(FICTION_RELATION.bookmark, FICTION_RELATION.priority, relationClause(withoutMark(relation)))),
        }
    },
    relation: (_viewed, { fiction, things }, { subject, relation }) => ({
        things: things.update(subject, (line) => line.add(OTHER_RELATION.bookmark, OTHER_RELATION.priority, relationClause(relation))),
        fiction: fiction.update(subject, (block) => block.add(FICTION_RELATION.bookmark, FICTION_RELATION.priority, relationClause(relation))),
    }),
}

/** The explicit render's default: `renderSceneExplicit(model)`, by composition. */
export const constraintsAsFacts: SceneFamily<ExplicitAssemblers> = {
    assemble: explicitAssemblers(),
    orchestration: CONSTRAINTS_AS_FACTS_ORCHESTRATION,
    sections: explicitSections,
}
