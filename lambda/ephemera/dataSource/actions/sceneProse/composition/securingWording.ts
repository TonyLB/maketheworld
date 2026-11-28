//
// How a securing is worded on the explicit render's lines (the composition plan; calibration AGENT.md, Scene renders). A securing as a
// fact (the `constraintsAsFacts` family) is its fact, tagged or not, then what follows from it, by its shape: a fact wording is a map
// from each shape to its sentence, so a wording missing a shape doesn't compile. A securing as an effect (the `constraintsAsEffects`
// family) is a sentence on the line of the thing whose moving brings it about, with no fact word.
//
import type { SceneHandle, SceneRelation } from '../../../positions/ludicCache/sceneModel'
import { actionRule, securingEdge, type RuleHandles } from '../sceneRules'
import { bracket, targetWords } from '../sceneWording'
import type { SecuringShape, SecuringShapeKind } from './securingShape'

/** A securing as its wordings see it: its subject, its relation and its own words, its fact as written, and the scene's hosts. */
export type SecuringWords = {
    subject: SceneHandle
    relation: SceneRelation
    words: string
    fact: string
    hosts: Map<SceneHandle, Set<SceneHandle>>
}

/** "[teapot1] is glued to [table1]", and the tag after it, if the render tags its securings. */
export const securingFact = (subject: SceneHandle, { target }: SceneRelation, words: string, tag = ''): string => (
    `${bracket(subject)} is ${words} ${targetWords(target)}${tag}`
)

/** The tag after a securing's fact: ` (rule [h])`. */
export const ruleTag = (handle: string): string => ` (rule ${bracket(handle)})`

/** The rule handles a rendered text tags its securings with (`ruleTag`), each once, in the order they first appear. */
export const ruleTagHandles = (text: string): string[] => [...new Set([...text.matchAll(/ \(rule \[([^\]]+)\]\)/g)].map(([, handle]) => handle))]

/**
 * A securing's tag, its rule's handle as the context has it (minted on the full model), found by its edge. A securing to anything but a
 * thing has no handle there, and no tag yet.
 */
export const contextTag = (rules: RuleHandles, subject: SceneHandle, { target }: SceneRelation): string => {
    if (target.kind !== 'thing') {
        throw new Error(`The explicit render has no rule handle yet for a securing to ${targetWords(target)} ([${subject}])`)
    }
    const handle = rules.get(securingEdge(subject, target.handle))
    if (handle === undefined) {
        throw new Error(`No rule handle given for [${subject}]'s securing to [${target.handle}]`)
    }
    return ruleTag(handle)
}

/** A securing's sentence for each shape. */
export type FactWording = { [S in SecuringShapeKind]: (securing: SecuringWords, shape: Extract<SecuringShape, { kind: S }>) => string }

/** Words a securing by its shape's entry in the wording. */
export const wordFact = (wording: FactWording, securing: SecuringWords, shape: SecuringShape): string => (
    // The map pairs each shape with its own entry, so the entry taken by `shape.kind` takes `shape`.
    (wording[shape.kind] as (securing: SecuringWords, shape: SecuringShape) => string)(securing, shape)
)

/** A hosted end goes wherever its host goes, even tipped. */
const hostedCarry = {
    hostedChild: ({ fact }: SecuringWords, { host }: Extract<SecuringShape, { kind: 'hostedChild' }>): string => (
        `${fact}, so it goes wherever ${bracket(host)} goes, even when ${bracket(host)} is tipped.`
    ),
    hostedHost: ({ fact, subject }: SecuringWords, { child }: Extract<SecuringShape, { kind: 'hostedHost' }>): string => (
        `${fact}, so ${bracket(child)} goes wherever ${bracket(subject)} goes, even when ${bracket(subject)} is tipped.`
    ),
}

/** The fact, then the action rule: what can't be done until the securing is freed, and what still can. */
const withActionRule = ({ fact, subject, relation, hosts }: SecuringWords): string => `${fact}. ${actionRule(subject, relation.target, hosts)}`

