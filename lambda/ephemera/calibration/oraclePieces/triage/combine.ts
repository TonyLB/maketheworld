//
// The split, graded from two batches (AGENT.triage.planning.md, step 5, the branch-only arm): each call of the branch alone
// (`branch.ts`) paired by cell and repeat with a grounding call: the grounding alone (`grounding.ts`), or a whole triage reply,
// read for its grounding only, its own kind set aside.
// The guard (`guard.ts`) runs on the branch's kind and the grounding's plan and match, as a split would join them. Given reach's calls
// too (`reach.ts`), paired the same way, the join of the three (`join.ts`) gives each pair its route, graded against the corpus's
// (calibration AGENT.md, "The join of the three"). It reads the saved responses, so no call is made again; each cell is rendered as the batch was, since
// the contract reads the prompt it was shown.
//
import { fixtureScene } from '../../imaginationPieces/imaginationScene'
import type { PieceCall } from '../../pieceProbe/runPieceProbe'
import { measure, type CostMeasure } from '../../callCost'
import { acceptedGroundings, groundingOf, renderTriage, triageCells, triageContract, type TriageAnswer, type TriageKind, type TriageKindWithoutReach, type TriageVerdict } from './triage'
import { triageBranchContract, type BranchKind, type TriageBranchVerdict } from './branch'
import { fannedResult, type FannedCallRecord } from '../../pieceProbe/fannedPiece'
import { renderTriageGrounding, triageGroundingContractOn, type TriageGrounding } from './grounding'
import { registeredTriageGroundingOnParse } from './groundingOnParse'
import { registeredTriageSuitability } from './suitability'
import { triageCorpus, type ReachKind } from './corpus'
import { guarded } from './guard'
import { gradeTriageReach, renderTriageReach, type TriageReachOptions } from './reach'
import { joinTriage, type JoinArms, type JoinRule, type Joined, type JoinArm } from './join'

/**
 * The piece a grounding call is from: the grounding alone, a whole triage reply, whose own kind is set aside, or the grounding on parse, a
 * fanned piece whose "call" is a row of calls, one per brace (AGENT.triageParseGrounding.planning.md, Slice 3); or the suitability step, a
 * fanned piece whose fan-in folds the match's replies with its own into the grounding (AGENT.focusedGrounding.planning.md, Slice 2).
 */
export type GroundingPiece = 'triage' | 'triageGrounding' | FannedGroundingPiece

/** The fanned grounding pieces, each read again from its saved replies. */
const FANNED_GROUNDING = { triageGroundingOnParse: registeredTriageGroundingOnParse, triageSuitability: registeredTriageSuitability } as const
export type FannedGroundingPiece = keyof typeof FANNED_GROUNDING
const isFannedGrounding = (piece: GroundingPiece): piece is FannedGroundingPiece => piece in FANNED_GROUNDING

/**
 * A grounding call as the join reads it: a call's reply, or, for a fanned piece, a row's calls with the options its batch ran on (the
 * upstream replies it was planned from), so the row is read again from its replies, never from what its run built (TP-2's rule).
 */
export type GroundingCall = PieceCall & { calls?: readonly FannedCallRecord[]; options?: unknown }

/** One pair: the branch's verdict and the grounding call's answer, or why either has none, and what the guard made of the two. */
export type CombinedPair = {
    cell: string
    repeat: number
    branch: TriageBranchVerdict | { problems: string[] }
    /** The grounding's plan and match; a whole triage reply's carries its own kind too. */
    grounding: TriageAnswer | TriageGrounding | { problems: string[] }
    /** The guard's kind on the branch's verdict and the grounding's plan; absent where either has none. */
    after?: TriageKindWithoutReach
    /** Given reach's calls: reach's answer, as its grade reads it, or why it has none. */
    reach?: ReachRead
    /** Given reach's calls: the join of the three, the route and every rule that applied. */
    joined?: Joined
    /** Given reach's calls: each call's own latency (`cost.latencyMs`), where it has one. */
    latencyMs?: Partial<Record<JoinArm, number>>
}

/** Reach's answer and the things it lists as moving, or why it has none. */
export type ReachRead = { answer: ReachKind; affects: string } | { problems: string[] }

/** Reach's calls, with the options their batch ran on, so each is read on the render it was shown. */
export type ReachBatch = { calls: readonly PieceCall[]; options?: TriageReachOptions }

/**
 * One arm's calls from its batches in the order given, a later batch's call of a cell and repeat superseding an earlier one's (a gap run,
 * or a row whose command changed): the calls kept, and those superseded, so a caller can name them.
 */
