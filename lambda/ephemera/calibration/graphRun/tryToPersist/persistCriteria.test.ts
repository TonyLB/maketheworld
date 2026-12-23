import { persistSceneOf, type PersistScene } from '../../../dataSource/actions/tryToPersist/tryToPersistNode'
import { sceneFixture } from '../../../dataSource/positions/ludicCache/sceneFixtures'
import { DEFAULT_PERSIST_CRITERIA_WORDING, isNamed, persistCriteriaNode, persistCriteriaRender, readPersistCriteriaReply } from './persistCriteria'
import { TRY_TO_PERSIST_DRAFTS, tryToPersistDraftConfig } from './graphDrafts'
import { mkdtempSync, rmSync, writeFileSync } from 'fs'
import { tmpdir } from 'os'
import { join } from 'path'
import { tryToPersistPlans } from './corpusPlans'

const teaTable = async (): Promise<PersistScene> => {
    const { roomId, actorId, graphs, names, exits } = sceneFixture('teaTable')
    return persistSceneOf({ roomId, actorId, graphs, names, ...(exits !== undefined ? { exits } : {}) })
}
const block = (object: unknown) => `Thinking it over.\n\n\`\`\`json\n${JSON.stringify(object)}\n\`\`\``

describe('persistCriteria (CR-1)', () => {
    it('shows the scene before with the actor\'s handle, who you are, the plan and the instruction', async () => {
        const scene = await teaTable()
        const text = persistCriteriaRender({ scene, actorName: 'Robin', plan: tryToPersistPlans['TP-6'] }, persistCriteriaNode.config)
        expect(text.startsWith('The scene before the action:\n\nScene: The Parlour')).toBe(true)
        expect(text).toContain('You, [robin1] Robin, are holding nothing.')
        expect(text).toContain('In the scene, "you" is Robin, the player\'s character, [robin1].\n\nThe plan:\nStep: pick up [cup1]\n  - intent: Pick up the cup.\n\n')
        expect(text).not.toContain('The player\'s command')
        expect(text.endsWith(DEFAULT_PERSIST_CRITERIA_WORDING.instruction)).toBe(true)
    })

    it('reads the claims and the handles they name, the actor\'s included, an empty list as nothing changing, an unknown handle as a thing in words, and refuses a misread', async () => {
        const scene = await teaTable()
        expect(readPersistCriteriaReply(block({ criteria: ['[cup1] is held by [robin1].', 'A spoon is on [saucer1].'] }), scene, 'Robin'))
            .toEqual({ value: { criteria: [{ claim: '[cup1] is held by [robin1].' }, { claim: 'A spoon is on [saucer1].' }], handles: ['cup1', 'robin1', 'saucer1'] } })
        expect(readPersistCriteriaReply(block({ criteria: ['[spoon1] is on [saucer1].'] }), scene, 'Robin')).toEqual({ value: { criteria: [{ claim: '[spoon1] is on [saucer1].' }], handles: ['saucer1'] } })
        expect(readPersistCriteriaReply(block({ criteria: [] }), scene, 'Robin')).toEqual({ value: { criteria: [], handles: [] } })
        expect(readPersistCriteriaReply(block({ criteria: ['[cup1] is held.', ''] }), scene, 'Robin')).toEqual({ problems: ['criteria: not a list of claims, or of claims each with a name'] })
        expect(readPersistCriteriaReply(block({ criteria: 'x' }), scene, 'Robin')).toEqual({ problems: ['criteria: not a list of claims'] })
        expect(readPersistCriteriaReply('No block.', scene, 'Robin')).toEqual({ problems: ['criteria: no JSON block'] })
    })

    it('reads named claims with their names, trimmed (CS-3), and an unnamed list as not named', async () => {
        const scene = await teaTable()
        const read = readPersistCriteriaReply(block({ criteria: [{ claim: ' [cup1] is on [table1]. ', name: ' cup-on-table ' }, { claim: '[cup1] is full.', name: 'cup-full' }] }), scene, 'Robin')
        expect(read).toEqual({ value: { criteria: [{ claim: '[cup1] is on [table1].', name: 'cup-on-table' }, { claim: '[cup1] is full.', name: 'cup-full' }], handles: ['cup1', 'table1'] } })
        expect('value' in read && isNamed(read.value)).toBe(true)
        expect(isNamed({ criteria: [{ claim: '[cup1] is on [table1].' }], handles: [] })).toBe(false)
        expect(isNamed({ criteria: [], handles: [] })).toBe(true)
    })

    it('refuses a mix of claims and named claims, a named claim missing or empty in either field, and two claims with one name', async () => {
        const scene = await teaTable()
        const refused = (criteria: unknown) => readPersistCriteriaReply(block({ criteria }), scene, 'Robin')
        const notNamed = { problems: ['criteria: not a list of claims, or of claims each with a name'] }
        expect(refused(['[cup1] is held.', { claim: '[cup1] is full.', name: 'cup-full' }])).toEqual(notNamed)
        expect(refused([{ claim: '[cup1] is full.' }])).toEqual(notNamed)
        expect(refused([{ name: 'cup-full' }])).toEqual(notNamed)
        expect(refused([{ claim: '[cup1] is full.', name: ' ' }])).toEqual(notNamed)
        expect(refused([{ claim: '', name: 'cup-full' }])).toEqual(notNamed)
        expect(refused([{ claim: '[cup1] is full.', name: 'cup-done' }, { claim: '[cup1] is held.', name: ' cup-done' }])).toEqual({ problems: ['criteria: two claims are named cup-done'] })
    })
})

describe('persistCriteria\'s drafts (CR-6)', () => {
    it('reads persistCriteria\'s drafts as its wording', () => {
        const dir = mkdtempSync(join(tmpdir(), 'criteriaDrafts-'))
        try {
            writeFileSync(join(dir, 'c1.criteria.json'), JSON.stringify({ instruction: 'List the claims.' }))
            expect(tryToPersistDraftConfig('criteria', 'c1', undefined, dir)).toEqual({ config: { ...persistCriteriaNode.config, wording: { instruction: 'List the claims.' } } })
            writeFileSync(join(dir, 'builtIn.criteria.json'), JSON.stringify(DEFAULT_PERSIST_CRITERIA_WORDING))
            expect(tryToPersistDraftConfig('criteria', 'builtIn', undefined, dir)).toEqual({ config: persistCriteriaNode.config })
        } finally {
            rmSync(dir, { recursive: true, force: true })
        }
    })

    it('reads draft 28, the named criteria, as a wording of its own, and draft 27 as the built-in one', () => {
        const drafts = join(__dirname, '../../..', TRY_TO_PERSIST_DRAFTS)
        const named = tryToPersistDraftConfig('criteria', '28', undefined, drafts)
        expect(named).toMatchObject({ config: { wording: { instruction: expect.stringContaining('"name": "lantern-on-hook"') } } })
        expect(tryToPersistDraftConfig('criteria', '27', undefined, drafts)).toEqual({ config: persistCriteriaNode.config })
    })
})
