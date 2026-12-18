//
// Triage's nodes for the graph library (llm/graph/AGENT.md): each
// wraps the piece code the probes run today (renders, contracts, the fold, the grounding builder, the join), so a graph run shows Micro
// what a probe showed it and reads its replies as the probe's fan-ins did. The templates are in graphTemplates.ts.
//
// A prompt node names its draft's instructions (`instructions`), so the library sends them before the render as the piece probe does
// (`promptFor`), and keeps the render alone as `body`: the grounding builder and reach's grade read what was shown after the instructions,
// as the fan-ins read a call's `rendered`.
//
// Each reader beside a list (`readMatch`, `readSuits`) is a code node over two lists paired by `of` (the library's rule for nodes reading
// two lists), not a list node, as first designed: a reply is read with its brace's words, and a list body sees only its own element.
//
// A node's output holds what it computed (llm/graph/AGENT.md, "Node types"): a list's element carries only what is its own (a brace's
// place, the things it matched), and what every element shares (parse's reading, the match's entries, the roots) reaches a list body or a
// reader on its own port, whole. The piece code's bundles (`BraceInputs`, `SuitsInputs`) are built inside the node that calls it, never
// output.
//
// `join` takes its three arms on optional ports: an arm that refused, or was never asked, is left out, so the join says whether that
// matters (calibration AGENT.md, "The join of the three").
//
import {
    codeNode, list, listed, zipListed,
    type Listed, type NodeResult, type Of, type PromptConfigBase, type PromptOutput, promptNode,
} from '../../../llm/graph'
import { planSteps } from '../../../dataSource/actions/actionPlan/actionPlan'
import { fixtureScene } from '../../pieceProbe/viewedRender'
import { renderTriageBranch } from './branch'
import { TRIAGE_BRANCH_MAX_TOKENS, triageBranchContract, type TriageBranchOptions, type TriageBranchVerdict } from '../../../dataSource/actions/triage/branch'
import type { ReachKind } from '../../../dataSource/actions/triage/reach'
import { fixtureHandles, renderTriageGrounding } from './grounding'
import { triageGroundingContractOn, type TriageGrounding } from '../../../dataSource/actions/triage/grounding'
import type { NamedEntry, Verdict } from '../../../dataSource/actions/triage/groundingLines'
import {
    braceContract, groundingFromEntries, judgedSentence, keyOf, renderBrace,
    type BracePlacement, type BraceTexts, type GroundingOnParseScene, type MatchForm,
} from './groundingOnParse'
import { joinTriage, type Joined } from '../../../dataSource/actions/triage/join'
import { renderTriageParse, triageParseContract, type TriageParse } from './parse'
import { gradeTriageReach, renderTriageReach } from './reach'
import { TRIAGE_REACH_MAX_TOKENS, type TriageReachOptions } from '../../../dataSource/actions/triage/reach'
import type { SuitsForm } from './reasonFirst'
import {
    FOLD_BY_TAG, foldEntry, matchedThings, renderSuitability, rowScene, suitabilityContract,
    type SuitsInputs, type SuitsOthers, type SuitsPhrase, type SuitsShow, type SuitsTexts,
} from './suitability'
import { type TriageInputs } from './triage'
import { planFromCommand, TRIAGE_MAX_TOKENS } from '../../../dataSource/actions/triage/triage'

/** Triage's corpus roles: a scene element (its fixture's name) and a command element (the player's words). */
export type TriageScene = { fixture: string }
export type TriageRoles = { scene: TriageScene; command: string }

/** A row's inputs as the pieces take them, from its two roles: the command as a plan, and its one step's path (`corpusCell`'s). */
export const triageInputsOf = ({ fixture }: TriageScene, command: string): TriageInputs => {
    const plan = planFromCommand(command)
    const [{ path: target }] = planSteps(plan)
    return { fixture, plan, target }
}

