//
// A securing's shape (the composition plan; calibration AGENT.md, Scene renders): how its two ends stand to each other in the scene's
// hosting, which is what every wording of a securing turns on. A child secured to its host goes wherever the host goes; a host secured
// to its child carries it; two things with neither hosting the other are a pair; and a securing to anything but a thing has no other end
// in the scene.
//
import type { SceneHandle, SceneRelation } from '../../../positions/ludicCache/sceneModel'

export type SecuringShape =
    /** The subject sits on or in the thing it is secured to. */
    | { kind: 'hostedChild'; host: SceneHandle }
    /** The thing the subject is secured to sits on or in the subject. */
    | { kind: 'hostedHost'; child: SceneHandle }
    /** Two things, neither hosting the other. */
    | { kind: 'pair'; other: SceneHandle }
    /** Secured to something that isn't a thing in the scene. */
    | { kind: 'untargeted' }

export type SecuringShapeKind = SecuringShape['kind']

/** The shape of `subject`'s securing `relation`, by the scene's hosts (`hostsOf`). */
export const securingShape = (hosts: ReadonlyMap<SceneHandle, ReadonlySet<SceneHandle>>, subject: SceneHandle, { target }: SceneRelation): SecuringShape => {
    if (target.kind !== 'thing') {
        return { kind: 'untargeted' }
    }
    if (hosts.get(subject)?.has(target.handle)) {
        return { kind: 'hostedChild', host: target.handle }
    }
    if (hosts.get(target.handle)?.has(subject)) {
        return { kind: 'hostedHost', child: target.handle }
    }
    return { kind: 'pair', other: target.handle }
}

/** The host and child of a hosted shape: the pair whose child a securing carries with its host. */
export const hostedPair = (subject: SceneHandle, shape: SecuringShape): { host: SceneHandle; child: SceneHandle } | undefined => {
    switch (shape.kind) {
        case 'hostedChild': return { host: shape.host, child: subject }
        case 'hostedHost': return { host: subject, child: shape.child }
        default: return undefined
    }
}
