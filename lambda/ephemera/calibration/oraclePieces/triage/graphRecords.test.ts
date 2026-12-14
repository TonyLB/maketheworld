import type { AuthoredCorpus, AuthoredExpectation } from '../../graphHarness/versions'
import { triageCorpus, type CorpusRow } from './corpus'
import { triageRecords } from './graphRecords'

const { corpus, expectations } = triageRecords()

/**
 * The rows as the records hold them: the single call's `shown` and `after` dropped (it is retired, the user, 2026-12-13; the fields go
 * with `combine-triage` in the harness plan's 8c3), and the branch alone's verdicts given as a list, `shown` where a row names none.
 */
type GradedRow = Omit<CorpusRow, 'branch'> & { branch?: { alone: readonly string[] } }

const graded = (row: CorpusRow): GradedRow => {
    const { branch, ...rest } = row
    return branch === undefined ? rest : { ...rest, branch: { alone: [branch.alone ?? branch.shown].flat() } }
}

/** A row rebuilt from the records alone: the proof that the split loses nothing the graph grades. */
const rebuilt = (records: { corpus: AuthoredCorpus; expectations: readonly AuthoredExpectation[] }, id: string): GradedRow => {
    const { roles } = records.corpus.combinations[id]
    const scene = records.corpus.elements[roles.scene].content as { fixture: string }
    const ofRow = records.expectations.filter(({ combination }) => combination === id)
    const find = (suffix: string) => ofRow.find((expectation) => expectation.id === `${id}:${suffix}`)
    const values = (suffix: string) => (find(suffix)?.rubric.params as { values: readonly string[] } | undefined)?.values
    const byHand = find('byHand') as AuthoredExpectation
    const alone = values('readBranch')
    const suits = ofRow.filter(({ node }) => node === 'readSuits')
    return {
        fixture: scene.fixture,
        command: records.corpus.elements[roles.command].content as string,
        grounded: (find('buildGrounding')?.rubric.params as { accepted: CorpusRow['grounded'] }).accepted,
        ...(alone === undefined ? {} : { branch: { alone } }),
        ...(values('readReach') === undefined ? {} : { reach: values('readReach')?.[0] as CorpusRow['reach'] }),
        ...(values('join') === undefined ? {} : { route: values('join')?.[0] as CorpusRow['route'] }),
        ...(suits.length === 0 ? {} : {
            suits: Object.fromEntries(suits.map(({ matcher, rubric }) => [matcher?.where['of.part'], (rubric.params as { verdicts: unknown }).verdicts])),
        }),
        from: byHand.from as string,
        lookFor: byHand.note as string,
    }
}

describe('triage\'s corpus as graph harness records', () => {
    it('loses nothing the graph grades: every row rebuilds from its records', () => {
        expect(Object.keys(triageCorpus)).toHaveLength(42)
        Object.entries(triageCorpus).forEach(([id, row]) => expect([id, rebuilt({ corpus, expectations }, id)]).toEqual([id, graded(row)]))
    })

    it('splits each row into a scene and a command element and a combination over them', () => {
        expect(corpus.combinations['T-10']).toEqual({ id: 'T-10', roles: { scene: 'teaTable', command: 'T-10' } })
        expect(corpus.elements.teaTable).toEqual({ id: 'teaTable', kind: 'scene', content: { fixture: 'teaTable' } })
        expect(corpus.elements['T-10']).toEqual({ id: 'T-10', kind: 'command', content: 'pour tea into the cup' })
        expect(Object.values(corpus.elements).filter(({ kind }) => kind === 'scene').length).toBe(new Set(Object.values(triageCorpus).map(({ fixture }) => fixture)).size)
    })

    it('gives T-10 the expectations of the model\'s table', () => {
        const t10 = expectations.filter(({ combination }) => combination === 'T-10').map(({ id, node, matcher, rubric, note }) => ({ id, node, matcher, rubric, note }))
        expect(t10).toEqual([
            { id: 'T-10:buildGrounding', node: 'buildGrounding', rubric: { name: 'acceptedGrounding', params: { accepted: [{ says: 'pour [tea1 | tea2] from [cup1 | teapot1] into [cup1]' }] } } },
            { id: 'T-10:readBranch', node: 'readBranch', rubric: { name: 'oneOf', params: { values: ['Yes'], at: 'kind' } } },
            { id: 'T-10:readReach', node: 'readReach', rubric: { name: 'oneOf', params: { values: ['may'], at: 'answer' } } },
            { id: 'T-10:join', node: 'join', rubric: { name: 'oneOf', params: { values: ['Defer'], at: 'kind' } } },
            {
                id: 'T-10:readSuits:vessel', node: 'readSuits', matcher: { where: { 'of.part': 'vessel' }, cardinality: 'each' },
                rubric: { name: 'perHandle', params: { verdicts: { teapot1: ['yes'], cup1: ['yes', 'maybe'] } } },
            },
            {
                id: 'T-10:readSuits:place', node: 'readSuits', matcher: { where: { 'of.part': 'place' }, cardinality: 'each' },
                rubric: { name: 'perHandle', params: { verdicts: { cup1: ['yes'] } } },
            },
            { id: 'T-10:byHand', rubric: { name: 'byHand', params: {} }, note: triageCorpus['T-10'].lookFor },
        ])
        expect(new Set(expectations.map(({ id }) => id)).size).toBe(expectations.length)
    })
})