/** A prompt node's configuration: its draft's instructions beside the model's settings. */
export type DraftConfig = PromptConfigBase & { instructions: string }

/**
 * The built-in configuration: Micro at 0.1, as every triage batch ran, with no instructions. Triage runs no production path yet, so an arm's
 * `config/` always gives a draft's.
 */
const draft = (maxTokens: number): DraftConfig => ({ model: 'NovaMicro', temperature: 0.1, maxTokens, instructions: '' })

const instructions = ({ instructions: text }: DraftConfig): string => text

/** The roots' two ports, as a prompt and its reader take them. */
type RootPorts = { scene: TriageScene; command: string }

// --- parse, branch, reach: one call each, and their readers ---

export const parse = promptNode({
    config: draft(TRIAGE_MAX_TOKENS),
    render: ({ scene, command }: RootPorts) => renderTriageParse({ inputs: triageInputsOf(scene, command) }, undefined),
    instructions,
})

/** Parse's reply, read by its contract, as the fan-outs read the saved one (with no render: they read it shown nothing). */
export const readParse = codeNode({
    version: 1,
    run: ({ payload, scene, command }: { payload: PromptOutput } & RootPorts) => {
        const parsed = triageParseContract.parse(payload.reply, { input: triageInputsOf(scene, command), rendered: '' })
        return 'problems' in parsed ? { problems: parsed.problems.map((problem) => `triageParse refused: ${problem}`) } : parsed
    },
})

export type BranchConfig = DraftConfig & TriageBranchOptions

export const branch = promptNode({
    config: { ...draft(TRIAGE_BRANCH_MAX_TOKENS), scene: 'conditions' } as BranchConfig,
    render: ({ scene, command }: RootPorts, { scene: wording }: BranchConfig) => renderTriageBranch({ inputs: triageInputsOf(scene, command) }, { scene: wording }),
    instructions,
})

/** The branch's reply, read by its contract: its verdict, the kind among it. */
export const readBranch = codeNode({
    version: 1,
    run: ({ payload, scene, command }: { payload: PromptOutput } & RootPorts): NodeResult<TriageBranchVerdict> =>
        triageBranchContract.parse(payload.reply, { input: triageInputsOf(scene, command), rendered: payload.body ?? payload.render }),
})

export type ReachConfig = DraftConfig & TriageReachOptions

export const reach = promptNode({
    config: { ...draft(TRIAGE_REACH_MAX_TOKENS), scene: 'consequencesCaused' } as ReachConfig,
    render: ({ scene, command }: RootPorts, { scene: wording }: ReachConfig) => renderTriageReach({ inputs: triageInputsOf(scene, command) }, { scene: wording }),
    instructions,
})

/** Reach's reading: "may" or "nothing", as its grade reads the reply on the render it was shown, and the things it lists as moving. */
export type ReachRead = { answer: ReachKind; affects: string }

export const readReach = codeNode({
    version: 1,
    run: ({ payload, scene, command }: { payload: PromptOutput } & RootPorts): NodeResult<ReachRead> => {
        const grade = gradeTriageReach(payload.reply, { inputs: triageInputsOf(scene, command), source: '' }, payload.body ?? payload.render)
        return 'malformed' in grade ? { problems: [grade.malformed] } : { value: { answer: grade.answer as ReachKind, affects: grade.aspects?.affects ?? 'none' } }
    },
})

// --- the braces, the match and suitability over them ---

/** One brace of parse's sentence: its place in parse's braces, from 0. */
export type BraceElement = number

/** A brace's identity on every list computed from parse's braces: its key (its place, from 1), tag, words, and part where parse wrote one. */
export const braceOf = (parsed: TriageParse, brace: number): Of => {
    const { tag, words, part } = parsed.braces[brace]
    return { key: keyOf(brace), tag, words, ...(part === undefined ? {} : { part }) }
}