/**
 * What an action would have to do to violate a securing's rule, with the relation's words as the measure ("than being chained to it
 * allows"), so the measure is the link's own. "Farther from", never "relative to".
 */
const conditionSentence = (one: SceneHandle, other: SceneHandle, words: string): string => (
    `If an action moves ${bracket(one)} farther from ${bracket(other)} than being ${words} it allows, that is a violation of the rule.`
)

/** The default: a hosted end's carry, and for any other securing the action rule. */
export const DEFAULT_FACTS: FactWording = {
    ...hostedCarry,
    pair: withActionRule,
    untargeted: withActionRule,
}

/**
 * Each securing also as its condition, with the relation's words kept as its manner, so a chain keeps its slack. A pair with neither
 * hosting the other gets a carry line of its own in place of the action rule's "cannot be moved apart", which read every securing as rigid.
 */
export const CONDITIONS: FactWording = {
    hostedChild: (securing, shape) => `${hostedCarry.hostedChild(securing, shape)} ${conditionSentence(securing.subject, shape.host, securing.words)}`,
    hostedHost: (securing, shape) => `${hostedCarry.hostedHost(securing, shape)} ${conditionSentence(shape.child, securing.subject, securing.words)}`,
    pair: ({ fact, subject, words }, { other }) => (
        `${fact}. ${conditionSentence(subject, other, words)} Short of that, ${bracket(subject)} can be moved as usual, and when ${bracket(other)} moves, ${bracket(subject)} goes with it.`
    ),
    untargeted: withActionRule,
}

/** Each securing as what it lets things do and nothing it forbids: a pair's other end takes the subject along; anything else, the fact alone. */
export const ACTS_ENABLED: FactWording = {
    ...hostedCarry,
    pair: ({ fact, subject }, { other }) => `${fact}. When ${bracket(other)} moves, ${bracket(subject)} goes with it.`,
    untargeted: ({ fact }) => `${fact}.`,
}

/** A securing as an effect: the sentence, and the thing on whose line it goes. */
export type EffectSentence = { line: SceneHandle; text: string }

/**
 * What moving the taker does: "[table1] takes [teapot1] with it, however [table1] is moved." The taker is the host where one end hosts
 * the other, and otherwise the securing's target. A securing to anything but a thing has no taker.
 */
export const takenSentence = (subject: SceneHandle, shape: SecuringShape): EffectSentence | undefined => {
    const ends = shape.kind === 'hostedHost'
        ? { taker: subject, carried: shape.child }
        : shape.kind === 'hostedChild' ? { taker: shape.host, carried: subject } : shape.kind === 'pair' ? { taker: shape.other, carried: subject } : undefined
    return ends === undefined
        ? undefined
        : { line: ends.taker, text: `${bracket(ends.taker)} takes ${bracket(ends.carried)} with it, however ${bracket(ends.taker)} is moved.` }
}

/**
 * What moving the secured end does to the other: "Moving [teapot1] away from [table1] drags [table1] with it, or breaks [teapot1] free."
 * The mover is the hosted end where one end hosts the other, and otherwise the securing's subject, with its link's slack. A securing to
 * anything but a thing drags nothing.
 */
export const dragSentence = (subject: SceneHandle, shape: SecuringShape, words: string): EffectSentence | undefined => {
    const ends = shape.kind === 'hostedChild'
        ? { mover: subject, dragged: shape.host, away: `away from ${bracket(shape.host)}` }
        : shape.kind === 'hostedHost'
            ? { mover: shape.child, dragged: subject, away: `away from ${bracket(subject)}` }
            : shape.kind === 'pair' ? { mover: subject, dragged: shape.other, away: `farther from ${bracket(shape.other)} than being ${words} it allows` } : undefined
    return ends === undefined
        ? undefined
        : { line: ends.mover, text: `Moving ${bracket(ends.mover)} ${ends.away} drags ${bracket(ends.dragged)} with it, or breaks ${bracket(ends.mover)} free.` }
}
