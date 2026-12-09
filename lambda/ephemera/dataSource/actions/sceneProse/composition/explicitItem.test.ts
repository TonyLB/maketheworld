import type { SceneEntry, SceneModel } from '../../../positions/ludicCache/sceneModel'
import { ExplicitItem, explicitThings } from './explicitItem'

const line = (handle: string, hostingKind: SceneEntry['hostingKind'], children: SceneEntry[] = []): SceneEntry => ({
    kind: 'line', handle, hostingKind, first: true, elsewhere: [], children, joins: [],
})

const TRAY = line('tray1', 'In', [line('cup1', 'On'), line('jug1', 'On')])

const SCENE: SceneModel = {
    room: { name: 'Kitchen' },
    contents: [TRAY],
    concepts: [],
    held: [],
    exits: [],
    things: {
        tray1: { kind: 'Object', name: 'Tray', gloss: 'a wooden tray', relations: [] },
        cup1: { kind: 'Object', name: 'Cup', relations: [] },
        jug1: { kind: 'Object', name: 'Jug', relations: [] },
    },
}

const tray = (options?: Parameters<typeof ExplicitItem.of>[2]) => ExplicitItem.of(SCENE, { entry: TRAY, place: 'in the Kitchen', held: false }, options)

const sentence = (text: string) => ({ kind: 'sentence' as const, text })

describe('the explicit line', () => {
    it('renders its skeleton: where it is, what is on it, the carry sentence, and the default', () => {
        expect(tray().render()).toEqual([
            '- [tray1] Tray (a wooden tray) is in the Kitchen. On it are [cup1] and [jug1]. When [tray1] moves, what is on it moves with it, unless the motion slides or tips it off. In everything the scene doesn\'t say, [tray1] is as an ordinary wooden tray is.',
        ])
    })

    it('renders a plain thing with nothing on it as where it is and the default', () => {
        expect(ExplicitItem.of(SCENE, { entry: line('cup1', 'On'), place: 'on [tray1]', held: false }).render()).toEqual([
            '- [cup1] Cup is on [tray1]. In everything the scene doesn\'t say, [cup1] is as an ordinary cup is.',
        ])
    })

    it('leaves a child marked carried out of the carry sentence', () => {
        expect(tray().markCarried('cup1').render()[0]).toContain('When [tray1] moves, [jug1] moves with it, unless the motion slides or tips it off.')
    })

    it('writes no carry sentence once every child is marked carried', () => {
        expect(tray().markCarried('cup1').markCarried('jug1').render()[0]).not.toContain('When [tray1] moves')
    })

    it('lands a clause at its bookmark: after where it is, or after the carry sentence', () => {
        const [text] = tray().add('carry', 1, sentence('After the carry.')).add('place', 1, sentence('After the place.')).render()
        expect(text).toMatch(/is in the Kitchen\. After the place\. On it are .* tips it off\. After the carry\. In everything/)
    })

    it('with the carry sentence plain, writes the fact alone, with no exception, for what is on a thing and what is in one', () => {
        expect(tray({ hostingConsequences: 'plain', placement: 'stated' }).render()[0]).toContain('On it are [cup1] and [jug1]. When [tray1] moves, what is on it moves with it. In everything')
        expect(tray({ hostingConsequences: 'plain', placement: 'stated' }).markCarried('cup1').render()[0]).toContain('When [tray1] moves, [jug1] moves with it. In everything')
    })

    it('with the carry sentence omitted, writes none, and a clause after it still lands before the default', () => {
        const [text] = tray({ hostingConsequences: 'omitted', placement: 'stated' }).add('carry', 1, sentence('After the carry.')).render()
        expect(text).toBe('- [tray1] Tray (a wooden tray) is in the Kitchen. On it are [cup1] and [jug1]. After the carry. In everything the scene doesn\'t say, [tray1] is as an ordinary wooden tray is.')
    })

    it('with placement held, writes neither where it is nor what is on it, and a clause at its place still lands there', () => {
        const [text] = tray({ hostingConsequences: 'omitted', placement: 'held' }).add('place', 1, sentence('After the place.')).render()
        expect(text).toBe('- [tray1] Tray (a wooden tray). After the place. In everything the scene doesn\'t say, [tray1] is as an ordinary wooden tray is.')
    })

    it('with placement held, still says a held thing is held by you', () => {
        const held = ExplicitItem.of(SCENE, { entry: line('cup1', 'On'), place: 'held by you', held: true }, { hostingConsequences: 'omitted', placement: 'held' })
        expect(held.render()).toEqual(['- [cup1] Cup is held by you. In everything the scene doesn\'t say, [cup1] is as an ordinary cup is.'])
    })

    it('leaves the line it was changed from as it was', () => {
        const before = tray()
        before.add('place', 1, sentence('Added.')).markCarried('cup1')
        expect(before.render()).toEqual(tray().render())
    })

    describe('the list of things refuses the shapes the explicit render doesn\'t render yet', () => {
        it('Concepts', () => {
            expect(() => explicitThings({ ...SCENE, concepts: ['idea1'] })).toThrow('doesn\'t render Concepts yet')
        })

        it('a spread thing', () => {
            const spread = { ...TRAY, elsewhere: [{ kind: 'held' as const }] }
            expect(() => explicitThings({ ...SCENE, contents: [spread] })).toThrow('doesn\'t render a spread thing yet ([tray1])')
        })
    })
})
