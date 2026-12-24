import { fillTemplate, NO_TEMPLATES, slotsIn, templateProblems, withTemplates, type TemplateSlots } from './templates'

const SLOTS: TemplateSlots<'hosted' | 'bare'> = { hosted: ['list', 'host'], bare: [] }

describe('fillTemplate', () => {
    it('fills named slots with the values the code hands in', () => {
        expect(fillTemplate('{list} on {host}.', { list: '[cup1]', host: '[saucer1]' })).toBe('[cup1] on [saucer1].')
    })

    it('chooses {one|many} by the count', () => {
        const template = '{list} {stays|stay} until {it is|each is} given a new place; {host} takes {it|them} along.'
        expect(fillTemplate(template, { list: '[cup1]', host: '[saucer1]' }, 1)).toBe('[cup1] stays until it is given a new place; [saucer1] takes it along.')
        expect(fillTemplate(template, { list: '[cup1] and [spoon1]', host: '[saucer1]' }, 2)).toBe('[cup1] and [spoon1] stay until each is given a new place; [saucer1] takes them along.')
    })

    it('allows an empty side of an alternation', () => {
        expect(fillTemplate('{list} stay{s|}.', { list: '[a]' }, 1)).toBe('[a] stays.')
        expect(fillTemplate('{list} stay{s|}.', { list: '[a] and [b]' }, 2)).toBe('[a] and [b] stay.')
    })

    it('throws on a slot with no value: only code can reach one', () => {
        expect(() => fillTemplate('{list} on {host}.', { list: '[cup1]' })).toThrow('no value for {host}')
    })
})

describe('templateProblems', () => {
    it('passes templates that use their keys\' slots, and a draft giving only some keys', () => {
        expect(templateProblems(SLOTS, { hosted: '{list} {is|are} on {host}.' })).toEqual([])
        expect(templateProblems(SLOTS, {})).toEqual([])
    })

    it('refuses a slot the key lacks, a key the family lacks, a template that isn\'t a string, and a stray brace', () => {
        expect(templateProblems(SLOTS, { hosted: '{list} on {hots}.' })).toEqual(['hosted: no slot {hots} (has list, host)'])
        expect(templateProblems(SLOTS, { held: '{list}' })).toEqual(['no template key held (has hosted, bare)'])
        expect(templateProblems(SLOTS, { bare: 3 })).toEqual(['bare: not a string'])
        expect(templateProblems(SLOTS, { bare: 'The rules: {' })).toEqual(['bare: a brace that is neither {slot} nor {one|many}'])
        expect(templateProblems(SLOTS, ['x'])).toEqual(['the templates are not an object of key to template'])
    })

    it('finds nothing to template in a family with no keys', () => {
        expect(templateProblems(NO_TEMPLATES, { any: 'x' })).toEqual(['no template key any (has none)'])
    })

    it('lists a template\'s slots once each, in order', () => {
        expect(slotsIn('{host} {list} {host} {a|b}')).toEqual(['host', 'list'])
    })
})

describe('withTemplates', () => {
    const DEFAULTS = { hosted: '{list} on {host}.', bare: 'Rules:' }

    it('lays a draft\'s templates over the defaults, and keeps the defaults with none', () => {
        expect(withTemplates(SLOTS, DEFAULTS)).toBe(DEFAULTS)
        expect(withTemplates(SLOTS, DEFAULTS, { bare: 'The record:' })).toEqual({ hosted: '{list} on {host}.', bare: 'The record:' })
    })

    it('refuses templates that don\'t check', () => {
        expect(() => withTemplates(SLOTS, DEFAULTS, { hosted: '{thing}' })).toThrow('Templates refused: hosted: no slot {thing} (has list, host)')
    })
})
