//
// The executor family (calibration AGENT.md, Scene renders, "Composition"): the try-to-persist
// executor's own view of the scene, changing no other piece's. The Fiction as the explicit family gives it, then the record's rules: what keeps a thing where
// the record has it, in the record's terms ("given a new place"), never in physical motion: a fastening rule per securing, by its shape,
// since what a securing refuses is said nowhere else. No hosting rule (agreed with the user, 2026-12-20): that what is on or in a thing stays there
// until it is given a new place, and goes along with its host, is one fact about the tools, said once in their wording; a rule per pair
// restated the Fiction and talked of moving hosts, the consequence lines the Fiction-alone scene took out.
//
// Given the actor as a handled thing, the Fiction's held sentence names its handle ("You, [robin1] Robin, are holding
// nothing."), so the scene names the actor's place as it names every thing's.
//
// Every rule sentence is a template (`templates.ts`), so a draft words them as configuration; which rule applies and the assembly are
// code. The first family with template keys.
//
import type { SceneHandle } from '../../../positions/ludicCache/sceneModel'
import { hostsOf } from '../sceneRules'
import { bracket, targetWords } from '../sceneWording'
import type { ViewedSceneModel } from '../viewedSceneModel'
import { FICTION_RELATION, relationClause } from './constraintsAsFacts'
import { withoutMark, type Orchestration } from './details'
import { fictionOf, type FictionLine } from './fiction'
import type { Lines } from './lines'
import type { SceneFamily } from './sceneRenderer'
import { securingShape, type SecuringShape } from './securingShape'
import { fillTemplate, withTemplates, type TemplateSlots, type Templates } from './templates'

export type ExecutorTemplateKey = 'heading' | 'held' | 'hostedChild' | 'hostedHost' | 'pair' | 'untargeted'

/** The slots each key takes. Handles come bracketed. */
export const EXECUTOR_TEMPLATE_SLOTS: TemplateSlots<ExecutorTemplateKey> = {
    heading: [],
    held: ['actor', 'name', 'list'],
    hostedChild: ['subject', 'words', 'host'],
    hostedHost: ['subject', 'words', 'child'],
    pair: ['subject', 'words', 'other'],
    untargeted: ['subject', 'words', 'target'],
}

/** The defaults: a fastened thing can't be given a new place, and goes along with what it is fastened to. */
export const EXECUTOR_TEMPLATES: Templates<ExecutorTemplateKey> = {
    heading: 'The record\'s rules:',
    held: 'You, {actor} {name}, are holding {list}.',
    hostedChild: '{subject} can\'t be given a new place while it is {words} {host}; a new place for {host} takes {subject} along.',
    hostedHost: '{child} can\'t be given a new place while {subject} is {words} it; a new place for {subject} takes {child} along.',
    pair: '{subject} can\'t be given a new place while it is {words} {other}; a new place for {other} takes {subject} along.',
    untargeted: '{subject} can\'t be given a new place while it is {words} {target}.',
}

export type ExecutorAssemblers = {
    fiction: Lines<FictionLine>
    /** Each securing's rule, in the model's order. */
    fastenings: readonly string[]
}

/** The actor as a handled thing: its handle, minted like a thing's, and its name. */
export type ExecutorActor = { handle: SceneHandle; name: string }

export class ExecutorFamily implements SceneFamily<ExecutorAssemblers, ExecutorTemplateKey> {
    readonly templateSlots = EXECUTOR_TEMPLATE_SLOTS
    readonly orchestration: Orchestration<ExecutorAssemblers>
    private readonly templates: Templates<ExecutorTemplateKey>
    private readonly actor?: ExecutorActor

    /**
     * Built from a draft's templates over the defaults, refused if they don't check against the slot table, and, where the command's
     * actor has a handle, the actor: then the Fiction's held sentence names it (`held`); without one, the Fiction's own.
     */
    constructor(templates?: Partial<Templates<ExecutorTemplateKey>>, actor?: ExecutorActor) {
        this.templates = withTemplates(EXECUTOR_TEMPLATE_SLOTS, EXECUTOR_TEMPLATES, templates)
        this.actor = actor
        this.orchestration = {
            securing: ({ model }, assemblers, { subject, relation, words }) => {
                const shape = securingShape(hostsOf(model), subject, relation)
                return {
                    ...assemblers,
                    fiction: assemblers.fiction.update(subject, (block) => block.add(FICTION_RELATION.bookmark, FICTION_RELATION.priority, relationClause(withoutMark(relation)))),
                    fastenings: [...assemblers.fastenings, this.fastening(subject, shape, words, targetWords(relation.target))],
                }
            },
            relation: (_viewed, assemblers, { subject, relation }) => ({
                ...assemblers,
                fiction: assemblers.fiction.update(subject, (block) => block.add(FICTION_RELATION.bookmark, FICTION_RELATION.priority, relationClause(relation))),
            }),
        }
    }

    assemble(viewed: ViewedSceneModel): ExecutorAssemblers {
        const { actor, templates } = this
        const held = actor === undefined ? undefined : (list: string) => fillTemplate(templates.held, { actor: bracket(actor.handle), name: actor.name, list })
        return { fiction: fictionOf(viewed.model, held === undefined ? {} : { held }), fastenings: [] }
    }

    /** The Fiction, then the record's rules where the scene has any securing. */
    sections({ fiction, fastenings }: ExecutorAssemblers): string[] {
        return [fiction.render(), ...(fastenings.length === 0 ? [] : [[fillTemplate(this.templates.heading, {}), ...fastenings.map((rule) => `- ${rule}`)].join('\n')])]
    }

    private fastening(subject: SceneHandle, shape: SecuringShape, words: string, target: string): string {
        const common = { subject: bracket(subject), words }
        switch (shape.kind) {
            case 'hostedChild': return fillTemplate(this.templates.hostedChild, { ...common, host: bracket(shape.host) })
            case 'hostedHost': return fillTemplate(this.templates.hostedHost, { ...common, child: bracket(shape.child) })
            case 'pair': return fillTemplate(this.templates.pair, { ...common, other: bracket(shape.other) })
            case 'untargeted': return fillTemplate(this.templates.untargeted, { ...common, target })
        }
    }
}

/** The executor render with its default wording. */
export const executorRender = new ExecutorFamily()
