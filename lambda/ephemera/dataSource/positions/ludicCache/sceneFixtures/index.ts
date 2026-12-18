/**
 * The scene fixtures (sceneProjection SP-8): a closed, named set of worlds compiled into the bundle, one definition per
 * scene, read by the scene model's tests, the renderer's golden tests and the scene-reasoning probe alike, so the scene a reader
 * reasons about is the scene the tests pin. A new situation met in dev becomes a fixture here, never a payload-defined scene.
 *
 * `buildSceneFixture` folds a fixture's world through the production path (`buildSceneWorld`, `../sceneWorld.ts`), with the graphs
 * and names read from memory instead of the store.
 *
 * A fixture's graphs are hand-written, or built by `buildScene` (`buildScene.ts`) from a description: placements through
 * population and relations as kernel steps, so a variant is a choice in the description (the tavern's hammer, held or on
 * the floor) and a theme variant a names override. The oracle harness's scenes (`teaTableDungeon`, `teaTableDollHouse`,
 * `teaTableHammerHeld`, `teaTableChained`) are `teaTable`'s description with one change each. Hand-written graphs pin the fold independently of population; those
 * written in production's shape (`teaTable.ts`) are what their descriptions must build, node order included.
 */
import type { ActorLudicCache } from '../actorCache'
import { buildSceneWorld } from '../sceneWorld'
import { heldInventoryScene, openLegsScene } from './kitchen'
import { labScene } from './lab'
import { drapedClothScene, featureScene, joinScene, steamerChestScene } from './placements'
import { dockScene, unnamedScene } from './relations'
import { sideboardScene } from './sideboard'
import { deepChainScene, emptyRoomScene, siblingFanScene, twoCupsScene } from './simpleRooms'
import { branchInBranchScene, tavernHammerOnFloorScene, tavernMalletScene, tavernRopeMalletScene, tavernRopeScene, tavernScene } from './tavern'
import { teaTableChainedScene, teaTableCupOnFloorScene, teaTableDollHouseScene, teaTableDungeonScene, teaTableHammerHeldScene, teaTableNoTeapotScene, teaTableScene } from './teaTable'
import type { SceneFixture } from './worldBuilders'

export type { SceneFixture } from './worldBuilders'
export type { JudgeRequest } from './judgeRequests'
export { teaTableProposals } from './teaTable'
export { expectedAnswer, type SceneAnswer, type SceneQuestion } from './questions'

/** Every fixture, in corpus order, then the ones Slice 1 added, then Slice 3's, then the fixture builder's (oracleLoop Slice 1), then the oracle harness's (oracleLoop Slice 3), then triage's. */
export const sceneFixtures: readonly SceneFixture[] = [
    tavernScene,
    siblingFanScene,
    branchInBranchScene,
    deepChainScene,
    labScene,
    heldInventoryScene,
    twoCupsScene,
    dockScene,
    openLegsScene,
    drapedClothScene,
    unnamedScene,
    emptyRoomScene,
    steamerChestScene,
    joinScene,
    featureScene,
    sideboardScene,
    teaTableScene,
    teaTableCupOnFloorScene,
    tavernHammerOnFloorScene,
    teaTableDungeonScene,
    teaTableDollHouseScene,
    teaTableHammerHeldScene,
    teaTableChainedScene,
    tavernRopeScene,
    tavernMalletScene,
    tavernRopeMalletScene,
    teaTableNoTeapotScene,
]

export const sceneFixtureNames = sceneFixtures.map(({ name }) => name)

/** The fixture of this name; an unknown name throws, listing the valid ones. */
export const sceneFixture = (name: string): SceneFixture => {
    const fixture = sceneFixtures.find((candidate) => candidate.name === name)
    if (fixture === undefined) {
        throw new Error(`Unknown scene fixture "${name}"; expected one of: ${sceneFixtureNames.join(', ')}`)
    }
    return fixture
}

/** The fixture's actor's cache, folded through the production path. */
export const buildSceneFixture = async (fixture: SceneFixture): Promise<ActorLudicCache> => (
    buildSceneWorld(fixture, `Scene fixture "${fixture.name}"`)
)
