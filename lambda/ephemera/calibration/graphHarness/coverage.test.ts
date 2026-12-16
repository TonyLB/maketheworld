import { mkdtempSync, rmSync } from 'fs'
import { tmpdir } from 'os'
import { join } from 'path'
import { codeNode, list, promptNode, slotId, slotsFor, type Over, type PlannedSlot, type Template } from '../../llm/graph'
import { slotsContext, type StudyRecords } from './context'
import { codeEntryStanding, coverage } from './coverage'
import type { Corpus, Entry } from './records'
import { configHash, recordStore } from './store'

// A small template of Fm3h's form: parse, its reader, the brace list, a list prompt and its reader, and a fold that reads the parse beside
// the list, so a golden list paired with another parse matters.
const config = { model: 'NovaMicro' as const, temperature: 0.1, maxTokens: 10 }
const template: Template = {
    nodes: {
        parse: { node: promptNode({ config, render: () => '' }), inputs: { scene: { root: 'scene' }, command: { root: 'command' } } },
        readParse: { node: codeNode({ version: 2, run: () => ({ value: null }) }), inputs: { payload: { node: 'parse' } } },
        braces: { node: codeNode({ version: 1, run: () => ({ value: null }) }), inputs: { parse: { node: 'readParse' } } },
        match: { node: list(promptNode({ config, render: (_: { brace: unknown }) => '' }), 'brace'), inputs: { brace: { node: 'braces' } } },
        readMatch: { node: list(codeNode({ version: 1, run: (_: { payload: unknown }) => ({ value: null }) }), 'payload'), inputs: { payload: { node: 'match' } } },
        fold: { node: codeNode({ version: 1, config: { by: 'tag' }, run: () => ({ value: null }) }), inputs: { entries: { node: 'readMatch' }, parse: { node: 'readParse' } } },
    },
}

const corpus: Corpus = {
    elements: {
        teaTable: { id: 'teaTable', kind: 'scene', version: 'v1', content: { fixture: 'teaTable' } },
        'T-10': { id: 'T-10', kind: 'command', version: 'v1', content: 'pour tea into the cup' },
        'T-11': { id: 'T-11', kind: 'command', version: 'v1', content: 'pour tea into the saucer' },
    },
    combinations: {
        'T-10': { id: 'T-10', roles: { scene: 'teaTable', command: 'T-10' } },
        'T-11': { id: 'T-11', roles: { scene: 'teaTable', command: 'T-11' } },
    },
}

// readMatch's golden, written over match's list on golden readParse v1's braces.
const overParseV1: Over = {
    port: 'payload',
    source: { node: 'match', shape: { brace: { node: 'braces', shape: { parse: { golden: 'readParse' } } } } },
    goldenVersions: { readParse: 1 },
}