/** The braces of parse's sentence, a list started here; a sentence with none refuses the row, as the fan-outs refused it. */
export const braces = codeNode({
    version: 2,
    run: ({ parse: parsed }: { parse: TriageParse }): NodeResult<Listed<BraceElement>> => {
        if (parsed.braces.length === 0) {
            return { problems: ['triageParse\'s "In full:" holds no brace'] }
        }
        return { value: listed(parsed.braces.map((_, brace): BraceElement => brace), (_, brace) => braceOf(parsed, brace)) }
    },
})

/** What a brace's call and its reader share: parse's reading, beside the roots. */
type BracePorts = { parse: TriageParse } & RootPorts

export type MatchConfig = DraftConfig & { braceTexts?: BraceTexts; scene?: GroundingOnParseScene; sentence?: false; placement?: BracePlacement }

/** The call for one brace (Gs3B's grounding on parse, Fm3h's match): the sentence as the fan-out wrote it, rendered by the piece's render. */
const matchCall = promptNode({
    config: draft(TRIAGE_MAX_TOKENS) as MatchConfig,
    render: ({ brace, parse: parsed, scene: row, command }: { brace: BraceElement } & BracePorts, { braceTexts, scene, sentence, placement }: MatchConfig) => renderBrace(
        {
            inputs: triageInputsOf(row, command), parse: parsed, brace, sentence: judgedSentence(parsed, brace, braceTexts?.labels === undefined ? 'tagged' : 'bare'),
            ...(braceTexts?.form === undefined ? {} : { form: braceTexts.form }),
        },
        {
            upstream: {}, ...(braceTexts === undefined ? {} : { braceTexts }), ...(scene === undefined ? {} : { scene }),
            ...(sentence === undefined ? {} : { sentence }), ...(placement === undefined ? {} : { placement }),
        },
    ),
    form: ({ braceTexts }): MatchForm | undefined => braceTexts?.form,
    instructions,
})

export const match = list(matchCall, 'brace')

/**
 * Two lists read element by element, paired by `of`: where either is absent the element is absent; each present pair read, any refusal
 * refusing the list, named by its brace's key.
 */
const readPaired = <A, B, T>(a: Listed<A>, b: Listed<B>, read: (a: A, b: B) => NodeResult<T>): NodeResult<Listed<T>> => {
    const zipped = zipListed(a, b, (left, right) => ({ of: left.of, read: 'absent' in left || 'absent' in right ? undefined : read(left.value, right.value) }))
    if ('problems' in zipped) {
        return zipped
    }
    const problems = zipped.value.flatMap(({ of, read: result }) => (result !== undefined && 'problems' in result ? result.problems.map((problem) => `brace ${String(of.key)}: ${problem}`) : []))
    if (problems.length > 0) {
        return { problems }
    }
    return { value: zipped.value.map(({ of, read: result }) => (result === undefined ? { of, absent: true as const } : { of, value: (result as { value: T }).value })) }
}

/** Each brace's reply read by the form its payload is tagged with (`twoField`, or the items with Suits lines), with the brace's words. */
export const readMatch = codeNode({
    version: 2,
    run: ({ braces: each, payload, parse: parsed, scene, command }: { braces: Listed<BraceElement>; payload: Listed<PromptOutput<MatchForm | undefined>> } & BracePorts) => {
        const inputs = triageInputsOf(scene, command)
        return readPaired(
            each, payload,
            (brace, { reply, form }) => braceContract.parse(reply, { input: { inputs, parse: parsed, brace, sentence: '', ...(form === undefined ? {} : { form }) }, rendered: '' }),
        )
    },
})

/** A brace for suitability: its place, and the things it matched "yes" or "maybe", in the match's order. */
export type SuitsElement = Pick<SuitsInputs, 'brace' | 'matched'>

/** Every brace's match entry, as suitability reads them; `matched` has refused a row where any is absent. */
const presentEntries = (entries: Listed<NamedEntry>): NamedEntry[] => entries.flatMap((element) => ('absent' in element ? [] : [element.value]))

