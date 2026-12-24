//
// Pins persist's render of every corpus plan, as production shows it and as the plan-checklist and paired-moves sets label it. Written
// before persist's view of the plan moved out of the generator's render options (the lastingSplit plan, LS-9), so the snapshot is what
// those options rendered: it must not change, or run 33's prompt entries (the plan checklist, the criteriaState plan's base) and
// production's prompts would no longer reproduce.
//
import { persistPlanText } from '../../../dataSource/actions/tryToPersist/tryToPersistNode'
import { tryToPersistPlans } from './corpusPlans'

describe('persist\'s render of the corpus plans', () => {
    it.each(Object.entries(tryToPersistPlans))('%s renders as before', (_id, plan) => {
        expect({
            production: persistPlanText(plan),
            planChecklist: persistPlanText(plan, 'everyStep'),
            pairedMoves: persistPlanText(plan, 'leaves'),
        }).toMatchSnapshot()
    })
})
