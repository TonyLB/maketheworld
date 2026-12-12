import { codeNode, list, promptNode } from './nodes'
import { canonicalJson, shortHash } from './canonical'
import { readableShape, shapeId, shapeRecordOf, slotsFor, type PlannedSlot, type SlotsContext } from './slotsFor'
import type { Template } from './template'

// Template Fm3h as the model drew it (AGENT.graphHarness.model.md, "A worked example"), with stub bodies: only the wiring matters to the
// walk. These port names are the ones step 2 fixed.
const config = { model: 'NovaMicro' as const, temperature: 0.1, maxTokens: 10 }
const prompt = promptNode({ config, render: () => '' })
const code = codeNode({ version: 1, run: () => ({ value: null }) })
const listPrompt = list(promptNode({ config, render: (_: { brace: unknown }) => '' }), 'brace')
const listCode = list(codeNode({ version: 1, run: (_: { payload: unknown }) => ({ value: null }) }), 'payload')

const fm3h: Template = {
    nodes: {
        join: { node: code, inputs: { branch: { node: 'readBranch' }, grounding: { node: 'buildGrounding' }, reach: { node: 'readReach' }, scene: { root: 'scene' } } },
        branch: { node: prompt, inputs: { scene: { root: 'scene' }, command: { root: 'command' } } },
        readBranch: { node: code, inputs: { payload: { node: 'branch' } } },
        reach: { node: prompt, inputs: { scene: { root: 'scene' }, command: { root: 'command' } } },
        readReach: { node: code, inputs: { payload: { node: 'reach' } } },
        parse: { node: prompt, inputs: { scene: { root: 'scene' }, command: { root: 'command' } } },
        readParse: { node: code, inputs: { payload: { node: 'parse' } } },
        braces: { node: code, inputs: { parse: { node: 'readParse' } } },
        match: { node: listPrompt, inputs: { brace: { node: 'braces' } } },
        readMatch: { node: listCode, inputs: { payload: { node: 'match' } } },
        matched: { node: code, inputs: { entries: { node: 'readMatch' } } },
        suitability: { node: listPrompt, inputs: { brace: { node: 'matched' } } },
        readSuits: { node: listCode, inputs: { payload: { node: 'suitability' } } },
        fold: { node: code, inputs: { entries: { node: 'readMatch' }, verdicts: { node: 'readSuits' } } },
        buildGrounding: {
            node: code,
            inputs: {
                parse: { node: 'readParse' }, entries: { node: 'fold' }, matchRenders: { node: 'match' }, suitabilityRenders: { node: 'suitability' }, scene: { root: 'scene' },
            },
        },
    },
}

const context = (overrides: Partial<SlotsContext> = {}): SlotsContext => ({
    roles: (combination) => (['T-10', 'T-11'].includes(combination) ? ['scene', 'command'] : undefined),
    pin: (combination, pin) => (combination === 'T-10' && 'golden' in pin && pin.golden === 'readParse' ? { version: 1 } : undefined),
    variants: { suitability: ['7c'] },
    ...overrides,
})

const planned = (result: ReturnType<typeof slotsFor>): PlannedSlot[] => {
    if ('refusals' in result) {
        throw new Error(result.refusals.join('; '))
    }
    return result.slots
}

const label = ({ key }: PlannedSlot) => `${key.node}${key.variant === undefined ? '' : `@${key.variant}`}`

describe('slotsFor, the model\'s worked example: Fm3h, T-10, to join', () => {
    const slots = planned(slotsFor(fm3h, { terminals: ['join'], combinations: ['T-10'], variants: { suitability: '7c' } }, context()))

    it('plans fifteen slots, each after the slots it reads', () => {
        expect(slots.map(label)).toEqual([
            'branch', 'readBranch', 'parse', 'readParse', 'braces', 'match', 'readMatch', 'matched',
            'suitability@7c', 'readSuits', 'fold', 'buildGrounding', 'reach', 'readReach', 'join',
        ])
    })

    it('marks the five prompt slots and the four list slots', () => {
        expect(slots.flatMap((slot, index) => (slot.kind === 'prompt' ? [index + 1] : []))).toEqual([1, 3, 6, 9, 13])
        expect(slots.filter(({ list: isList }) => isList).map(label)).toEqual(['match', 'readMatch', 'suitability@7c', 'readSuits'])
    })

    it('gives readSuits the readable shape the model wrote', () => {
        const readSuits = slots.find(({ key }) => key.node === 'readSuits')
        expect(readableShape(readSuits?.shape ?? {})).toBe(
            'payload <- suitability@7c (brace <- matched (entries <- readMatch (payload <- match (brace <- braces (parse <- readParse (payload <- parse (scene, command)))))))',
        )
    })

    it('names each port\'s input: the slot it reads, or its root', () => {
        const buildGrounding = slots.find(({ key }) => key.node === 'buildGrounding')
        const keyOf = (node: string) => slots.find(({ key }) => key.node === node)?.key
        expect(buildGrounding?.inputs).toEqual({
            parse: { slot: keyOf('readParse') },
            entries: { slot: keyOf('fold') },
            matchRenders: { slot: keyOf('match') },
            suitabilityRenders: { slot: keyOf('suitability') },
            scene: { root: 'scene' },
        })
    })

    it('stops at a pin: parse and readParse drop out, and every shape below says golden readParse', () => {
        const pinned = planned(slotsFor(
            fm3h,
            { terminals: ['join'], combinations: ['T-10'], variants: { suitability: '7c' }, pins: { readParse: { golden: 'readParse' } } },
            context(),
        ))
        expect(pinned.map(label)).toEqual([
            'branch', 'readBranch', 'braces', 'match', 'readMatch', 'matched', 'suitability@7c', 'readSuits', 'fold', 'buildGrounding', 'reach', 'readReach', 'join',
        ])
        const braces = pinned.find(({ key }) => key.node === 'braces')
        expect(readableShape(braces?.shape ?? {})).toBe('parse <- golden readParse')
        expect(braces?.inputs).toEqual({ parse: { golden: 'readParse' } })
        expect(braces?.record).toEqual({ parse: { golden: 'readParse' } })
        expect(braces?.key.shape).toBe(shortHash('{"parse":{"golden":"readParse"}}'))
        const keys = (of: PlannedSlot[]) => new Map(of.map((slot) => [slot.key.node, slot.key.shape]))
        const live = keys(slots)
        const onGolden = keys(pinned)
        ;['braces', 'match', 'readSuits', 'join'].forEach((node) => expect(onGolden.get(node)).not.toBe(live.get(node)))
        ;['branch', 'readReach'].forEach((node) => expect(onGolden.get(node)).toBe(live.get(node)))
    })
})

