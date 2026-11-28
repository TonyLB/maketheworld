//
// The `constraintsAsEffects` family (the composition plan; calibration AGENT.md, Scene renders): a constraint given only as its effects,
// already derived. No fact word of a securing is written anywhere: the Fiction gets nothing from a securing, and each securing is a
// sentence after the carry sentence on the line of the thing whose moving brings its effect about (`securingWording.ts`). Every other
// relation is as in `constraintsAsFacts`.
//
import type { SceneHandle } from '../../../positions/ludicCache/sceneModel'
import { hostsOf } from '../sceneRules'
import { explicitAssemblers, explicitSections, otherRelationStep, type ExplicitAssemblers } from './constraintsAsFacts'
import type { Orchestration } from './details'
import type { ExplicitItemOptions } from './explicitItem'
import type { SceneFamily } from './sceneRenderer'
import { hostedPair, securingShape, type SecuringShape } from './securingShape'
import { dragSentence, takenSentence, type EffectSentence } from './securingWording'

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

export const effectsFamily = (settings: EffectsSettings, options?: ExplicitItemOptions): SceneFamily<ExplicitAssemblers> => ({
    assemble: explicitAssemblers(options),
    orchestration: effectsOrchestration(settings),
    sections: explicitSections,
})

/** Each securing as what moving its taker does: `rules: 'consequencesSuppressed'`. */
export const consequencesSuppressed = effectsFamily({ effect: (subject, shape) => takenSentence(subject, shape), marksCarried: true })

/** Each securing as what moving its secured end drags along: `rules: 'consequencesCaused'`. */
export const consequencesCaused = effectsFamily({ effect: dragSentence, marksCarried: false })
