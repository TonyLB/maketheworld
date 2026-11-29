//
// The judge family's Rules section, in each rule wording: a rule's handle, then its sentence. The scenes are small hand-built ones, the
// shape the rules turn on (which end hosts the other, a pair, a securing to something not shown) and little else.
//
import type { SceneEntry, SceneModel, SceneRelation } from '../../../positions/ludicCache/sceneModel'
import { viewedSceneModel } from '../viewedSceneModel'
import { IN_FORCE, INVARIANT, judgeSections, VIOLATION, type RuleWording } from './judge'

const entry = (handle: string, children: SceneEntry[] = [], hostingKind: SceneEntry['hostingKind'] = 'On'): SceneEntry => ({
    kind: 'line', handle, hostingKind, first: true, elsewhere: [], joins: [], children,
})

const handlesOf = (entries: readonly SceneEntry[]): string[] => entries.flatMap(({ handle, children }) => [handle, ...handlesOf(children)])

/** A scene of the given things, each named by its handle, with the given relations. */
const sceneOf = (contents: SceneEntry[], relations: Record<string, SceneRelation[]>): SceneModel => ({
    room: { name: 'Room' },
    contents,
    concepts: [],
    held: [],
    exits: [],
    things: Object.fromEntries(handlesOf(contents).map((handle) => [handle, { kind: 'Object', name: handle, relations: relations[handle] ?? [] }])),
})

/** The Rules section's lines, or none for a scene with no securing. */
const rulesLines = (scene: SceneModel, wording: RuleWording = INVARIANT): string[] => judgeSections(wording, viewedSceneModel(scene)).rules?.split('\n') ?? []

const glued = (handle: string): SceneRelation => ({ kind: 'Custom', label: 'glued to', target: { kind: 'thing', handle }, secured: true })

describe("the Rules section, in the built judge's invariant", () => {
    const contents = [entry('table1', [entry('teapot1')])]

    it('states the hosted rule as an invariant under a handle, whichever end the securing is held on', () => {
        const rule = "- teapot-secured-to-table: [teapot1] stays fixed relative to [table1]'s frame. When [table1]'s frame moves, [teapot1] travels along with [table1]."
        expect(rulesLines(sceneOf(contents, { teapot1: [glued('table1')] }))).toEqual(['Rules:', rule])
        expect(rulesLines(sceneOf(contents, { table1: [glued('teapot1')] }))).toEqual(['Rules:', rule])
    })

    it('words the rule the same for a child hosted In', () => {
        const inside = [entry('box1', [entry('coin1', [], 'In')])]
        expect(rulesLines(sceneOf(inside, { coin1: [glued('box1')] }))[1]).toContain("- coin-secured-to-box: [coin1] stays fixed relative to [box1]'s frame.")
    })

    it('binds a pair neither of which hosts the other, and a thing secured to what is not shown', () => {
        expect(rulesLines(sceneOf([entry('boat1'), entry('post1')], { boat1: [{ kind: 'SecuredTo', target: { kind: 'thing', handle: 'post1' } }] }))[1])
            .toBe('- boat-secured-to-post: [boat1] and [post1] stay fixed relative to each other.')
        expect(rulesLines(sceneOf([entry('boat1')], { boat1: [{ kind: 'SecuredTo', target: { kind: 'notShown' } }] }))[1])
            .toBe('- boat-secured: [boat1] stays fixed relative to what [boat1] is secured to.')
    })

    it('keeps rule handles distinct when two things share a stem', () => {
        const pots = [entry('table1', [entry('teapot1'), entry('teapot2')])]
        expect(rulesLines(sceneOf(pots, { teapot1: [glued('table1')], teapot2: [glued('table1')] })).slice(1).map((line) => line.split(':')[0]))
            .toEqual(['- teapot1-secured-to-table1', '- teapot2-secured-to-table1'])
    })

    it('has no section without a securing, and says no "until" anywhere', () => {
        expect(rulesLines(sceneOf([], {}))).toEqual([])
        expect(rulesLines(sceneOf(contents, { teapot1: [glued('table1')] })).join('\n')).not.toContain('until')
    })
})

describe('the Rules section, in the oracle drafts\' wordings', () => {
    it('states each rule as a test of a method, under the v45 handle, whichever end hosts the other', () => {
        const contents = [entry('table1', [entry('teapot1')])]
        expect(rulesLines(sceneOf(contents, { teapot1: [glued('table1')] }), VIOLATION)).toEqual([
            'Rules:',
            '- teapot-secured-to-table: [teapot1] is glued to [table1]. A method keeps this rule if it moves [teapot1] and [table1] together, or first changes that [teapot1] is glued to [table1]. A method breaks it if it moves [teapot1] and [table1] relative to each other more than "glued to" allows while [teapot1] is still glued to [table1].',
        ])
        expect(rulesLines(sceneOf([entry('boat1'), entry('post1')], { boat1: [{ kind: 'SecuredTo', target: { kind: 'thing', handle: 'post1' } }] }), VIOLATION)[1])
            .toBe('- boat-secured-to-post: [boat1] is secured to [post1]. A method keeps this rule if it moves [boat1] and [post1] together, or first changes that [boat1] is secured to [post1]. A method breaks it if it moves [boat1] and [post1] relative to each other more than "secured to" allows while [boat1] is still secured to [post1].')
    })

    it('words a securing to something not shown', () => {
        expect(rulesLines(sceneOf([entry('boat1')], { boat1: [{ kind: 'SecuredTo', target: { kind: 'notShown' } }] }), VIOLATION)[1])
            .toBe('- boat-secured: [boat1] is secured to something not shown here. A method keeps this rule if it first changes that [boat1] is secured to it. A method breaks it if it moves [boat1] relative to that thing more than "secured to" allows while [boat1] is still secured to it.')
    })

    it('words each rule as what it blocks while in force, and what voids it (inForce)', () => {
        const contents = [entry('table1', [entry('teapot1')])]
        expect(rulesLines(sceneOf(contents, { teapot1: [glued('table1')] }), IN_FORCE)).toEqual([
            'Rules:',
            '- teapot-secured-to-table: [teapot1] is glued to [table1]. While this rule is in force, it blocks an action that moves [teapot1] and [table1] relative to each other more than "glued to" allows, and it allows an action that moves them together. An action that makes it no longer true that [teapot1] is glued to [table1] voids this rule.',
        ])
        expect(rulesLines(sceneOf([entry('boat1')], { boat1: [{ kind: 'SecuredTo', target: { kind: 'notShown' } }] }), IN_FORCE)[1])
            .toBe('- boat-secured: [boat1] is secured to something not shown here. While this rule is in force, it blocks an action that moves [boat1] relative to that thing more than "secured to" allows. An action that makes it no longer true that [boat1] is secured to it voids this rule.')
    })
})