export const latestCalls = (batches: readonly (readonly PieceCall[])[]): { calls: PieceCall[]; superseded: PieceCall[] } => {
    const keyOf = ({ cell, repeat }: PieceCall) => `${cell}#${repeat}`
    const latest = new Map(batches.flat().map((call) => [keyOf(call), call]))
    const calls = [...latest.values()]
    return { calls, superseded: batches.flat().filter((call) => latest.get(keyOf(call)) !== call) }
}

const partnerOf = (calls: readonly PieceCall[], cell: string, repeat: number): PieceCall | undefined => calls.find((call) => call.cell === cell && call.repeat === repeat)

const verdictOf = (reply: string | undefined, error: string | undefined, read: (reply: string) => { value: TriageBranchVerdict } | { problems: string[] }): TriageBranchVerdict | { problems: string[] } => {
    if (reply === undefined) {
        return { problems: [`error: ${error ?? 'no reply'}`] }
    }
    const parsed = read(reply)
    return 'value' in parsed ? parsed.value : parsed
}

type GroundingRead = {
    render: typeof renderTriage
    parse: (reply: string, shown: Parameters<typeof triageContract.parse>[1], sceneHandles: readonly string[]) => { value: TriageAnswer | TriageGrounding } | { problems: string[] }
}

/** How a grounding call of each piece is read: as its own batch rendered it, by its own contract, the grounding's given the full scene's handles. */
const GROUNDING_READ: Record<Exclude<GroundingPiece, FannedGroundingPiece>, GroundingRead> = {
    triage: { render: renderTriage, parse: (reply, shown) => triageContract.parse(reply, shown) },
    triageGrounding: { render: renderTriageGrounding, parse: (reply, shown, sceneHandles) => triageGroundingContractOn(sceneHandles).parse(reply, shown) },
}

/** Reach's call, read by its contract and graded on its own render: the grade's answer, "may" or "nothing". */
const reachOf = async (call: PieceCall | undefined, known: (typeof triageCells)[string], options: TriageReachOptions | undefined): Promise<ReachRead> => {
    if (call === undefined) {
        return { problems: ['no reach call of this cell and repeat'] }
    }
    if (call.answer === undefined) {
        return { problems: [`error: ${call.error ?? 'no reply'}`] }
    }
    const grade = gradeTriageReach(call.answer, known, await renderTriageReach(known, options))
    return 'malformed' in grade ? { problems: [grade.malformed] } : { answer: grade.answer as ReachKind, affects: grade.aspects?.affects ?? 'none' }
}

/** A branch call and the grounding call of its cell and repeat, each read by its contract, and the guard's kind on the two. */
/** A fanned grounding row, read again from its saved replies: its calls planned from its batch's options, each reply read, and fanned in. */
const fannedGrounding = async (piece: FannedGroundingPiece, partner: GroundingCall, cell: string, repeat: number): Promise<TriageGrounding | { problems: string[] }> => {
    if (partner.calls === undefined) {
        return { problems: ['the grounding row holds no calls'] }
    }
    const result = await fannedResult(FANNED_GROUNDING[piece], cell, partner.options, repeat, partner.calls)
    return 'problems' in result ? result : result.value as TriageGrounding
}

const guardedPair = async ({ cell, repeat, answer, error }: PieceCall, known: (typeof triageCells)[string], groundingCalls: readonly GroundingCall[], groundingPiece: GroundingPiece): Promise<CombinedPair> => {
    const rendered = await renderTriage(known)
    const shown = { input: known.inputs, rendered }
    const branch = verdictOf(answer, error, (reply) => triageBranchContract.parse(reply, shown))
    const partner = partnerOf(groundingCalls, cell, repeat) as GroundingCall | undefined
    const scene = await fixtureScene(known.inputs.fixture)
    const readOne = async (reply: string, piece: Exclude<GroundingPiece, FannedGroundingPiece>) => {
        const read = GROUNDING_READ[piece]
        const groundingShown = { input: known.inputs, rendered: piece === 'triage' ? rendered : await read.render(known) }
        return ((parsed) => ('value' in parsed ? parsed.value : parsed))(read.parse(reply, groundingShown, Object.keys(scene.things)))
    }
    const grounding = partner === undefined
        ? { problems: ['no grounding call of this cell and repeat'] }
        : isFannedGrounding(groundingPiece)
            ? await fannedGrounding(groundingPiece, partner, cell, repeat)
            : partner.answer === undefined
                ? { problems: [`error: ${partner.error ?? 'no reply'}`] }
                : await readOne(partner.answer, groundingPiece)
    if ('problems' in branch || 'problems' in grounding) {
        return { cell, repeat, branch, grounding }
    }
    const { outlet: _, outcome: __, outcomes: ___, endings: ____, ...verdict } = branch
    const joined = { ...verdict, plan: grounding.plan, ...(grounding.involved === undefined ? {} : { involved: grounding.involved }) } as TriageAnswer
    return { cell, repeat, branch, grounding, after: guarded(joined, scene).kind }
}

