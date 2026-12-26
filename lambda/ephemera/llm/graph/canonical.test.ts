import { canonicalJson, configHash, shortHash } from './canonical'

describe('canonicalJson', () => {
    describe('plain data hashes as it did before the walker read toJSON', () => {
        // Pinned from the walker before it read a value's own form (2026-12-24), so a recorded hash of plain data survives the change.
        it('a configuration', () => {
            expect(configHash({ model: 'm', temperature: 0, wording: { b: [1, 2], a: 'x' }, unused: undefined })).toBe('f38e72ccaa505959')
            expect(configHash(undefined)).toBe('74234e98afe7498f')
        })

        it('nested arrays and objects, keys holding undefined left out', () => {
            const value = [{ of: { step: 3, kind: 'leaf' } }, [null, true, 'text'], { d: undefined, c: [{ y: 2, x: 1 }] }]
            expect(canonicalJson(value)).toBe('[{"of":{"kind":"leaf","step":3}},[null,true,"text"],{"c":[{"x":1,"y":2}]}]')
            expect(shortHash(canonicalJson(value))).toBe('cf9bf805d8e196f4')
        })

        it('an object with a null prototype, as a plain one', () => {
            const value = { inner: Object.assign(Object.create(null) as Record<string, unknown>, { z: 1, a: 'two' }) }
            expect(canonicalJson(value)).toBe('{"inner":{"a":"two","z":1}}')
            expect(shortHash(canonicalJson(value))).toBe('e32204556e9b0d5b')
        })
    })

    it('ignores key order', () => {
        expect(canonicalJson({ a: 1, b: { d: 2, c: 3 } })).toBe(canonicalJson({ b: { c: 3, d: 2 }, a: 1 }))
    })

    describe('a value with a toJSON', () => {
        class Holder {
            readonly #items: Map<string, number>
            constructor(items: Record<string, number>) { this.#items = new Map(Object.entries(items)) }
            toJSON() { return { items: Object.fromEntries(this.#items) } }
        }

        it('is written as what toJSON returns, keys sorted', () => {
            expect(canonicalJson({ held: new Holder({ b: 2, a: 1 }) })).toBe(canonicalJson({ held: { items: { a: 1, b: 2 } } }))
        })

        it('gives different values different hashes, where own keys would give both {}', () => {
            expect(canonicalJson(new Holder({ a: 1 }))).not.toBe(canonicalJson(new Holder({ a: 2 })))
        })

        it('is walked again where toJSON returns another value with a toJSON', () => {
            const outer = { toJSON: () => [new Holder({ x: 1 })] }
            expect(canonicalJson(outer)).toBe('[{"items":{"x":1}}]')
        })

        it('includes a Date, as its ISO string', () => {
            expect(canonicalJson({ at: new Date(Date.UTC(2026, 11, 24)) })).toBe('{"at":"2026-12-24T00:00:00.000Z"}')
        })
    })

    describe('throws on an object that is not plain data and has no toJSON, naming its constructor', () => {
        class Opaque { constructor(readonly value: number) {} }

        it.each([
            ['Map', new Map([['a', 1]])],
            ['Set', new Set([1])],
            ['Opaque', new Opaque(1)],
        ])('a %s', (name, value) => {
            expect(() => canonicalJson({ nested: [value] })).toThrow(`cannot read a ${name} value`)
        })
    })
})