describe('slotsFor, terminals and combinations', () => {
    it('shares one slot between two terminals that need the same node', () => {
        const slots = planned(slotsFor(fm3h, { terminals: ['readMatch', 'fold'], combinations: ['T-10'], variants: { suitability: '7c' } }, context()))
        expect(slots.filter(({ key }) => key.node === 'readMatch')).toHaveLength(1)
        expect(slots.map(label)).toEqual(['parse', 'readParse', 'braces', 'match', 'readMatch', 'matched', 'suitability@7c', 'readSuits', 'fold'])
    })

    it('gives a pinned terminal no slot', () => {
        expect(planned(slotsFor(fm3h, { terminals: ['readParse'], combinations: ['T-10'], pins: { readParse: { golden: 'readParse' } } }, context()))).toEqual([])
    })

    it('plans each combination on its own, with the same shapes', () => {
        const slots = planned(slotsFor(fm3h, { terminals: ['readParse'], combinations: ['T-10', 'T-11'] }, context()))
        expect(slots.map(({ key }) => `${key.node}|${key.combination}`)).toEqual(['parse|T-10', 'readParse|T-10', 'parse|T-11', 'readParse|T-11'])
        expect(slots[1].key.shape).toBe(slots[3].key.shape)
    })

    it('names a named input by its name in the shape', () => {
        const slots = planned(slotsFor(
            fm3h,
            { terminals: ['braces'], combinations: ['T-10'], pins: { readParse: { named: 'readParse', name: 'missed-brace' } } },
            context({ pin: () => ({}) }),
        ))
        expect(readableShape(slots[0].shape)).toBe('parse <- named readParse:missed-brace')
    })
})

describe('shape records and ids', () => {
    const slots = planned(slotsFor(fm3h, { terminals: ['join'], combinations: ['T-10'] }, context()))
    const byNode = (of: PlannedSlot[]) => new Map(of.map((slot) => [slot.key.node, slot]))

    it('record one level: an upstream node by its shape id, never its shape', () => {
        const join = byNode(slots).get('join')
        const readBranch = byNode(slots).get('readBranch')
        expect(join?.record.branch).toEqual({ node: 'readBranch', shape: readBranch?.key.shape })
        expect(join?.record.scene).toEqual({ root: 'scene' })
        expect(JSON.stringify(join?.record)).not.toContain('"payload"')
    })

    it('give each slot the hash of its record as its key\'s shape, the same as the id of its full shape', () => {
        slots.forEach((slot) => {
            expect(slot.key.shape).toBe(shortHash(canonicalJson(slot.record)))
            expect(slot.key.shape).toBe(shapeId(slot.shape))
            expect(slot.record).toEqual(shapeRecordOf(slot.shape))
        })
    })

    it('are the same whatever the key order', () => {
        expect(shapeId({ b: { root: 'scene' }, a: { node: 'x', shape: { z: { root: 'command' }, y: { golden: 'g' } } } }))
            .toBe(shapeId({ a: { shape: { y: { golden: 'g' }, z: { root: 'command' } }, node: 'x' }, b: { root: 'scene' } }))
    })

    it('change all the way down under a variant upstream, though the nodes below it are wired the same; a node beside it keeps its id', () => {
        const onVariant = byNode(planned(slotsFor(fm3h, { terminals: ['join'], combinations: ['T-10'], variants: { suitability: '7c' } }, context())))
        const base = byNode(slots)
        ;['readSuits', 'fold', 'buildGrounding', 'join'].forEach((node) => expect(onVariant.get(node)?.key.shape).not.toBe(base.get(node)?.key.shape))
        ;['parse', 'match', 'readMatch', 'readBranch', 'readReach'].forEach((node) => expect(onVariant.get(node)?.key.shape).toBe(base.get(node)?.key.shape))
        expect(Object.keys(onVariant.get('fold')?.record ?? {})).toEqual(Object.keys(base.get('fold')?.record ?? {}))
    })
})

