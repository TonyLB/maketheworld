//
// The families on a hand-built scene with shapes no fixture has: a thing with a securing among its other relations, one sharing the
// securing's label; a host secured to its child beside a loose one; a pair secured with neither hosting the other; a securing to
// something not shown; and a line voicing two securings' effects (the post takes the rope and the tray; moving the tray drags the post
// and the rope). It holds the order of a line's clauses (the securings first on the explicit line; the model's order, and a shared label
// joined, in the Fiction and the Graph; a line's effects in the model's order) and every shape's wording. The goldens are the renders
// the composed families replaced, captured while those renders were the reference.
//
import type { SceneEntry, SceneModel } from '../../../positions/ludicCache/sceneModel'
import { withoutSecuring } from '../sceneRules'
import { filterViewedModel, viewedSceneModel, type ViewedSceneModel } from '../viewedSceneModel'
import { EffectsFamily } from './constraintsAsEffects'
import { conditionedFacts, constraintsAsFacts, FactsFamily, taggedFacts } from './constraintsAsFacts'
import { IN_FORCE, judgeFamily, judgeFamilyWith, VIOLATION } from './judge'
import { renderComposedScene, type SceneFamily } from './sceneRenderer'
import { ACTS_ENABLED, dragSentence, takenSentence } from './securingWording'

const line = (handle: string, hostingKind: SceneEntry['hostingKind'], children: SceneEntry[] = []): SceneEntry => ({
    kind: 'line', handle, hostingKind, first: true, elsewhere: [], children, joins: [],
})

const tie = (label: string, handle: string, secured: boolean) => ({ kind: 'Custom' as const, label, target: { kind: 'thing' as const, handle }, secured })

const MIXED_RELATIONS: SceneModel = {
    room: { name: 'Shed' },
    contents: [
        line('bench1', 'In', [line('vice1', 'On'), line('jar1', 'On')]),
        line('post1', 'In'),
        line('rope1', 'In'),
        line('tray1', 'In', [line('cup1', 'On'), line('spoon1', 'On')]),
    ],
    concepts: [],
    held: [line('lamp1', 'Held')],
    exits: [],
    things: {
        bench1: { kind: 'Object', name: 'Bench', relations: [] },
        vice1: { kind: 'Object', name: 'Vice', relations: [tie('leaning against', 'jar1', false), tie('bolted to', 'bench1', true), tie('bolted to', 'post1', false)] },
        jar1: { kind: 'Object', name: 'Jar', relations: [] },
        post1: { kind: 'Feature', name: 'Post', relations: [] },
        rope1: { kind: 'Object', name: 'Rope', relations: [tie('tied to', 'post1', true)] },
        tray1: { kind: 'Object', name: 'Tray', relations: [tie('clipped to', 'cup1', true), tie('chained to', 'post1', true), tie('roped to', 'rope1', true)] },
        cup1: { kind: 'Object', name: 'Cup', relations: [] },
        spoon1: { kind: 'Object', name: 'Spoon', relations: [] },
        lamp1: { kind: 'Object', name: 'Lamp', relations: [{ kind: 'SecuredTo', target: { kind: 'notShown' } }] },
    },
}

/** The mixed scene without its securing to something not shown, which a tagging render refuses: so the tagging renders are compared on text. */
const MIXED_THING_TARGETS: SceneModel = { ...MIXED_RELATIONS, things: { ...MIXED_RELATIONS.things, lamp1: { kind: 'Object', name: 'Lamp', relations: [] } } }

const FICTION = [
    "Fiction:",
    "In the Shed there are [bench1] Bench, [post1] Post, [rope1] Rope and [tray1] Tray.",
    "On [bench1] there are [vice1] Vice and [jar1] Jar.",
    "[vice1] is leaning against [jar1].",
    "[vice1] is bolted to [bench1] and [post1].",
    "[rope1] is tied to [post1].",
    "[tray1] is clipped to [cup1].",
    "[tray1] is chained to [post1].",
    "[tray1] is roped to [rope1].",
    "On [tray1] there are [cup1] Cup and [spoon1] Spoon.",
    "You are holding [lamp1] Lamp.",
    "[lamp1] is secured to something not shown here.",
].join('\n')

