//
// The `constraintsAsEffects` family (calibration AGENT.md, Scene renders): a constraint given only as its effects,
// already derived. No fact word of a securing is written anywhere: the Fiction gets nothing from a securing, and each securing is a
// sentence after the carry sentence on the line of the thing whose moving brings its effect about (`securingWording.ts`). Every other
// relation is as in `constraintsAsFacts`. Its settings are each one piece's, so each is built in its piece's module (triage's branch and
// reach), from the effect sentences here.
//
import type { SceneHandle } from '../../../positions/ludicCache/sceneModel'
import { hostsOf } from '../sceneRules'
import { explicitAssemblers, explicitSections, otherRelationStep, type ExplicitAssemblers } from './constraintsAsFacts'
import type { Orchestration } from './details'
import type { ExplicitItemOptions } from './explicitItem'
import type { SceneFamily } from './sceneRenderer'
import { NO_TEMPLATES } from './templates'
import type { ViewedSceneModel } from '../viewedSceneModel'
import { hostedPair, securingShape, type SecuringShape } from './securingShape'
import type { EffectSentence } from './securingWording'

/** An effect sentence, after the carry sentence: one priority, so a line's effects keep the model's order. */
export const EFFECT_SENTENCE = { bookmark: 'carry', priority: 1 } as const

/**
 * A family's settings: the effect a securing is worded as, and whether a child secured to its host is left out of the host's carry
 * sentence (the effect says what becomes of it) or carried as a loose one is, so what the securing would spare reads as able to happen.
 */
export type EffectsSettings = {
    effect: (subject: SceneHandle, shape: SecuringShape, words: string) => EffectSentence | undefined
    marksCarried: boolean
}

export const effectsOrchestration = ({ effect, marksCarried }: EffectsSettings): Orchestration<ExplicitAssemblers> => ({
    securing: ({ model }, { fiction, things }, { subject, relation, words }) => {
        const shape = securingShape(hostsOf(model), subject, relation)
        const sentence = effect(subject, shape, words)
        const stated = sentence === undefined
            ? things
            : things.update(sentence.line, (line) => line.add(EFFECT_SENTENCE.bookmark, EFFECT_SENTENCE.priority, { kind: 'sentence', text: sentence.text }))
        const carried = marksCarried ? hostedPair(subject, shape) : undefined
        return {
            things: carried === undefined ? stated : stated.update(carried.host, (line) => line.markCarried(carried.child)),
            fiction,
        }
    },
    relation: otherRelationStep,
})

/** The effects family: each securing as its effect sentence on its mover's or taker's line. Nothing templated yet. */
export class EffectsFamily implements SceneFamily<ExplicitAssemblers> {
    readonly orchestration: Orchestration<ExplicitAssemblers>
    readonly templateSlots = NO_TEMPLATES
    private readonly options?: ExplicitItemOptions

    constructor(settings: EffectsSettings, options?: ExplicitItemOptions) {
        this.orchestration = effectsOrchestration(settings)
        this.options = options
    }

    assemble(viewed: ViewedSceneModel): ExplicitAssemblers {
        return explicitAssemblers(this.options)(viewed)
    }

    sections(assemblers: ExplicitAssemblers): string[] {
        return explicitSections(assemblers)
    }
}
