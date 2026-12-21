//
// The executor family (executorRender.ts): the Fiction, then the record's rules, on the study's fixtures and on a hand-built scene with
// every securing shape (mixedScene.test.ts's). The defaults were read by hand once (2026-12-20) and pinned; a draft's
// templates change only their own sentences.
//
import type { SceneEntry, SceneModel } from '../../../positions/ludicCache/sceneModel'
import { sceneFixture } from '../../../positions/ludicCache/sceneFixtures'
import { sceneOf } from '../../tryToPersist/sceneAfter'
import { viewedSceneModel } from '../viewedSceneModel'
import { FactsFamily } from './constraintsAsFacts'
import { EXECUTOR_TEMPLATE_SLOTS, EXECUTOR_TEMPLATES, ExecutorFamily, executorRender } from './executorRender'
import { renderComposedScene } from './sceneRenderer'
import { DEFAULT_FACTS } from './securingWording'
import { templateProblems } from './templates'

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

const fixtureScene = async (name: string): Promise<SceneModel> => {
    const { roomId, actorId, graphs, names, exits } = sceneFixture(name)
    return (await sceneOf({ roomId, actorId, graphs, names, ...(exits !== undefined ? { exits } : {}) })).scene
}

const fictionAlone = new FactsFamily({ tagged: false, wording: DEFAULT_FACTS }, undefined, ({ fiction }) => [fiction.render()])

const rulesOf = (rendered: string): string => rendered.slice(rendered.indexOf('The record\'s rules:'), rendered.indexOf('\n\nEnd of scene.'))

describe('the executor family', () => {
    it('answers the templates question with its keys and slots, and its defaults check against them', () => {
        expect(executorRender.templateSlots).toBe(EXECUTOR_TEMPLATE_SLOTS)
        expect(templateProblems(EXECUTOR_TEMPLATE_SLOTS, EXECUTOR_TEMPLATES)).toEqual([])
    })

    it.each(['teaTable', 'sideboard', 'deepChain'])('keeps the Fiction-alone scene\'s Fiction on %s, the rules after it', async (name) => {
        const viewed = viewedSceneModel(await fixtureScene(name))
        const fiction = renderComposedScene(fictionAlone, viewed)
        const rendered = renderComposedScene(executorRender, viewed)
        expect(rendered.startsWith(fiction.slice(0, fiction.indexOf('\n\nEnd of scene.')))).toBe(true)
        expect(rendered.endsWith('\n\nEnd of scene.')).toBe(true)
    })

    it('pins teaTable\'s rules: the glued teapot\'s fastening rule, and no hosting rule', async () => {
        expect(rulesOf(renderComposedScene(executorRender, viewedSceneModel(await fixtureScene('teaTable'))))).toBe([
            'The record\'s rules:',
            '- [teapot1] can\'t be given a new place while it is glued to [table1]; a new place for [table1] takes [teapot1] along.',
        ].join('\n'))
    })

    it.each(['sideboard', 'deepChain'])('has no rules section on %s, which has no securing', async (name) => {
        expect(renderComposedScene(executorRender, viewedSceneModel(await fixtureScene(name)))).not.toContain('The record\'s rules:')
    })

    it('pins every securing shape, in the model\'s order', () => {
        expect(rulesOf(renderComposedScene(executorRender, viewedSceneModel(MIXED_RELATIONS)))).toBe([
            'The record\'s rules:',
            '- [vice1] can\'t be given a new place while it is bolted to [bench1]; a new place for [bench1] takes [vice1] along.',
            '- [rope1] can\'t be given a new place while it is tied to [post1]; a new place for [post1] takes [rope1] along.',
            '- [cup1] can\'t be given a new place while [tray1] is clipped to it; a new place for [tray1] takes [cup1] along.',
            '- [tray1] can\'t be given a new place while it is chained to [post1]; a new place for [post1] takes [tray1] along.',
            '- [tray1] can\'t be given a new place while it is roped to [rope1]; a new place for [rope1] takes [tray1] along.',
            '- [lamp1] can\'t be given a new place while it is secured to something not shown here.',
        ].join('\n'))
    })

    it('changes only the sentences a draft\'s templates word', async () => {
        const viewed = viewedSceneModel(await fixtureScene('teaTable'))
        const drafted = renderComposedScene(new ExecutorFamily({ heading: 'Rules:', hostedChild: '{subject} is {words} {host} and stays there.' }), viewed)
        const expected = renderComposedScene(executorRender, viewed)
            .replace('The record\'s rules:', 'Rules:')
            .replace('[teapot1] can\'t be given a new place while it is glued to [table1]; a new place for [table1] takes [teapot1] along.', '[teapot1] is glued to [table1] and stays there.')
        expect(drafted).toBe(expected)
    })

    it('names the actor\'s handle in the held sentence when given the actor, and leaves the Fiction\'s own without one', async () => {
        const actor = { handle: 'robin1', name: 'Robin' }
        const empty = viewedSceneModel(await fixtureScene('teaTable'))
        const plain = renderComposedScene(executorRender, empty)
        expect(plain).toContain('You are holding nothing.')
        expect(renderComposedScene(new ExecutorFamily(undefined, actor), empty)).toBe(plain.replace('You are holding nothing.', 'You, [robin1] Robin, are holding nothing.'))
        const holding = renderComposedScene(new ExecutorFamily(undefined, actor), viewedSceneModel(await fixtureScene('teaTableHammerHeld')))
        expect(holding).toContain('You, [robin1] Robin, are holding [hammer1] Hammer (a claw hammer with a taped handle).')
        expect(renderComposedScene(new ExecutorFamily({ held: '{actor} ({name}) holds {list}.' }, actor), empty)).toContain('[robin1] (Robin) holds nothing.')
    })

    it('refuses templates that don\'t check against its slot table', () => {
        expect(() => new ExecutorFamily({ pair: '{thing} is tied.' })).toThrow('pair: no slot {thing} (has subject, words, other)')
    })
})
