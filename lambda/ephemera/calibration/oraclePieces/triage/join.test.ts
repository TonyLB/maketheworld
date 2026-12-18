import { fixtureScene } from '../../imaginationPieces/imaginationScene'
import { planSteps } from '../../../dataSource/actions/actionPlan/actionPlan'
import { planFromCommand } from '../../../dataSource/actions/triage/triage'
import { renderTriage, triageContract } from './singleCallReply'
import type { Involves } from '../../../dataSource/actions/triage/guard'
import type { BranchKind } from '../../../dataSource/actions/triage/branch'
import { triageCorpus } from './corpus'
import { joinTriage } from '../../../dataSource/actions/triage/join'

/** A grounding of the command, as a reply's plan and match read (`singleCallReply.ts`): what the join reads of the grounding arm. */
const groundingOf = async (fixture: string, command: string, reply: object): Promise<Involves> => {
    const plan = planFromCommand(command)
    const inputs = { fixture, plan, target: planSteps(plan)[0].path }
    const rendered = await renderTriage({ inputs })
    const parsed = triageContract.parse(`\`\`\`json\n${JSON.stringify({ ...reply, kind: 'Yes' })}\n\`\`\``, { input: inputs, rendered })
    if ('problems' in parsed) {
        throw new Error(parsed.problems.join('; '))
    }
    const { plan: merged, involved } = parsed.value
    return { plan: merged, ...(involved === undefined ? {} : { involved }) }
}

const cloth = { handle: 'cloth1', gloss: 'a cloth suitable for cleaning' }

describe('the join of the three', () => {
    beforeEach(() => {
        jest.spyOn(console, 'log').mockImplementation(() => {})
        jest.spyOn(console, 'info').mockImplementation(() => {})
    })
    afterEach(() => jest.restoreAllMocks())

    const teaTable = () => fixtureScene('teaTable')
    const cup = () => groundingOf('teaTable', 'pick up the cup', { says: 'pick up [cup1]' })
    const teapot = () => groundingOf('teaTable', 'pick up the teapot', { says: 'pick up [teapot1]' })
    const wipe = () => groundingOf('teaTable', 'wipe the table with a cloth', { improvise: [cloth], says: 'wipe [table1] with [cloth1]' })
    const tea = () => groundingOf('teaTable', 'pour tea into the cup', { says: 'pour [tea1 | tea2] into [cup1]' })

    describe('each rule alone', () => {
        it('is "Yes" where none applies', async () => {
            expect(joinTriage({ branch: 'Yes', grounding: await cup(), reach: 'nothing' }, await teaTable())).toEqual({ kind: 'Yes', rules: [], missing: [] })
        })

        it.each([
            ['a named securing defers', 'Yes', teapot, 'nothing', 'Defer', ['securing']],
            ['the branch\'s "No" is "No"', 'No', cup, 'nothing', 'No', ['branch']],
            ['the branch\'s "Defer" defers', 'Defer', cup, 'nothing', 'Defer', ['branch']],
            ['a named improvised thing defers', 'Yes', wipe, 'nothing', 'Defer', ['improvised']],
            ['an ambiguous reference defers', 'Yes', tea, 'nothing', 'Defer', ['ambiguous']],
            ['reach\'s "may" is "Consequences"', 'Yes', cup, 'may', 'Consequences', ['reach']],
        ] as const)('%s', async (_, branch, grounding, reach, kind, rules) => {
            expect(joinTriage({ branch, grounding: await grounding(), reach }, await teaTable())).toEqual({ kind, rules, missing: [] })
        })
    })

    describe('in precedence, every rule that applies recorded in the table\'s order', () => {
        it('a named securing over the branch\'s "No" (the triage plan\'s TI-2)', async () => {
            expect(joinTriage({ branch: 'No', grounding: await teapot(), reach: 'may' }, await teaTable())).toEqual({ kind: 'Defer', rules: ['securing', 'branch', 'reach'], missing: [] })
        })

        it('the branch\'s "No" over an improvised thing', async () => {
            expect(joinTriage({ branch: 'No', grounding: await wipe(), reach: 'nothing' }, await teaTable())).toEqual({ kind: 'No', rules: ['branch', 'improvised'], missing: [] })
        })

        it('a "Defer", the branch\'s or the grounding\'s, over reach\'s "may"', async () => {
            expect(joinTriage({ branch: 'Defer', grounding: await cup(), reach: 'may' }, await teaTable())).toEqual({ kind: 'Defer', rules: ['branch', 'reach'], missing: [] })
            expect(joinTriage({ branch: 'Yes', grounding: await wipe(), reach: 'may' }, await teaTable())).toEqual({ kind: 'Defer', rules: ['improvised', 'reach'], missing: [] })
        })
    })

    describe('a missing or refused arm', () => {
        it('doesn\'t matter where an earlier rule settles the verdict', async () => {
            expect(joinTriage({ branch: 'No', grounding: await cup() }, await teaTable())).toEqual({ kind: 'No', rules: ['branch'], missing: ['reach'] })
            expect(joinTriage({ grounding: await teapot(), reach: 'nothing' }, await teaTable())).toEqual({ kind: 'Defer', rules: ['securing'], missing: ['branch'] })
        })

        it('leaves no verdict where its rule would come next, the rules that apply on the arms present recorded', async () => {
            expect(joinTriage({ branch: 'Yes', grounding: await cup() }, await teaTable())).toEqual({ rules: [], missing: ['reach'] })
            expect(joinTriage({ grounding: await cup(), reach: 'may' }, await teaTable())).toEqual({ rules: ['reach'], missing: ['branch'] })
            expect(joinTriage({ branch: 'No', reach: 'nothing' }, await teaTable())).toEqual({ rules: ['branch'], missing: ['grounding'] })
        })
    })

    describe('the corpus, through the join', () => {
        /** Each settled row with each branch readout it accepts alone and each grounding it accepts: the row's own arms. */
        const cases = Object.entries(triageCorpus).flatMap(([id, row]) => (row.expect.readBranch === undefined || row.expect.join === undefined ? [] : (
            [row.expect.readBranch].flat().flatMap((branch: BranchKind) => row.expect.buildGrounding.map((grounding) => [id, branch, grounding.says, row, grounding] as const))
        )))

        it.each(cases)('%s, branch %s, "%s", gives its route', async (_id, branch, _says, row, { says, improvise }) => {
            const grounding = await groundingOf(row.fixture, row.command, { says, ...(improvise === undefined ? {} : { improvise }) })
            const { kind, missing } = joinTriage({ branch, grounding, ...(row.expect.readReach === undefined ? {} : { reach: row.expect.readReach }) }, await fixtureScene(row.fixture))
            expect({ kind, missing: missing.filter((arm) => arm !== 'reach') }).toEqual({ kind: row.expect.join, missing: [] })
        })
    })
})
