import { alignClauses, renderClauses, type Span } from './clauses'

/** The sentence's segments as short strings: `player "…"`, `brace {…}`, or the clause's kind with its lead-in. */
const shapeOf = (sentence: string, command: string): string[] => {
    const text = ({ start, end }: Span): string => sentence.slice(start, end)
    return alignClauses(sentence, command).segments.map((segment) => {
        switch (segment.kind) {
            case 'player':
                return `player "${text(segment)}"`
            case 'brace':
                return `brace ${text(segment)}`
            default:
                return `${segment.of} ${text(segment.brace)}${segment.lead === undefined ? '' : ` lead "${text(segment.lead)}"`}`
        }
    })
}

const strayOf = (sentence: string, command: string): string[] => alignClauses(sentence, command).stray.map(({ start, end }) => sentence.slice(start, end))

const rendered = (sentence: string, command: string): string => renderClauses(sentence, alignClauses(sentence, command))

describe('alignClauses and renderClauses', () => {
    it('takes an implicit place out of a take, with the word leading into it', () => {
        const sentence = 'pick up {named(target): the cup} from {implicit(place): where it sits}.'
        expect(shapeOf(sentence, 'pick up the cup')).toEqual(['player "pick up"', 'brace {named(target): the cup}', 'implicit {implicit(place): where it sits} lead "from"'])
        expect(strayOf(sentence, 'pick up the cup')).toEqual([])
        expect(rendered(sentence, 'pick up the cup')).toBe('pick up {named(target): the cup}')
    })

    it("keeps the player's words before a clause's lead-in (break 2)", () => {
        const sentence = 'nudge {named(target): the crate} a little to the left, from {implicit(place): where it stands}'
        const command = 'nudge the crate a little to the left'
        expect(shapeOf(sentence, command)).toEqual([
            'player "nudge"', 'brace {named(target): the crate}', 'player "a little to the left"', 'implicit {implicit(place): where it stands} lead "from"',
        ])
        expect(rendered(sentence, command)).toBe('nudge {named(target): the crate} a little to the left')
    })

    it("keeps an added clause interleaved with the player's words, its brace's words claiming none of theirs (break 4)", () => {
        const sentence = 'pour {named(target): tea} from {added(place): for pouring tea from} into {named(place): the cup}'
        const command = 'pour tea into the cup'
        expect(shapeOf(sentence, command)).toEqual([
            'player "pour"', 'brace {named(target): tea}', 'added {added(place): for pouring tea from} lead "from"', 'player "into"', 'brace {named(place): the cup}',
        ])
        expect(alignClauses(sentence, command).dropped).toEqual([])
        expect(rendered(sentence, command)).toBe(sentence)
    })

    it('makes words after an implicit brace stray (break 1)', () => {
        const sentence = 'pick up {named(target): the cup} from {implicit(place): the table} where it sits, and holds it'
        expect(strayOf(sentence, 'pick up the cup')).toEqual(['where it sits, and holds it'])
        expect(rendered(sentence, 'pick up the cup')).toBe('pick up {named(target): the cup}')
    })

    it('makes a stray word just before an added brace part of its lead-in, kept (assessment 2)', () => {
        const sentence = 'unlock {named(target): the gate} carefully with {added(tool): for unlocking the gate}'
        expect(shapeOf(sentence, 'unlock the gate')).toContain('added {added(tool): for unlocking the gate} lead "carefully with"')
        expect(rendered(sentence, 'unlock the gate')).toBe(sentence)
    })

    it("makes a clause's words after its brace stray (assessment 1)", () => {
        const sentence = 'dump {named(target): the ashes} from {added(place): for dumping the ashes from} beside the stove'
        expect(strayOf(sentence, 'dump the ashes')).toEqual(['beside the stove'])
        expect(rendered(sentence, 'dump the ashes')).toBe('dump {named(target): the ashes} from {added(place): for dumping the ashes from}')
    })

    it('aligns a repeated word at its latest place (assessment 3, the tie pinned)', () => {
        const sentence = 'look in {implicit(place): where one stands} in {named(target): the box}'
        expect(shapeOf(sentence, 'look in the box')).toEqual([
            'player "look"', 'implicit {implicit(place): where one stands} lead "in"', 'player "in"', 'brace {named(target): the box}',
        ])
        expect(rendered(sentence, 'look in the box')).toBe('look in {named(target): the box}')
    })

    it("keeps a player's brace whole where its words are fewer than theirs, and lists the words dropped", () => {
        const sentence = 'wipe {named(target): it} with {named(tool): the cloth}'
        const command = "wipe it with the cloth I'm holding"
        expect(shapeOf(sentence, command)).toEqual(['player "wipe"', 'brace {named(target): it}', 'player "with"', 'brace {named(tool): the cloth}'])
        expect(alignClauses(sentence, command).dropped).toEqual(["i'm", 'holding'])
    })

    it("splits a run of the player's words where a word of Micro's falls inside it", () => {
        const sentence = 'pick quickly up {named(target): the cup}'
        expect(shapeOf(sentence, 'pick up the cup')).toEqual(['player "pick"', 'player "up"', 'brace {named(target): the cup}'])
        expect(strayOf(sentence, 'pick up the cup')).toEqual(['quickly'])
        expect(rendered(sentence, 'pick up the cup')).toBe('pick up {named(target): the cup}')
    })

    it('reads a sentence with no braces as the player\'s words', () => {
        expect(shapeOf('wait', 'wait')).toEqual(['player "wait"'])
        expect(rendered('wait', 'wait')).toBe('wait')
    })

    it('with an empty command, keeps only braces and added clauses: every other word is stray', () => {
        const sentence = 'take {named(target): the egg} from {implicit: the basket}'
        expect(shapeOf(sentence, '')).toEqual(['brace {named(target): the egg}', 'implicit {implicit: the basket} lead "from"'])
        expect(strayOf(sentence, '')).toEqual(['take'])
        expect(rendered(sentence, '')).toBe('{named(target): the egg}')
    })

    it('takes out two implicit braces together, and one that opens the sentence', () => {
        expect(rendered('pick up {named(target): the cup} {implicit: from where it sits} {implicit(tool): with the hands}', 'pick up the cup')).toBe('pick up {named(target): the cup}')
        expect(rendered('{implicit(place): on the floor} sit', 'sit')).toBe('sit')
    })

    it('classes a brace by its tag: added and implicit are clauses, any other a brace of the player\'s', () => {
        const sentence = 'a {added: for x} b {added(tool): for x} c {added tool: for x} d {implicit: x} {named(target): the cup} {the cup} {tool: the cup}'
        expect(shapeOf(sentence, '').map((shape) => shape.split(' ')[0])).toEqual(['added', 'added', 'added', 'implicit', 'brace', 'brace', 'brace'])
    })

    it('leaves the word "implicit" alone inside a player\'s brace', () => {
        expect(shapeOf('read {named(target): the implicit rule}', 'read the implicit rule')).toEqual(['player "read"', 'brace {named(target): the implicit rule}'])
    })

    it('keeps a brace with no words', () => {
        expect(shapeOf('take {named(target):}', 'take')).toEqual(['player "take"', 'brace {named(target):}'])
    })
})
