//
// The composed renders against the renders they replace, on every scene fixture, with its securing and without (the composition
// plan's slice 1): byte for byte, or the same refusal. Deleted with `renderSceneExplicit` and the judge render's wording enum, once
// every caller is on a family.
//
import { buildSceneFixture, sceneFixtures } from '../../../positions/ludicCache/sceneFixtures'
import type { SceneEntry, SceneModel } from '../../../positions/ludicCache/sceneModel'
import { renderSceneExplicit } from '../renderSceneExplicit'
import { renderSceneJudge } from '../renderSceneJudge'
import { withoutSecuring } from '../sceneRules'
import { viewedSceneModel } from '../viewedSceneModel'
import { constraintsAsFacts } from './constraintsAsFacts'
import { judgeFamily } from './judge'
import { renderComposedScene, type SceneFamily } from './sceneRenderer'

const outcome = (render: () => string): { text: string } | { error: string } => {
    try {
        return { text: render() }
    }
    catch (error) {
        return { error: (error as Error).message }
    }
}

const cases = sceneFixtures.flatMap((fixture) => (['shown', 'removed'] as const).map((securing) => [fixture.name, securing, fixture] as const))

const modelOf = async (fixture: typeof sceneFixtures[number], securing: 'shown' | 'removed'): Promise<SceneModel> => {
    const scene = (await buildSceneFixture(fixture)).scene({ exits: fixture.exits }).scene
    return securing === 'removed' ? withoutSecuring(scene) : scene
}

const compare = <A>(family: SceneFamily<A>, reference: (model: SceneModel) => string) => async (model: SceneModel): Promise<void> => {
    expect(outcome(() => renderComposedScene(family, viewedSceneModel(model)))).toEqual(outcome(() => reference(model)))
}

const line = (handle: string, hostingKind: SceneEntry['hostingKind'], children: SceneEntry[] = []): SceneEntry => ({
    kind: 'line', handle, hostingKind, first: true, elsewhere: [], children, joins: [],
})

/**
 * A shape no fixture has: a thing with a securing among its other relations, one sharing the securing's label, and a pair secured with
 * neither hosting the other. It holds the order of a line's clauses (the securings first on the explicit line; the model's order, and
 * a shared label joined, in the Fiction and the Graph).
 */
const MIXED_RELATIONS: SceneModel = {
    room: { name: 'Shed' },
    contents: [line('bench1', 'In', [line('vice1', 'On'), line('jar1', 'On')]), line('post1', 'In'), line('rope1', 'In')],
    concepts: [],
    held: [line('lamp1', 'Held')],
    exits: [],
    things: {
        bench1: { kind: 'Object', name: 'Bench', relations: [] },
        vice1: {
            kind: 'Object',
            name: 'Vice',
            relations: [
                { kind: 'Custom', label: 'leaning against', target: { kind: 'thing', handle: 'jar1' }, secured: false },
                { kind: 'Custom', label: 'bolted to', target: { kind: 'thing', handle: 'bench1' }, secured: true },
                { kind: 'Custom', label: 'bolted to', target: { kind: 'thing', handle: 'post1' }, secured: false },
            ],
        },
        jar1: { kind: 'Object', name: 'Jar', relations: [] },
        post1: { kind: 'Feature', name: 'Post', relations: [] },
        rope1: { kind: 'Object', name: 'Rope', relations: [{ kind: 'Custom', label: 'tied to', target: { kind: 'thing', handle: 'post1' }, secured: true }] },
        lamp1: { kind: 'Object', name: 'Lamp', relations: [{ kind: 'SecuredTo', target: { kind: 'notShown' } }] },
    },
}

describe('the composed scene renders', () => {
    beforeEach(() => {
        jest.spyOn(console, 'log').mockImplementation(() => {})
        jest.spyOn(console, 'info').mockImplementation(() => {})
    })
    afterEach(() => jest.restoreAllMocks())

    it.each(cases)('constraintsAsFacts renders %s with the securing %s as the explicit render does', async (_name, securing, fixture) => {
        await compare(constraintsAsFacts, (model) => renderSceneExplicit(model))(await modelOf(fixture, securing))
    })

    it.each(cases)('the judge family renders %s with the securing %s as the judge render does', async (_name, securing, fixture) => {
        await compare(judgeFamily, (model) => renderSceneJudge(model))(await modelOf(fixture, securing))
    })

    it.each(['shown', 'removed'] as const)('both render a thing with a securing among other relations, the securing %s, as their references do', async (securing) => {
        const model = securing === 'removed' ? withoutSecuring(MIXED_RELATIONS) : MIXED_RELATIONS
        expect(renderSceneExplicit(model).includes('[vice1] is bolted to [bench1], so it goes')).toBe(securing === 'shown')
        await compare(constraintsAsFacts, (scene) => renderSceneExplicit(scene))(model)
        await compare(judgeFamily, (scene) => renderSceneJudge(scene))(model)
    })

    it('compares rendered scenes, not only refusals: fixtures the explicit render renders, with a securing among them', async () => {
        const models = await Promise.all(sceneFixtures.map((fixture) => modelOf(fixture, 'shown')))
        const rendered = models.filter((model) => 'text' in outcome(() => renderSceneExplicit(model)))
        const secured = rendered.filter((model) => renderSceneExplicit(model) !== renderSceneExplicit(withoutSecuring(model)))
        expect([rendered.length, secured.length].every((count) => count > 1)).toBe(true)
    })
})