describe('graph harness records', () => {
    let root: string
    beforeEach(() => { root = mkdtempSync(join(tmpdir(), 'graphHarness-')) })
    afterEach(() => rmSync(root, { recursive: true, force: true }))

    const records = (): StudyRecords => {
        const store = recordStore(root)
        return { corpus, pins: store.pinIndex(), config: store.readArmConfig('Fm3h') }
    }

    describe('the real SlotsContext', () => {
        it('answers roles from the corpus, pins from the goldens and named inputs, and variants from the arm\'s config', () => {
            const store = recordStore(root)
            store.writeGolden({ node: 'readParse', combination: 'T-10', output: 'first' })
            store.writeGolden({ node: 'readMatch', combination: 'T-10', output: [], over: overParseV1 })
            store.writeNamed({ node: 'readParse', combination: 'T-11', name: 'missed-brace', output: 'missed' })
            store.writeArmConfig('Fm3h', 'match', { variants: { '7c': {}, '7d': {} } })
            const context = slotsContext(records())
            expect(context.roles('T-10')).toEqual(['scene', 'command'])
            expect(context.roles('T-99')).toBeUndefined()
            expect(context.pin('T-10', { golden: 'readParse' })).toEqual({ version: 1 })
            expect(context.pin('T-10', { golden: 'readMatch' })).toEqual({ version: 1, over: overParseV1 })
            expect(context.pin('T-11', { named: 'readParse', name: 'missed-brace' })).toEqual({})
            expect(context.pin('T-11', { golden: 'readParse' })).toBeUndefined()
            expect(context.variants).toEqual({ match: ['7c', '7d'] })
        })
    })

    describe('the coverage report', () => {
        it('tells pins apart: valid, stale by contract, never provided, unpaired', () => {
            const store = recordStore(root)
            store.writeGolden({ node: 'readParse', combination: 'T-10', output: 'v1', contract: { codeVersion: 2 } })
            store.writeGolden({ node: 'readParse', combination: 'T-10', output: 'v2', contract: { codeVersion: 2 } })
            store.writeGolden({ node: 'readMatch', combination: 'T-10', output: [], contract: { codeVersion: 1 }, over: overParseV1 })
            store.writeGolden({ node: 'readParse', combination: 'T-11', output: 'old', contract: { codeVersion: 1 } })
            const report = coverage(template, { terminals: ['fold'], combinations: ['T-10', 'T-11'], pins: { readParse: { golden: 'readParse' }, readMatch: { golden: 'readMatch' } } }, records(), new Map())
            if ('refusals' in report) {
                throw new Error(report.refusals.join('; '))
            }
            expect(report.pins.map(({ combination, node, status }) => `${combination} ${node} ${status}`)).toEqual([
                'T-10 readParse valid',
                'T-10 readMatch unpaired',
                'T-11 readParse staleByContract',
                'T-11 readMatch neverProvided',
            ])
            expect(report.counts.pins).toEqual({ valid: 1, staleByContract: 1, neverProvided: 1, unpaired: 1 })
            expect(report.pins[1].reasons[0]).toContain('(parse <- golden readParse)) [readParse v1], and this run reads match (brace <- braces (parse <- golden readParse)) [readParse v2]')
            expect(report.slots.map(({ key, status }) => `${key.node} ${key.combination} ${status}`)).toEqual(['fold T-10 noEntry', 'fold T-11 noEntry'])
        })

        it('tells slots apart: no entry, fresh, stale by contract, stale by shape, and a prompt entry unchecked', () => {
            const request = { terminals: ['fold'], combinations: ['T-10'] }
            const planned = slotsFor(template, request, slotsContext(records()))
            if ('refusals' in planned) {
                throw new Error(planned.refusals.join('; '))
            }
            const slotOf = (node: string) => planned.slots.find(({ key }) => key.node === node) as PlannedSlot
            const entry = (node: string, overrides: Partial<Entry>): Entry => ({
                key: slotOf(node).key, shapeRecord: slotOf(node).record, observedAt: `${node}-1`, kind: slotOf(node).kind, list: slotOf(node).list, output: { value: null },
                consumed: {}, build: 'b1', configuration: { hash: configHash(undefined) }, ...overrides,
            })
            const upstream = (node: string, observedAt = `${node}-1`) => ({ entry: slotOf(node).key, observedAt })
            const entries = [
                entry('parse', { consumed: { scene: { root: 'scene', element: 'teaTable', version: 'v1' }, command: { root: 'command', element: 'T-10', version: 'v1' } } }),
                entry('readParse', { codeVersion: 2, consumed: { payload: upstream('parse') } }),
                entry('braces', { codeVersion: 0, consumed: { parse: upstream('readParse') } }),
                entry('readMatch', { codeVersion: 1, consumed: { payload: upstream('match') } }),
                entry('fold', { codeVersion: 1, consumed: { entries: upstream('readMatch'), parse: upstream('readParse') } }),
            ]
            const report = coverage(template, request, records(), new Map(entries.map((found) => [slotId(found.key), found])))
            if ('refusals' in report) {
                throw new Error(report.refusals.join('; '))
            }
            expect(report.slots.map(({ key, status }) => `${key.node} ${status}`)).toEqual([
                'parse unchecked', 'readParse fresh', 'braces staleByContract', 'match noEntry', 'readMatch staleByShape', 'fold staleByContract',
            ])
            expect(report.slots[2].reasons).toEqual(['code version 0, now 1'])
            expect(report.slots[4].reasons[0]).toMatch(/^payload: entry match\|T-10\|.* no longer holds$/)
            expect(report.slots[5].reasons).toEqual([`configuration ${configHash(undefined)}, now ${configHash({ by: 'tag' })}`])
            expect(report.slots[1].readable).toBe('readParse in T-10: payload <- parse (scene, command)')
            expect(report.counts.slots).toEqual({ noEntry: 1, fresh: 1, staleByContract: 2, staleByShape: 1, staleByRender: 0, unchecked: 1 })
        })

        it('still refuses what is malformed', () => {
            expect(coverage(template, { terminals: ['nope'], combinations: ['T-10'] }, records(), new Map())).toEqual({ refusals: ['terminal nope is not in the template'] })
        })
    })
})

describe('code-entry freshness', () => {
    const base: Entry = {
        key: { node: 'join', combination: 'T-10', shape: '0000000000000000' }, shapeRecord: {}, observedAt: 'now', kind: 'code', list: false, output: { value: 'Defer' },
        consumed: { scene: { root: 'scene', element: 'teaTable', version: 'v1' }, grounding: { golden: 'buildGrounding', version: 3 } },
        build: 'b1', configuration: { hash: 'h' }, codeVersion: 4,
    }
    const holdsAll = () => true

    it('is fresh while its version, configuration and everything it consumed still hold', () => {
        expect(codeEntryStanding(base, { codeVersion: 4, configHash: 'h', holds: holdsAll })).toEqual({ status: 'fresh', reasons: [] })
    })

    it('is stale by contract on a new code version or configuration', () => {
        expect(codeEntryStanding(base, { codeVersion: 5, configHash: 'h', holds: holdsAll }).status).toBe('staleByContract')
        expect(codeEntryStanding(base, { codeVersion: 4, configHash: 'other', holds: holdsAll }).status).toBe('staleByContract')
    })

    it('is stale by shape when an element was edited or a golden moved on', () => {
        expect(codeEntryStanding(base, { codeVersion: 4, configHash: 'h', holds: (ref) => !('root' in ref) })).toEqual({
            status: 'staleByShape', reasons: ['scene: scene teaTable@v1 no longer holds'],
        })
        expect(codeEntryStanding(base, { codeVersion: 4, configHash: 'h', holds: (ref) => !('golden' in ref) }).reasons).toEqual([
            'grounding: golden buildGrounding v3 no longer holds',
        ])
    })
})
