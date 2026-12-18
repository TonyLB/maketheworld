import type { ActionPlan } from '../../../dataSource/actions/actionPlan/actionPlan'
import { triageCorpus } from './corpus'
import { acceptedGrounding, triageRubrics } from './graphRubrics'

const planSaying = (says: string): ActionPlan => ({ steps: [{ says }] }) as unknown as ActionPlan

describe('triage\'s graph rubrics', () => {
    const accepted = triageCorpus['T-10'].expect.buildGrounding

    it('acceptedGrounding: right where the plan\'s grounding is one the row accepts', () => {
        expect(acceptedGrounding({ accepted }, { plan: planSaying('pour [tea1 | tea2] from [cup1 | teapot1] into [cup1]') })).toEqual({ outcome: 'right' })
    })

    it('acceptedGrounding: wrong, with the grounding given and those accepted, where it is another; and where there is no plan', () => {
        const result = acceptedGrounding({ accepted }, { plan: planSaying('pour [tea1] from [teapot1] into [cup1]') })
        expect(result.outcome).toBe('wrong')
        expect(result.note).toContain('accepted')
        expect(acceptedGrounding({ accepted }, {})).toEqual({ outcome: 'wrong', note: 'no plan to read a grounding from' })
    })

    it('is registered under the name triage\'s expectations give it', () => {
        expect(Object.keys(triageRubrics)).toEqual(['acceptedGrounding'])
    })
})