describe('slotsFor refusals, before any walk', () => {
    const refusalsOf = (result: ReturnType<typeof slotsFor>) => ('refusals' in result ? result.refusals : [])

    it('refuses names not in the template', () => {
        expect(refusalsOf(slotsFor(fm3h, { terminals: ['nope'], combinations: ['T-10'], pins: { gone: { golden: 'gone' } }, variants: { missing: 'x' } }, context())))
            .toEqual(['terminal nope is not in the template', 'pin on gone, not in the template', 'variant on missing, not in the template'])
    })

    it('refuses a variant the arm does not hold, and a pin naming another node', () => {
        expect(refusalsOf(slotsFor(fm3h, { terminals: ['join'], combinations: ['T-10'], variants: { match: '7c' }, pins: { braces: { golden: 'readParse' } } }, context())))
            .toEqual(['the pin on braces names readParse', 'variant 7c of match is not in the arm\'s configuration'])
    })

    it('refuses a combination that does not exist, one missing a role, and a pin a combination lacks', () => {
        const roles = (combination: string) => ({ 'T-10': ['scene', 'command'], 'T-11': ['scene'] } as Record<string, string[]>)[combination]
        expect(refusalsOf(slotsFor(
            fm3h,
            { terminals: ['join'], combinations: ['T-10', 'T-11', 'T-99'], pins: { readParse: { golden: 'readParse' } } },
            context({ roles }),
        ))).toEqual([
            'combination T-11 has no command',
            'combination T-11 has no golden for readParse',
            'combination T-99 does not exist',
        ])
    })

    it('refuses a cycle, and a wire to a node not in the template', () => {
        const cyclic: Template = {
            nodes: {
                a: { node: code, inputs: { from: { node: 'b' } } },
                b: { node: code, inputs: { from: { node: 'a' }, other: { node: 'ghost' } } },
            },
        }
        expect(refusalsOf(slotsFor(cyclic, { terminals: ['a'], combinations: ['T-10'] }, context())))
            .toEqual(['b.other reads ghost, not in the template', 'the template has a cycle: a -> b -> a'])
    })
})

describe('the pairing check: a pinned list\'s golden against the list the run reads beside it, reported, not refused', () => {
    // A golden readMatch, written over match's list on golden readParse v2's braces.
    const over = {
        port: 'payload',
        source: { node: 'match', shape: { brace: { node: 'braces', shape: { parse: { golden: 'readParse' } } } } },
        goldenVersions: { readParse: 2 },
    }
    const pairing = (parseVersion: number) => context({
        pin: (_, pin) => {
            if ('golden' in pin && pin.golden === 'readParse') {
                return { version: parseVersion }
            }
            return 'golden' in pin && pin.golden === 'readMatch' ? { version: 1, over } : undefined
        },
    })
    const pins = { readParse: { golden: 'readParse' }, readMatch: { golden: 'readMatch' } }
    const unpaired = (result: ReturnType<typeof slotsFor>) => {
        if ('refusals' in result) {
            throw new Error(result.refusals.join('; '))
        }
        return result.unpaired.map(({ problem }) => problem)
    }

    it('reports it where the run reads match over another version of the golden parse (buildGrounding reads match), and still plans the run', () => {
        const result = slotsFor(fm3h, { terminals: ['join'], combinations: ['T-10'], pins }, pairing(3))
        expect(unpaired(result)).toEqual([
            'the golden for readMatch in T-10 was written over payload <- match (brace <- braces (parse <- golden readParse)) [readParse v2], and this run reads match (brace <- braces (parse <- golden readParse)) [readParse v3]',
        ])
        expect(planned(result).map(label)).toContain('join')
    })

    it('reports it where the run reads match over live parse: a parse draft tuned with match held, which the data shows lines up or not', () => {
        const result = slotsFor(fm3h, { terminals: ['join'], combinations: ['T-10'], pins: { readMatch: { golden: 'readMatch' } } }, pairing(2))
        expect(unpaired(result)[0]).toMatch(/and this run reads match \(brace <- braces \(parse <- readParse \(payload <- parse/)
    })

    it('reports nothing where the run reaches nothing of that source: to fold, neither match, braces nor the golden parse is read', () => {
        expect(unpaired(slotsFor(fm3h, { terminals: ['fold'], combinations: ['T-10'], pins }, pairing(3)))).toEqual([])
    })

    it('reports nothing where the list read is the one it was written over, at the same versions', () => {
        expect(unpaired(slotsFor(fm3h, { terminals: ['join'], combinations: ['T-10'], pins }, pairing(2)))).toEqual([])
    })
})
