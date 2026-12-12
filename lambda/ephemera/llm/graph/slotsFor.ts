//
// `slotsFor`: the structural walk both sides of a run share (llm/graph/AGENT.md; GH-6). For one run request it answers which nodes will run,
// for which combinations, under which slot keys, in what order, from the template and the request alone, with the facts neither holds (a
// combination's roles, which pins exist, the arm's variants) asked of a context. It reads no records, judges no freshness, and runs nothing.
//
import { canonicalJson, shortHash } from './canonical'
import type { Template, Wire } from './template'

export type NodeId = string
/** An input's name on its node. */
export type Port = string
/** A corpus role (GH-11). */
export type Role = string

/** A supplied output: a node's current golden, or one of its named inputs (GH-4). */
export type Pin = { golden: NodeId } | { named: NodeId; name: string }

export type RunRequest = {
    terminals: readonly NodeId[]
    /** Combination ids (GH-11); a run is split by combination (GH-6). */
    combinations: readonly string[]
    /** The nodes whose outputs are supplied, not run. */
    pins?: Readonly<Record<NodeId, Pin>>
    /** A node's variant; absent means its base. */
    variants?: Readonly<Record<NodeId, string>>
}

/** Where one input comes from, as a shape records it. */
export type Source =
    | { root: Role }
    | { golden: NodeId }
    | { named: NodeId; name: string }
    | { node: NodeId; variant?: string; shape: Shape }

/** A node's shape: each of its ports' sources, recursively back to the roots and pins. */
export type Shape = { [port: Port]: Source }

/**
 * A shape's id: the hash of its one-level record (`ShapeRecord`), which names each upstream node's shape by its id in turn, so the id stands
 * for the whole tree above the node, and two shapes are one exactly when their ids are equal.
 */
export type ShapeId = string

/** Where one input comes from, one level deep: an upstream node named with its variant and its shape's id, not its shape. */
export type ShapeSource =
    | { root: Role }
    | { golden: NodeId }
    | { named: NodeId; name: string }
    | { node: NodeId; variant?: string; shape: ShapeId }

/**
 * A node's shape one level deep: each of its ports' sources, an upstream node's shape by id. What an entry records of its shape; the whole
 * shape is read by following the ids through the upstream entries (each holds its own record), never copied into each entry.
 */
export type ShapeRecord = { [port: Port]: ShapeSource }

/** A slot's key: node + variant + combination + shape, the shape by its id. */
export type SlotKey = { node: NodeId; variant?: string; combination: string; shape: ShapeId }

/** Where a planned slot's port reads from: another planned slot, or a root or pin. */
export type PlannedInput = { slot: SlotKey } | { root: Role } | { golden: NodeId } | { named: NodeId; name: string }

export type PlannedSlot = {
    key: SlotKey
    kind: 'prompt' | 'code'
    list: boolean
    inputs: Record<Port, PlannedInput>
    /** The shape the key was computed from, for reading. */
    shape: Shape
    /** The shape one level deep, whose hash is the key's shape id: what the slot's entry records. */
    record: ShapeRecord
}

/**
 * The list a list node's golden or named input was written over (the pairing check, GH-4): its `over` port, where that port's list came
 * from, and the versions of the goldens in that source, since a shape names goldens without their versions.
 */
export type Over = { port: Port; source: Source; goldenVersions: Readonly<Record<NodeId, number>> }

/** What a walk needs to know of a supplied output: a golden's version, and the list it was written over, where it is a list's. */
export type PinRecord = { version?: number; over?: Over }

/** The facts a walk needs that are in neither the template nor the request: the corpus's, the expectations' and the arm's. */
export type SlotsContext = {
    /** A combination's roles; undefined for a combination that does not exist. */
    roles: (combination: string) => readonly Role[] | undefined
    /** A combination's pinned golden or named input; undefined where it was never provided. */
    pin: (combination: string, pin: Pin) => PinRecord | undefined
    /** The variants the arm holds, by node. */
    variants: Readonly<Record<NodeId, readonly string[]>>
}