/** Per brace, the things matched (`matchedThings`); a brace that matched nothing gets no suitability call. */
export const matched = codeNode({
    version: 2,
    run: ({ braces: each, entries }: { braces: Listed<BraceElement>; entries: Listed<NamedEntry> }): NodeResult<Listed<SuitsElement>> => {
        if (presentEntries(entries).length !== entries.length) {
            return { problems: ['a brace has no match entry'] }
        }
        return readPaired(each, entries, (brace, entry): NodeResult<SuitsElement> => ({ value: { brace, matched: matchedThings(entry) } }))
    },
})

/** What a brace's suitability call and its reader share: parse's reading and every brace's match entry, beside the roots. */
type SuitsPorts = { parse: TriageParse; entries: Listed<NamedEntry> } & RootPorts

/** The piece's inputs for one brace, built from the brace and the shared ports. */
const suitsInputsOf = ({ brace, matched: things }: SuitsElement, { parse: parsed, entries, scene, command }: SuitsPorts): Omit<SuitsInputs, 'form'> => ({
    inputs: triageInputsOf(scene, command), parse: parsed, entries: presentEntries(entries), brace, matched: things,
})

export type SuitsConfig = DraftConfig & { texts: SuitsTexts; phrase?: SuitsPhrase; show?: SuitsShow; scene?: GroundingOnParseScene; others?: SuitsOthers }

const suitsCall = promptNode({
    config: { ...draft(TRIAGE_MAX_TOKENS), texts: { parts: { target: '', tool: '', vessel: '', place: '' } } } as SuitsConfig,
    render: ({ brace, ...shared }: { brace: SuitsElement } & SuitsPorts, { texts, phrase, show, scene, others }: SuitsConfig) => renderSuitability(
        { ...suitsInputsOf(brace, shared), ...(texts.form === undefined ? {} : { form: texts.form }) },
        {
            upstream: {}, texts, ...(phrase === undefined ? {} : { phrase }), ...(show === undefined ? {} : { show }),
            ...(scene === undefined ? {} : { scene }), ...(others === undefined ? {} : { others }),
        },
    ),
    form: ({ texts }): SuitsForm | undefined => texts.form,
    instructions,
})

export const suitability = list(suitsCall, 'brace', ({ matched: things }) => things.length > 0)

/** Each suitability reply read by its tagged form against the things its call listed; a brace with no call is absent. */
export const readSuits = codeNode({
    version: 2,
    run: ({ brace, payload, ...shared }: { brace: Listed<SuitsElement>; payload: Listed<PromptOutput<SuitsForm | undefined>> } & SuitsPorts): NodeResult<Listed<Verdict[]>> => readPaired(
        brace, payload,
        (sub, { reply, form }) => suitabilityContract.parse(reply, { input: { ...suitsInputsOf(sub, shared), ...(form === undefined ? {} : { form }) }, rendered: '' }),
    ),
})

/** Each brace's match entry folded with its suitability verdicts by its tag's rule (`FOLD_BY_TAG`); a brace with no call keeps its match. */
export const fold = codeNode({
    version: 1,
    run: ({ entries, verdicts }: { entries: Listed<NamedEntry>; verdicts: Listed<Verdict[]> }): NodeResult<Listed<NamedEntry>> => {
        const folded = zipListed(entries, verdicts, (entry, suits) => (
            'absent' in entry ? entry : { of: entry.of, value: foldEntry(entry.value, 'absent' in suits ? [] : suits.value, FOLD_BY_TAG[entry.of.tag as keyof typeof FOLD_BY_TAG]) }
        ))
        return 'problems' in folded ? folded : { value: folded.value }
    },
})

// --- the grounding, and the join ---

