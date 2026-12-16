//
// The smoke template (calibration/graphHarness/AGENT.md, "The smoke study"): one prompt node and its reader, the least a template can be,
// so the `GraphRun` event gets its run on EphemeraCalibrationFunction before anything relies on it, and reuse can be seen end to end: a
// second run over the same records makes no call.
//
import { codeNode, defineTemplate, promptNode, type PromptOutput } from '../../../llm/graph'

export type SmokeRoles = { word: string }

const echo = promptNode({
    config: { model: 'NovaMicro' as const, temperature: 0.1, maxTokens: 16 },
    render: ({ word }: { word: string }) => `Reply with the word "${word}" in capital letters, and nothing else.`,
})

const readEcho = codeNode({
    version: 1,
    run: ({ payload }: { payload: PromptOutput }) => {
        const said = payload.reply.trim()
        return said.length === 0 ? { problems: ['the reply is empty'] } : { value: said }
    },
})

export const smokeTemplate = defineTemplate<SmokeRoles>()({
    echo: { node: echo, inputs: { word: { root: 'word' } } },
    readEcho: { node: readEcho, inputs: { payload: { node: 'echo' } } },
})
