import type { ContentBlock } from '@aws-sdk/client-bedrock-runtime'

import { persistSceneOf, type PersistScene } from '../../../dataSource/actions/tryToPersist/tryToPersistNode'
import { DEFAULT_PERSIST_WORDING } from '../../../dataSource/actions/tryToPersist/persistWording'
import type { ProposedMove } from '../../../dataSource/positions/manipulation/proposedMoves'
import { sceneFixture } from '../../../dataSource/positions/ludicCache/sceneFixtures'
import { listed, type ConverseCall, type ConverseTools, type OutputOf } from '../../../llm/graph'
import { outcomeOf, runTemplate, type RunResult, type SlotOutcome } from '../../../llm/graph/run'
import {
    checkStatusOf, claimList, DEFAULT_PERSIST_CRITERIA_CHECK_WORDING, DEFAULT_PERSIST_NARRATION_WORDING, persistCriteriaCheck,
    persistCriteriaCheckRender, persistNarrationNode, persistNarrationRender, readPersistCriteriaCheckedResult,
} from './persistCriteriaCheck'
import { tryToPersistCriteriaCheckedTemplate } from './template'
import { tryToPersistDraftConfig } from './graphDrafts'
import { tryToPersistStudyNode, type ChangePositionsWording } from './studyNode'
import { mkdtempSync, rmSync, writeFileSync } from 'fs'
import { tmpdir } from 'os'
import { join } from 'path'

const teaTable = async (): Promise<PersistScene> => {
    const { roomId, actorId, graphs, names, exits } = sceneFixture('teaTable')
    return persistSceneOf({ roomId, actorId, graphs, names, ...(exits !== undefined ? { exits } : {}) })
}
const block = (object: unknown) => `Thinking it over.\n\n\`\`\`json\n${JSON.stringify(object)}\n\`\`\``
type Attempt = OutputOf<typeof tryToPersistStudyNode>
const attemptOf = (fields: Partial<Attempt>): Attempt => ({ reply: '', stop: 'endTurn', rounds: 1, result: { moves: [], log: [] }, ...fields }) as Attempt
const cupOntoTable = { moved: 'OBJECT#Cup', from: 'OBJECT#Saucer', to: 'OBJECT#Table', hostingKind: 'On' } as ProposedMove

describe('the claims as a list (PC-1)', () => {
    it('lists the claims, each identified by its number', () => {
        expect(claimList.run({ criteria: { claims: ['[cup1] is on [table1].', '[cup1] is broken.'], handles: ['cup1', 'table1'] } }, undefined))
            .toEqual({ value: [{ of: { claim: 1 }, value: '[cup1] is on [table1].' }, { of: { claim: 2 }, value: '[cup1] is broken.' }] })
        expect(claimList.run({ criteria: { claims: [], handles: [] } }, undefined)).toEqual({ value: [] })
    })
})

describe('one claim\'s check (PC-2)', () => {
    it('shows who you are, the scene after, the refusals, then the one claim and the instruction, and not the command', async () => {
        const scene = await teaTable()
        const attempt = attemptOf({ result: { moves: [cupOntoTable], log: ['Moved: [cup1] from [saucer1] onto [table1].', 'Not recorded: [saucer1] is named by no criterion.'] } })
        const text = await persistCriteriaCheckRender({ claim: '[cup1] is on [table1].', scene, attempt, actorName: 'Robin', command: 'Put the cup on the table.' } as never, persistCriteriaCheck.body.config)
        expect(text.startsWith('In the scene, "you" is Robin, the player\'s character, [robin1].\n\nThe scene after the changes:\n\nScene: The Parlour')).toBe(true)
        expect(text).toContain('On [table1] there are')
        expect(text).toContain(`Changes the record refused:\nNot recorded: [saucer1] is named by no criterion.\n\nThe claim: [cup1] is on [table1].\n\n${DEFAULT_PERSIST_CRITERIA_CHECK_WORDING.instruction}`)
        expect(text).not.toContain('Moved:')
        expect(text).not.toContain('Put the cup on the table')
        expect(text.endsWith(DEFAULT_PERSIST_CRITERIA_CHECK_WORDING.instruction)).toBe(true)
    })

    it('reads one status of the four, or why not', () => {
        expect(checkStatusOf(block({ status: 'noPosition' }))).toBe('noPosition')
        expect(checkStatusOf(block({ status: 'not met' }))).toEqual({ problem: 'status: not one of met, noPosition, refused, missed' })
        expect(checkStatusOf('No block.')).toEqual({ problem: 'no JSON block' })
    })
})

