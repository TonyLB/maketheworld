//
// The try-to-persist node's wording (AGENT.md beside this file): its instruction, and what each persist tool and its inputs are described as.
// The node's configuration may carry a wording in place of this one, which is how a draft is tried on the harness without a deploy
// (`tryToPersistNode`'s `wording`); with none, the node runs this one, which is what production runs. The tools' names, input schemas,
// handlers and answers are code, not wording.
//

/**
 * What the model is told: the instruction, each tool's description with its inputs', and optionally the names it sees for the inputs
 * (`names`, from the input's name in code to the name shown; `renamedTool`, llm/toolLoop.ts). An input's description is keyed by its code
 * name whatever it is shown as. With no `names`, every input is shown by its code name.
 */
export type PersistWording = {
    instruction: string
    move: { description: string; thing: string; to: string; how: string; names?: Partial<Record<'thing' | 'to' | 'how', string>> }
    finish: { description: string; narration: string; names?: Partial<Record<'narration', string>> }
    cannotRecord: { description: string; reason: string; names?: Partial<Record<'reason', string>> }
}

export const DEFAULT_PERSIST_WORDING: PersistWording = {
    instruction: 'Carry out the player\'s command with the tools. When the moves are made, call `finish` with one sentence saying what happened. If the tools cannot carry it out, call `cannotRecord` with the reason.',
    move: {
        description: 'Moves a thing from wherever it is now to a new place: onto or into another thing, to you, to hold it, or to the floor. What is on or in the moved thing goes with it. Returns the scene after the move, or an error saying why the move was not made.',
        thing: 'The handle of the thing to move, as the scene names it, such as [cup1].',
        to: 'Where it goes: the handle of a thing, such as [table1]; you, to hold it; or the floor.',
        how: 'Whether it goes onto or into the thing it goes to. Needed when it goes to a thing; leave it out for you or the floor.',
    },
    finish: {
        description: 'Ends the command once its moves are made, with one sentence saying what happened. Returns a confirmation, or an error saying what to fix.',
        narration: 'One sentence in the third person saying what happened, naming people and things by their names, not their handles, such as: Ada hangs the lantern on the hook.',
    },
    cannotRecord: {
        description: 'Ends the command without changing anything, when the moves available cannot carry it out.',
        reason: 'Why the moves available cannot carry out the command.',
    },
}

/** Whether a value has a wording's shape: every field a string, and any `names` a map of its tool's inputs to strings. What a draft file must hold. */
export const isPersistWording = (value: unknown): value is PersistWording => {
    const namesOk = (names: unknown, keys: readonly string[]): boolean => names === undefined || (typeof names === 'object' && names !== null
        && Object.entries(names).every(([key, name]) => keys.includes(key) && typeof name === 'string' && name.length > 0))
    const record = (candidate: unknown, keys: readonly string[]): boolean => typeof candidate === 'object' && candidate !== null
        && keys.filter((key) => key !== 'description').every((key) => typeof (candidate as Record<string, unknown>)[key] === 'string')
        && typeof (candidate as Record<string, unknown>).description === 'string'
        && namesOk((candidate as Record<string, unknown>).names, keys.filter((key) => key !== 'description'))
    if (typeof value !== 'object' || value === null) {
        return false
    }
    const { instruction, move, finish, cannotRecord } = value as Record<string, unknown>
    return typeof instruction === 'string'
        && record(move, ['description', 'thing', 'to', 'how'])
        && record(finish, ['description', 'narration'])
        && record(cannotRecord, ['description', 'reason'])
}
