//
// The judge family (the composition plan; calibration AGENT.md, Scene renders): the judge render's Fiction, Graph and Rules. Each
// securing's relation goes in the Fiction and the Graph without its `secured` mark, and its rule in the Rules section, in the built
// judge's `v45` wording. Every other relation goes in the Fiction and the Graph. The rule's handle and sentence are `judgeRules`', minted
// on the model the render is given, as the judge render mints them.
//
import type { SceneModel } from '../../../positions/ludicCache/sceneModel'
import { judgeRules, type JudgeRuleLine } from '../sceneRules'
import { sceneDetails, withoutMark, type Orchestration, type SceneDetail } from './details'
import { fictionOf, type FictionLine } from './fiction'
import { FICTION_RELATION } from './constraintsAsFacts'
import { graphOf, type GraphLine } from './graph'
import type { Lines } from './lines'
import { RulesAssembler } from './rules'
import type { SceneFamily } from './sceneRenderer'

export type JudgeAssemblers = { fiction: Lines<FictionLine>; graph: Lines<GraphLine>; rules: RulesAssembler }

/** A relation in the Graph, after its row's head: one priority, so the relations keep the model's order. */
export const GRAPH_RELATION = { bookmark: 'row', priority: 1 } as const

/**
 * The rule `judgeRules` lists for a securing: `judgeRules` lists the model's securings in the order `sceneDetails` gives them, so the
 * securing's place among the securings is its rule's.
 */
const judgeRuleOf = (model: SceneModel, { subject, index }: Extract<SceneDetail, { kind: 'securing' }>): JudgeRuleLine => {
    const at = sceneDetails(model).filter(({ kind }) => kind === 'securing').findIndex((detail) => detail.subject === subject && detail.index === index)
    return judgeRules(model)[at]
}

export const JUDGE_ORCHESTRATION: Orchestration<JudgeAssemblers> = {
    securing: ({ model }, { fiction, graph, rules }, detail) => {
        const relation = withoutMark(detail.relation)
        const { handle, sentence } = judgeRuleOf(model, detail)
        return {
            fiction: fiction.update(detail.subject, (block) => block.add(FICTION_RELATION.bookmark, FICTION_RELATION.priority, { kind: 'relation', relation })),
            graph: graph.update(detail.subject, (row) => row.add(GRAPH_RELATION.bookmark, GRAPH_RELATION.priority, { kind: 'relation', relation })),
            rules: rules.add({ handle, sentence }),
        }
    },
    relation: (_viewed, { fiction, graph, rules }, { subject, relation }) => ({
        fiction: fiction.update(subject, (block) => block.add(FICTION_RELATION.bookmark, FICTION_RELATION.priority, { kind: 'relation', relation })),
        graph: graph.update(subject, (row) => row.add(GRAPH_RELATION.bookmark, GRAPH_RELATION.priority, { kind: 'relation', relation })),
        rules,
    }),
}

/** The judge render, `renderSceneJudge(model)`, by composition. */
export const judgeFamily: SceneFamily<JudgeAssemblers> = {
    assemble: ({ model }) => ({ fiction: fictionOf(model), graph: graphOf(model), rules: RulesAssembler.empty() }),
    orchestration: JUDGE_ORCHESTRATION,
    sections: ({ fiction, graph, rules }) => {
        const ruled = rules.render()
        return [fiction.render(), graph.render(), ...(ruled === undefined ? [] : [ruled])]
    },
}