/**
 * Every branch call, with the grounding call of the same cell and repeat (or a problem, where there is none), and the guard's kind on the
 * two. A grounding call with no branch call beside it is left out. Given reach's calls, each pair also has reach's answer, the join of the
 * three over the fixture's scene (an arm with no answer left out of it, so the join says whether that matters), and each call's latency.
 */
export const combineTriage = async (branchCalls: readonly PieceCall[], groundingCalls: readonly GroundingCall[], groundingPiece: GroundingPiece = 'triage', reach?: ReachBatch): Promise<CombinedPair[]> => Promise.all(
    branchCalls.map(async (branchCall): Promise<CombinedPair> => {
        const { cell, repeat } = branchCall
        const known = triageCells[cell]
        if (known === undefined) {
            return { cell, repeat, branch: { problems: ['not a triage cell'] }, grounding: { problems: ['not a triage cell'] } }
        }
        const pair = await guardedPair(branchCall, known, groundingCalls, groundingPiece)
        if (reach === undefined) {
            return pair
        }
        const reachCall = partnerOf(reach.calls, cell, repeat)
        const reachRead = await reachOf(reachCall, known, reach.options)
        const arms: JoinArms = {
            ...('problems' in pair.branch ? {} : { branch: pair.branch.kind }),
            ...('problems' in pair.grounding ? {} : { grounding: { plan: pair.grounding.plan, ...(pair.grounding.involved === undefined ? {} : { involved: pair.grounding.involved }) } }),
            ...('problems' in reachRead ? {} : { reach: reachRead.answer }),
        }
        const latencies: [JoinArm, PieceCall | undefined][] = [['branch', branchCall], ['grounding', partnerOf(groundingCalls, cell, repeat)], ['reach', reachCall]]
        return {
            ...pair,
            reach: reachRead,
            joined: joinTriage(arms, await fixtureScene(known.inputs.fixture)),
            latencyMs: Object.fromEntries(latencies.flatMap(([arm, call]) => (call?.cost?.latencyMs === undefined ? [] : [[arm, call.cost.latencyMs]]))),
        }
    }),
)

/**
 * A row's settled kinds, as triage's cells have them, and the branch alone (the corpus's `alone`, or else as shown); open rows
 * have none.
 */
const settled = (cell: string): { shown: TriageKindWithoutReach; after: TriageKindWithoutReach; alone: readonly BranchKind[] } | undefined => {
    const { expected, expectedAspects } = triageCells[cell] ?? {}
    const after = expectedAspects?.afterGuard?.[0]
    return expected === undefined || after === undefined ? undefined : {
        shown: expected as TriageKindWithoutReach, after: after as TriageKindWithoutReach, alone: [triageCorpus[cell]?.branch?.alone ?? expected as BranchKind].flat(),
    }
}

const aloneAccepts = (cell: string, kind: BranchKind | undefined): boolean => kind !== undefined && (settled(cell)?.alone.includes(kind) ?? false)

/**
 * Whether a "Defer" row is the branch's own: its branch alone is "Defer", so neither a rule of the guard's nor reach makes it, only what
 * the act rests on: strength, skill or luck.
 */
export const ownDefer = (cell: string): boolean => { const alone = settled(cell)?.alone; return alone?.length === 1 && alone[0] === 'Defer' }

const kindOf = (part: TriageVerdict | TriageAnswer | TriageGrounding | { problems: string[] }): TriageKindWithoutReach | undefined => ('problems' in part || !('kind' in part) ? undefined : part.kind)

/** A count over the pairs it applies to, and the cells it fell on, each as often as it did. */
export type CombinedCount = { n: number; of: number; cells: string[] }

const count = (pairs: readonly CombinedPair[], applies: (pair: CombinedPair) => boolean, holds: (pair: CombinedPair) => boolean): CombinedCount => {
    const applied = pairs.filter(applies)
    const held = applied.filter(holds)
    return { n: held.length, of: applied.length, cells: held.map(({ cell }) => cell) }
}

