//
// Triage's committed batches as the graph harness's records (the graph harness plan's step 7): for each recipe, the replay entries
// (calibration/graphHarness/replayImport.ts) and the arm's configurations, both read from the batches in `batches/` and the drafts in the
// oracleLoop drafts folder. The texts are the old pieces' own: each call rendered by its piece over its batch's options, after the draft's
// instructions, checked against the hash its batch recorded. So the import holds a reply against exactly the text it answered.
//
// Paths are relative to lambda/ephemera, where the CLIs and the tests run.
//
import { readFileSync } from 'fs'
import { join } from 'path'
import type { NodeConfigurations } from '../../../llm/graph'
import type { NovaModel } from '../../../llm/novaModel'
import { plannedRow, type AnyFannedPiece } from '../../pieceProbe/fannedPiece'
import { promptFor } from '../../pieceProbe/oraclePiece'
import { upstreamReply, type UpstreamReplies } from '../../pieceProbe/upstream'
import type { ReplayEntry } from '../../graphHarness/replayImport'
import { textHash } from '../../textHash'
import { renderTriageBranch, TRIAGE_BRANCH_MAX_TOKENS, type TriageBranchOptions } from './branch'
import { renderTriageGrounding } from './grounding'
import { parseGroundingOnParseOptions, registeredTriageGroundingOnParse, type BraceTexts } from './groundingOnParse'
import { renderTriageParse } from './parse'
import { renderTriageReach, TRIAGE_REACH_MAX_TOKENS, type TriageReachOptions } from './reach'
import { parseSuitabilityOptions, registeredTriageSuitability, type SuitsTexts } from './suitability'
import { TRIAGE_MAX_TOKENS, triageCells } from './triage'
import { draftInstructions, draftTexts, TRIAGE_DRAFTS } from './graphDrafts'
import { canonicalJson } from '../../../llm/graph'

export const TRIAGE_BATCHES = 'calibration/oraclePieces/triage/batches'

/** What every recipe holds: the arm it imports into, its label, and the branch's and reach's drafts and batches, the fixed upstreams. */
type RecipeBase = {
    arm: string
    /** What the import stands for, for a measurement's label. */
    label: string
    drafts: { branch: string; reach: string }
    batches: { branch: readonly string[]; reach: readonly string[] }
}

/** A recipe over parse and a per-brace call (templates Fm3h and Gs3B): the batches and drafts it reads, by node. */
export type FannedRecipe = RecipeBase & {
    template: 'triageFm3h' | 'triageGs3B'
    /** The node the per-brace call is in this template: Fm3h's `match`, Gs3B's `groundingOnParse`. */
    matchNode: 'match' | 'groundingOnParse'
    drafts: { parse: string; match: string; suitability?: string }
    /** The batch whose recorded instructions hash checks the parse draft. */
    parseHashFrom: string
    batches: { match: readonly string[]; suitability?: readonly string[] }
}

/** A recipe over the grounding alone (template `triageGrounding`, the G series): one `triageGrounding` call per row. */
export type GroundingRecipe = RecipeBase & {
    template: 'triageGrounding'
    drafts: { grounding: string }
    batches: { grounding: readonly string[] }
}

export type TriageRecipe = FannedRecipe | GroundingRecipe

const four = (name: (n: number) => string): string[] => [1, 2, 3, 4].map(name)

const common = {
    parseHashFrom: 'triage-Pa7-1-results.json',
    branch: four((n) => `triage-B17d-${n}-r1-results.json`),
    reach: four((n) => `triage-R6-${n}-results.json`),
}

/**
 * The recipes the acceptance check imports: Fm3h's two runs, in one arm, and Gs3B's, in its own (step 7); G60's three runs, in one arm, the
 * base run `g60` imported last so it is the live one, and G41's, in its own (step 8c). G60 and G41 are peers, not a draft and its variant.
 */