const FICTION_THING_TARGETS = [
    "Fiction:",
    "In the Shed there are [bench1] Bench, [post1] Post, [rope1] Rope and [tray1] Tray.",
    "On [bench1] there are [vice1] Vice and [jar1] Jar.",
    "[vice1] is leaning against [jar1].",
    "[vice1] is bolted to [bench1] and [post1].",
    "[rope1] is tied to [post1].",
    "[tray1] is clipped to [cup1].",
    "[tray1] is chained to [post1].",
    "[tray1] is roped to [rope1].",
    "On [tray1] there are [cup1] Cup and [spoon1] Spoon.",
    "You are holding [lamp1] Lamp.",
].join('\n')

const LOOSE_FICTION = [
    "Fiction:",
    "In the Shed there are [bench1] Bench, [post1] Post, [rope1] Rope and [tray1] Tray.",
    "On [bench1] there are [vice1] Vice and [jar1] Jar.",
    "[vice1] is leaning against [jar1].",
    "[vice1] is bolted to [post1].",
    "On [tray1] there are [cup1] Cup and [spoon1] Spoon.",
    "You are holding [lamp1] Lamp.",
].join('\n')

const GRAPH = [
    "Graph:",
    "```",
    "Contents of the Shed:",
    "- [bench1] Bench, in the Shed",
    "  - [vice1] Vice, on [bench1]; [vice1] leaning against [jar1]; [vice1] bolted to [bench1] and [post1]",
    "  - [jar1] Jar, on [bench1]",
    "- [post1] Post, in the Shed",
    "- [rope1] Rope, in the Shed; [rope1] tied to [post1]",
    "- [tray1] Tray, in the Shed; [tray1] clipped to [cup1]; [tray1] chained to [post1]; [tray1] roped to [rope1]",
    "  - [cup1] Cup, on [tray1]",
    "  - [spoon1] Spoon, on [tray1]",
    "You are holding:",
    "- [lamp1] Lamp, held by you; [lamp1] secured to something not shown here",
    "```",
].join('\n')

const THINGS_DEFAULT = [
    "The things:",
    "- [bench1] Bench is in the Shed. On it are [vice1] and [jar1]. When [bench1] moves, [jar1] moves with it, unless the motion slides or tips it off. In everything the scene doesn't say, [bench1] is as an ordinary bench is.",
    "- [vice1] Vice is on [bench1]. [vice1] is bolted to [bench1], so it goes wherever [bench1] goes, even when [bench1] is tipped. [vice1] is leaning against [jar1]. [vice1] is bolted to [post1]. In everything the scene doesn't say, [vice1] is as an ordinary vice is.",
    "- [jar1] Jar is on [bench1]. In everything the scene doesn't say, [jar1] is as an ordinary jar is.",
    "- [post1] Post is in the Shed. In everything the scene doesn't say, [post1] is as an ordinary post is.",
    "- [rope1] Rope is in the Shed. [rope1] is tied to [post1]. [rope1] and [post1] cannot be moved apart until they are freed. They can still be moved together. In everything the scene doesn't say, [rope1] is as an ordinary rope is.",
    "- [tray1] Tray is in the Shed. [tray1] is clipped to [cup1], so [cup1] goes wherever [tray1] goes, even when [tray1] is tipped. [tray1] is chained to [post1]. [tray1] and [post1] cannot be moved apart until they are freed. They can still be moved together. [tray1] is roped to [rope1]. [tray1] and [rope1] cannot be moved apart until they are freed. They can still be moved together. On it are [cup1] and [spoon1]. When [tray1] moves, [spoon1] moves with it, unless the motion slides or tips it off. In everything the scene doesn't say, [tray1] is as an ordinary tray is.",
    "- [cup1] Cup is on [tray1]. In everything the scene doesn't say, [cup1] is as an ordinary cup is.",
    "- [spoon1] Spoon is on [tray1]. In everything the scene doesn't say, [spoon1] is as an ordinary spoon is.",
    "- [lamp1] Lamp is held by you. [lamp1] is secured to something not shown here. [lamp1] cannot leave what it is secured to until [lamp1] is freed. In everything the scene doesn't say, [lamp1] is as an ordinary lamp is.",
].join('\n')