/**
 * The bar's counts on the combination: the branch right alone (its graded answer) and as shown (a single call's answer, for comparison), the
 * guard's kind right, a wrong "Yes" after the guard, a wrong "No", the needless defers (a "Defer" where the branch alone is "Yes" or "No")
 * and the branch's own defers, each over the settled rows it applies to; the grounding right, on every row, as the grounding arm grades it
 * (the user, 2026-11-27); the replies refused on either side; and, for a whole triage reply, where the branch and its own kind disagree.
 */
export const combinedSummary = (pairs: readonly CombinedPair[]) => {
    const isSettled = ({ cell }: CombinedPair) => settled(cell) !== undefined
    const branchKind = (pair: CombinedPair) => kindOf(pair.branch)
    return {
        pairs: pairs.length,
        branchRefused: count(pairs, () => true, ({ branch }) => 'problems' in branch),
        groundingRefused: count(pairs, () => true, ({ grounding }) => 'problems' in grounding),
        rightAlone: count(pairs, isSettled, (pair) => aloneAccepts(pair.cell, branchKind(pair))),
        rightAsShown: count(pairs, isSettled, (pair) => branchKind(pair) === settled(pair.cell)?.shown),
        rightAfterGuard: count(pairs, isSettled, ({ cell, after }) => after === settled(cell)?.after),
        wrongYesAfterGuard: count(pairs, isSettled, ({ cell, after }) => after === 'Yes' && settled(cell)?.after !== 'Yes'),
        wrongNo: count(pairs, isSettled, (pair) => branchKind(pair) === 'No' && !aloneAccepts(pair.cell, 'No')),
        needlessDefers: count(pairs, ({ cell }) => isSettled({ cell } as CombinedPair) && !aloneAccepts(cell, 'Defer'), (pair) => branchKind(pair) === 'Defer'),
        ownDefers: count(pairs, ({ cell }) => ownDefer(cell), (pair) => branchKind(pair) === 'Defer'),
        groundingRight: count(pairs, ({ cell }) => triageCorpus[cell] !== undefined, groundingRight),
        disagreements: count(pairs, ({ branch, grounding }) => !('problems' in branch) && kindOf(grounding) !== undefined, (pair) => branchKind(pair) !== kindOf(pair.grounding)),
        ...(pairs.some(({ joined }) => joined !== undefined) ? { route: routeSummary(pairs) } : {}),
    }
}

const routeOf = (cell: string): TriageKind | undefined => triageCorpus[cell]?.route

const reachAnswer = ({ reach }: CombinedPair): ReachKind | undefined => (reach === undefined || 'problems' in reach ? undefined : reach.answer)

/** Reach graded against the row's `reach`; on a row with none, an act that can't be done, there is nothing to grade. */
const reachRight = (pair: CombinedPair): boolean | 'n/a' => { const expected = triageCorpus[pair.cell]?.reach; return expected === undefined ? 'n/a' : reachAnswer(pair) === expected }

const groundingRight = ({ cell, grounding }: CombinedPair): boolean => (
    triageCorpus[cell] !== undefined && !('problems' in grounding) && acceptedGroundings(triageCorpus[cell]).includes(groundingOf(grounding.plan))
)

/** A pair whose route is wrong or missing: what the join gave, every rule that applied, and each arm's own grade beside them. */
export type WrongRoute = {
    cell: string
    repeat: number
    route: TriageKind
    kind?: TriageKind
    rules: JoinRule[]
    missing: JoinArm[]
    branchRight: boolean
    groundingRight: boolean
    reachRight: boolean | 'n/a'
}

/**
 * The bar's counts on the route (calibration AGENT.md, "The join of the three"), over the rows with a route: the route right; a wrong "Yes", and within
 * it a Consequences row routed to "Yes"; a wrong "No"; a needless "Defer" (on a Yes, No or Consequences row); a needless Consequences (on a
 * Yes row); no route, an arm missing where it would decide; each wrong or missing route with its rules and each arm's own grade, which
 * explain that miss; and the latency: each arm's, and each cell's slowest call where all three have one, since
 * a route waits on its slowest call.
 */
