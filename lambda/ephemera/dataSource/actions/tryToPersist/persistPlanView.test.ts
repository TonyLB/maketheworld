import { type ActionPlan, type MergeOptions, Plan } from '../actionPlan/actionPlan'
import { PersistPlan } from './persistPlan'
import { persistOpenPlanText, persistPlanView } from './persistPlanView'

const grounded = (says: string, intent: string): ActionPlan =>
    Plan.of([{ step: { says, suppliedBy: 'player' }, standing: 'unchecked', items: [{ kind: 'intent', says: intent, standing: 'unchecked' }] }])

const merged = (plan: ActionPlan, block: unknown, handles: readonly string[], options: MergeOptions): ActionPlan => {
    const result = plan.merge(block, handles, options)
    if ('problems' in result) {
        throw new Error(result.problems.join('; '))
    }
    return result.plan
}

const POUR = grounded('pour [coffee1] from [mug1] into [cup1]', 'Pour the coffee from the mug into the cup.')
/** A play-by-play pour (as the try-to-persist study's `TP-19.pbp`): a step a later one undoes, and steps that leave nothing lasting. */
const PLAY_BY_PLAY = merged(POUR, {
    changes: [{
        add: 'steps', to: POUR.steps[0].path, steps: [
            { says: 'pick up [mug1]', intent: '[mug1] is held' },
            { says: 'tilt [mug1] over [cup1]', intent: 'the coffee pours out', consequences: [{ says: '[coffee1] is in [cup1]' }] },
            { says: 'turn [mug1] upright', intent: '[mug1] is upright' },
            { says: 'set [mug1] back on [sideboard1]', intent: '[mug1] rests on [sideboard1]' },
        ],
    }],
}, ['sideboard1', 'mug1', 'coffee1', 'cup1'], { author: 'playByPlay', adds: ['steps'] })
const [pickUp, tilt, upright, setBack] = PLAY_BY_PLAY.steps[0].items.filter((item) => item.kind === 'step').map(({ path }) => path)
const [coffee] = PLAY_BY_PLAY.allSteps().flatMap(({ items }) => items).filter((item) => item.kind === 'consequence').map(({ path }) => path)
const CLASSIFIED = PersistPlan.classified(PLAY_BY_PLAY, { [pickUp]: 'durable', [tilt]: 'transient', [upright]: 'transient', [setBack]: 'durable', [coffee]: 'durable' })

const names = (plan: ActionPlan, ids: 'everyStep' | 'leaves') => persistPlanView(plan, ids).entries.map(({ name, kind, says, ownStep }) => `${name} ${kind}${ownStep ? ' (own)' : ''}: ${says}`)