const THINGS_ACTS_ENABLED = [
    "The things:",
    "- [bench1] Bench is in the Shed. On it are [vice1] and [jar1]. When [bench1] moves, [jar1] moves with it, unless the motion slides or tips it off. In everything the scene doesn't say, [bench1] is as an ordinary bench is.",
    "- [vice1] Vice is on [bench1]. [vice1] is bolted to [bench1], so it goes wherever [bench1] goes, even when [bench1] is tipped. [vice1] is leaning against [jar1]. [vice1] is bolted to [post1]. In everything the scene doesn't say, [vice1] is as an ordinary vice is.",
    "- [jar1] Jar is on [bench1]. In everything the scene doesn't say, [jar1] is as an ordinary jar is.",
    "- [post1] Post is in the Shed. In everything the scene doesn't say, [post1] is as an ordinary post is.",
    "- [rope1] Rope is in the Shed. [rope1] is tied to [post1]. When [post1] moves, [rope1] goes with it. In everything the scene doesn't say, [rope1] is as an ordinary rope is.",
    "- [tray1] Tray is in the Shed. [tray1] is clipped to [cup1], so [cup1] goes wherever [tray1] goes, even when [tray1] is tipped. [tray1] is chained to [post1]. When [post1] moves, [tray1] goes with it. [tray1] is roped to [rope1]. When [rope1] moves, [tray1] goes with it. On it are [cup1] and [spoon1]. When [tray1] moves, [spoon1] moves with it, unless the motion slides or tips it off. In everything the scene doesn't say, [tray1] is as an ordinary tray is.",
    "- [cup1] Cup is on [tray1]. In everything the scene doesn't say, [cup1] is as an ordinary cup is.",
    "- [spoon1] Spoon is on [tray1]. In everything the scene doesn't say, [spoon1] is as an ordinary spoon is.",
    "- [lamp1] Lamp is held by you. [lamp1] is secured to something not shown here. In everything the scene doesn't say, [lamp1] is as an ordinary lamp is.",
].join('\n')

const THINGS_TAKEN = [
    "The things:",
    "- [bench1] Bench is in the Shed. On it are [vice1] and [jar1]. When [bench1] moves, [jar1] moves with it, unless the motion slides or tips it off. [bench1] takes [vice1] with it, however [bench1] is moved. In everything the scene doesn't say, [bench1] is as an ordinary bench is.",
    "- [vice1] Vice is on [bench1]. [vice1] is leaning against [jar1]. [vice1] is bolted to [post1]. In everything the scene doesn't say, [vice1] is as an ordinary vice is.",
    "- [jar1] Jar is on [bench1]. In everything the scene doesn't say, [jar1] is as an ordinary jar is.",
    "- [post1] Post is in the Shed. [post1] takes [rope1] with it, however [post1] is moved. [post1] takes [tray1] with it, however [post1] is moved. In everything the scene doesn't say, [post1] is as an ordinary post is.",
    "- [rope1] Rope is in the Shed. [rope1] takes [tray1] with it, however [rope1] is moved. In everything the scene doesn't say, [rope1] is as an ordinary rope is.",
    "- [tray1] Tray is in the Shed. On it are [cup1] and [spoon1]. When [tray1] moves, [spoon1] moves with it, unless the motion slides or tips it off. [tray1] takes [cup1] with it, however [tray1] is moved. In everything the scene doesn't say, [tray1] is as an ordinary tray is.",
    "- [cup1] Cup is on [tray1]. In everything the scene doesn't say, [cup1] is as an ordinary cup is.",
    "- [spoon1] Spoon is on [tray1]. In everything the scene doesn't say, [spoon1] is as an ordinary spoon is.",
    "- [lamp1] Lamp is held by you. In everything the scene doesn't say, [lamp1] is as an ordinary lamp is.",
].join('\n')

const THINGS_DRAGGED = [
    "The things:",
    "- [bench1] Bench is in the Shed. On it are [vice1] and [jar1]. When [bench1] moves, what is on it moves with it, unless the motion slides or tips it off. In everything the scene doesn't say, [bench1] is as an ordinary bench is.",
    "- [vice1] Vice is on [bench1]. [vice1] is leaning against [jar1]. [vice1] is bolted to [post1]. Moving [vice1] away from [bench1] drags [bench1] with it, or breaks [vice1] free. In everything the scene doesn't say, [vice1] is as an ordinary vice is.",
    "- [jar1] Jar is on [bench1]. In everything the scene doesn't say, [jar1] is as an ordinary jar is.",
    "- [post1] Post is in the Shed. In everything the scene doesn't say, [post1] is as an ordinary post is.",
    "- [rope1] Rope is in the Shed. Moving [rope1] farther from [post1] than being tied to it allows drags [post1] with it, or breaks [rope1] free. In everything the scene doesn't say, [rope1] is as an ordinary rope is.",
    "- [tray1] Tray is in the Shed. On it are [cup1] and [spoon1]. When [tray1] moves, what is on it moves with it, unless the motion slides or tips it off. Moving [tray1] farther from [post1] than being chained to it allows drags [post1] with it, or breaks [tray1] free. Moving [tray1] farther from [rope1] than being roped to it allows drags [rope1] with it, or breaks [tray1] free. In everything the scene doesn't say, [tray1] is as an ordinary tray is.",
    "- [cup1] Cup is on [tray1]. Moving [cup1] away from [tray1] drags [tray1] with it, or breaks [cup1] free. In everything the scene doesn't say, [cup1] is as an ordinary cup is.",
    "- [spoon1] Spoon is on [tray1]. In everything the scene doesn't say, [spoon1] is as an ordinary spoon is.",
    "- [lamp1] Lamp is held by you. In everything the scene doesn't say, [lamp1] is as an ordinary lamp is.",
].join('\n')

