//
// The try-to-persist study's rubric (calibration/graphHarness/AGENT.md, "Studies"; oracleLoop stage 3): a run graded on where it left
// things, not on how it got there. What only the trace shows (a refused call first, a finish before the moves' answers) is read, not graded.
//
import type { Rubric } from '../../graphHarness/rubrics'
import type { PersistPlacement } from './template'

/** What a case accepts: how the run ends and, for an `act`, every thing it may move, each with the places it may end in. */
export type PersistEndParams = { kind: PersistPlacement['kind']; placed?: Readonly<Record<string, readonly string[]>> }

/**
 * `persistEnd`: right where the run ended as the case accepts and, for an `act`, moved exactly the listed things, each to an accepted
 * place. A thing moved that isn't listed is wrong: the executor moved more than it was handed.
 */
export const persistEnd: Rubric = (params, value) => {
    const { kind, placed: accepted = {} } = params as PersistEndParams
    const given = value as PersistPlacement
    if (given?.kind !== kind) {
        return { outcome: 'wrong', note: `ended ${given?.kind ?? 'with no reading'}, accepted ${kind}` }
    }
    if (kind !== 'act') {
        return { outcome: 'right' }
    }
    const placed = given.placed ?? {}
    const misses = [
        ...Object.entries(accepted).flatMap(([thing, places]) => {
            const place = placed[thing]
            if (place === undefined) {
                return [`${thing} not moved, accepted ${places.join(' or ')}`]
            }
            return places.includes(place) ? [] : [`${thing} ${place}, accepted ${places.join(' or ')}`]
        }),
        ...Object.entries(placed).filter(([thing]) => !(thing in accepted)).map(([thing, place]) => `${thing} moved (${place}), not listed`),
    ]
    return misses.length === 0 ? { outcome: 'right' } : { outcome: 'wrong', note: misses.join('; ') }
}

export const tryToPersistRubrics = { persistEnd }