describe('persist\'s view of the plan', () => {
    it('reads no entries and renders bare under `none`, production\'s', () => {
        const view = persistPlanView(PLAY_BY_PLAY)
        expect(view.entries).toEqual([])
        expect(view.text.split('\n').slice(0, 3)).toEqual(['Step: pour [coffee1] from [mug1] into [cup1]', '  - intent: Pour the coffee from the mug into the cup.', '  - step: pick up [mug1]'])
    })

    it('makes every step and consequence an entry under `everyStep`, numbered under its step', () => {
        expect(names(PLAY_BY_PLAY, 'everyStep')).toEqual([
            's1 step (own): pour [coffee1] from [mug1] into [cup1]',
            's1.1 step: pick up [mug1]',
            's1.2 step: tilt [mug1] over [cup1]',
            's1.2.c1 consequence: [coffee1] is in [cup1]',
            's1.3 step: turn [mug1] upright',
            's1.4 step: set [mug1] back on [sideboard1]',
        ])
        expect(persistPlanView(grounded('put [cup1] on [table1]', 'Put the cup on the table.'), 'everyStep').text).toBe('Step s1: put [cup1] on [table1]\n  - intent: Put the cup on the table.')
        // A classification is the leaves scheme's to read.
        expect(persistPlanView(CLASSIFIED, 'everyStep').text).toBe(persistPlanView(PLAY_BY_PLAY, 'everyStep').text)
    })

    it('makes the leaves entries under `leaves`, a step with sub-steps their heading at any depth', () => {
        expect(names(PLAY_BY_PLAY, 'leaves')).toEqual([
            's1 step: pick up [mug1]', 's2 step: tilt [mug1] over [cup1]', 'c1 consequence: [coffee1] is in [cup1]', 's3 step: turn [mug1] upright', 's4 step: set [mug1] back on [sideboard1]',
        ])
        expect(persistPlanView(PLAY_BY_PLAY, 'leaves').text.split('\n').slice(0, 3)).toEqual(['To pour [coffee1] from [mug1] into [cup1]:', '  - intent: Pour the coffee from the mug into the cup.', '  - step s1: pick up [mug1]'])
        const deeper = merged(PLAY_BY_PLAY, { changes: [{ add: 'steps', to: tilt, steps: [{ says: 'raise [mug1]' }, { says: 'lean [mug1] over [cup1]' }] }] }, ['mug1', 'cup1'], { author: 'playByPlay', adds: ['steps'] })
        expect(persistPlanView(deeper, 'leaves').text).toContain('  - to tilt [mug1] over [cup1]:\n')
        expect(names(deeper, 'leaves').slice(0, 3)).toEqual(['s1 step: pick up [mug1]', 's2 step: raise [mug1]', 's3 step: lean [mug1] over [cup1]'])
    })

    it('shows a transient step under `leaves` as one that happens, no entry, its intent and consequences kept in place', () => {
        const view = persistPlanView(CLASSIFIED, 'leaves')
        expect(view.entries.map(({ name, says }) => `${name}: ${says}`)).toEqual(['s1: pick up [mug1]', 'c1: [coffee1] is in [cup1]', 's2: set [mug1] back on [sideboard1]'])
        expect(view.text).toBe([
            'To pour [coffee1] from [mug1] into [cup1]:',
            '  - intent: Pour the coffee from the mug into the cup.',
            '  - step s1: pick up [mug1]',
            '    - intent: [mug1] is held',
            '  - in passing, tilt [mug1] over [cup1]',
            '    - intent: the coffee pours out',
            '    - consequence c1: [coffee1] is in [cup1]',
            '  - in passing, turn [mug1] upright',
            '    - intent: [mug1] is upright',
            '  - step s2: set [mug1] back on [sideboard1]',
            '    - intent: [mug1] rests on [sideboard1]',
        ].join('\n'))
        const wave = grounded('wave my hand jauntily', 'Wave my hand jauntily.')
        expect(persistPlanView(PersistPlan.classified(wave, { [wave.steps[0].path]: 'transient' }), 'leaves').text).toBe('In passing, wave my hand jauntily\n  - intent: Wave my hand jauntily.')
    })

    it('shows a transient consequence under `leaves` as one that happens, no entry, a durable one beside it an entry', () => {
        const steaming = merged(PLAY_BY_PLAY, { changes: [{ add: 'consequence', to: tilt, says: 'steam rises from [coffee1]' }] }, ['coffee1'], { author: 'playByPlay', adds: ['consequence'] })
        const [, steam] = steaming.allSteps().flatMap(({ items }) => items).filter((item) => item.kind === 'consequence').map(({ path }) => path)
        const view = persistPlanView(PersistPlan.classified(steaming, {
            [pickUp]: 'durable', [tilt]: 'transient', [upright]: 'transient', [setBack]: 'durable', [coffee]: 'durable', [steam]: 'transient',
        }), 'leaves')
        expect(view.entries.map(({ name, says }) => `${name}: ${says}`)).toEqual(['s1: pick up [mug1]', 'c1: [coffee1] is in [cup1]', 's2: set [mug1] back on [sideboard1]'])
        expect(view.text.split('\n').slice(4, 8)).toEqual([
            '  - in passing, tilt [mug1] over [cup1]',
            '    - intent: the coffee pours out',
            '    - consequence c1: [coffee1] is in [cup1]',
            '    - in passing, steam rises from [coffee1]',
        ])
    })

    it('leaves out what is answered: a line goes once nothing under it is open, a transient one kept as a heading while its consequence is open', () => {
        const view = persistPlanView(CLASSIFIED, 'leaves')
        const pathOf = (name: string): string => view.entries.find((entry) => entry.name === name)?.path ?? ''
        // Before any answer, a transient line with nothing open under it is already left out (`turn upright`).
        expect(persistOpenPlanText(CLASSIFIED, 'leaves', new Set(view.entries.map(({ path }) => path)))).toBe(
            view.text.replace('  - in passing, turn [mug1] upright\n    - intent: [mug1] is upright\n', ''),
        )
        // s1 answered: its line goes, and so does `turn upright`, with nothing under it to answer; the tilt stays for c1.
        expect(persistOpenPlanText(CLASSIFIED, 'leaves', new Set([pathOf('c1'), pathOf('s2')]))).toBe([
            'To pour [coffee1] from [mug1] into [cup1]:',
            '  - intent: Pour the coffee from the mug into the cup.',
            '  - in passing, tilt [mug1] over [cup1]',
            '    - intent: the coffee pours out',
            '    - consequence c1: [coffee1] is in [cup1]',
            '  - step s2: set [mug1] back on [sideboard1]',
            '    - intent: [mug1] rests on [sideboard1]',
        ].join('\n'))
        // c1 answered too: the tilt goes with it, and s2 keeps its id.
        expect(persistOpenPlanText(CLASSIFIED, 'leaves', new Set([pathOf('s2')]))).toBe([
            'To pour [coffee1] from [mug1] into [cup1]:',
            '  - intent: Pour the coffee from the mug into the cup.',
            '  - step s2: set [mug1] back on [sideboard1]',
            '    - intent: [mug1] rests on [sideboard1]',
        ].join('\n'))
        expect(persistOpenPlanText(CLASSIFIED, 'leaves', new Set())).toBe('')
    })
})
