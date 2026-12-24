//
// A render's templates (calibration AGENT.md, Scene renders, "Templates"): the strings at a
// family's branch points, drafted as configuration. A family names its template keys and the slots each key takes (its slot table);
// a draft's templates are checked against the table when the draft is read, so a typo fails the draft, not the run.
//
// The fill: `{name}` is a named slot, filled with the value the code hands in (handles already bracketed); `{one|many}` is chosen by the
// count the code hands in (`{is|are}`, `{it|them}`). Which template applies, how a list is joined (`{list}` is a slot like any other,
// its value the code's join), derived values and assembly all stay code: a new kind of sentence is a new key, which is code.
//

/** The slots each of a family's template keys takes: a closed union of keys, so the compiler holds the table complete. */
export type TemplateSlots<K extends string> = { readonly [key in K]: readonly string[] }

/** A whole set of templates, one per key: a family's defaults. */
export type Templates<K extends string> = { readonly [key in K]: string }

/** The table of a family with nothing configurable yet. */
export const NO_TEMPLATES: TemplateSlots<never> = {}

const NAMED_SLOT = /\{(\w+)\}/g
const ALTERNATION = /\{([^{}|]*)\|([^{}|]*)\}/g

/** The named slots a template uses, in order, each once. */
export const slotsIn = (template: string): string[] => [...new Set([...template.matchAll(NAMED_SLOT)].map(([, name]) => name))]

/**
 * A template filled: each `{one|many}` by `count` (one for 1, many otherwise), then each named slot by its value. A slot with no value
 * throws: the check at draft read keeps a draft's slots to its key's, so only code can get here with one missing.
 */
export const fillTemplate = (template: string, values: Readonly<Record<string, string>>, count = 1): string => (
    template
        .replace(ALTERNATION, (_, one: string, many: string) => (count === 1 ? one : many))
        .replace(NAMED_SLOT, (_, name: string) => {
            const value = values[name]
            if (value === undefined) {
                throw new Error(`fillTemplate: no value for {${name}} in "${template}"`)
            }
            return value
        })
)

/**
 * What is wrong with a draft's templates against a family's slot table: a key the family doesn't have, a template that isn't a string,
 * a slot its key doesn't take, or a brace left unmatched. Empty when they are fit to fill. A draft may give only some keys.
 */
export const templateProblems = <K extends string>(slots: TemplateSlots<K>, templates: unknown): string[] => {
    if (typeof templates !== 'object' || templates === null || Array.isArray(templates)) {
        return ['the templates are not an object of key to template']
    }
    const keys = Object.keys(slots)
    return Object.entries(templates).flatMap(([key, template]): string[] => {
        if (!keys.includes(key)) {
            return [`no template key ${key} (has ${keys.join(', ') || 'none'})`]
        }
        if (typeof template !== 'string') {
            return [`${key}: not a string`]
        }
        const taken = slots[key as K]
        const unknown = slotsIn(template).filter((slot) => !taken.includes(slot)).map((slot) => `${key}: no slot {${slot}} (has ${taken.join(', ') || 'none'})`)
        const stray = /[{}]/.test(template.replace(ALTERNATION, '').replace(NAMED_SLOT, '')) ? [`${key}: a brace that is neither {slot} nor {one|many}`] : []
        return [...unknown, ...stray]
    })
}

/** A family's defaults with a draft's templates over them, refused if the draft's don't check. */
export const withTemplates = <K extends string>(slots: TemplateSlots<K>, defaults: Templates<K>, templates?: Partial<Templates<K>>): Templates<K> => {
    if (templates === undefined) {
        return defaults
    }
    const problems = templateProblems(slots, templates)
    if (problems.length > 0) {
        throw new Error(`Templates refused: ${problems.join('; ')}`)
    }
    return { ...defaults, ...templates }
}
