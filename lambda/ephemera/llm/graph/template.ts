//
// A template: named nodes and their wiring (llm/graph/AGENT.md). Each node names where each of its input ports reads from: another node's
// output, or a corpus role (GH-11). `defineTemplate` checks every edge's types, as the state-seeking machines' `GraphFromNodes` infers a
// template's types from its nodes: a port fed by a node whose output it cannot take, a port left unwired, or a port the node does not have
// is a type error. A producer whose tagged union has a variant its consumer does not take fails the same way.
//
import type { AnyNode, InputsOf, OutputOf } from './nodes'

/** Where one input port reads from: a node's output, or a corpus role. */
export type Wire = { node: string } | { root: string }

/** One node of a template: the node, and its ports' wires, in the order the walk visits them. */
export type TemplateEntry = { node: AnyNode; inputs: Readonly<Record<string, Wire>> }

/** A template's nodes by id, with the corpus roles' types as a phantom. */
export type Template<Nodes extends Record<string, TemplateEntry> = Record<string, TemplateEntry>, Roles = Record<string, unknown>> = {
    nodes: Nodes
    /** Never set: carries the roles' types. */
    roles?: Roles
}

/** The wires a port may take: a node whose output is assignable to it, or a role whose type is. */
type WireFor<Nodes extends Record<string, TemplateEntry>, Roles, T> =
    | { [M in keyof Nodes & string]: [OutputOf<Nodes[M]['node']>] extends [T] ? { node: M } : never }[keyof Nodes & string]
    | { [R in keyof Roles & string]: [Roles[R]] extends [T] ? { root: R } : never }[keyof Roles & string]

/** Each node's wiring as its types allow: every port wired, each from something it can take, and no port the node lacks. */
type CheckedNodes<Nodes extends Record<string, TemplateEntry>, Roles> = {
    [N in keyof Nodes]: {
        node: Nodes[N]['node']
        inputs: { [P in keyof InputsOf<Nodes[N]['node']>]-?: WireFor<Nodes, Roles, InputsOf<Nodes[N]['node']>[P]> }
            & { [P in Exclude<keyof Nodes[N]['inputs'], keyof InputsOf<Nodes[N]['node']>>]: never }
    }
}

/** A template from its nodes, typed against the corpus roles it reads: `defineTemplate<{ scene: Scene; command: string }>()({ … })`. */
export const defineTemplate = <Roles>() => <Nodes extends Record<string, TemplateEntry>>(
    nodes: Nodes & CheckedNodes<Nodes, Roles>,
): Template<Nodes, Roles> => ({ nodes })