describe('the narration (PC-3)', () => {
    it('shows the command, who you are, the scene before and after and the refusals, then the instruction', async () => {
        const scene = await teaTable()
        const text = await persistNarrationRender({ command: 'Put the cup on the table.', scene, attempt: attemptOf({ result: { moves: [cupOntoTable], log: [] } }), actorName: 'Robin' }, persistNarrationNode.config)
        expect(text.startsWith('The player\'s command: Put the cup on the table.\n\nIn the scene, "you" is Robin, the player\'s character, [robin1].\n\nThe scene before:\n\nScene: The Parlour')).toBe(true)
        expect(text).toContain('\n\nThe scene after the changes:\n\nScene: The Parlour')
        expect(text.endsWith(`Changes the record refused: none.\n\n${DEFAULT_PERSIST_NARRATION_WORDING.instruction}`)).toBe(true)
    })
})

describe('the outcome (PC-4)', () => {
    const claims = listed(['[cup1] is on [table1].', '[cup1] is broken.'], (_claim, index) => ({ claim: index + 1 }))
    const checks = (...statuses: unknown[]) => statuses.map((status, index) => ({ of: { claim: index + 1 }, value: { reply: typeof status === 'string' ? block({ status }) : String(status) } }))
    const narrate = { reply: block({ narration: 'Robin puts the cup on the table.' }) }
    const read = (given: ReturnType<typeof checks>, stop: Attempt['stop'] = 'endTurn', narration = narrate, of = claims) => (
        readPersistCriteriaCheckedResult(attemptOf({ result: { moves: [cupOntoTable] }, stop }), of, given, narration)
    )

    it('gathers the statuses: all met an act with the narration, missed the third outcome, noPosition or refused cannotRecord', () => {
        expect(read(checks('met', 'met'))).toEqual({ value: { kind: 'act', moves: [cupOntoTable], narration: 'Robin puts the cup on the table.' } })
        expect(read(checks('missed', 'noPosition'))).toEqual({ value: { kind: 'missed', claims: ['[cup1] is on [table1].'] } })
        expect(read(checks('met', 'noPosition'))).toEqual({ value: { kind: 'cannotRecord', reason: '[cup1] is broken. (noPosition)' } })
        expect(read(checks('refused', 'noPosition'))).toEqual({ value: { kind: 'cannotRecord', reason: '[cup1] is on [table1]. (refused) [cup1] is broken. (noPosition)' } })
    })

    it('reads an unreadable check, all met with no narration, or a round cap, as unfinished', () => {
        expect(read(checks('met', 'No block.'))).toEqual({ value: { kind: 'unfinished', stop: 'endTurn' } })
        expect(read(checks('met', 'not met'))).toEqual({ value: { kind: 'unfinished', stop: 'endTurn' } })
        expect(read(checks('met', 'met'), 'endTurn', { reply: 'No narration.' })).toEqual({ value: { kind: 'unfinished', stop: 'endTurn' } })
        expect(read(checks('met', 'met'), 'roundCap')).toEqual({ value: { kind: 'unfinished', stop: 'roundCap' } })
    })

    it('reads no claims as all met, an act with the narration; refuses checks that don\'t line up with the claims', () => {
        expect(read([], 'endTurn', narrate, [])).toEqual({ value: { kind: 'act', moves: [cupOntoTable], narration: 'Robin puts the cup on the table.' } })
        expect(read(checks('met'))).toEqual({ problems: ['the two lists do not line up: 2 elements against 1'] })
    })
})