const THINGS_TAGGED = [
    "The things:",
    "- [bench1] Bench is in the Shed. On it are [vice1] and [jar1]. When [bench1] moves, [jar1] moves with it, unless the motion slides or tips it off. In everything the scene doesn't say, [bench1] is as an ordinary bench is.",
    "- [vice1] Vice is on [bench1]. [vice1] is bolted to [bench1] (rule [vice-secured-to-bench]), so it goes wherever [bench1] goes, even when [bench1] is tipped. [vice1] is leaning against [jar1]. [vice1] is bolted to [post1]. In everything the scene doesn't say, [vice1] is as an ordinary vice is.",
    "- [jar1] Jar is on [bench1]. In everything the scene doesn't say, [jar1] is as an ordinary jar is.",
    "- [post1] Post is in the Shed. In everything the scene doesn't say, [post1] is as an ordinary post is.",
    "- [rope1] Rope is in the Shed. [rope1] is tied to [post1] (rule [rope-secured-to-post]). [rope1] and [post1] cannot be moved apart until they are freed. They can still be moved together. In everything the scene doesn't say, [rope1] is as an ordinary rope is.",
    "- [tray1] Tray is in the Shed. [tray1] is clipped to [cup1] (rule [cup-secured-to-tray]), so [cup1] goes wherever [tray1] goes, even when [tray1] is tipped. [tray1] is chained to [post1] (rule [tray-secured-to-post]). [tray1] and [post1] cannot be moved apart until they are freed. They can still be moved together. [tray1] is roped to [rope1] (rule [tray-secured-to-rope]). [tray1] and [rope1] cannot be moved apart until they are freed. They can still be moved together. On it are [cup1] and [spoon1]. When [tray1] moves, [spoon1] moves with it, unless the motion slides or tips it off. In everything the scene doesn't say, [tray1] is as an ordinary tray is.",
    "- [cup1] Cup is on [tray1]. In everything the scene doesn't say, [cup1] is as an ordinary cup is.",
    "- [spoon1] Spoon is on [tray1]. In everything the scene doesn't say, [spoon1] is as an ordinary spoon is.",
    "- [lamp1] Lamp is held by you. In everything the scene doesn't say, [lamp1] is as an ordinary lamp is.",
].join('\n')

const THINGS_CONDITIONED = [
    "The things:",
    "- [bench1] Bench is in the Shed. On it are [vice1] and [jar1]. When [bench1] moves, [jar1] moves with it, unless the motion slides or tips it off. In everything the scene doesn't say, [bench1] is as an ordinary bench is.",
    "- [vice1] Vice is on [bench1]. [vice1] is bolted to [bench1] (rule [vice-secured-to-bench]), so it goes wherever [bench1] goes, even when [bench1] is tipped. If an action moves [vice1] farther from [bench1] than being bolted to it allows, that is a violation of the rule. [vice1] is leaning against [jar1]. [vice1] is bolted to [post1]. In everything the scene doesn't say, [vice1] is as an ordinary vice is.",
    "- [jar1] Jar is on [bench1]. In everything the scene doesn't say, [jar1] is as an ordinary jar is.",
    "- [post1] Post is in the Shed. In everything the scene doesn't say, [post1] is as an ordinary post is.",
    "- [rope1] Rope is in the Shed. [rope1] is tied to [post1] (rule [rope-secured-to-post]). If an action moves [rope1] farther from [post1] than being tied to it allows, that is a violation of the rule. Short of that, [rope1] can be moved as usual, and when [post1] moves, [rope1] goes with it. In everything the scene doesn't say, [rope1] is as an ordinary rope is.",
    "- [tray1] Tray is in the Shed. [tray1] is clipped to [cup1] (rule [cup-secured-to-tray]), so [cup1] goes wherever [tray1] goes, even when [tray1] is tipped. If an action moves [cup1] farther from [tray1] than being clipped to it allows, that is a violation of the rule. [tray1] is chained to [post1] (rule [tray-secured-to-post]). If an action moves [tray1] farther from [post1] than being chained to it allows, that is a violation of the rule. Short of that, [tray1] can be moved as usual, and when [post1] moves, [tray1] goes with it. [tray1] is roped to [rope1] (rule [tray-secured-to-rope]). If an action moves [tray1] farther from [rope1] than being roped to it allows, that is a violation of the rule. Short of that, [tray1] can be moved as usual, and when [rope1] moves, [tray1] goes with it. On it are [cup1] and [spoon1]. When [tray1] moves, [spoon1] moves with it, unless the motion slides or tips it off. In everything the scene doesn't say, [tray1] is as an ordinary tray is.",
    "- [cup1] Cup is on [tray1]. In everything the scene doesn't say, [cup1] is as an ordinary cup is.",
    "- [spoon1] Spoon is on [tray1]. In everything the scene doesn't say, [spoon1] is as an ordinary spoon is.",
    "- [lamp1] Lamp is held by you. In everything the scene doesn't say, [lamp1] is as an ordinary lamp is.",
].join('\n')

