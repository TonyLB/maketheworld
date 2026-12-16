//
// Canonical JSON: a value written with every object's keys sorted, so two values that differ only in key order are the same text. Slot
// shapes (`slotsFor.ts`) and list elements' `of` (`nodes.ts`) are compared by it.
//
import { createHash } from 'crypto'

const sorted = (value: unknown): unknown => {
    if (Array.isArray(value)) {
        return value.map(sorted)
    }
    if (typeof value === 'object' && value !== null) {
        return Object.fromEntries(
            Object.keys(value)
                .sort()
                .filter((key) => (value as Record<string, unknown>)[key] !== undefined)
                .map((key) => [key, sorted((value as Record<string, unknown>)[key])]),
        )
    }
    return value
}

/** The value as JSON with every object's keys sorted, and keys holding `undefined` left out. */
export const canonicalJson = (value: unknown): string => JSON.stringify(sorted(value))

/** A short hash of a text: the first 16 hex digits of its SHA-256. */
export const shortHash = (text: string): string => createHash('sha256').update(text).digest('hex').slice(0, 16)

/** A node configuration's hash, as an entry records it: its canonical JSON, hashed. */
export const configHash = (configuration: unknown): string => shortHash(canonicalJson(configuration ?? null))
