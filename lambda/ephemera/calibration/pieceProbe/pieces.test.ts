import { unregisteredTriagePieces } from '../oraclePieces/triage/unregisteredPieces'
import { pieces } from './pieces'

describe('pieces', () => {
    it('lists the oracle\'s pieces: the rule and non-rule cells and scene reading, answered, the step considerations, read, and the trial, a family of two read stages and two answered ones; and the imagination\'s play-by-play and consequences, read', () => {
        expect(Object.keys(pieces).sort()).toEqual(['consequences', 'nonRuleCell', 'playByPlay', 'ruleCell', 'sceneReading', 'stepConsiderations', 'trial'])
        expect(pieces.ruleCell.kind ?? 'answered').toBe('answered')
        expect(pieces.nonRuleCell.kind ?? 'answered').toBe('answered')
        expect(pieces.sceneReading.kind ?? 'answered').toBe('answered')
        expect(pieces.playByPlay.kind).toBe('read')
        expect(pieces.consequences.kind).toBe('read')
        expect(pieces.stepConsiderations.kind).toBe('read')
        const { trial } = pieces
        expect(trial.kind).toBe('family')
        expect(trial.kind === 'family' && Object.entries(trial.stages).map(([stage, { kind }]) => [stage, kind ?? 'answered'])).toEqual([['against', 'read'], ['rebuttal', 'read'], ['verdict', 'answered'], ['ruling', 'answered']])
    })

    it('holds none of triage\'s, which left on 2026-12-14 for the graph harness: the six its nodes still use are checked from their own list', () => {
        expect(Object.keys(pieces).filter((name) => name.startsWith('triage'))).toEqual([])
        expect(Object.keys(unregisteredTriagePieces).sort()).toEqual(['triageBranch', 'triageGrounding', 'triageGroundingOnParse', 'triageParse', 'triageReach', 'triageSuitability'])
    })
})
