import { mkdtempSync, rmSync } from 'fs'
import { tmpdir } from 'os'
import { join } from 'path'
import type { SlotKey } from '../../llm/graph'
import type { Entry, Measurement } from './records'
import { configHash, pinRecord, recordStore } from './store'

const key = (overrides: Partial<SlotKey> = {}): SlotKey => ({ node: 'readParse', combination: 'T-10', shape: 'a1b2c3d4e5f60718', ...overrides })

const entry = (observedAt: string, overrides: Partial<Entry> = {}): Entry => ({
    key: key(),
    shapeRecord: { payload: { node: 'parse', shape: '0000000000000000' } },
    observedAt,
    kind: 'code',
    list: false,
    output: { value: { braces: [] } },
    consumed: { payload: { entry: key({ node: 'parse', shape: '{}' }), observedAt: '2026-12-11T00:00:00Z' } },
    build: 'b1',
    configuration: { hash: configHash(undefined) },
    codeVersion: 1,
    ...overrides,
})

describe('the record store', () => {
    let root: string
    beforeEach(() => { root = mkdtempSync(join(tmpdir(), 'graphHarness-')) })
    afterEach(() => rmSync(root, { recursive: true, force: true }))

    it('counts golden versions up, keeps the earlier ones as history, and gives the newest as current', () => {
        const store = recordStore(root)
        expect(store.currentGolden('readParse', 'T-10')).toBeUndefined()
        expect(store.writeGolden({ node: 'readParse', combination: 'T-10', output: 'first', contract: { codeVersion: 1 } }).version).toBe(1)
        expect(store.writeGolden({ node: 'readParse', combination: 'T-10', output: 'second', contract: { codeVersion: 2 } }).version).toBe(2)
        expect(store.goldenHistory('readParse', 'T-10').map(({ output }) => output)).toEqual(['first', 'second'])
        expect(store.currentGolden('readParse', 'T-10')).toMatchObject({ version: 2, output: 'second' })
    })

    it('indexes the current goldens and every named input, found by pin', () => {
        const store = recordStore(root)
        store.writeGolden({ node: 'readParse', combination: 'T-10', output: 'first' })
        store.writeGolden({ node: 'readParse', combination: 'T-10', output: 'second' })
        store.writeNamed({ node: 'readParse', combination: 'T-10', name: 'missed-brace', output: 'missed' })
        const index = store.pinIndex()
        expect(index.goldens).toHaveLength(1)
        expect(pinRecord(index, 'T-10', { golden: 'readParse' })).toMatchObject({ version: 2 })
        expect(pinRecord(index, 'T-10', { named: 'readParse', name: 'missed-brace' })).toMatchObject({ output: 'missed' })
        expect(pinRecord(index, 'T-11', { golden: 'readParse' })).toBeUndefined()
        expect(store.readNamed('readParse', 'T-10', 'missed-brace')?.output).toBe('missed')
    })

    it('holds one entry per slot: a new entry replaces the old', () => {
        const store = recordStore(root)
        store.writeEntry('Fm3h', entry('2026-12-11T01:00:00Z'))
        store.writeEntry('Fm3h', entry('2026-12-11T02:00:00Z'))
        expect(store.readEntry('Fm3h', key())?.observedAt).toBe('2026-12-11T02:00:00Z')
        expect(store.workingSet('Fm3h').size).toBe(1)
    })

    it('files a variant\'s entry and another shape\'s in slots of their own', () => {
        const store = recordStore(root)
        store.writeEntry('Fm3h', entry('a'))
        store.writeEntry('Fm3h', entry('b', { key: key({ variant: '7c' }) }))
        store.writeEntry('Fm3h', entry('c', { key: key({ shape: '{"payload":{"golden":"parse"}}' }) }))
        expect(store.readEntry('Fm3h', key({ variant: '7c' }))?.observedAt).toBe('b')
        expect(store.readEntry('Fm3h', key())?.observedAt).toBe('a')
        expect(store.workingSet('Fm3h').size).toBe(3)
        expect(store.readEntry('other', key())).toBeUndefined()
    })

    it('round-trips an arm\'s configurations and its measurements', () => {
        const store = recordStore(root)
        store.writeArmConfig('Fm3h', 'suitability', { base: { texts: 'base' }, variants: { '7c': { texts: 'seven c' } } })
        expect(store.readArmConfig('Fm3h')).toEqual({ suitability: { base: { texts: 'base' }, variants: { '7c': { texts: 'seven c' } } } })
        const measurement: Measurement = {
            id: 'fm3h-r2', arm: 'Fm3h', takenAt: '2026-12-11', label: 'Fm3h r2', kind: 'run', request: { terminals: ['join'] }, combinations: ['T-10'],
            build: 'b1', graded: {}, unfilled: {}, verdicts: [], totals: { route: { right: 1, wrong: 0, ungraded: 0, refused: 0, of: 1 } },
        }
        store.writeMeasurement(measurement)
        expect(store.listMeasurements('Fm3h')).toEqual([measurement])
    })

    it('writes, lists, reads and deletes a sample\'s scratch in the arm\'s sampleScratch/', () => {
        const store = recordStore(root)
        const scratch = { measurement: '20261212T110000Z-s', arm: 'base', takenAt: '2026-12-12T11:00:00.000Z', samples: [{ sample: 0, verdicts: [{ combination: 'S-1', expectation: 'S-1:readEcho', version: 'v1', sample: 0, outcome: 'wrong' as const, given: 'PEARL' }], outputs: [{ slot: 'echo|S-1|x', output: { reply: 'PEARL' } }] }] }
        expect(store.writeSampleScratch(scratch)).toBe(join(root, 'arms', 'base', 'sampleScratch', '20261212T110000Z-s.json'))
        expect(store.listSampleScratch('base')).toEqual(['20261212T110000Z-s'])
        expect(store.readSampleScratch('base', '20261212T110000Z-s')).toEqual(scratch)
        expect(store.listMeasurements('base')).toEqual([])
        store.deleteSampleScratch('base', '20261212T110000Z-s')
        expect(store.listSampleScratch('base')).toEqual([])
        expect(store.readSampleScratch('base', '20261212T110000Z-s')).toBeUndefined()
    })

    it('hashes a configuration by its canonical form', () => {
        expect(configHash({ a: 1, b: 2 })).toBe(configHash({ b: 2, a: 1 }))
        expect(configHash({ a: 1 })).not.toBe(configHash({ a: 2 }))
    })
})
