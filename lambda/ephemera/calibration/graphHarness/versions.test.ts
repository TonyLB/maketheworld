import { combinationIdProblems, elementVersion, expectationVersion, versioned, versionedCorpus } from './versions'
import type { AuthoredExpectation } from './versions'

const expectation: AuthoredExpectation = {
    id: 'S-1:readEcho', node: 'readEcho', combination: 'S-1', rubric: { name: 'oneOf', params: { values: ['APPLE'] } }, note: 'a plain echo', from: 'OC-1',
}

describe('versions by hash', () => {
    it('versions an element by its kind and content', () => {
        const apple = { id: 'apple', kind: 'word', content: 'apple' }
        expect(elementVersion(apple)).toMatch(/^[0-9a-f]{16}$/)
        expect(elementVersion({ ...apple })).toBe(elementVersion(apple))
        expect(elementVersion({ ...apple, content: 'plum' })).not.toBe(elementVersion(apple))
        expect(elementVersion({ ...apple, kind: 'fruit' })).not.toBe(elementVersion(apple))
    })

    it('versions an expectation by what grading reads, so an edit to its note or lineage changes nothing', () => {
        const version = expectationVersion(expectation)
        expect(expectationVersion({ ...expectation, note: 'reworded', from: 'OC-2' })).toBe(version)
        expect(expectationVersion({ ...expectation, rubric: { name: 'oneOf', params: { values: ['APPLE', 'APPLES'] } } })).not.toBe(version)
        expect(expectationVersion({ ...expectation, matcher: { where: { 'of.part': 'place' }, cardinality: 'each' } })).not.toBe(version)
        expect(expectationVersion({ ...expectation, node: 'echo' })).not.toBe(version)
    })

    it('is blind to key order, since the hash is of canonical JSON', () => {
        expect(expectationVersion({ ...expectation, rubric: { params: { values: ['APPLE'] }, name: 'oneOf' } })).toBe(expectationVersion(expectation))
    })

    it('versions a study\'s records, leaving its combinations as written', () => {
        const combinations = { 'S-1': { id: 'S-1', roles: { word: 'apple' } } }
        const records = versioned({ corpus: { elements: { apple: { id: 'apple', kind: 'word', content: 'apple' } }, combinations }, expectations: [expectation] })
        expect(records.corpus.elements.apple.version).toBe(elementVersion({ id: 'apple', kind: 'word', content: 'apple' }))
        expect(records.corpus.combinations).toBe(combinations)
        expect(records.expectations[0]).toEqual({ ...expectation, version: expectationVersion(expectation) })
    })
})

describe('combination ids', () => {
    it.each(['OC-20/proposed', 'a|b', 'a\\b', '.hidden', ' '])('refuses %j: it can\'t name a slot or a folder', (id) => {
        expect(combinationIdProblems([id])).toHaveLength(1)
        expect(() => versionedCorpus({ elements: {}, combinations: { [id]: { id, roles: {} } } })).toThrow(/can't name a slot or a folder/)
    })

    it('takes the ids the studies use', () => {
        expect(combinationIdProblems(['T-1', 'S-1', 'OC-20.proposed', 'OC-6.command'])).toEqual([])
    })
})