/** A shape one level deep: each upstream node's shape replaced by its id. */
export const shapeRecordOf = (shape: Shape): ShapeRecord =>
    Object.fromEntries(Object.entries(shape).map(([port, source]): [Port, ShapeSource] => (
        'node' in source ? [port, { node: source.node, ...(source.variant === undefined ? {} : { variant: source.variant }), shape: shapeId(source.shape) }] : [port, source]
    )))

/** A shape's id: the hash of its record in canonical form (JSON with every object's keys sorted). */
export const shapeId = (shape: Shape): ShapeId => shortHash(canonicalJson(shapeRecordOf(shape)))

/** A slot key as one string, for labelling outputs: node, variant, combination and the shape's id. */
export const slotId = ({ node, variant, combination, shape }: SlotKey): string =>
    `${node}${variant === undefined ? '' : `@${variant}`}|${combination}|${shape}`

/** A source for people: `golden readParse`, `named-B:missed-brace`, or a node with its shape in brackets. */
export const readableSource = (source: Source): string => {
    if ('root' in source) {
        return source.root
    }
    if ('golden' in source) {
        return `golden ${source.golden}`
    }
    if ('named' in source) {
        return `named ${source.named}:${source.name}`
    }
    return `${source.node}${source.variant === undefined ? '' : `@${source.variant}`} (${readableShape(source.shape)})`
}

/** A shape for people: each port as `port <- source`, a root read by a port of its own name as the role alone. */
export const readableShape = (shape: Shape): string =>
    Object.entries(shape)
        .map(([port, source]) => ('root' in source && source.root === port ? port : `${port} <- ${readableSource(source)}`))
        .join(', ')

const pinNode = (pin: Pin): NodeId => ('golden' in pin ? pin.golden : pin.named)

const nodeKind = (template: Template, id: NodeId): { kind: 'prompt' | 'code'; list: boolean } => {
    const { node } = template.nodes[id]
    return node.kind === 'list' ? { kind: node.body.kind, list: true } : { kind: node.kind, list: false }
}

/** A cycle in the template, as the ids along it, or undefined. */
const findCycle = (template: Template): NodeId[] | undefined => {
    const done = new Set<NodeId>()
    const visit = (id: NodeId, stack: NodeId[]): NodeId[] | undefined => {
        if (stack.includes(id)) {
            return [...stack.slice(stack.indexOf(id)), id]
        }
        if (done.has(id) || !(id in template.nodes)) {
            return undefined
        }
        const found = Object.values(template.nodes[id].inputs)
            .map((wire) => ('node' in wire ? visit(wire.node, [...stack, id]) : undefined))
            .find((cycle) => cycle !== undefined)
        done.add(id)
        return found
    }
    return Object.keys(template.nodes).map((id) => visit(id, [])).find((cycle) => cycle !== undefined)
}

/** Every refusal of a request, before any walk: malformed names, unknown variants, missing combinations, roles and pins, and cycles. */
const refusals = (template: Template, request: RunRequest, context: SlotsContext): string[] => {
    const known = (id: NodeId) => id in template.nodes
    const pins = Object.entries(request.pins ?? {})
    const variants = Object.entries(request.variants ?? {})
    const cycle = findCycle(template)
    const unwired = Object.entries(template.nodes).flatMap(([id, { inputs }]) =>
        Object.entries(inputs).flatMap(([port, wire]) => ('node' in wire && !known(wire.node) ? [`${id}.${port} reads ${wire.node}, not in the template`] : [])))
    const roleReads = Object.values(template.nodes).flatMap(({ inputs }) => Object.values(inputs).flatMap((wire) => ('root' in wire ? [wire.root] : [])))
    return [
        ...unwired,
        ...(cycle === undefined ? [] : [`the template has a cycle: ${cycle.join(' -> ')}`]),
        ...request.terminals.filter((id) => !known(id)).map((id) => `terminal ${id} is not in the template`),
        ...pins.filter(([id]) => !known(id)).map(([id]) => `pin on ${id}, not in the template`),
        ...pins.filter(([id, pin]) => known(id) && pinNode(pin) !== id).map(([id, pin]) => `the pin on ${id} names ${pinNode(pin)}`),
        ...variants.filter(([id]) => !known(id)).map(([id]) => `variant on ${id}, not in the template`),
        ...variants
            .filter(([id, variant]) => known(id) && !(context.variants[id] ?? []).includes(variant))
            .map(([id, variant]) => `variant ${variant} of ${id} is not in the arm's configuration`),
        ...request.combinations.flatMap((combination) => {
            const roles = context.roles(combination)
            if (roles === undefined) {
                return [`combination ${combination} does not exist`]
            }
            return [
                ...[...new Set(roleReads)].filter((role) => !roles.includes(role)).map((role) => `combination ${combination} has no ${role}`),
                ...pins
                    .filter(([id, pin]) => known(id) && context.pin(combination, pin) === undefined)
                    .map(([id, pin]) => `combination ${combination} has no ${'golden' in pin ? 'golden' : `named input ${pin.name}`} for ${id}`),
            ]
        }),
    ]
}

