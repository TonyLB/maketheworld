//
// Canonical JSON: a value written with every object's keys sorted, so two values that differ only in key order are the same text. Every
// hash and equality the harness takes goes through it: slot shapes (`slotsFor.ts`) and list elements' `of` (`nodes.ts`), a prompt's render
// hash and a tool loop's starting state, a node configuration's hash, a corpus element's version, and a recorded output against one
// computed now.
//
// It walks each value's own form, or refuses it: an array and a plain object (a prototype of `Object.prototype` or `null`) as themselves,
// a value with a `toJSON` as what that returns (as `JSON.stringify` would), and any other object (a `Map`, a `Set`, a class without a
// `toJSON`) is thrown on, by its constructor's name. Reading such a value by its own keys would give `{}` for one that keeps its data
// elsewhere, so two different values would share one hash, silently: a class that goes into a pipeline has a `toJSON`.
//
import { createHash } from 'crypto'

const hasToJSON = (value: object): value is { toJSON: () => unknown } => typeof (value as { toJSON?: unknown }).toJSON === 'function'

const isPlainObject = (value: object): value is Record<string, unknown> => {
    const prototype = Object.getPrototypeOf(value)
    return prototype === Object.prototype || prototype === null
}

const sorted = (value: unknown): unknown => {
    if (Array.isArray(value)) {
        return value.map(sorted)
    }
    if (typeof value === 'object' && value !== null) {
        if (hasToJSON(value)) {
            return sorted(value.toJSON())
        }
        if (!isPlainObject(value)) {
            throw new Error(`canonicalJson: cannot read a ${value.constructor?.name ?? 'nameless'} value, which is not plain data and has no toJSON`)
        }
        return Object.fromEntries(
            Object.keys(value)
                .sort()
                .filter((key) => value[key] !== undefined)
                .map((key) => [key, sorted(value[key])]),
        )
    }
    return value
}

/**
 * The value as JSON with every object's keys sorted, and keys holding `undefined` left out. A value with a `toJSON` is written as what it
 * returns; any other object that is not plain data throws.
 */
export const canonicalJson = (value: unknown): string => JSON.stringify(sorted(value))

/** A short hash of a text: the first 16 hex digits of its SHA-256. */
export const shortHash = (text: string): string => createHash('sha256').update(text).digest('hex').slice(0, 16)

/** A node configuration's hash, as an entry records it: its canonical JSON, hashed. */
export const configHash = (configuration: unknown): string => shortHash(canonicalJson(configuration ?? null))
