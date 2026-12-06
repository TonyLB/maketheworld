//
// The words a step may hold beside its handles and the player's own words, and how text is split into words for comparing with the
// command. A leaf, shared by the grade (`addedWords`, triage.ts) and the reader (`groundingLines.ts`, which drops an implicit clause's
// leading words unless the player gave them).
//

/** The words that join a thing to a step, or lead into one: what a step may hold beside its handles and the player's own words. */
export const JOINING_WORDS: ReadonlySet<string> = new Set([
    'a', 'an', 'the', 'and', 'at', 'by', 'from', 'in', 'into', 'of', 'off', 'on', 'onto', 'out', 'over', 'across', 'to', 'using', 'with',
])

/** Text lowercased and split into words, apostrophes kept within them. */
export const wordsOf = (text: string): string[] => text.toLowerCase().match(/[\p{L}\p{N}'’]+/gu) ?? []

/** The command's own words other than joining words: what marks text as the player's. */
export const commandContentWords = (command: string): ReadonlySet<string> => new Set(wordsOf(command).filter((word) => !JOINING_WORDS.has(word)))