describe('the fanned template (PC-5)', () => {
    const words: ChangePositionsWording = { description: 'Records.', changes: 'The changes.', thing: 'The thing.', newPlace: 'Where.', placement: 'How.' }
    const loopConfig = { ...tryToPersistStudyNode.config, wording: DEFAULT_PERSIST_WORDING, studyTools: 'changePositions', studyWording: { changePositions: words }, studyScene: 'executor', studyActor: 'handle', studyEnd: 'evaluate' }

    it('plans the claims, one check per claim and the narration after the loop, all read by the outcome', () => {
        expect(Object.keys(tryToPersistCriteriaCheckedTemplate.nodes)).toEqual(['scene', 'criteria', 'readCriteria', 'attempt', 'claims', 'check', 'narrate', 'read', 'placed'])
        expect(tryToPersistCriteriaCheckedTemplate.nodes.check.inputs).toEqual({ claim: { node: 'claims' }, scene: { node: 'scene' }, attempt: { node: 'attempt' }, actorName: { root: 'actorName' } })
    })

    it('runs one check per claim against the loop\'s one scene, and reads the outcome from them and the narration', async () => {
        const calls: ConverseCall[] = []
        const converse = async (call: ConverseCall) => {
            calls.push(call)
            if (call.prompt.includes('List each as a short claim')) {
                return { reply: block({ criteria: ['[cup1] is on [table1].', '[cup1] is broken.'] }) }
            }
            if (call.prompt.includes('The claim: [cup1] is on [table1].')) {
                return { reply: block({ status: 'met' }) }
            }
            if (call.prompt.includes('The claim: [cup1] is broken.')) {
                return { reply: block({ status: 'noPosition' }) }
            }
            return { reply: block({ narration: 'Robin breaks the cup.' }) }
        }
        let round = 0
        const converseTools: ConverseTools = async () => {
            round += 1
            return round === 1
                ? { content: [{ toolUse: { toolUseId: 't1', name: 'changePositions', input: { changes: [{ thing: 'cup1', newPlace: 'table1', placement: 'on' }] } } } as ContentBlock], stopReason: 'tool_use' }
                : { content: [{ text: 'The cup is on the table; nothing can show it broken.' }], stopReason: 'end_turn' }
        }
        const result = await runTemplate(tryToPersistCriteriaCheckedTemplate, { terminals: ['placed'], combinations: ['C-1'] }, {
            combinations: { 'C-1': { fixture: 'teaTable', actorName: 'Robin', command: 'Break the cup on the table.' } },
            configurations: { attempt: { base: loopConfig } },
            calibration: true, converse, converseTools, now: () => 'now',
        })
        const outcome = (node: string) => outcomeOf(result as Extract<RunResult, { outcomes: unknown }>, 'C-1', node) as SlotOutcome
        expect(calls.filter(({ prompt }) => prompt.includes('The claim: '))).toHaveLength(2)
        expect(calls.filter(({ prompt }) => prompt.includes('Narrate what happened'))).toHaveLength(1)
        expect(outcome('read')).toMatchObject({ status: 'done', output: { kind: 'cannotRecord', reason: '[cup1] is broken. (noPosition)' } })
        expect(outcome('placed')).toMatchObject({ status: 'done', output: { kind: 'cannotRecord' } })
    })

    it('reads the checks\' and the narration\'s drafts as their wording', () => {
        const dir = mkdtempSync(join(tmpdir(), 'checkDrafts-'))
        try {
            writeFileSync(join(dir, 'k1.check.json'), JSON.stringify({ instruction: 'Check it.' }))
            expect(tryToPersistDraftConfig('check', 'k1', undefined, dir)).toEqual({ config: { ...persistCriteriaCheck.body.config, wording: { instruction: 'Check it.' } } })
            writeFileSync(join(dir, 'n1.narrate.json'), JSON.stringify(DEFAULT_PERSIST_NARRATION_WORDING))
            expect(tryToPersistDraftConfig('narrate', 'n1', undefined, dir)).toEqual({ config: persistNarrationNode.config })
        } finally {
            rmSync(dir, { recursive: true, force: true })
        }
    })
})
