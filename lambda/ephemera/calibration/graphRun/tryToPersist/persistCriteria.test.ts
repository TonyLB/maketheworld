import { persistSceneOf, type PersistScene } from '../../../dataSource/actions/tryToPersist/tryToPersistNode'
import { sceneFixture } from '../../../dataSource/positions/ludicCache/sceneFixtures'
import { DEFAULT_PERSIST_CRITERIA_WORDING, persistCriteriaNode, persistCriteriaRender, readPersistCriteriaReply } from './persistCriteria'
import { tryToPersistDraftConfig } from './graphDrafts'
import { mkdtempSync, rmSync, writeFileSync } from 'fs'
import { tmpdir } from 'os'
import { join } from 'path'

const teaTable = async (): Promise<PersistScene> => {
    const { roomId, actorId, graphs, names, exits } = sceneFixture('teaTable')
    return persistSceneOf({ roomId, actorId, graphs, names, ...(exits !== undefined ? { exits } : {}) })
}
const block = (object: unknown) => `Thinking it over.\n\n\`\`\`json\n${JSON.stringify(object)}\n\`\`\``

describe('persistCriteria (CR-1)', () => {
    it('shows the scene before with the actor\'s handle, who you are, the command and the instruction', async () => {
        const scene = await teaTable()
        const text = persistCriteriaRender({ scene, actorName: 'Robin', command: 'Pick up the cup.' }, persistCriteriaNode.config)
        expect(text.startsWith('The scene before the action:\n\nScene: The Parlour')).toBe(true)
        expect(text).toContain('You, [robin1] Robin, are holding nothing.')
        expect(text).toContain('In the scene, "you" is Robin, the player\'s character, [robin1].\n\nThe player\'s command: Pick up the cup.')
        expect(text.endsWith(DEFAULT_PERSIST_CRITERIA_WORDING.instruction)).toBe(true)
    })

    it('reads the claims and the handles they name, the actor\'s included, an empty list as nothing changing, an unknown handle as a thing in words, and refuses a misread', async () => {
        const scene = await teaTable()
        expect(readPersistCriteriaReply(block({ criteria: ['[cup1] is held by [robin1].', 'A spoon is on [saucer1].'] }), scene, 'Robin'))
            .toEqual({ value: { claims: ['[cup1] is held by [robin1].', 'A spoon is on [saucer1].'], handles: ['cup1', 'robin1', 'saucer1'] } })
        expect(readPersistCriteriaReply(block({ criteria: ['[spoon1] is on [saucer1].'] }), scene, 'Robin')).toEqual({ value: { claims: ['[spoon1] is on [saucer1].'], handles: ['saucer1'] } })
        expect(readPersistCriteriaReply(block({ criteria: [] }), scene, 'Robin')).toEqual({ value: { claims: [], handles: [] } })
        expect(readPersistCriteriaReply(block({ criteria: ['[cup1] is held.', ''] }), scene, 'Robin')).toEqual({ problems: ['criteria: not a list of claims'] })
        expect(readPersistCriteriaReply('No block.', scene, 'Robin')).toEqual({ problems: ['criteria: no JSON block'] })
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
})