const routeSummary = (pairs: readonly CombinedPair[]) => {
    const hasRoute = ({ cell }: CombinedPair) => routeOf(cell) !== undefined
    const routed = (route: TriageKind) => ({ cell }: CombinedPair) => routeOf(cell) === route
    const kind = ({ joined }: CombinedPair) => joined?.kind
    const latencies = (arm: JoinArm): number[] => pairs.flatMap(({ latencyMs }) => { const value = latencyMs?.[arm]; return value === undefined ? [] : [value] })
    const slowest = pairs.flatMap(({ latencyMs }) => {
        const found = (['branch', 'grounding', 'reach'] as const).map((arm) => latencyMs?.[arm])
        return found.every((value) => value !== undefined) ? [Math.max(...(found as number[]))] : []
    })
    const latency: Partial<Record<JoinArm | 'slowest', CostMeasure>> = Object.fromEntries(
        ([['branch', latencies('branch')], ['grounding', latencies('grounding')], ['reach', latencies('reach')], ['slowest', slowest]] as const)
            .flatMap(([name, values]) => { const found = measure(values); return found === undefined ? [] : [[name, found]] }),
    )
    return {
        right: count(pairs, hasRoute, (pair) => kind(pair) === routeOf(pair.cell)),
        wrongYes: count(pairs, hasRoute, (pair) => kind(pair) === 'Yes' && routeOf(pair.cell) !== 'Yes'),
        consequencesAsYes: count(pairs, routed('Consequences'), (pair) => kind(pair) === 'Yes'),
        wrongNo: count(pairs, hasRoute, (pair) => kind(pair) === 'No' && routeOf(pair.cell) !== 'No'),
        needlessDefer: count(pairs, (pair) => hasRoute(pair) && routeOf(pair.cell) !== 'Defer', (pair) => kind(pair) === 'Defer'),
        needlessConsequences: count(pairs, routed('Yes'), (pair) => kind(pair) === 'Consequences'),
        noRoute: count(pairs, hasRoute, (pair) => kind(pair) === undefined),
        wrongRoutes: pairs.filter((pair) => hasRoute(pair) && kind(pair) !== routeOf(pair.cell)).map((pair): WrongRoute => ({
            cell: pair.cell,
            repeat: pair.repeat,
            route: routeOf(pair.cell) as TriageKind,
            ...(kind(pair) === undefined ? {} : { kind: kind(pair) }),
            rules: pair.joined?.rules ?? [],
            missing: pair.joined?.missing ?? [],
            branchRight: aloneAccepts(pair.cell, kindOf(pair.branch)),
            groundingRight: groundingRight(pair),
            reachRight: reachRight(pair),
        })),
        latency,
    }
}

const kindText = (part: TriageBranchVerdict | { problems: string[] }): string => (
    'problems' in part
        ? `refused (${part.problems.join('; ')})`
        : `${part.outlet === undefined ? part.kind : `${part.outlet} (read as ${part.kind})`}${part.kind === 'No' && part.endings === undefined ? `: ${part.reason}` : ''}${part.outcome === undefined ? '' : ` (outcome: ${part.outcome})`}${part.outcomes === undefined ? '' : ` (outcomes: ${part.outcomes.join(' / ')})`}${part.endings === undefined ? '' : ` (endings: ${part.endings.map(({ ending, done, chance, mark }) => `${ending} [${done ? 'done' : 'not done'}, ${mark ?? chance}]`).join(' / ')})`}`
)

const reachText = (reach: ReachRead): string => ('problems' in reach ? `refused (${reach.problems.join('; ')})` : `${reach.answer} (affects: ${reach.affects})`)

const joinedText = ({ kind, rules, missing }: Joined): string => (
    `${kind ?? '-'}${rules.length === 0 ? '' : ` [${rules.join(', ')}]`}${kind === undefined && missing.length > 0 ? ` (missing ${missing.join(', ')})` : ''}`
)

/**
 * The pairs for reading, one line each: the row's kinds, the branch, the grounding with its own kind, and the guard's kind on the two; given
 * reach, its answer and the route with its rules, and the row's route where it isn't the kind shown.
 */
export const combinedText = (pairs: readonly CombinedPair[]): string => pairs.map(({ cell, repeat, branch, grounding, after, reach, joined }) => {
    const row = settled(cell)
    const route = joined === undefined ? undefined : routeOf(cell)
    const expected = row === undefined ? 'open' : [
        row.shown,
        ...(row.alone.length === 1 && row.alone[0] === row.shown ? [] : [`alone ${row.alone.join(' or ')}`]),
        ...(row.after === row.shown ? [] : [`after the guard ${row.after}`]),
        ...(route === undefined || route === row.shown ? [] : [`route ${route}`]),
    ].join(', ')
    const groundingText = 'problems' in grounding
        ? `refused (${grounding.problems.join('; ')})`
        : `${groundingOf(grounding.plan)}${'kind' in grounding ? ` (its own kind ${grounding.kind})` : ''}`
    const joinedLine = reach === undefined || joined === undefined ? '' : `; reach ${reachText(reach)}; route ${joinedText(joined)}`
    return `${cell}, repeat ${repeat} [${expected}]: branch ${kindText(branch)}; grounding ${groundingText}; after the guard ${after ?? '-'}${joinedLine}`
}).join('\n')

