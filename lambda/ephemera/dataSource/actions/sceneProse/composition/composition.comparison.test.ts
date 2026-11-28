//
// The composed renders against the renders they replace, on every scene fixture, with its securing and without (the composition
// plan's slices 1 and 2): every wording of the explicit render and of the judge render, byte for byte, or the same refusal. Deleted with
// `renderSceneExplicit` and the judge render's wording enum, once every caller is on a family.
//
import { buildSceneFixture, sceneFixtures } from '../../../positions/ludicCache/sceneFixtures'
import type { SceneEntry, SceneModel } from '../../../positions/ludicCache/sceneModel'
import { renderSceneExplicit } from '../renderSceneExplicit'
import { renderSceneJudge } from '../renderSceneJudge'
import { withoutSecuring } from '../sceneRules'
import { filterViewedModel, viewedSceneModel, type ViewedSceneModel } from '../viewedSceneModel'
import { consequencesCaused, consequencesSuppressed } from './constraintsAsEffects'
import { actsEnabled, conditionedFacts, constraintsAsFacts, taggedFacts } from './constraintsAsFacts'
import { inForceJudge, judgeFamily, violationJudge } from './judge'
import { renderComposedScene, type SceneFamily } from './sceneRenderer'

const outcome = (render: () => string): { text: string } | { error: string } => {
    try {
        return { text: render() }
    }
    catch (error) {
        return { error: (error as Error).message }
    }
}

type Preset = { name: string; render: (viewed: ViewedSceneModel) => string; reference: (viewed: ViewedSceneModel) => string }

const preset = <A>(name: string, family: SceneFamily<A>, reference: Preset['reference']): Preset => ({
    name, render: (viewed) => renderComposedScene(family, viewed), reference,
})

const PRESETS: Preset[] = [
    preset('constraintsAsFacts', constraintsAsFacts, ({ model }) => renderSceneExplicit(model)),
    preset('taggedFacts', taggedFacts, ({ model, rules }) => renderSceneExplicit(model, { rules: 'handles', ruleHandles: rules })),
    preset('conditionedFacts', conditionedFacts, ({ model, rules }) => renderSceneExplicit(model, { rules: 'conditions', ruleHandles: rules })),
    preset('actsEnabled', actsEnabled, ({ model }) => renderSceneExplicit(model, { rules: 'actsEnabled' })),
    preset('consequencesSuppressed', consequencesSuppressed, ({ model }) => renderSceneExplicit(model, { rules: 'consequencesSuppressed' })),
    preset('consequencesCaused', consequencesCaused, ({ model }) => renderSceneExplicit(model, { rules: 'consequencesCaused' })),
    preset('judgeFamily', judgeFamily, ({ model }) => renderSceneJudge(model)),
    preset('violationJudge', violationJudge, ({ model }) => renderSceneJudge(model, 'violation')),
    preset('inForceJudge', inForceJudge, ({ model }) => renderSceneJudge(model, 'inForce')),
]

/** The viewed model as a caller builds it: the full model's, or filtered to leave its securing out. */
const viewedOf = (full: SceneModel, securing: 'shown' | 'removed'): ViewedSceneModel => (
    securing === 'removed' ? filterViewedModel(viewedSceneModel(full), withoutSecuring) : viewedSceneModel(full)
)

const fullModelOf = async (fixture: typeof sceneFixtures[number]): Promise<SceneModel> => (await buildSceneFixture(fixture)).scene({ exits: fixture.exits }).scene

const cases = PRESETS.flatMap((each) => sceneFixtures.flatMap((fixture) => (
    (['shown', 'removed'] as const).map((securing) => [each.name, fixture.name, securing, each, fixture] as const)
)))

const compare = ({ render, reference }: Preset, viewed: ViewedSceneModel): void => {
    expect(outcome(() => render(viewed))).toEqual(outcome(() => reference(viewed)))
}

const line = (handle: string, hostingKind: SceneEntry['hostingKind'], children: SceneEntry[] = []): SceneEntry => ({
    kind: 'line', handle, hostingKind, first: true, elsewhere: [], children, joins: [],
})

const tie = (label: string, handle: string, secured: boolean) => ({ kind: 'Custom' as const, label, target: { kind: 'thing' as const, handle }, secured })

/**
 * Shapes no fixture has. A thing with a securing among its other relations, one sharing the securing's label; a host secured to its
 * child beside a loose one; a pair secured with neither hosting the other; a securing to something not shown; and a line voicing two
 * securings' effects (the post takes the rope and the tray; moving the tray drags the post and the rope). It holds the order of a
 * line's clauses (the securings first on the explicit line; the model's order, and a shared label joined, in the Fiction and the Graph;
 * a line's effects in the model's order) and every shape's wording.
 */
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

describe('the composed scene renders', () => {
    beforeEach(() => {
        jest.spyOn(console, 'log').mockImplementation(() => {})
        jest.spyOn(console, 'info').mockImplementation(() => {})
    })
    afterEach(() => jest.restoreAllMocks())

    it.each(cases)('%s renders %s with the securing %s as its reference does', async (_preset, _fixture, securing, each, fixture) => {
        compare(each, viewedOf(await fullModelOf(fixture), securing))
    })

    it.each(PRESETS.map((each) => [each.name, each] as const))('%s renders the hand-built mixed scene as its reference does', (_name, each) => {
        [MIXED_RELATIONS, MIXED_THING_TARGETS].forEach((scene) => (['shown', 'removed'] as const).forEach((securing) => compare(each, viewedOf(scene, securing))))
        expect('text' in outcome(() => each.render(viewedOf(MIXED_THING_TARGETS, 'shown')))).toBe(true)
    })

    it('the mixed scene has its securing on the explicit line where shown, and none where removed', () => {
        (['shown', 'removed'] as const).forEach((securing) => {
            expect(renderSceneExplicit(viewedOf(MIXED_RELATIONS, securing).model).includes('[vice1] is bolted to [bench1], so it goes')).toBe(securing === 'shown')
        })
    })

    it.each(PRESETS.map((each) => [each.name, each] as const))('%s is compared on rendered scenes, not only refusals: fixtures it renders, a securing among them', async (_name, each) => {
        const fulls = await Promise.all(sceneFixtures.map(fullModelOf))
        const rendered = fulls.filter((full) => 'text' in outcome(() => each.reference(viewedOf(full, 'shown'))))
        const secured = rendered.filter((full) => each.reference(viewedOf(full, 'shown')) !== each.reference(viewedOf(full, 'removed')))
        expect([rendered.length, secured.length].every((count) => count > 1)).toBe(true)
    })
})