export const TRIAGE_RECIPES: Readonly<Record<string, TriageRecipe>> = {
    'fm3h-r1': {
        arm: 'fm3h', template: 'triageFm3h', label: 'Fm3h r1 (Fs2b2 suitability; B17d r1, R6)', matchNode: 'match',
        drafts: { parse: 'Pa7', branch: 'B17d', reach: 'R6', match: 'Fm3h', suitability: 'Fs2b2' },
        parseHashFrom: common.parseHashFrom,
        batches: { branch: common.branch, reach: common.reach, match: four((n) => `triage-Fm3h-${n}-results.json`), suitability: four((n) => `triage-Fs2b2-Fm3h-${n}-results.json`) },
    },
    'fm3h-r2': {
        arm: 'fm3h', template: 'triageFm3h', label: 'Fm3h r2 (Fs2b2 suitability; B17d r1, R6)', matchNode: 'match',
        drafts: { parse: 'Pa7', branch: 'B17d', reach: 'R6', match: 'Fm3h', suitability: 'Fs2b2' },
        parseHashFrom: common.parseHashFrom,
        batches: { branch: common.branch, reach: common.reach, match: four((n) => `triage-Fm3h-${n}-r2-results.json`), suitability: four((n) => `triage-Fs2b2-Fm3h-${n}-r2-results.json`) },
    },
    gs3b: {
        arm: 'gs3b', template: 'triageGs3B', label: 'Gs3B (B17d r1, R6)', matchNode: 'groundingOnParse',
        drafts: { parse: 'Pa7', branch: 'B17d', reach: 'R6', match: 'Gs3' },
        parseHashFrom: common.parseHashFrom,
        batches: { branch: common.branch, reach: common.reach, match: four((n) => `triage-Gs3B-${n}-results.json`) },
    },
    ...Object.fromEntries((['G60', 'G60c2', 'G60c3'] as const).map((run, index): [string, GroundingRecipe] => [run.toLowerCase(), {
        arm: 'g60', template: 'triageGrounding', label: `G60 run ${index + 1} of 3 (${run}; B17d r1, R6)`,
        drafts: { branch: 'B17d', reach: 'R6', grounding: 'G60' },
        batches: { branch: common.branch, reach: common.reach, grounding: [1, 2].map((n) => `triage-${run}-${n}-results.json`) },
    }])),
    g41: {
        arm: 'g41', template: 'triageGrounding', label: 'G41 (B17d r1, R6)',
        drafts: { branch: 'B17d', reach: 'R6', grounding: 'G41' },
        batches: { branch: common.branch, reach: common.reach, grounding: [1, 2].map((n) => `triage-G41-${n}-results.json`) },
    },
}

/** A batch's results: its body (a JSON string or object), with what the import reads. */
type ResultsBody = {
    piece: string
    model: NovaModel
    temperature: number
    instructions: { hash: string; chars: number }
    options?: Record<string, unknown>
    read: { cell: string; repeat: number; answer?: string; error?: string; calls?: { key: string; answer?: string; error?: string }[] }[]
}

const readBody = (path: string): ResultsBody => {
    const results = JSON.parse(readFileSync(path, 'utf8')) as { body: unknown }
    return (typeof results.body === 'string' ? JSON.parse(results.body) : results.body) as ResultsBody
}

export type TriageImportDirs = { batches: string; drafts: string }

const DEFAULT_DIRS: TriageImportDirs = { batches: TRIAGE_BATCHES, drafts: TRIAGE_DRAFTS }

/**
 * A draft's instructions as its batch sent them: the file, or the file without its final newline (some payload makers trimmed it), the one
 * whose hash is the one the batch recorded; refused where neither is.
 */
const instructionsFor = (dirs: TriageImportDirs, draft: string, recorded: ResultsBody['instructions']): string => {
    const text = draftInstructions(dirs.drafts, draft)
    const found = [text, text.trimEnd()].find((candidate) => textHash(candidate) === recorded.hash)
    if (found === undefined) {
        throw new Error(`${draft}.ask.txt is not the instructions the batch recorded (hash ${recorded.hash}, ${recorded.chars} chars)`)
    }
    return found
}

const draftJson = <T>(dirs: TriageImportDirs, draft: string): T => draftTexts<T>(dirs.drafts, draft)

/** The one value every batch of a node agrees on, or a refusal naming the node. */
const agreed = <T>(node: string, values: readonly T[]): T => {
    if (values.length === 0 || values.some((value) => canonicalJson(value) !== canonicalJson(values[0]))) {
        throw new Error(`the ${node} batches do not agree on their settings`)
    }
    return values[0]
}

const userText = (instructions: string, rendered: string): string => promptFor(instructions, { rendered }).prompt

const cellInputs = (cell: string) => {
    const found = triageCells[cell]
    if (found === undefined) {
        throw new Error(`${cell} is not a triage cell`)
    }
    return { inputs: found.inputs }
}

/** A single call's entries: each batch's reply to its render, and every cell the batches never asked, as not asked. */
const singleCallEntries = async (
    node: 'branch' | 'reach' | 'grounding', files: readonly string[], bodies: readonly ResultsBody[], instructions: string, cells: readonly string[],
    render: (cell: string) => Promise<string>,
): Promise<ReplayEntry[]> => {
    const asked = await Promise.all(bodies.flatMap((body, index) => body.read.filter(({ repeat }) => repeat === 1).map(async ({ cell, answer, error }): Promise<ReplayEntry> => ({
        file: files[index], cell, node, prompt: userText(instructions, await render(cell)),
        ...(answer !== undefined ? { reply: answer } : { error: error ?? 'no reply' }),
    }))))
    const covered = new Set(asked.map(({ cell }) => cell))
    const notAsked = await Promise.all(cells.filter((cell) => !covered.has(cell)).map(async (cell): Promise<ReplayEntry> => ({
        file: '(none)', cell, node, prompt: userText(instructions, await render(cell)), notAsked: true,
    })))
    return [...asked, ...notAsked]
}

