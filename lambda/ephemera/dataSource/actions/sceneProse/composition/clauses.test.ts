import { ClauseList, wordLineClauses } from './clauses'

type Bookmark = 'head' | 'middle' | 'tail'

const skeleton = ClauseList.of<Bookmark, string>(['head', 'middle', 'tail'])

const words = (list: ClauseList<Bookmark, string>): string[] => list.render((bookmark) => [bookmark.toUpperCase()], (run) => run)

describe('a line\'s clauses', () => {
    it('renders the skeleton alone, each fixed section in order', () => {
        expect(words(skeleton)).toEqual(['HEAD', 'MIDDLE', 'TAIL'])
    })

    it('lands a clause after its bookmark, before the next fixed section', () => {
        expect(words(skeleton.insert('head', 1, 'a').insert('middle', 1, 'b'))).toEqual(['HEAD', 'a', 'MIDDLE', 'b', 'TAIL'])
    })

    it('lands a clause after the last fixed section at the end', () => {
        expect(words(skeleton.insert('tail', 1, 'z'))).toEqual(['HEAD', 'MIDDLE', 'TAIL', 'z'])
    })

    it('moves a clause forward past clauses of lower priority', () => {
        expect(words(skeleton.insert('head', 1, 'low').insert('head', 2, 'high'))).toEqual(['HEAD', 'high', 'low', 'MIDDLE', 'TAIL'])
    })

    it('keeps clauses of equal priority in the order they arrived', () => {
        expect(words(skeleton.insert('head', 1, 'first').insert('head', 1, 'second'))).toEqual(['HEAD', 'first', 'second', 'MIDDLE', 'TAIL'])
    })

    it('stops at a clause of higher priority', () => {
        expect(words(skeleton.insert('head', 3, 'top').insert('head', 1, 'low').insert('head', 2, 'mid'))).toEqual(['HEAD', 'top', 'mid', 'low', 'MIDDLE', 'TAIL'])
    })

    it('never passes a fixed section, whatever its priority', () => {
        expect(words(skeleton.insert('head', 1, 'a').insert('middle', 9, 'b'))).toEqual(['HEAD', 'a', 'MIDDLE', 'b', 'TAIL'])
    })

    it('returns a new list, and leaves the old one as it was', () => {
        const one = skeleton.insert('head', 1, 'a')
        one.insert('head', 1, 'b')
        expect(words(one)).toEqual(['HEAD', 'a', 'MIDDLE', 'TAIL'])
        expect(words(skeleton)).toEqual(['HEAD', 'MIDDLE', 'TAIL'])
    })

    it('refuses a bookmark the line doesn\'t have', () => {
        expect(() => skeleton.insert('elsewhere' as Bookmark, 1, 'a')).toThrow('No section "elsewhere"')
    })

    it('words each stretch of relations together, and each sentence as it is', () => {
        const tied = (handle: string) => ({ kind: 'relation' as const, relation: { kind: 'Custom' as const, label: 'tied to', secured: false, target: { kind: 'thing' as const, handle } } })
        const phrases = (stretch: readonly unknown[]) => [`${stretch.length} relations`]
        expect(wordLineClauses([tied('a'), tied('b'), { kind: 'sentence', text: 'Then.' }, tied('c')], phrases)).toEqual(['2 relations', 'Then.', '1 relations'])
    })
})