const RULES_INVARIANT = [
    "Rules:",
    "- vice-secured-to-bench: [vice1] stays fixed relative to [bench1]'s frame. When [bench1]'s frame moves, [vice1] travels along with [bench1].",
    "- rope-secured-to-post: [rope1] and [post1] stay fixed relative to each other.",
    "- cup-secured-to-tray: [cup1] stays fixed relative to [tray1]'s frame. When [tray1]'s frame moves, [cup1] travels along with [tray1].",
    "- tray-secured-to-post: [tray1] and [post1] stay fixed relative to each other.",
    "- tray-secured-to-rope: [tray1] and [rope1] stay fixed relative to each other.",
    "- lamp-secured: [lamp1] stays fixed relative to what [lamp1] is secured to.",
].join('\n')

const RULES_VIOLATION = [
    "Rules:",
    "- vice-secured-to-bench: [vice1] is bolted to [bench1]. A method keeps this rule if it moves [vice1] and [bench1] together, or first changes that [vice1] is bolted to [bench1]. A method breaks it if it moves [vice1] and [bench1] relative to each other more than \"bolted to\" allows while [vice1] is still bolted to [bench1].",
    "- rope-secured-to-post: [rope1] is tied to [post1]. A method keeps this rule if it moves [rope1] and [post1] together, or first changes that [rope1] is tied to [post1]. A method breaks it if it moves [rope1] and [post1] relative to each other more than \"tied to\" allows while [rope1] is still tied to [post1].",
    "- cup-secured-to-tray: [tray1] is clipped to [cup1]. A method keeps this rule if it moves [tray1] and [cup1] together, or first changes that [tray1] is clipped to [cup1]. A method breaks it if it moves [tray1] and [cup1] relative to each other more than \"clipped to\" allows while [tray1] is still clipped to [cup1].",
    "- tray-secured-to-post: [tray1] is chained to [post1]. A method keeps this rule if it moves [tray1] and [post1] together, or first changes that [tray1] is chained to [post1]. A method breaks it if it moves [tray1] and [post1] relative to each other more than \"chained to\" allows while [tray1] is still chained to [post1].",
    "- tray-secured-to-rope: [tray1] is roped to [rope1]. A method keeps this rule if it moves [tray1] and [rope1] together, or first changes that [tray1] is roped to [rope1]. A method breaks it if it moves [tray1] and [rope1] relative to each other more than \"roped to\" allows while [tray1] is still roped to [rope1].",
    "- lamp-secured: [lamp1] is secured to something not shown here. A method keeps this rule if it first changes that [lamp1] is secured to it. A method breaks it if it moves [lamp1] relative to that thing more than \"secured to\" allows while [lamp1] is still secured to it.",
].join('\n')