/** The goldens a source reads, at any depth. */
const goldensIn = (source: Source): NodeId[] => {
    if ('golden' in source) {
        return [source.golden]
    }
    if ('node' in source) {
        return Object.values(source.shape).flatMap(goldensIn)
    }
    return []
}

/** The nodes a source names, at any depth: the live nodes, and the pinned nodes it stops at. */
const nodesIn = (source: Source): NodeId[] => {
    if ('golden' in source) {
        return [source.golden]
    }
    if ('named' in source) {
        return [source.named]
    }
    if ('node' in source) {
        return [source.node, ...Object.values(source.shape).flatMap(nodesIn)]
    }
    return []
}

/** The source a wire gives under a request's pins and variants, whether or not the run reaches it: the walk's, without its slots. */
const wireSource = (template: Template, request: RunRequest, wire: Wire): Source => {
    if ('root' in wire) {
        return { root: wire.root }
    }
    const pin = request.pins?.[wire.node]
    if (pin !== undefined) {
        return pin
    }
    const variant = request.variants?.[wire.node]
    const shape = Object.fromEntries(Object.entries(template.nodes[wire.node].inputs).map(([port, input]) => [port, wireSource(template, request, input)]))
    return { node: wire.node, ...(variant === undefined ? {} : { variant }), shape }
}

/**
 * The list a list node's output is written over under a request (`Over`, the pairing check's record): its `over` port, the source that
 * port reads in this run, and the versions of the goldens in it. What a golden or named input promoted from that node's entry records, so
 * the pairing check can compare it with a later run's. Undefined for a node that is not a list.
 */
export const overFor = (template: Template, request: RunRequest, context: SlotsContext, node: NodeId, combination: string): Over | undefined => {
    const entry = template.nodes[node]
    if (entry === undefined || entry.node.kind !== 'list') {
        return undefined
    }
    const port = entry.node.over
    const source = wireSource(template, request, entry.inputs[port])
    const goldenVersions = Object.fromEntries([...new Set(goldensIn(source))].flatMap((golden) => {
        const version = context.pin(combination, { golden })?.version
        return version === undefined ? [] : [[golden, version]]
    }))
    return { port, source, goldenVersions }
}

/** A pinned list's golden or named input whose recorded source list is not the one this run would read in its place. */
export type Unpaired = { combination: string; node: NodeId; pin: Pin; over: Over; reads: Source; problem: string }

/**
 * The pairing check (GH-4), structural and reported, not refused: a list node's golden or named input is written over one list;
 * supplied where the run reads its inputs from elsewhere, its elements may not line up with what the run reads beside it. For each pinned
 * node whose record names the list it was written over: the source the template's wire on that port would give in this run, compared with
 * the recorded one, goldens by version too. Where they differ, it is reported only if the run reaches some node of that source (as a slot,
 * or a pin something reads): where nothing in the run reads any of it, nothing is paired with the golden.
 *
 * It is a warning because structure cannot tell whether the lists will line up: holding a golden match while a parse draft varies is a real
 * test where the draft keeps its braces, and meaningless where it changes them, and only the data says which, per combination. The data
 * check is the nodes': a node reading two lists together pairs them by `of` (`zipListed`, `zipWithItems`), refusing that row where they
 * do not line up (the user, 2026-12-11). In production nothing is pinned, so this never arises.
 */
