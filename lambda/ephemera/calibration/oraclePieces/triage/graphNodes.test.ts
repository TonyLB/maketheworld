import { memberNamed } from '../../../dataSource/actions/actionPlan/planBinder'
import { TRIAGE_RECORD_BINDER, TRIAGE_RECORD_BINDERS } from '../../../dataSource/actions/triage/triage'
import { BUILD_GROUNDING_FROM_ENTRIES_CONFIG, buildGroundingFolded, buildGroundingOnMatch } from './graphNodes'

describe('the grounding builders on parse (Fm3h, Gs3B)', () => {
    it('name the record merge\'s member in their built-in configuration, by name and version, which resolves to production\'s', () => {
        expect(buildGroundingFolded.config).toEqual({ binder: { name: 'triageRecord', version: TRIAGE_RECORD_BINDER.version } })
        expect(buildGroundingOnMatch.config).toEqual(buildGroundingFolded.config)
        expect(memberNamed(TRIAGE_RECORD_BINDERS, BUILD_GROUNDING_FROM_ENTRIES_CONFIG.binder)).toBe(TRIAGE_RECORD_BINDER)
    })
})