/** A fanned piece's entries: each row planned again over its batch's options, each call's render after the instructions, its reply by key. */
const fannedEntries = async (
    node: string, piece: AnyFannedPiece, files: readonly string[], bodies: readonly ResultsBody[], options: readonly unknown[], instructions: string,
): Promise<ReplayEntry[]> => (await Promise.all(bodies.flatMap((body, index) => body.read.filter(({ repeat }) => repeat === 1).map(async ({ cell, repeat, calls = [] }) => {
    const planned = await plannedRow(piece, cell, options[index], repeat)
    return 'problems' in planned ? [] : planned.calls.map(({ key, rendered }): ReplayEntry => {
        const call = calls.find((each) => each.key === key)
        return {
            file: files[index], cell, node, key, prompt: userText(instructions, rendered),
            ...(call?.answer !== undefined ? { reply: call.answer } : { error: call?.error ?? 'no reply saved for this call' }),
        }
    })
})))).flat()

const withoutForm = ({ form: _, ...rest }: BraceTexts): BraceTexts => rest

type Imported = { entries: ReplayEntry[]; configurations: Record<string, NodeConfigurations> }

const settings = (body: ResultsBody) => ({ model: body.model, temperature: body.temperature })

/** The fixed upstreams every recipe holds: the branch's and reach's entries and configurations. */
const armsImport = async (recipe: TriageRecipe, dirs: TriageImportDirs, cells: readonly string[]): Promise<Imported> => {
    const read = (files: readonly string[]) => files.map((file) => readBody(join(dirs.batches, file)))
    const branchBodies = read(recipe.batches.branch)
    const branchInstructions = instructionsFor(dirs, recipe.drafts.branch, agreed('branch', branchBodies.map(({ instructions }) => instructions)))
    const branchScene = agreed('branch', branchBodies.map(({ options }) => options?.scene)) as TriageBranchOptions['scene']
    const branchEntries = await singleCallEntries('branch', recipe.batches.branch, branchBodies, branchInstructions, cells, (cell) => renderTriageBranch(cellInputs(cell), { scene: branchScene }))

    const reachBodies = read(recipe.batches.reach)
    const reachInstructions = instructionsFor(dirs, recipe.drafts.reach, agreed('reach', reachBodies.map(({ instructions }) => instructions)))
    const reachScene = agreed('reach', reachBodies.map(({ options }) => options?.scene)) as TriageReachOptions['scene']
    const reachEntries = await singleCallEntries('reach', recipe.batches.reach, reachBodies, reachInstructions, cells, (cell) => renderTriageReach(cellInputs(cell), { scene: reachScene }))
    return {
        entries: [...branchEntries, ...reachEntries],
        configurations: {
            branch: { base: { ...settings(branchBodies[0]), maxTokens: TRIAGE_BRANCH_MAX_TOKENS, instructions: branchInstructions, scene: branchScene } },
            reach: { base: { ...settings(reachBodies[0]), maxTokens: TRIAGE_REACH_MAX_TOKENS, instructions: reachInstructions, scene: reachScene } },
        },
    }
}

/**
 * The grounding alone's entries and configuration: each batch's reply to the grounding's render after the draft's instructions, refused
 * where a batch is not `triageGrounding`'s. The batches recorded the instructions' hash but not the render's, so a reply is paired with
 * today's render of its row (as `combine-triage` read it): a rerun may differ from the record where the render changed since.
 */
const groundingImport = async (recipe: GroundingRecipe, dirs: TriageImportDirs, cells: readonly string[]): Promise<Imported> => {
    const bodies = recipe.batches.grounding.map((file) => readBody(join(dirs.batches, file)))
    const other = bodies.findIndex(({ piece }) => piece !== 'triageGrounding')
    if (other !== -1) {
        throw new Error(`${recipe.batches.grounding[other]} is a ${bodies[other].piece} batch, where triageGrounding is expected`)
    }
    const instructions = instructionsFor(dirs, recipe.drafts.grounding, agreed('grounding', bodies.map(({ instructions: sent }) => sent)))
    agreed('grounding', bodies.map(settings))
    return {
        entries: await singleCallEntries('grounding', recipe.batches.grounding, bodies, instructions, cells, (cell) => renderTriageGrounding(cellInputs(cell))),
        configurations: { grounding: { base: { ...settings(bodies[0]), maxTokens: TRIAGE_MAX_TOKENS, instructions } } },
    }
}