export const unpairedPins = (template: Template, request: RunRequest, context: SlotsContext, slots: readonly PlannedSlot[]): Unpaired[] =>
    request.combinations.flatMap((combination) => {
        const ofCombination = slots.filter(({ key }) => key.combination === combination)
        const reached = new Set<NodeId>([
            ...ofCombination.map(({ key }) => key.node),
            ...ofCombination.flatMap(({ inputs }) => Object.values(inputs).flatMap((input) => ('golden' in input ? [input.golden] : 'named' in input ? [input.named] : []))),
            ...request.terminals.filter((terminal) => request.pins?.[terminal] !== undefined),
        ])
        return Object.entries(request.pins ?? {}).flatMap(([id, pin]): Unpaired[] => {
            const over = context.pin(combination, pin)?.over
            if (over === undefined) {
                return []
            }
            const wire = template.nodes[id].inputs[over.port]
            if (wire === undefined) {
                return [{ combination, node: id, pin, over, reads: over.source, problem: `${id} has no port ${over.port}` }]
            }
            const reads = wireSource(template, request, wire)
            const versions = Object.fromEntries([...new Set(goldensIn(reads))].map((golden) => [golden, context.pin(combination, { golden })?.version]))
            const same = canonicalJson(reads) === canonicalJson(over.source) && canonicalJson(versions) === canonicalJson(over.goldenVersions)
            if (same || !nodesIn(reads).some((node) => reached.has(node))) {
                return []
            }
            const versioned = (source: Source, of: Readonly<Record<NodeId, number | undefined>>) => {
                const named = Object.entries(of).map(([golden, version]) => `${golden} v${version ?? '?'}`)
                return `${readableSource(source)}${named.length === 0 ? '' : ` [${named.join(', ')}]`}`
            }
            return [{
                combination, node: id, pin, over, reads,
                problem: `the ${'golden' in pin ? 'golden' : `named input ${pin.name}`} for ${id} in ${combination} was written over ${over.port} <- ${versioned(over.source, over.goldenVersions)}, and this run reads ${versioned(reads, versions)}`,
            }]
        })
    })

/**
 * The slots a run fills, per combination, each after every slot it reads: an order to run in. A node reached by two paths, or needed by
 * two terminals, is one slot; a pinned node stops the walk and gets none. With them, the pins the pairing check reports (`unpaired`). The
 * refusals instead, where the request cannot be planned.
 *
 * The roles check is over every root the template reads, not only the ones the walk reaches: a combination is the full set of root inputs
 * (GH-11).
 */
export const slotsFor = (template: Template, request: RunRequest, context: SlotsContext): { slots: PlannedSlot[]; unpaired: Unpaired[] } | { refusals: string[] } => {
    const refused = refusals(template, request, context)
    if (refused.length > 0) {
        return { refusals: refused }
    }
    const pins = request.pins ?? {}
    const variants = request.variants ?? {}
    const slots: PlannedSlot[] = []
    request.combinations.forEach((combination) => {
        const visited = new Map<NodeId, { source: Source; input: PlannedInput }>()
        const visit = (id: NodeId): { source: Source; input: PlannedInput } => {
            const seen = visited.get(id)
            if (seen !== undefined) {
                return seen
            }
            if (id in pins) {
                const pin = pins[id]
                const pinned = { source: pin, input: pin }
                visited.set(id, pinned)
                return pinned
            }
            const ports = Object.entries(template.nodes[id].inputs).map(([port, wire]) => {
                const read = 'root' in wire ? { source: { root: wire.root }, input: { root: wire.root } } : visit(wire.node)
                return [port, read] as const
            })
            const shape: Shape = Object.fromEntries(ports.map(([port, { source }]) => [port, source]))
            const variant = variants[id]
            const record = shapeRecordOf(shape)
            const key: SlotKey = { node: id, ...(variant === undefined ? {} : { variant }), combination, shape: shortHash(canonicalJson(record)) }
            slots.push({ key, ...nodeKind(template, id), inputs: Object.fromEntries(ports.map(([port, { input }]) => [port, input])), shape, record })
            const result = { source: { node: id, ...(variant === undefined ? {} : { variant }), shape }, input: { slot: key } }
            visited.set(id, result)
            return result
        }
        request.terminals.forEach(visit)
    })
    return { slots, unpaired: unpairedPins(template, request, context, slots) }
}
