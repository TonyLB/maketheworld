//
// `slotsFor`: the structural walk both sides of a run share (llm/graph/AGENT.md; GH-6). For one run request it answers which nodes will run,
// for which combinations, under which slot keys, in what order, from the template and the request alone, with the facts neither holds (a
// combination's roles, which pins exist, the arm's variants) asked of a context. It reads no records, judges no freshness, and runs nothing.
//
import { canonicalJson, shortHash } from './canonical'
import type { Template } from './template'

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

/** A slot's key: node + variant + combination + shape, the shape in canonical form. */
export type SlotKey = { node: NodeId; variant?: string; combination: string; shape: string }

/** Where a planned slot's port reads from: another planned slot, or a root or pin. */
export type PlannedInput = { slot: SlotKey } | { root: Role } | { golden: NodeId } | { named: NodeId; name: string }

export type PlannedSlot = {
    key: SlotKey
    kind: 'prompt' | 'code'
    list: boolean
    inputs: Record<Port, PlannedInput>
    /** The shape the key was computed from, for reading. */
    shape: Shape
}

/** The facts a walk needs that are in neither the template nor the request: the corpus's, the expectations' and the arm's. */
export type SlotsContext = {
    /** A combination's roles; undefined for a combination that does not exist. */
    roles: (combination: string) => readonly Role[] | undefined
    /** Whether a combination has the pinned golden or named input. */
    hasPin: (combination: string, pin: Pin) => boolean
    /** The variants the arm holds, by node. */
    variants: Readonly<Record<NodeId, readonly string[]>>
}

/** A shape in canonical form: JSON with every object's keys sorted. Two shapes are one key exactly when these are equal. */
export const canonicalShape = (shape: Shape): string => canonicalJson(shape)

/** A slot key as one string, for labelling outputs: node, variant, combination and the shape's hash. */
export const slotId = ({ node, variant, combination, shape }: SlotKey): string =>
    `${node}${variant === undefined ? '' : `@${variant}`}|${combination}|${shortHash(shape)}`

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
                    .filter(([id, pin]) => known(id) && !context.hasPin(combination, pin))
                    .map(([id, pin]) => `combination ${combination} has no ${'golden' in pin ? 'golden' : `named input ${pin.name}`} for ${id}`),
            ]
        }),
    ]
}

/**
 * The slots a run fills, per combination, each after every slot it reads: an order to run in. A node reached by two paths, or needed by
 * two terminals, is one slot; a pinned node stops the walk and gets none. The refusals instead, where the request cannot be planned.
 *
 * The roles check is over every root the template reads, not only the ones the walk reaches: a combination is the full set of root inputs
 * (GH-11).
 */
export const slotsFor = (template: Template, request: RunRequest, context: SlotsContext): { slots: PlannedSlot[] } | { refusals: string[] } => {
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
            const key: SlotKey = { node: id, ...(variant === undefined ? {} : { variant }), combination, shape: canonicalShape(shape) }
            slots.push({ key, ...nodeKind(template, id), inputs: Object.fromEntries(ports.map(([port, { input }]) => [port, input])), shape })
            const result = { source: { node: id, ...(variant === undefined ? {} : { variant }), shape }, input: { slot: key } }
            visited.set(id, result)
            return result
        }
        request.terminals.forEach(visit)
    })
    return { slots }
}
