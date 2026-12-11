//
// A taught text (focusedGrounding Slice 3, the user, 2026-12-09): a draft's text for a tag or a part, given either as one string, as the
// drafts before Fm1 and Fs1 give it, or as its instruction and its examples, each example a record the piece renders in its call's own
// layout. A record keeps an example's content apart from how a call shows it, so an arm that changes the call's layout changes its
// examples with it, and a test can read each example's reply by the piece's own contract before any run.
//
// Each example is a `<lesson>` and the `<example>` after it: the things, then what the piece shows of the act, then the reply. The things
// are written as a list under "The things:", each line as the draft gives it, such as "[jar1] Jar (a glass jar of honey)." or a line
// ending "is held by you.".
//

/** What every example holds: its lesson, the things in its scene, and its reply's lines. */
export type TaughtExampleBase = { lesson: string; things: readonly string[]; reply: readonly string[] }

/** A text with its examples as records: the instruction first, then each example. */
export type TaughtRecord<Example extends TaughtExampleBase> = { instruction: string; examples: readonly Example[] }

/** A draft's text: one string, or its instruction and examples. */
export type TaughtText<Example extends TaughtExampleBase> = string | TaughtRecord<Example>

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value)

/** A non-empty string. */
export const isText = (value: unknown): value is string => typeof value === 'string' && value.trim() !== ''

/** A non-empty list of non-empty strings. */
export const isTextList = (value: unknown): value is readonly string[] => Array.isArray(value) && value.length > 0 && value.every(isText)

/** The fields every example holds, each well formed, and the names of the record's other fields. */
export const exampleRest = (value: unknown): Record<string, unknown> | undefined => {
    if (!isRecord(value)) {
        return undefined
    }
    const { lesson, things, reply, ...rest } = value
    return isText(lesson) && isTextList(things) && isTextList(reply) ? rest : undefined
}

/** A taught text: a non-empty string, or an instruction and a non-empty list of examples, each passing the piece's own check. */
export const isTaughtText = <Example extends TaughtExampleBase>(value: unknown, isExample: (example: unknown) => example is Example): value is TaughtText<Example> => {
    if (isText(value)) {
        return true
    }
    if (!isRecord(value)) {
        return false
    }
    const { instruction, examples, ...rest } = value
    return Object.keys(rest).length === 0 && isText(instruction) && Array.isArray(examples) && examples.length > 0 && examples.every(isExample)
}

/** A record holding a taught text under each key given, and no other key. */
export const isTaughtTextsFor = <Example extends TaughtExampleBase>(
    value: unknown, keys: readonly string[], isExample: (example: unknown) => example is Example,
): boolean => isRecord(value) && Object.keys(value).length === keys.length && keys.every((key) => isTaughtText(value[key], isExample))

/**
 * The text as a call shows it: a string as it is; a record as its instruction, then each example as its lesson and its `<example>`: the
 * things, then the piece's own lines for the act (`shown`), then the reply, each part apart by a blank line. The reply's lines are joined
 * as they are, or as the piece bounds a reply (`replyOf`, such as between `<reply>` and `</reply>`, focusedGrounding Slice 4).
 */
export const renderTaught = <Example extends TaughtExampleBase>(
    text: TaughtText<Example>, shown: (example: Example) => string, replyOf: (lines: readonly string[]) => string = (lines) => lines.join('\n'),
): string => (
    typeof text === 'string' ? text : [
        text.instruction,
        ...text.examples.map((example) => [
            `<lesson>${example.lesson}</lesson>`,
            '<example>',
            ['The things:', ...example.things.map((thing) => `- ${thing}`)].join('\n'),
            '',
            shown(example),
            '',
            replyOf(example.reply),
            '</example>',
        ].join('\n')),
    ].join('\n\n')
)

/** A text's examples: none for a string. */
export const examplesOf = <Example extends TaughtExampleBase>(text: TaughtText<Example>): readonly Example[] => (typeof text === 'string' ? [] : text.examples)