/** A recipe's replay entries and its arm's configurations, from the batches and drafts. */
export const triageImport = async (recipe: TriageRecipe, dirs: TriageImportDirs = DEFAULT_DIRS): Promise<Imported> => {
    const cells = Object.keys(triageCells)
    const arms = await armsImport(recipe, dirs, cells)
    const own = recipe.template === 'triageGrounding' ? await groundingImport(recipe, dirs, cells) : await fannedImport(recipe, dirs)
    return { entries: [...arms.entries, ...own.entries], configurations: { ...arms.configurations, ...own.configurations } }
}

/** Parse, the per-brace call and suitability: their entries and configurations, from the batches and drafts. */
const fannedImport = async (recipe: FannedRecipe, dirs: TriageImportDirs): Promise<Imported> => {
    const read = (files: readonly string[]) => files.map((file) => readBody(join(dirs.batches, file)))

    // Parse: the replies the per-brace batches were planned from (`upstream.triageParse`), each to parse's render after Pa7's instructions.
    const matchBodies = read(recipe.batches.match)
    const parseInstructions = instructionsFor(dirs, recipe.drafts.parse, readBody(join(dirs.batches, recipe.parseHashFrom)).instructions)
    const parseEntries = await Promise.all(matchBodies.flatMap((body, index) => {
        const upstream = (body.options?.upstream ?? {}) as UpstreamReplies
        return Object.keys(upstream.triageParse ?? {}).map(async (cell): Promise<ReplayEntry> => ({
            file: recipe.batches.match[index], cell, node: 'parse',
            prompt: userText(parseInstructions, await renderTriageParse(cellInputs(cell), undefined)), reply: upstreamReply(upstream, 'triageParse', cell, 1),
        }))
    }))

    // The per-brace call: its batches' options, as its piece parses them; its texts are the draft's, which may name the form the batches left out.
    const matchInstructions = instructionsFor(dirs, recipe.drafts.match, agreed(recipe.matchNode, matchBodies.map(({ instructions }) => instructions)))
    const matchOptions = matchBodies.map(({ options }) => {
        const parsed = parseGroundingOnParseOptions(options)
        if (typeof parsed === 'string') {
            throw new Error(`a ${recipe.matchNode} batch's options do not parse: ${parsed}`)
        }
        return parsed
    })
    const braceTexts = draftJson<BraceTexts>(dirs, recipe.drafts.match)
    const { upstream: _, fixtures: __, braceTexts: sent, ...matchRest } = agreed(recipe.matchNode, matchOptions.map(({ upstream: u, ...rest }) => rest)) as ReturnType<typeof parseGroundingOnParseOptions> & object
    if (sent === undefined || ![canonicalJson(braceTexts), canonicalJson(withoutForm(braceTexts))].includes(canonicalJson(sent))) {
        throw new Error(`${recipe.drafts.match}.texts.json is not the brace texts its batches sent`)
    }
    const matchEntries = await fannedEntries(recipe.matchNode, registeredTriageGroundingOnParse, recipe.batches.match, matchBodies, matchOptions, matchInstructions)

    const configurations: Record<string, NodeConfigurations> = {
        parse: { base: { ...settings(matchBodies[0]), maxTokens: TRIAGE_MAX_TOKENS, instructions: parseInstructions } },
        [recipe.matchNode]: { base: { ...settings(matchBodies[0]), maxTokens: TRIAGE_MAX_TOKENS, instructions: matchInstructions, braceTexts, ...matchRest } },
    }

    const suitabilityEntries: ReplayEntry[] = []
    if (recipe.batches.suitability !== undefined && recipe.drafts.suitability !== undefined) {
        const suitsBodies = read(recipe.batches.suitability)
        const suitsInstructions = instructionsFor(dirs, recipe.drafts.suitability, agreed('suitability', suitsBodies.map(({ instructions }) => instructions)))
        const suitsOptions = suitsBodies.map(({ options }) => {
            const parsed = parseSuitabilityOptions(options)
            if (typeof parsed === 'string') {
                throw new Error(`a suitability batch's options do not parse: ${parsed}`)
            }
            return parsed
        })
        const texts = draftJson<SuitsTexts>(dirs, recipe.drafts.suitability)
        const { texts: sentTexts, matchForm: ___, ...suitsRest } = agreed('suitability', suitsOptions.map(({ upstream: u, ...rest }) => rest))
        if (canonicalJson(sentTexts) !== canonicalJson(texts)) {
            throw new Error(`${recipe.drafts.suitability}.texts.json is not the texts its batches sent`)
        }
        suitabilityEntries.push(...await fannedEntries('suitability', registeredTriageSuitability, recipe.batches.suitability, suitsBodies, suitsOptions, suitsInstructions))
        configurations.suitability = { base: { ...settings(suitsBodies[0]), maxTokens: TRIAGE_MAX_TOKENS, instructions: suitsInstructions, texts, ...suitsRest } }
    }

    return { entries: [...parseEntries, ...matchEntries, ...suitabilityEntries], configurations }
}
