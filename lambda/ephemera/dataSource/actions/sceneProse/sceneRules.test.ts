import type { SceneModel, SceneRelation } from '../../positions/ludicCache/sceneModel'
import { judgeRules, rulesLines } from './sceneRules'

const entry = (handle: string, children: SceneModel['contents'] = []) => ({
    kind: 'line', handle, hostingKind: 'On', first: true, elsewhere: [], joins: [], children,
}) as unknown as SceneModel['contents'][number]

const sceneOf = (contents: SceneModel['contents'], relations: Record<string, SceneRelation[]>): SceneModel => ({
    contents,
    held: [],
    things: Object.fromEntries(Object.entries(relations).map(([handle, list]) => [handle, { relations: list }])),
}) as unknown as SceneModel

const glued = (handle: string): SceneRelation => ({ kind: 'Custom', label: 'glued to', target: { kind: 'thing', handle }, secured: true })

describe('rulesLines', () => {
    it('binds only the child, whichever end the securing is held on', () => {
        const contents = [entry('table1', [entry('teapot1')])]
        const rule = 'Prevents moving [teapot1] relative to [table1] more than "glued to" would permit. Does not prevent moving [table1] and its contents as a whole.'
        expect(rulesLines(sceneOf(contents, { teapot1: [glued('table1')] }))[1]).toBe(`- [teapot1] is secured to [table1]; its fictional cause is "glued to". ${rule}`)
        expect(rulesLines(sceneOf(contents, { table1: [glued('teapot1')] }))[1]).toBe(`- [table1] is secured to [teapot1]; its fictional cause is "glued to". ${rule}`)
    })

    it('binds either of two things neither of which hosts the other', () => {
        const lines = rulesLines(sceneOf([entry('boat1'), entry('post1')], { boat1: [{ kind: 'SecuredTo', target: { kind: 'thing', handle: 'post1' } }] }))
        expect(lines[1]).toBe('- [boat1] is secured to [post1]. Prevents moving [boat1] or [post1] relative to the other more than "secured to" would permit. Does not prevent moving them together.')
    })

    it('still holds a thing secured to something not shown', () => {
        const lines = rulesLines(sceneOf([entry('boat1')], { boat1: [{ kind: 'SecuredTo', target: { kind: 'notShown' } }] }))
        expect(lines[1]).toBe('- [boat1] is secured to what is not shown here. Prevents moving [boat1] away from it more than "secured to" would permit.')
    })

    it('has no section for a relation that does not secure, or none at all', () => {
        const unsecured: SceneRelation = { kind: 'Custom', label: 'leaning against', target: { kind: 'thing', handle: 'post1' }, secured: false }
        expect(rulesLines(sceneOf([entry('boat1'), entry('post1')], { boat1: [unsecured] }))).toEqual([])
        expect(rulesLines(sceneOf([], {}))).toEqual([])
    })

    it('says what each move does in the action style', () => {
        const contents = [entry('table1', [entry('teapot1')])]
        expect(rulesLines(sceneOf(contents, { teapot1: [glued('table1')] }), 'action')[1]).toContain('until [teapot1] is freed')
    })
})

describe('judgeRules, a rule in parts', () => {
    it('gives the fact, the enforcing rubric and the voiding rubric, whichever end hosts the other', () => {
        const contents = [entry('table1', [entry('teapot1')])]
        const parts = {
            fact: '[teapot1] is glued to [table1].',
            enforcing: 'This rule blocks an action that moves [teapot1] and [table1] relative to each other more than "glued to" allows, and allows an action that moves them together.',
            voiding: 'An action that makes it no longer true that [teapot1] is glued to [table1] voids this rule.',
            consequence: 'When [table1] changes its position or orientation, [teapot1] moves with it.',
        }
        expect(judgeRules(sceneOf(contents, { teapot1: [glued('table1')] }))).toEqual([{
            handle: 'teapot-secured-to-table', ends: ['teapot1', 'table1'], sentence: expect.any(String), parts, subject: 'teapot1', target: { kind: 'thing', handle: 'table1' },
        }])
        expect(judgeRules(sceneOf([entry('boat1'), entry('post1')], { boat1: [{ kind: 'SecuredTo', target: { kind: 'thing', handle: 'post1' } }] }))[0].parts.fact)
            .toBe('[boat1] is secured to [post1].')
    })

    it('words a securing to something not shown', () => {
        expect(judgeRules(sceneOf([entry('boat1')], { boat1: [{ kind: 'SecuredTo', target: { kind: 'notShown' } }] }))[0].parts).toEqual({
            fact: '[boat1] is secured to something not shown here.',
            enforcing: 'This rule blocks an action that moves [boat1] relative to that thing more than "secured to" allows.',
            voiding: 'An action that makes it no longer true that [boat1] is secured to it voids this rule.',
            consequence: 'When what [boat1] is secured to changes its position or orientation, [boat1] moves with it.',
        })
    })

    it('runs the consequence from what the subject is secured to, whatever hosts what', () => {
        const chained = judgeRules(sceneOf([entry('table1'), entry('wall1')], { table1: [{ kind: 'SecuredTo', target: { kind: 'thing', handle: 'wall1' } }] }))
        expect(chained[0].parts.consequence).toBe('When [wall1] changes its position or orientation, [table1] moves with it.')
        const hostSecured = judgeRules(sceneOf([entry('table1', [entry('teapot1')])], { table1: [glued('teapot1')] }))
        expect(hostSecured[0].parts.consequence).toBe('When [teapot1] changes its position or orientation, [table1] moves with it.')
    })
})
