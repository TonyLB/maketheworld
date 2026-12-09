//
// The explicit render's line-level wording (calibration AGENT.md, Scene renders), which the item assembler
// (`explicitItem.ts`) words its fixed sections with: each thing's own place, what sits on or in it, the carry sentence, and "in
// everything the scene doesn't say". The shapes the explicit render doesn't render yet (a join, a spread thing, Concepts) throw, rather
// than render a guess.
//
import type { SceneEntry, SceneHandle, SceneModel } from '../../../positions/ludicCache/sceneModel'
import { listWords, sceneEntries } from '../renderSceneRegisters'
import { bracket, hostingClause, roomRef } from '../sceneWording'

/** A thing with its own place in words, and whether the player holds it. */
export type Placed = { entry: SceneEntry; place: string; held: boolean }

/** Every entry with its own place in words, in walk order: contents, then what is held. */
export const placed = (scene: SceneModel): Placed[] => {
    const walk = (entries: readonly SceneEntry[], target: string, held: boolean): Placed[] => entries.flatMap((entry) => [
        { entry, place: held ? 'held by you' : hostingClause(entry.hostingKind, target), held },
        ...walk(entry.children, bracket(entry.handle), false),
    ])
    return [...walk(scene.contents, roomRef(scene), false), ...walk(scene.held, 'you', true)]
}

export const refuseUnprobed = (scene: SceneModel): void => {
    if (scene.concepts.length > 0) {
        throw new Error('The explicit render doesn\'t render Concepts yet')
    }
    sceneEntries(scene).forEach((entry) => {
        if (entry.kind === 'join') {
            throw new Error(`The explicit render doesn't render a join yet ([${entry.handle}])`)
        }
        if (entry.elsewhere.length > 0) {
            throw new Error(`The explicit render doesn't render a spread thing yet ([${entry.handle}])`)
        }
    })
}

const isAre = (count: number): string => (count === 1 ? 'is' : 'are')

/** What sits on or in a thing, one sentence per hosting kind, in the order the kinds first appear. */
export const childGroups = (children: readonly SceneEntry[]): { hostingKind: SceneEntry['hostingKind']; handles: SceneHandle[] }[] => children.reduce<{ hostingKind: SceneEntry['hostingKind']; handles: SceneHandle[] }[]>(
    (groups, { hostingKind, handle }) => {
        const index = groups.findIndex((group) => group.hostingKind === hostingKind)
        return index >= 0
            ? groups.map((group, at) => (at === index ? { ...group, handles: [...group.handles, handle] } : group))
            : [...groups, { hostingKind, handles: [handle] }]
    },
    [],
)

/**
 * The carry line for one kind of hosting, less the children a securing carries, or none for a kind that doesn't carry (a part, a section).
 * With its exception, "…, unless the motion slides or tips it off" (or "spills it out"), by default; `plain`, the fact alone, "When [saucer1]
 * moves, what is on it moves with it." (the user, 2026-11-30: the exception names our fixtures' own mishaps and says nothing a reader can use).
 */
export const carrySentence = (host: SceneHandle, hostingKind: SceneEntry['hostingKind'], handles: readonly SceneHandle[], carried: ReadonlySet<SceneHandle>, plain = false): string[] => {
    if (hostingKind === 'PartOf' || hostingKind === 'SectionOf') {
        return []
    }
    const on = hostingKind === 'On'
    const loose = handles.filter((handle) => !carried.has(handle))
    if (loose.length === 0) {
        return []
    }
    const one = loose.length === 1
    const [what, verb, pronoun] = loose.length === handles.length
        ? [`what is ${on ? 'on' : 'in'} it`, 'moves', 'it']
        : [listWords(loose.map(bracket)), one ? 'moves' : 'move', one ? 'it' : 'them']
    return [plain ? `When ${bracket(host)} moves, ${what} ${verb} with it.` : `When ${bracket(host)} moves, ${what} ${verb} with it, unless the motion ${on ? `slides or tips ${pronoun} off` : `spills ${pronoun} out`}.`]
}

export const groupSentence = ({ hostingKind, handles }: { hostingKind: SceneEntry['hostingKind']; handles: SceneHandle[] }): string => {
    const list = listWords(handles.map(bracket))
    switch (hostingKind) {
        case 'On': return `On it ${isAre(handles.length)} ${list}.`
        case 'PartOf':
        case 'SectionOf': return `${list} ${isAre(handles.length)} ${hostingClause(hostingKind, 'it')}.`
        default: return `In it ${isAre(handles.length)} ${list}.`
    }
}

/** "an ordinary small round tea table": the gloss without its article, or the name lowercased, or the kind. */
export const ordinary = (scene: SceneModel, handle: SceneHandle): string => {
    const { gloss, name, kind } = scene.things[handle]
    const what = gloss !== undefined ? gloss.replace(/^(?:a|an|the)\s+/i, '') : (name ?? kind).toLowerCase()
    return `an ordinary ${what}`
}
