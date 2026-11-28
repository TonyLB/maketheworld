//
// The judge family (the composition plan; calibration AGENT.md, Scene renders): the judge render's Fiction, Graph and Rules. Each
// securing's relation goes in the Fiction and the Graph without its `secured` mark, and its rule in the Rules section, in the family's
// rule wording. Every other relation goes in the Fiction and the Graph. The rule's handle is `judgeRules`', minted on the model the
// render is given, as the judge render mints them.
//
import type { SceneModel } from '../../../positions/ludicCache/sceneModel'
import { inForceSentence, judgeRules, violationSentence, type JudgeRuleLine } from '../sceneRules'
import { sceneDetails, withoutMark, type Orchestration, type SceneDetail } from './details'
import { fictionOf, type FictionLine } from './fiction'
import { FICTION_RELATION } from './constraintsAsFacts'
import { graphOf, type GraphLine } from './graph'
import type { Lines } from './lines'
import { RulesAssembler } from './rules'
import type { SceneFamily } from './sceneRenderer'

export type JudgeAssemblers = { fiction: Lines<FictionLine>; graph: Lines<GraphLine>; rules: RulesAssembler }

type SecuringDetail = Extract<SceneDetail, { kind: 'securing' }>

/** A relation in the Graph, after its row's head: one priority, so the relations keep the model's order. */
export const GRAPH_RELATION = { bookmark: 'row', priority: 1 } as const

/** How a family words a securing's rule, given the securing and its rule as `judgeRules` lists it. */
export type RuleWording = (securing: SecuringDetail, rule: JudgeRuleLine) => string

/** The built judge's invariant: `judgeRules`' own sentence. */
export const INVARIANT: RuleWording = (_securing, { sentence }) => sentence

/** A test of a method: what keeps the rule, and what breaks it. */
export const VIOLATION: RuleWording = ({ subject, relation, words }) => violationSentence(subject, relation.target, words)

/** What the rule blocks while in force, and what voids it. */
export const IN_FORCE: RuleWording = ({ subject, relation, words }) => inForceSentence(subject, relation.target, words)

/**
 * The rule `judgeRules` lists for a securing: `judgeRules` lists the model's securings in the order `sceneDetails` gives them, so the
 * securing's place among the securings is its rule's.
 */
const judgeRuleOf = (model: SceneModel, { subject, index }: SecuringDetail): JudgeRuleLine => {
    const at = sceneDetails(model).filter(({ kind }) => kind === 'securing').findIndex((detail) => detail.subject === subject && detail.index === index)
    return judgeRules(model)[at]
}

export const judgeOrchestration = (ruleWording: RuleWording): Orchestration<JudgeAssemblers> => ({
    securing: ({ model }, { fiction, graph, rules }, detail) => {
        const relation = withoutMark(detail.relation)
        const rule = judgeRuleOf(model, detail)
        return {
            fiction: fiction.update(detail.subject, (block) => block.add(FICTION_RELATION.bookmark, FICTION_RELATION.priority, { kind: 'relation', relation })),
            graph: graph.update(detail.subject, (row) => row.add(GRAPH_RELATION.bookmark, GRAPH_RELATION.priority, { kind: 'relation', relation })),
            rules: rules.add({ handle: rule.handle, sentence: ruleWording(detail, rule) }),
        }
    },
    relation: (_viewed, { fiction, graph, rules }, { subject, relation }) => ({
        fiction: fiction.update(subject, (block) => block.add(FICTION_RELATION.bookmark, FICTION_RELATION.priority, { kind: 'relation', relation })),
        graph: graph.update(subject, (row) => row.add(GRAPH_RELATION.bookmark, GRAPH_RELATION.priority, { kind: 'relation', relation })),
        rules,
    }),
})

/** The judge render with its rules in the given wording. */
export const judgeFamilyWith = (ruleWording: RuleWording): SceneFamily<JudgeAssemblers> => ({
    assemble: ({ model }) => ({ fiction: fictionOf(model), graph: graphOf(model), rules: RulesAssembler.empty() }),
    orchestration: judgeOrchestration(ruleWording),
    sections: ({ fiction, graph, rules }) => {
        const ruled = rules.render()
        return [fiction.render(), graph.render(), ...(ruled === undefined ? [] : [ruled])]
    },
})

/** `renderSceneJudge(model)`: the built judge's invariant. */
export const judgeFamily = judgeFamilyWith(INVARIANT)

/** `renderSceneJudge(model, 'violation')`. */
export const violationJudge = judgeFamilyWith(VIOLATION)

/** `renderSceneJudge(model, 'inForce')`. */
export const inForceJudge = judgeFamilyWith(IN_FORCE)
