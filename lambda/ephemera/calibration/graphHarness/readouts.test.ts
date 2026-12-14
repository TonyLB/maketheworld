import { codeNode, defineTemplate, promptNode, type PromptOutput } from '../../llm/graph'
import { triageReadouts } from '../oraclePieces/triage/graphReadouts'
import { graphTemplates } from '../graphRun/templates'
import { gradeSlots } from './grade'
import { expectationsFrom, readout, readoutNameProblems, type Provides } from './readouts'
import type { Expectation } from './records'
import { studies } from './studies'

// The type-level checks live in a test because ephemera's ts-jest type-checks tests; a stale `@ts-expect-error` fails this suite.

const config = { model: 'NovaMicro' as const, temperature: 0.1, maxTokens: 10 }
const ask = promptNode({ config, render: ({ word }: { word: string }) => word })
const readKind = codeNode({ version: 1, run: ({ payload }: { payload: PromptOutput }) => ({ value: { kind: payload.reply, extra: 1 } }) })
const readCount = codeNode({ version: 1, run: ({ payload }: { payload: PromptOutput }) => ({ value: payload.reply.length }) })

const readouts = {
    readKind: readout<{ kind: string }>()({ expect: (kind: string) => [{ rubric: { name: 'oneOf', params: { values: [kind], at: 'kind' } } }] }),
    readCount: readout<number>()({
        optional: true,
        expect: (counts: readonly number[]) => counts.map((count) => ({ suffix: `${count}`, rubric: { name: 'oneOf', params: { values: [count] } } })),
    }),
}

const both = defineTemplate<{ word: string }>()({
    ask: { node: ask, inputs: { word: { root: 'word' } } },
    readKind: { node: readKind, inputs: { payload: { node: 'ask' } } },
    readCount: { node: readCount, inputs: { payload: { node: 'ask' } } },
})
const kindAlone = defineTemplate<{ word: string }>()({
    ask: { node: ask, inputs: { word: { root: 'word' } } },
    readKind: { node: readKind, inputs: { payload: { node: 'ask' } } },
})
const countAlone = defineTemplate<{ word: string }>()({
    ask: { node: ask, inputs: { word: { root: 'word' } } },
    readCount: { node: readCount, inputs: { payload: { node: 'ask' } } },
})
const kindAsCount = defineTemplate<{ word: string }>()({
    ask: { node: ask, inputs: { word: { root: 'word' } } },
    readKind: { node: readCount, inputs: { payload: { node: 'ask' } } },
})

describe('a study\'s readouts, checked on its templates', () => {
    it('takes a template with every readout, or with the required ones alone, its output a wider type than the declared', () => {
        const checked: [Provides<typeof both, typeof readouts>, Provides<typeof kindAlone, typeof readouts>] = [true, true]
        expect(checked).toEqual([true, true])
    })

    it('refuses a template lacking a required readout, or whose readout\'s output is not the declared type, naming why', () => {
        // @ts-expect-error: the template has no readKind
        const missing: Provides<typeof countAlone, typeof readouts> = true
        const why: Provides<typeof countAlone, typeof readouts> = 'readout readKind: the template has no node of that name'
        // @ts-expect-error: readKind's output is a number
        const mistyped: Provides<typeof kindAsCount, typeof readouts> = true
        expect([missing, why, mistyped]).toBeTruthy()
    })

    it('checks by name what the types can\'t, since the CLIs name templates: every expectation on a readout, every required readout in each template', () => {
        expect(readoutNameProblems(readouts, [{ id: 'A:readKind', node: 'readKind' }, { id: 'A:byHand' }], { both, kindAlone })).toEqual([])
        expect(readoutNameProblems(readouts, [{ id: 'A:ask', node: 'ask' }], { countAlone })).toEqual([
            'A:ask: ask is not a readout',
            'template countAlone has no node readKind, a required readout',
        ])
    })

    it('holds for every study: its expectations name its readouts, and its templates provide them', () => {
        Object.values(studies).forEach(({ readouts: declared, expectations, templates }) => {
            expect(declared).toBeDefined()
            expect(readoutNameProblems(declared ?? {}, expectations, Object.fromEntries(templates.map((name) => [name, graphTemplates[name]])))).toEqual([])
        })
        expect(Object.entries(triageReadouts).filter(([, { optional }]) => optional === true).map(([node]) => node)).toEqual(['readSuits'])
    })
})

describe('expectations from rows keyed by readout', () => {
    it('makes each row\'s readouts\' expectations in the readouts\' order, ids by node and suffix, and a lookFor as byHand with the lineage', () => {
        expect(expectationsFrom(readouts, {
            'A-1': { expect: { readCount: [3, 4], readKind: 'Yes' }, from: 'OC-1', lookFor: 'the kind' },
            'A-2': { expect: {} },
        })).toEqual([
            { id: 'A-1:readKind', node: 'readKind', combination: 'A-1', rubric: { name: 'oneOf', params: { values: ['Yes'], at: 'kind' } }, from: 'OC-1' },
            { id: 'A-1:readCount:3', node: 'readCount', combination: 'A-1', rubric: { name: 'oneOf', params: { values: [3] } }, from: 'OC-1' },
            { id: 'A-1:readCount:4', node: 'readCount', combination: 'A-1', rubric: { name: 'oneOf', params: { values: [4] } }, from: 'OC-1' },
            { id: 'A-1:byHand', combination: 'A-1', rubric: { name: 'byHand', params: {} }, from: 'OC-1', note: 'the kind' },
        ])
    })

    it('carries a readout expectation\'s note, as a byHand readout on a node gives its look-for', () => {
        const hand = { readPlan: readout<string>()({ expect: (lookFor: string) => [{ rubric: { name: 'byHand', params: {} }, note: lookFor }] }) }
        expect(expectationsFrom(hand, { 'A-1': { expect: { readPlan: 'the grip, then the lift' } } })).toEqual([
            { id: 'A-1:readPlan', node: 'readPlan', combination: 'A-1', rubric: { name: 'byHand', params: {} }, note: 'the grip, then the lift' },
        ])
    })
})

describe('an optional readout a template lacks', () => {
    const expectation = (id: string, node: string): Expectation => ({ id, node, combination: 'A-1', version: 'v1', rubric: { name: 'oneOf', params: { values: [1] } } })

    it('is not provided, counted by readout, never unreached; a required one, or one a template has, is still unreached', () => {
        const graded = gradeSlots(
            { expectations: [expectation('A-1:readCount:1', 'readCount'), expectation('A-1:readCount:2', 'readCount'), expectation('A-1:readKind', 'readKind')], readouts },
            [], ['A-1'], () => undefined, undefined, kindAlone,
        )
        expect(graded.notProvided).toEqual({ readCount: 2 })
        expect(graded.unreached).toEqual(['A-1:readKind: readKind is not reached by the request in A-1'])
        expect(gradeSlots({ expectations: [expectation('A-1:readCount:1', 'readCount')], readouts }, [], ['A-1'], () => undefined, undefined, both))
            .toMatchObject({ notProvided: {}, unreached: ['A-1:readCount:1: readCount is not reached by the request in A-1'] })
    })
})
