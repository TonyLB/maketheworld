//
// The real `SlotsContext` (calibration/graphHarness/AGENT.md): the facts a walk needs that are in neither the template nor the request,
// read from a study's records: a combination's roles from the corpus, pins from the goldens and named inputs, variants from the arm's
// `config/`.
//
import type { NodeConfigurations, NodeId, SlotsContext } from '../../llm/graph'
import type { Corpus } from './records'
import { pinRecord, type PinIndex } from './store'

export type StudyRecords = {
    corpus: Corpus
    pins: PinIndex
    /** The arm's configurations, by node (`recordStore(root).readArmConfig(arm)`). */
    config: Readonly<Record<NodeId, NodeConfigurations>>
}

export const slotsContext = ({ corpus, pins, config }: StudyRecords): SlotsContext => ({
    roles: (combination) => {
        const found = corpus.combinations[combination]
        return found === undefined ? undefined : Object.keys(found.roles)
    },
    pin: (combination, pin) => {
        const record = pinRecord(pins, combination, pin)
        if (record === undefined) {
            return undefined
        }
        return {
            ...('version' in record ? { version: record.version } : {}),
            ...(record.over === undefined ? {} : { over: record.over }),
        }
    },
    variants: Object.fromEntries(Object.entries(config).map(([node, { variants }]) => [node, Object.keys(variants ?? {})])),
})
