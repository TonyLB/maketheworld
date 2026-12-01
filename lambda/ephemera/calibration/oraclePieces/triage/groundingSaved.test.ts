import { gradeTriageGrounding, renderTriageGrounding, triageGroundingCells } from './grounding'
import { savedReplies } from './savedBatches'

/** The batches whose replies carry no `In full:` line, each read from its block as before the lines were read (GR-3). */
const BLOCK_BATCHES = ['triage-G10-1-results.json', 'triage-G10-2-results.json', 'triage-G11-1-results.json', 'triage-G11-2-results.json', 'triage-G11-rep-results.json']

describe('saved grounding batches, read again (GR-3)', () => {
    beforeEach(() => {
        jest.spyOn(console, 'log').mockImplementation(() => {})
        jest.spyOn(console, 'info').mockImplementation(() => {})
    })
    afterEach(() => jest.restoreAllMocks())

    it.each(BLOCK_BATCHES)('%s grades every reply as its run did', async (file) => {
        const replies = savedReplies(file)
        expect(replies.length).toBeGreaterThan(0)
        const differing = (await Promise.all(replies.map(async ({ cell, repeat, answer, grade }) => {
            const known = triageGroundingCells[cell]
            const now = await gradeTriageGrounding(answer, known, await renderTriageGrounding(known))
            const outcome = (each: typeof grade) => (each === undefined ? 'ungraded' : 'malformed' in each ? 'malformed' : each.answer)
            return outcome(now) === outcome(grade) ? [] : [`${cell} r${repeat}: saved ${outcome(grade)}, now ${outcome(now)}`]
        }))).flat()
        expect(differing).toEqual([])
    })
})