/** The grounding's ports: parse's reading, each brace's entry, the calls whose renders it reads, and the roots. */
type GroundingPorts = { parse: TriageParse; entries: Listed<NamedEntry>; shown: Listed<PromptOutput<unknown>> } & RootPorts

const shownBodies = (shown: Listed<PromptOutput<unknown>>): string[] | { problems: string[] } => {
    const present = shown.flatMap((element) => ('absent' in element ? [] : [element.value]))
    const bodies = present.flatMap(({ body }) => (body === undefined ? [] : [body]))
    return bodies.length === present.length ? bodies : { problems: ['a call\'s render has no body: its prompt node names no instructions'] }
}

const entriesOf = (entries: Listed<NamedEntry>): (NamedEntry | undefined)[] => entries.map((element) => ('absent' in element ? undefined : element.value))

/**
 * Fm3h's grounding: the folded entries built into the row's step (`groundingFromEntries`), the handles taken from the things-alone scene
 * and the suitability calls' renders, as the suitability fan-in built it.
 */
export const buildGroundingFolded = codeNode({
    version: 1,
    run: async ({ parse: parsed, entries, shown, scene, command }: GroundingPorts) => {
        const bodies = shownBodies(shown)
        if (!Array.isArray(bodies)) {
            return bodies
        }
        const inputs = triageInputsOf(scene, command)
        return groundingFromEntries({ parse: parsed, inputs }, entriesOf(entries), [await rowScene({ inputs }, undefined), ...bodies])
    },
})

/** Gs3B's grounding: each brace's entry built into the row's step, the handles taken from the calls' renders, as its fan-in built it. */
export const buildGroundingOnMatch = codeNode({
    version: 1,
    run: async ({ parse: parsed, entries, shown, scene, command }: GroundingPorts) => {
        const bodies = shownBodies(shown)
        if (!Array.isArray(bodies)) {
            return bodies
        }
        const [first, ...rest] = bodies
        if (first === undefined) {
            return { problems: ['no brace was judged'] }
        }
        return groundingFromEntries({ parse: parsed, inputs: triageInputsOf(scene, command) }, entriesOf(entries), [first, ...rest])
    },
})

/**
 * The grounding alone (`triageGrounding`, the G series: G41, G60): one call per row over the scene without its securing, the whole step
 * grounded at once, with no parse and no fan. Template `triageGrounding`.
 */
export const grounding = promptNode({
    config: draft(TRIAGE_MAX_TOKENS),
    render: ({ scene, command }: RootPorts) => renderTriageGrounding({ inputs: triageInputsOf(scene, command) }),
    instructions,
})

/** The grounding alone's reply, read by its contract on what it was shown, the full scene's handles known, as `combine-triage` read it. */
export const buildGroundingAlone = codeNode({
    version: 1,
    run: async ({ payload, scene, command }: { payload: PromptOutput } & RootPorts): Promise<NodeResult<TriageGrounding>> =>
        triageGroundingContractOn(await fixtureHandles(scene.fixture)).parse(payload.reply, { input: triageInputsOf(scene, command), rendered: payload.body ?? payload.render }),
})

/** The join of the three (calibration AGENT.md, "The join of the three"): an arm with no answer left out, so the join says whether that matters. */
export const join = codeNode({
    version: 1,
    optional: ['branch', 'grounding', 'reach'],
    run: async ({ branch: verdict, grounding, reach: reachRead, scene }: { branch?: TriageBranchVerdict; grounding?: TriageGrounding; reach?: ReachRead; scene: TriageScene }): Promise<NodeResult<Joined>> => ({
        value: joinTriage({
            ...(verdict === undefined ? {} : { branch: verdict.kind }),
            ...(grounding === undefined ? {} : { grounding: { plan: grounding.plan, ...(grounding.involved === undefined ? {} : { involved: grounding.involved }) } }),
            ...(reachRead === undefined ? {} : { reach: reachRead.answer }),
        }, await fixtureScene(scene.fixture)),
    }),
})
