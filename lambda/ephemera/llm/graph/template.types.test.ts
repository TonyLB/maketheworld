import { codeNode, list, listed, promptNode, type Listed, type PromptOutput } from './nodes'
import { defineTemplate } from './template'

// Type-level checks for template inference. They live in a test because ephemera's ts-jest type-checks tests; a stale `@ts-expect-error`
// fails this suite.

type Roles = { scene: readonly string[]; command: string }
const config = { model: 'NovaMicro' as const, temperature: 0.1, maxTokens: 10 }

const parse = promptNode({ config, render: ({ command }: { scene: readonly string[]; command: string }) => command, form: () => 'json' as const })
const readParse = codeNode({ version: 1, run: ({ payload }: { payload: PromptOutput<'json'> }) => ({ value: [payload.reply] }) })
const braces = codeNode({ version: 1, run: ({ parse: words }: { parse: string[] }) => ({ value: listed(words, (word) => ({ word })) }) })
const match = list(promptNode({
    config: { ...config, form: 'twoField' as 'twoField' | 'json' },
    render: ({ brace }: { brace: string; scene: readonly string[] }) => brace,
    form: ({ form }) => form,
}), 'brace')
const readTwoField = list(codeNode({ version: 1, run: ({ payload }: { payload: PromptOutput<'twoField'> }) => ({ value: payload.reply }) }), 'payload')
const count = codeNode({ version: 1, run: ({ items }: { items: Listed<unknown> }) => ({ value: items.length }) })

describe('defineTemplate checks every edge', () => {
    it('takes a template whose every port is wired from something it can read', () => {
        const template = defineTemplate<Roles>()({
            parse: { node: parse, inputs: { scene: { root: 'scene' }, command: { root: 'command' } } },
            readParse: { node: readParse, inputs: { payload: { node: 'parse' } } },
            braces: { node: braces, inputs: { parse: { node: 'readParse' } } },
            match: { node: match, inputs: { brace: { node: 'braces' }, scene: { root: 'scene' } } },
            count: { node: count, inputs: { items: { node: 'match' } } },
        })
        expect(Object.keys(template.nodes)).toHaveLength(5)
    })

    it('reads a code node\'s output from its value branch, where `run` returns a value or problems', () => {
        const strictReader = codeNode({
            version: 1,
            run: ({ payload }: { payload: PromptOutput<'json'> }) => (payload.reply === '' ? { problems: ['empty'] } : { value: [payload.reply] }),
        })
        const template = defineTemplate<Roles>()({
            parse: { node: parse, inputs: { scene: { root: 'scene' }, command: { root: 'command' } } },
            readParse: { node: strictReader, inputs: { payload: { node: 'parse' } } },
            braces: { node: braces, inputs: { parse: { node: 'readParse' } } },
        })
        expect(Object.keys(template.nodes)).toHaveLength(3)
    })

    it('refuses a port fed by a node whose output it cannot take, or by a role of the wrong type', () => {
        const template = defineTemplate<Roles>()({
            parse: { node: parse, inputs: { scene: { root: 'scene' }, command: { root: 'command' } } },
            readParse: { node: readParse, inputs: { payload: { node: 'parse' } } },
            // @ts-expect-error braces' list of words is not a parse's list of strings
            braces: { node: braces, inputs: { parse: { node: 'braces' } } },
            // @ts-expect-error the command is a string, not the scene's list
            match: { node: match, inputs: { brace: { node: 'braces' }, scene: { root: 'command' } } },
        })
        expect(template.nodes).toBeDefined()
    })

    it('refuses a port left unwired, a port the node does not have, and a role not in the corpus', () => {
        const template = defineTemplate<Roles>()({
            // @ts-expect-error parse reads the command too
            parse: { node: parse, inputs: { scene: { root: 'scene' } } },
            // @ts-expect-error readParse has no port named extra
            readParse: { node: readParse, inputs: { payload: { node: 'parse' }, extra: { root: 'scene' } } },
            // @ts-expect-error there is no role named player
            braces: { node: braces, inputs: { parse: { root: 'player' } } },
        })
        expect(template.nodes).toBeDefined()
    })

    it('refuses a consumer that does not handle every variant its producer can tag', () => {
        const template = defineTemplate<Roles>()({
            parse: { node: parse, inputs: { scene: { root: 'scene' }, command: { root: 'command' } } },
            readParse: { node: readParse, inputs: { payload: { node: 'parse' } } },
            braces: { node: braces, inputs: { parse: { node: 'readParse' } } },
            match: { node: match, inputs: { brace: { node: 'braces' }, scene: { root: 'scene' } } },
            // @ts-expect-error match may tag its replies json, which readTwoField does not read
            readMatch: { node: readTwoField, inputs: { payload: { node: 'match' } } },
        })
        expect(template.nodes).toBeDefined()
    })

    it('wires an optional port as any other, and takes as optional only a port `run` declares optional', () => {
        const join = codeNode({ version: 1, optional: ['words'], run: ({ words }: { words?: string[]; scene: readonly string[] }) => ({ value: words?.length ?? 0 }) })
        const template = defineTemplate<Roles>()({
            parse: { node: parse, inputs: { scene: { root: 'scene' }, command: { root: 'command' } } },
            readParse: { node: readParse, inputs: { payload: { node: 'parse' } } },
            join: { node: join, inputs: { words: { node: 'readParse' }, scene: { root: 'scene' } } },
        })
        // @ts-expect-error scene is required in run's parameter, so it can't be optional
        codeNode({ version: 1, optional: ['scene'], run: ({ scene }: { words?: string[]; scene: readonly string[] }) => ({ value: scene.length }) })
        const unwired = defineTemplate<Roles>()({
            parse: { node: parse, inputs: { scene: { root: 'scene' }, command: { root: 'command' } } },
            readParse: { node: readParse, inputs: { payload: { node: 'parse' } } },
            // @ts-expect-error an optional port is still wired
            join: { node: join, inputs: { scene: { root: 'scene' } } },
        })
        expect([template.nodes, unwired.nodes]).toBeDefined()
    })
})
