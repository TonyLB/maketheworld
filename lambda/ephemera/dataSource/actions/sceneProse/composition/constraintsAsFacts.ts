//
// The `constraintsAsFacts` family (calibration AGENT.md, Scene renders): a constraint given as a fact to reason
// from. Each securing goes on its subject's line as its fact, tagged with its rule's handle or not, then what follows from it in the
// family's wording (`securingWording.ts`), and in the Fiction without its `secured` mark; a child secured to its host is left out of the
// host's carry sentence. Every other relation goes on its subject's line and in the Fiction. The presets are the settings the explicit
// render's wordings had that more than one piece takes; a piece's own pairing (triage's branch, `actsEnabled`) is built in its module.
//
import type { SceneRelation } from '../../../positions/ludicCache/sceneModel'
import { hostsOf } from '../sceneRules'
import type { ViewedSceneModel } from '../viewedSceneModel'
import type { LineClause } from './clauses'
import { withoutMark, type Orchestration, type Step } from './details'
import { explicitThings, type ExplicitItemOptions, type ExplicitLine } from './explicitItem'
import { fictionOf, type FictionLine } from './fiction'
import type { Lines } from './lines'
import type { SceneFamily } from './sceneRenderer'
import { NO_TEMPLATES } from './templates'
import { hostedPair, securingShape } from './securingShape'
import { CONDITIONS, contextTag, DEFAULT_FACTS, securingFact, wordFact, type FactWording } from './securingWording'

export type ExplicitAssemblers = { fiction: Lines<FictionLine>; things: Lines<ExplicitLine> }

/** Where each kind of clause lands on a thing's line, and its priority there: a securing's fact before the thing's other relations. */
export const SECURING_FACT = { bookmark: 'place', priority: 2 } as const
export const OTHER_RELATION = { bookmark: 'place', priority: 1 } as const

/** A relation in the Fiction, after the thing its group sentence names: one priority, so the relations keep the model's order. */
export const FICTION_RELATION = { bookmark: 'thing', priority: 1 } as const

export const relationClause = (relation: SceneRelation): LineClause => ({ kind: 'relation', relation })

export const explicitAssemblers = (options?: ExplicitItemOptions) => ({ model }: ViewedSceneModel): ExplicitAssemblers => ({
    things: explicitThings(model, options),
    fiction: fictionOf(model),
})

export const explicitSections = ({ fiction, things }: ExplicitAssemblers): string[] => [fiction.render(), things.render()]

/** The list of things alone, with no Fiction: a render that shows no thing's place has no Fiction to give. */
export const thingsSections = ({ things }: ExplicitAssemblers): string[] => [things.render()]

/** Every relation but a securing, on its subject's line and in the Fiction: the step both explicit families share. */
export const otherRelationStep: Step<ExplicitAssemblers, 'relation'> = (_viewed, { fiction, things }, { subject, relation }) => ({
    things: things.update(subject, (line) => line.add(OTHER_RELATION.bookmark, OTHER_RELATION.priority, relationClause(relation))),
    fiction: fiction.update(subject, (block) => block.add(FICTION_RELATION.bookmark, FICTION_RELATION.priority, relationClause(relation))),
})

/** A family's settings: whether a securing's fact is tagged with its rule's handle (the context's), and how each shape is worded. */
export type FactsSettings = { tagged: boolean; wording: FactWording }

export const factsOrchestration = ({ tagged, wording }: FactsSettings): Orchestration<ExplicitAssemblers> => ({
    securing: ({ model, rules }, { fiction, things }, { subject, relation, words }) => {
        const hosts = hostsOf(model)
        const shape = securingShape(hosts, subject, relation)
        const fact = securingFact(subject, relation, words, tagged ? contextTag(rules, subject, relation) : '')
        const sentence: LineClause = { kind: 'sentence', text: wordFact(wording, { subject, relation, words, fact, hosts }, shape) }
        const stated = things.update(subject, (line) => line.add(SECURING_FACT.bookmark, SECURING_FACT.priority, sentence))
        const carried = hostedPair(subject, shape)
        return {
            things: carried === undefined ? stated : stated.update(carried.host, (line) => line.markCarried(carried.child)),
            fiction: fiction.update(subject, (block) => block.add(FICTION_RELATION.bookmark, FICTION_RELATION.priority, relationClause(withoutMark(relation)))),
        }
    },
    relation: otherRelationStep,
})

/** The explicit family: each securing as its fact, in its settings' wording, on its subject's line. Nothing templated yet. */
export class FactsFamily implements SceneFamily<ExplicitAssemblers> {
    readonly orchestration: Orchestration<ExplicitAssemblers>
    readonly templateSlots = NO_TEMPLATES
    private readonly options?: ExplicitItemOptions
    private readonly sectionsOf: (assemblers: ExplicitAssemblers) => string[]

    constructor(settings: FactsSettings, options?: ExplicitItemOptions, sections: (assemblers: ExplicitAssemblers) => string[] = explicitSections) {
        this.orchestration = factsOrchestration(settings)
        this.options = options
        this.sectionsOf = sections
    }

    assemble(viewed: ViewedSceneModel): ExplicitAssemblers {
        return explicitAssemblers(this.options)(viewed)
    }

    sections(assemblers: ExplicitAssemblers): string[] {
        return this.sectionsOf(assemblers)
    }
}

/** The explicit render's default: each securing's fact untagged, in the default wording. */
export const constraintsAsFacts = new FactsFamily({ tagged: false, wording: DEFAULT_FACTS })

/**
 * The things alone (the parse and grounding plan's TP-11, 2026-12-08): each thing's line with no place, contents or carry sentence, and
 * no Fiction, so the scene says what each thing is and what the player holds, and nothing of what is in or on what. A securing still
 * goes on its line as its fact where the view shows one; triage's grounding views omit it.
 */
export const thingsAlone = new FactsFamily({ tagged: false, wording: DEFAULT_FACTS }, { hostingConsequences: 'omitted', placement: 'held' }, thingsSections)

/** The default with each securing's fact tagged with its rule's handle. */
export const taggedFacts = new FactsFamily({ tagged: true, wording: DEFAULT_FACTS })

/** Tagged, and each securing also as its condition. */
export const conditionedFacts = new FactsFamily({ tagged: true, wording: CONDITIONS })