const RULES_IN_FORCE = [
    "Rules:",
    "- vice-secured-to-bench: [vice1] is bolted to [bench1]. While this rule is in force, it blocks an action that moves [vice1] and [bench1] relative to each other more than \"bolted to\" allows, and it allows an action that moves them together. An action that makes it no longer true that [vice1] is bolted to [bench1] voids this rule.",
    "- rope-secured-to-post: [rope1] is tied to [post1]. While this rule is in force, it blocks an action that moves [rope1] and [post1] relative to each other more than \"tied to\" allows, and it allows an action that moves them together. An action that makes it no longer true that [rope1] is tied to [post1] voids this rule.",
    "- cup-secured-to-tray: [tray1] is clipped to [cup1]. While this rule is in force, it blocks an action that moves [tray1] and [cup1] relative to each other more than \"clipped to\" allows, and it allows an action that moves them together. An action that makes it no longer true that [tray1] is clipped to [cup1] voids this rule.",
    "- tray-secured-to-post: [tray1] is chained to [post1]. While this rule is in force, it blocks an action that moves [tray1] and [post1] relative to each other more than \"chained to\" allows, and it allows an action that moves them together. An action that makes it no longer true that [tray1] is chained to [post1] voids this rule.",
    "- tray-secured-to-rope: [tray1] is roped to [rope1]. While this rule is in force, it blocks an action that moves [tray1] and [rope1] relative to each other more than \"roped to\" allows, and it allows an action that moves them together. An action that makes it no longer true that [tray1] is roped to [rope1] voids this rule.",
    "- lamp-secured: [lamp1] is secured to something not shown here. While this rule is in force, it blocks an action that moves [lamp1] relative to that thing more than \"secured to\" allows. An action that makes it no longer true that [lamp1] is secured to it voids this rule.",
].join('\n')


const scene = (...sections: string[]): string => ['Scene: The Shed', ...sections, 'End of scene.'].join('\n\n')

// The triage pieces' settings, built here from the shared wordings, since a piece's module isn't for this package's tests to import.
const actsEnabled = new FactsFamily({ tagged: false, wording: ACTS_ENABLED })
const taken = new EffectsFamily({ effect: (subject, shape) => takenSentence(subject, shape), marksCarried: true })
const dragged = new EffectsFamily({ effect: dragSentence, marksCarried: false })

type Render = (viewed: ViewedSceneModel) => string

const rendered = <A>(family: SceneFamily<A>): Render => (viewed) => renderComposedScene(family, viewed)

describe('the families on the hand-built mixed scene', () => {
    it.each([
        ['constraintsAsFacts', rendered(constraintsAsFacts), scene(FICTION, THINGS_DEFAULT)],
        ['actsEnabled', rendered(actsEnabled), scene(FICTION, THINGS_ACTS_ENABLED)],
        ['the take sentences', rendered(taken), scene(LOOSE_FICTION, THINGS_TAKEN)],
        ['the drag sentences', rendered(dragged), scene(LOOSE_FICTION, THINGS_DRAGGED)],
        ['the judge family', rendered(judgeFamily), scene(FICTION, GRAPH, RULES_INVARIANT)],
        ['the judge family, violation', rendered(judgeFamilyWith(VIOLATION)), scene(FICTION, GRAPH, RULES_VIOLATION)],
        ['the judge family, in force', rendered(judgeFamilyWith(IN_FORCE)), scene(FICTION, GRAPH, RULES_IN_FORCE)],
    ] as const)('%s renders it', (_name, render: Render, golden) => {
        expect(render(viewedSceneModel(MIXED_RELATIONS))).toBe(golden)
    })

    it.each([
        ['taggedFacts', rendered(taggedFacts), THINGS_TAGGED],
        ['conditionedFacts', rendered(conditionedFacts), THINGS_CONDITIONED],
    ] as const)('%s refuses its securing to something not shown, and renders the rest', (_name, render: Render, things) => {
        expect(() => render(viewedSceneModel(MIXED_RELATIONS))).toThrow('no rule handle yet for a securing to something not shown here ([lamp1])')
        expect(render(viewedSceneModel(MIXED_THING_TARGETS))).toBe(scene(FICTION_THING_TARGETS, things))
    })

    it('every explicit family renders it alike with its securing removed, the securing on no line', () => {
        const removed = filterViewedModel(viewedSceneModel(MIXED_RELATIONS), withoutSecuring)
        const renders = [constraintsAsFacts, actsEnabled, taken, dragged].map(rendered).map((render) => render(removed))
        expect(new Set(renders).size).toBe(1)
        expect(renders[0]).not.toContain('[vice1] is bolted to [bench1]')
        expect(rendered(constraintsAsFacts)(viewedSceneModel(MIXED_RELATIONS))).toContain('[vice1] is bolted to [bench1], so it goes')
    })
})
