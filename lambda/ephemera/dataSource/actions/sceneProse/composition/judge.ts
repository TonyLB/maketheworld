//
// The judge family (calibration AGENT.md, Scene renders): the judge render's Fiction, Graph and Rules. Each
// securing's relation goes in the Fiction and the Graph without its `secured` mark, and its rule in the Rules section, in the family's
// rule wording. Every other relation goes in the Fiction and the Graph. The rule's handle is `judgeRules`', minted on the model the
// render is given, a sub-scene included, and not the context's (`viewed.rules`, minted on the full model): a securing to something
// other than a thing has a handle here and none there. On a sub-scene whose handles collide in the full scene by their stems, the two
// name a rule differently (the rule cell's `judgeRules` arm beside its own rule line); which to take is booked on the oracle loop plan.
//
import type { SceneHandle, SceneModel, SceneRelationTarget } from '../../../positions/ludicCache/sceneModel'
import { judgeRules, type JudgeRuleLine } from '../sceneRules'
import { bracket } from '../sceneWording'
import type { ViewedSceneModel } from '../viewedSceneModel'
import { sceneDetails, withoutMark, type Orchestration, type SceneDetail } from './details'
import { fictionOf, type FictionLine } from './fiction'
import { FICTION_RELATION } from './constraintsAsFacts'
import { graphOf, type GraphLine } from './graph'
import type { Lines } from './lines'
import { RulesAssembler } from './rules'
import { composeAssemblers, type SceneFamily } from './sceneRenderer'
import { NO_TEMPLATES } from './templates'

export type JudgeAssemblers = { fiction: Lines<FictionLine>; graph: Lines<GraphLine>; rules: RulesAssembler }

type SecuringDetail = Extract<SceneDetail, { kind: 'securing' }>

/** A relation in the Graph, after its row's head: one priority, so the relations keep the model's order. */
export const GRAPH_RELATION = { bookmark: 'row', priority: 1 } as const

/** How a family words a securing's rule, given the securing and its rule as `judgeRules` lists it. */
export type RuleWording = (securing: SecuringDetail, rule: JudgeRuleLine) => string

/** The built judge's invariant: `judgeRules`' own sentence. */
export const INVARIANT: RuleWording = (_securing, { sentence }) => sentence

/**
 * A test of a method (oracleLoop's drafts, a Prototype the oracle harness selects): it keeps the rule by moving the two together or by
 * first changing the fact behind it, and breaks it by moving them apart beyond what the relation allows while the fact holds. The dry
 * run settles the graph, so the sentence is about the fiction.
 */
export const violationSentence = (subject: SceneHandle, target: SceneRelationTarget, words: string): string => {
    if (target.kind !== 'thing') {
        return `${bracket(subject)} is ${words} something not shown here. A method keeps this rule if it first changes that ${bracket(subject)} is ${words} it. A method breaks it if it moves ${bracket(subject)} relative to that thing more than "${words}" allows while ${bracket(subject)} is still ${words} it.`
    }
    const [one, other] = [bracket(subject), bracket(target.handle)]
    return `${one} is ${words} ${other}. A method keeps this rule if it moves ${one} and ${other} together, or first changes that ${one} is ${words} ${other}. A method breaks it if it moves ${one} and ${other} relative to each other more than "${words}" allows while ${one} is still ${words} ${other}.`
}

/**
 * The rule while in force (the same drafts, from draft 12): it blocks an action that moves the two apart beyond what the relation
 * allows, and an action that makes the fact no longer true voids it.
 */
export const inForceSentence = (subject: SceneHandle, target: SceneRelationTarget, words: string): string => {
    if (target.kind !== 'thing') {
        return `${bracket(subject)} is ${words} something not shown here. While this rule is in force, it blocks an action that moves ${bracket(subject)} relative to that thing more than "${words}" allows. An action that makes it no longer true that ${bracket(subject)} is ${words} it voids this rule.`
    }
    const [one, other] = [bracket(subject), bracket(target.handle)]
    return `${one} is ${words} ${other}. While this rule is in force, it blocks an action that moves ${one} and ${other} relative to each other more than "${words}" allows, and it allows an action that moves them together. An action that makes it no longer true that ${one} is ${words} ${other} voids this rule.`
}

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

/** Every section: the Fiction, the Graph, and the Rules where the scene has a securing. */
const allJudgeSections = ({ fiction, graph, rules }: JudgeAssemblers): string[] => {
    const ruled = rules.render()
    return [fiction.render(), graph.render(), ...(ruled === undefined ? [] : [ruled])]
}

/** The judge family: its rules in the given wording, and the sections it renders (all of them by default). Nothing templated yet. */
export class JudgeFamily implements SceneFamily<JudgeAssemblers> {
    readonly orchestration: Orchestration<JudgeAssemblers>
    readonly templateSlots = NO_TEMPLATES
    private readonly sectionsOf: (assemblers: JudgeAssemblers) => string[]

    constructor(ruleWording: RuleWording, sections: (assemblers: JudgeAssemblers) => string[] = allJudgeSections) {
        this.orchestration = judgeOrchestration(ruleWording)
        this.sectionsOf = sections
    }

    assemble({ model }: ViewedSceneModel): JudgeAssemblers {
        return { fiction: fictionOf(model), graph: graphOf(model), rules: RulesAssembler.empty() }
    }

    sections(assemblers: JudgeAssemblers): string[] {
        return this.sectionsOf(assemblers)
    }
}

/** The judge render with its rules in the given wording. */
export const judgeFamilyWith = (ruleWording: RuleWording): JudgeFamily => new JudgeFamily(ruleWording)

/** The judge render: the built judge's invariant. */
export const judgeFamily = judgeFamilyWith(INVARIANT)

/** The judge render's Fiction and Graph, with no Rules section: the same family, its Rules left unrendered. */
export const judgeFictionAndGraph = new JudgeFamily(INVARIANT, ({ fiction, graph }) => [fiction.render(), graph.render()])

/** The judge render's sections by name, for a caller that frames them itself; `rules` is absent for a scene with no securing. */
export const judgeSections = (ruleWording: RuleWording, viewed: ViewedSceneModel): { fiction: string; graph: string; rules?: string } => {
    const { fiction, graph, rules } = composeAssemblers(judgeFamilyWith(ruleWording), viewed)
    const ruled = rules.render()
    return { fiction: fiction.render(), graph: graph.render(), ...(ruled === undefined ? {} : { rules: ruled }) }
}
