//
// The judge render's Rules section (the composition plan; calibration AGENT.md, Scene renders): a line per rule, `- handle: sentence`,
// in the order the steps add them. A scene with no rule has no section.
//
export type RuleLine = { handle: string; sentence: string }

export class RulesAssembler {
    private readonly lines: readonly RuleLine[]

    private constructor(lines: readonly RuleLine[]) {
        this.lines = lines
    }

    static empty(): RulesAssembler {
        return new RulesAssembler([])
    }

    add(line: RuleLine): RulesAssembler {
        return new RulesAssembler([...this.lines, line])
    }

    /** `Rules:` and its lines, or nothing for a scene with no rule. */
    render(): string | undefined {
        return this.lines.length === 0 ? undefined : ['Rules:', ...this.lines.map(({ handle, sentence }) => `- ${handle}: ${sentence}`)].join('\n')
    }
}
