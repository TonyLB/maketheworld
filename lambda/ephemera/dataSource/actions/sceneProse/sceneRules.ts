/**
 * The Rules section (user, 2026-11-04; SP-10, reopening the foreground for the judge): one sentence per securing in the scene, naming
 * its things by handle and saying what it does and does not bind. Code applies the rule, because the scene model knows the
 * arrangement; the frame no longer teaches it. A general `SECURED` passage was tried first and made things worse: Nova Micro refused
 * every case, and both Nova models reasoned "the table cannot be moved without also moving the teapot, so it cannot be moved".
 *
 * The two ends are not restricted alike. Moving a host cannot change where its child sits relative to it, so a securing between
 * them binds only the child. Two things with neither hosting the other have no such guarantee, so it binds either one moved alone.
 * What it permits depends on the link, so the relation's own words stay in the rule, named as the securing's fictional cause. The base
 * render keeps the relation where it was, in the form `[teapot1] glued to [table1]`, and loses its "secured" mark, which English cannot
 * scope to one clause of a line (user, 2026-11-04); `withoutSecuredMark` does that. A cascade (a thing also secured to something
 * outside what is moved) is not stated. A scene with no securing has no section. The wording is provisional.
 */
import type { SceneHandle, SceneModel, SceneRelation, SceneRelationTarget } from '../../positions/ludicCache/sceneModel'
import { sceneEntries } from './renderSceneRegisters'
import { bracket } from './sceneWording'

/** A relation's own words, if it secures its subject. */
export const securingWords = (relation: SceneRelation): string | undefined => {
    if (relation.kind === 'Custom') {
        return relation.secured ? relation.label : undefined
    }
    return relation.kind === 'SecuredTo' ? 'secured to' : undefined
}

/** The scene as a base render should show it beside the Rules section: each tie's relation stays, without its `secured` mark. */
export const withoutSecuredMark = (scene: SceneModel): SceneModel => ({
    ...scene,
    things: Object.fromEntries(Object.entries(scene.things).map(([handle, thing]) => [handle, {
        ...thing,
        relations: thing.relations.map((relation) => (relation.kind === 'Custom' ? { ...relation, secured: false } : relation)),
    }])),
})

/**
 * The scene with its securing left out: each tie (a `Custom` relation with `secured` set) and each bare `SecuredTo` is dropped, and the
 * other relations stay. For a piece whose judgment is everything but the securing, which the rule cell judges in its own call (the trial's
 * case against, AGENT.nonRuleCell.planning.md, user, 2026-11-14).
 */
export const withoutSecuring = (scene: SceneModel): SceneModel => ({
    ...scene,
    things: Object.fromEntries(Object.entries(scene.things).map(([handle, thing]) => [handle, {
        ...thing,
        relations: thing.relations.filter((relation) => securingWords(relation) === undefined),
    }])),
})

/**
 * The rule as what each move does, with no "relative to" (user, 2026-11-04), a temporary branch for `rulesAction`. "Moving X relative to
 * Y" is symmetric as a phrase, and the replies swapped its ends ("the table is glued to the teapot") and read a host's move as relative
 * movement, 10 of 10 on picking up the table. Handles in place of pronouns, since those are where direction slips.
 */
export const actionRule = (subject: SceneHandle, target: SceneRelationTarget, hosts: Map<SceneHandle, Set<SceneHandle>>): string => {
    if (target.kind !== 'thing') {
        return `${bracket(subject)} cannot leave what it is secured to until ${bracket(subject)} is freed.`
    }
    const other = target.handle
    const hosted = (child: SceneHandle, host: SceneHandle): string => (
        `${bracket(child)} cannot leave ${bracket(host)} until ${bracket(child)} is freed. ${bracket(host)} can still be moved, because that defaults to moving ${bracket(child)} with ${bracket(host)}.`
    )
    if (hosts.get(subject)?.has(other)) {
        return hosted(subject, other)
    }
    if (hosts.get(other)?.has(subject)) {
        return hosted(other, subject)
    }
    return `${bracket(subject)} and ${bracket(other)} cannot be moved apart until they are freed. They can still be moved together.`
}

