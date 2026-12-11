import { replayUpstream, type UpstreamBatch } from './replayUpstream'

const PARSE: UpstreamBatch = { piece: 'triageParse', read: [
    { cell: 'T-1', repeat: 1, answer: 'one, first' }, { cell: 'T-1', repeat: 2, answer: 'one, second' }, { cell: 'T-2', repeat: 1, answer: 'not even "Mentions:"' },
] }

describe('replayUpstream: an upstream piece\'s replies copied into a payload, never read', () => {
    it('gives each cell the reply at each repeat, under the upstream piece\'s name, keeping the payload and its other options', () => {
        expect(replayUpstream({ piece: 'triageGroundingOnParse', cells: ['T-1'], repeats: 2, instructions: 'x', options: { other: 1 } }, [PARSE])).toEqual({
            piece: 'triageGroundingOnParse', cells: ['T-1'], repeats: 2, instructions: 'x', options: { other: 1, upstream: { triageParse: { 'T-1': ['one, first', 'one, second'] } } },
        })
    })

    it('holds one repeat\'s reply fixed across every repeat, where asked', () => {
        expect(replayUpstream({ cells: ['T-1'], repeats: 3 }, [PARSE], 2).options).toEqual({ upstream: { triageParse: { 'T-1': ['one, second', 'one, second', 'one, second'] } } })
    })

    it('takes every cell the batches hold where the payload names none, copying a reply its contract would refuse as written', () => {
        expect(replayUpstream({}, [PARSE]).options).toEqual({ upstream: { triageParse: { 'T-1': ['one, first'], 'T-2': ['not even "Mentions:"'] } } })
    })

    it('lets a later batch\'s call supersede an earlier one\'s', () => {
        const later: UpstreamBatch = { piece: 'triageParse', read: [{ cell: 'T-1', repeat: 1, answer: 'one, again' }] }
        expect(replayUpstream({ cells: ['T-1'] }, [PARSE, later]).options).toEqual({ upstream: { triageParse: { 'T-1': ['one, again'] } } })
    })

    it.each<[string, Record<string, unknown>, UpstreamBatch[], string]>([
        ['a missing reply', { cells: ['T-2'], repeats: 2 }, [PARSE], 'no triageParse reply saved for T-2 at repeat 2'],
        ['a call that errored', { cells: ['T-3'] }, [{ piece: 'triageParse', read: [{ cell: 'T-3', repeat: 1 }] }], 'no triageParse reply saved for T-3 at repeat 1'],
        ['batches of two pieces', {}, [PARSE, { piece: 'triage', read: [] }], 'the batches must be of one piece; they are of triageParse and triage'],
    ])('refuses %s, named', (_, payload, batches, error) => {
        expect(() => replayUpstream(payload, batches)).toThrow(error)
    })
})

describe('replayUpstream: a fanned piece\'s replies, by key, with the upstream replies they were planned from (focusedGrounding Slice 2)', () => {
    const MATCH: UpstreamBatch = {
        piece: 'triageGroundingOnParse',
        options: { upstream: { triageParse: { 'T-1': ['parse one', 'parse two'], 'T-2': ['parse T-2'] } } },
        read: [
            { cell: 'T-1', repeat: 1, calls: [{ key: '1', answer: 'one-1' }, { key: '2', answer: 'one-2' }] },
            { cell: 'T-1', repeat: 2, calls: [{ key: '1', answer: 'two-1' }, { key: '2' }] },
            { cell: 'T-2', repeat: 1, calls: [] },
        ],
    }

    it('gives each repeat its calls\' replies by key, an errored call left out, and copies the batch\'s own upstream at the same cell and repeat', () => {
        expect(replayUpstream({ cells: ['T-1'], repeats: 2 }, [MATCH]).options).toEqual({ upstream: {
            triageParse: { 'T-1': ['parse one', 'parse two'] },
            triageGroundingOnParse: { 'T-1': [{ 1: 'one-1', 2: 'one-2' }, { 1: 'two-1' }] },
        } })
    })

    it('gives a row refused before any call an empty record, and holds one repeat fixed, its upstream with it', () => {
        expect(replayUpstream({ cells: ['T-2'] }, [MATCH]).options).toEqual({ upstream: { triageParse: { 'T-2': ['parse T-2'] }, triageGroundingOnParse: { 'T-2': [{}] } } })
        expect(replayUpstream({ cells: ['T-1'], repeats: 2 }, [MATCH], 2).options).toEqual({ upstream: {
            triageParse: { 'T-1': ['parse two', 'parse two'] },
            triageGroundingOnParse: { 'T-1': [{ 1: 'two-1' }, { 1: 'two-1' }] },
        } })
    })

    it('refuses a row whose batch holds no upstream reply for it, named', () => {
        const orphan: UpstreamBatch = { ...MATCH, options: { upstream: { triageParse: {} } } }
        expect(() => replayUpstream({ cells: ['T-1'] }, [orphan])).toThrow('the triageGroundingOnParse batch\'s own upstream has no triageParse reply for T-1 at repeat 1')
    })
})
