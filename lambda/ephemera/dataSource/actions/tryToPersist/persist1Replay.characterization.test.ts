//
// Pins the persist tools' replies to `persist1`'s moves on the fixture world (persist1ReplayTestFixtures.ts). Written before the tools read
// their graphs on demand (steelThreadPipeline Slice 2), so the snapshot is what the whole-world tools answered: it must not change.
//
import { sceneFixture } from '../../positions/ludicCache/sceneFixtures'
import { PERSIST1_REPLAY, replayCase } from './persist1ReplayTestFixtures'
import type { PersistToolsState } from './persistTools'
import { sceneOf } from './sceneAfter'

const startOf = async (name: string): Promise<PersistToolsState> => {
    const { roomId, actorId, graphs, names, exits } = sceneFixture(name)
    const world = { roomId, actorId, graphs, names, ...(exits !== undefined ? { exits } : {}) }
    return { world, handles: (await sceneOf(world)).handles, moves: [] }
}

describe('the persist tools on persist1\'s moves', () => {
    it.each(PERSIST1_REPLAY.map((replay) => [replay.id, replay] as const))('%s answers as the whole-world tools did', async (_id, replay) => {
        expect(await replayCase(await startOf(replay.fixture), replay)).toMatchSnapshot()
    })
})