/** What directly hosts each thing: a thing in several places has several. */
export const hostsOf = (scene: SceneModel): Map<SceneHandle, Set<SceneHandle>> => sceneEntries(scene).reduce((hosts, entry) => {
    const pairs: [SceneHandle, SceneHandle][] = [
        ...entry.children.map((child): [SceneHandle, SceneHandle] => [child.handle, entry.handle]),
        ...(entry.kind === 'join' ? [[entry.handle, entry.host] as [SceneHandle, SceneHandle]] : []),
    ]
    pairs.forEach(([child, host]) => hosts.set(child, new Set([...(hosts.get(child) ?? []), host])))
    return hosts
}, new Map<SceneHandle, Set<SceneHandle>>())

/** The securing itself, and its fictional cause where the relation has words of its own. */
const securingClause = (subject: SceneHandle, target: string, words: string): string => (
    words === 'secured to' ? `${bracket(subject)} is secured to ${target}.` : `${bracket(subject)} is secured to ${target}; its fictional cause is "${words}".`
)

const hostedRule = (child: SceneHandle, host: SceneHandle, words: string): string => (
    `Prevents moving ${bracket(child)} relative to ${bracket(host)} more than "${words}" would permit. Does not prevent moving ${bracket(host)} and its contents as a whole.`
)

const actionSentences = (scene: SceneModel): string[] => {
    const hosts = hostsOf(scene)
    return Object.entries(scene.things).flatMap(([subject, { relations }]) => relations.flatMap((relation) => (
        securingWords(relation) === undefined || relation.kind === 'Associated' ? [] : [actionRule(subject, relation.target, hosts)]
    )))
}

const ruleSentences = (scene: SceneModel): string[] => {
    const hosts = hostsOf(scene)
    return Object.entries(scene.things).flatMap(([subject, { relations }]) => relations.flatMap((relation) => {
        const words = securingWords(relation)
        if (words === undefined || relation.kind === 'Associated') {
            return []
        }
        if (relation.target.kind !== 'thing') {
            return [`${securingClause(subject, 'what is not shown here', words)} Prevents moving ${bracket(subject)} away from it more than "${words}" would permit.`]
        }
        const target = relation.target.handle
        if (hosts.get(subject)?.has(target)) {
            return [`${securingClause(subject, bracket(target), words)} ${hostedRule(subject, target, words)}`]
        }
        if (hosts.get(target)?.has(subject)) {
            return [`${securingClause(subject, bracket(target), words)} ${hostedRule(target, subject, words)}`]
        }
        return [`${securingClause(subject, bracket(target), words)} Prevents moving ${bracket(subject)} or ${bracket(target)} relative to the other more than "${words}" would permit. Does not prevent moving them together.`]
    }))
}

export const rulesLines = (scene: SceneModel, style: 'relative' | 'action' = 'relative'): string[] => {
    const sentences = style === 'action' ? actionSentences(scene) : ruleSentences(scene)
    return sentences.length === 0
        ? []
        : ['Rules. Check the handles you are reasoning over, and consult only the rules that touch upon them.', ...sentences.map((sentence) => `- ${sentence}`)]
}

/**
 * The judge's Rules section: each rule has a handle and states an invariant, so that the judge can say what the
 * action does to it, with no instruction in front of the list. The hosted sentence is the agreed text. The other two are derived from
 * it and were not agreed, or probed. A pair with neither hosting the other says only that the two stay fixed: nothing here
 * says which of them can move. A rule's handle names its things by their stems, or by their whole handles where stems would collide.
 * Returns the lines of a `Rules:` section, or none when the scene has no securing.
 */
type JudgeRule = { ends: SceneHandle[]; sentence: string }

/** The securing edge a rule is minted from: its subject, and the relation's target. */
type RuleEdge = { subject: SceneHandle; target: SceneRelationTarget }

/**
 * How a rule's sentence is worded: `v45`, the built judge's invariant; or `violation` (oracleLoop's drafts, a Prototype the oracle harness
 * selects), a test of a method: it keeps the rule by moving the two together or by first changing the fact behind it, and breaks it by
 * moving them apart beyond what the relation allows while the fact holds; or `inForce` (the same drafts, from draft 12): while in force the
 * rule blocks an action that moves the two apart beyond what the relation allows, and an action that makes the fact no longer true voids it.
 * The dry run settles the graph, so the sentence is about the fiction.
 */
export type JudgeRulesWording = 'v45' | 'violation' | 'inForce'

export const JUDGE_RULES_WORDINGS: readonly JudgeRulesWording[] = ['v45', 'violation', 'inForce']

export const violationSentence = (subject: SceneHandle, target: SceneRelationTarget, words: string): string => {
    if (target.kind !== 'thing') {
        return `${bracket(subject)} is ${words} something not shown here. A method keeps this rule if it first changes that ${bracket(subject)} is ${words} it. A method breaks it if it moves ${bracket(subject)} relative to that thing more than "${words}" allows while ${bracket(subject)} is still ${words} it.`
    }
    const [one, other] = [bracket(subject), bracket(target.handle)]
    return `${one} is ${words} ${other}. A method keeps this rule if it moves ${one} and ${other} together, or first changes that ${one} is ${words} ${other}. A method breaks it if it moves ${one} and ${other} relative to each other more than "${words}" allows while ${one} is still ${words} ${other}.`
}

export const inForceSentence = (subject: SceneHandle, target: SceneRelationTarget, words: string): string => {
    if (target.kind !== 'thing') {
        return `${bracket(subject)} is ${words} something not shown here. While this rule is in force, it blocks an action that moves ${bracket(subject)} relative to that thing more than "${words}" allows. An action that makes it no longer true that ${bracket(subject)} is ${words} it voids this rule.`
    }
    const [one, other] = [bracket(subject), bracket(target.handle)]
    return `${one} is ${words} ${other}. While this rule is in force, it blocks an action that moves ${one} and ${other} relative to each other more than "${words}" allows, and it allows an action that moves them together. An action that makes it no longer true that ${one} is ${words} ${other} voids this rule.`
}

/**
 * A rule in parts (user, 2026-11-10, for the oracle's pieces): the fact behind it, the rubric for enforcing it, and the rubric for voiding it. A rule
 * in the abstract has both rubrics, and a piece of the oracle shows only the one it judges: the rule cell, which judges actions the rule
 * is in force for, the fact and the enforcing rubric. The parts don't depend on a wording; the wordings above stay as they were.
 *
 * The consequence (user, 2026-11-10, for the play-by-play) is what the rule does when the thing its subject is secured to is the one moved:
 * the subject goes with it. It runs one way, from the securing edge's target to its subject, so an action that moves the subject away is
 * left to the enforcing rubric. Its terms are the frame model's, a change of position or orientation.
 */
export type JudgeRuleParts = { fact: string; enforcing: string; voiding: string; consequence: string }

const ruleParts = (subject: SceneHandle, target: SceneRelationTarget, words: string): JudgeRuleParts => {
    if (target.kind !== 'thing') {
        return {
            fact: `${bracket(subject)} is ${words} something not shown here.`,
            enforcing: `This rule blocks an action that moves ${bracket(subject)} relative to that thing more than "${words}" allows.`,
            voiding: `An action that makes it no longer true that ${bracket(subject)} is ${words} it voids this rule.`,
            consequence: `When what ${bracket(subject)} is ${words} changes its position or orientation, ${bracket(subject)} moves with it.`,
        }
    }
    const [one, other] = [bracket(subject), bracket(target.handle)]
    return {
        fact: `${one} is ${words} ${other}.`,
        enforcing: `This rule blocks an action that moves ${one} and ${other} relative to each other more than "${words}" allows, and allows an action that moves them together.`,
        voiding: `An action that makes it no longer true that ${one} is ${words} ${other} voids this rule.`,
        consequence: `When ${other} changes its position or orientation, ${one} moves with it.`,
    }
}

const draftSentences: Record<Exclude<JudgeRulesWording, 'v45'>, (subject: SceneHandle, target: SceneRelationTarget, words: string) => string> = {
    violation: violationSentence,
    inForce: inForceSentence,
}

const judgeRule = (subject: SceneHandle, target: SceneRelationTarget, hosts: Map<SceneHandle, Set<SceneHandle>>): JudgeRule => {
    if (target.kind !== 'thing') {
        return { ends: [subject], sentence: `${bracket(subject)} stays fixed relative to what ${bracket(subject)} is secured to.` }
    }
    const other = target.handle
    const hosted = (child: SceneHandle, host: SceneHandle): JudgeRule => ({
        ends: [child, host],
        sentence: `${bracket(child)} stays fixed relative to ${bracket(host)}'s frame. When ${bracket(host)}'s frame moves, ${bracket(child)} travels along with ${bracket(host)}.`,
    })
    if (hosts.get(subject)?.has(other)) {
        return hosted(subject, other)
    }
    if (hosts.get(other)?.has(subject)) {
        return hosted(other, subject)
    }
    return { ends: [subject, other], sentence: `${bracket(subject)} and ${bracket(other)} stay fixed relative to each other.` }
}

const handleStem = (handle: SceneHandle): string => handle.replace(/-?\p{N}+$/u, '')

const ruleHandle = (ends: string[]): string => (ends.length === 1 ? `${ends[0]}-secured` : ends.join('-secured-to-'))

/**
 * One rule of the judge's Rules section: its handle, the things it names, its sentence in the given wording, its parts, and the securing
 * edge it is minted from (`subject`, `target`), so a render can find a securing's rule by its edge (calibration AGENT.md, Scene renders).
 */
export type JudgeRuleLine = { handle: string; ends: SceneHandle[]; sentence: string; parts: JudgeRuleParts } & RuleEdge

/** The rules `judgeRulesLines` lists, one by one, so a reader can take a single rule by its handle (the oracle's rule cell, `calibration/oraclePieces/ruleCell.ts`). */
export const judgeRules = (scene: SceneModel, wording: JudgeRulesWording = 'v45'): JudgeRuleLine[] => {
    const hosts = hostsOf(scene)
    const rules = Object.entries(scene.things).flatMap(([subject, { relations }]) => relations.flatMap((relation) => {
        const words = securingWords(relation)
        if (words === undefined || relation.kind === 'Associated') {
            return []
        }
        const rule = judgeRule(subject, relation.target, hosts)
        const parts = ruleParts(subject, relation.target, words)
        return [{ ...rule, parts, subject, target: relation.target, ...(wording === 'v45' ? {} : { sentence: draftSentences[wording](subject, relation.target, words) }) }]
    }))
    const stemmed = rules.map(({ ends }) => ruleHandle(ends.map(handleStem)))
    return rules.map(({ ends, sentence, parts, subject, target }, index) => {
        const unique = stemmed.filter((handle) => handle === stemmed[index]).length === 1
        return { handle: unique ? stemmed[index] : ruleHandle(ends), ends, sentence, parts, subject, target }
    })
}

/** A securing's edge, its subject and the thing it is secured to: the key its rule's handle is found by. */
export const securingEdge = (subject: SceneHandle, target: SceneHandle): string => `${subject} > ${target}`

/** A scene's rule handles, by securing edge (`securingEdge`). */
export type RuleHandles = ReadonlyMap<string, string>

/**
 * The scene's rule handles by securing edge, as `judgeRules` mints them on it. Minted on the full scene, before any filter, they hold for
 * every scene filtered from it: `judgeRules` gives a rule the short handle from its ends' stems only where no other rule in the same scene
 * shares it, so minting on a sub-scene could give another handle. A securing to something other than a thing has no entry.
 */
export const ruleHandlesOf = (scene: SceneModel): RuleHandles => new Map(judgeRules(scene).flatMap(({ subject, target, handle }) => (
    target.kind === 'thing' ? [[securingEdge(subject, target.handle), handle] as const] : []
)))

export const judgeRulesLines = (scene: SceneModel, wording: JudgeRulesWording = 'v45'): string[] => {
    const lines = judgeRules(scene, wording).map(({ handle, sentence }) => `- ${handle}: ${sentence}`)
    return lines.length === 0 ? [] : ['Rules:', ...lines]
}
