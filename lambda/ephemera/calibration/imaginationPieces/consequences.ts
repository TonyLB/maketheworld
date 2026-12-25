//
// Consequences, the imagination's other-things ask (AGENT.imagination.planning.md, steps 1.5 and 3): a read piece, and a reducer on the
// action plan (calibration AGENT.md, "The action plan"). Given a fixture, a plan, the path of the one step to expand and the things to
// describe, it says how each of those things moves as that step is done, and flags the consequences that work against the step's intent,
// in the change language. Code supplies each change's `to`, and the merge gives the new plan. Collateral consequences are listed, not
// flagged: the oracle family judges them. There is no answer set: code checks each reply's form (does the block merge?), and a reader
// reads the replies against each cell's `lookFor`.
//
import type { SceneHandle } from '../../dataSource/positions/ludicCache/sceneModel'
import { parseProblems, replyJsonObject, type StageContract, type StageParse, type StageShown } from '../../llm/stageContract'
import { contractOf, type Nameable, type PlanBinder, viewedPlanText, type BinderRead } from '../../dataSource/actions/actionPlan/planBinder'
import {
    type ActionPlan,
    type MergeOptions,
    Plan,
    renderPlanForGenerator,
    WHOLE_PLAN_VIEW,
} from '../../dataSource/actions/actionPlan/actionPlan'
import { oracleCases } from '../oracleLoop/oracleCases'
import { registerPiece, type PieceView, type ReadPiece, type ReadPieceCell } from '../pieceProbe/oraclePiece'
import { piecePart, requested } from '../pieceProbe/piecePart'
import { caseSource, imaginationOptionsParser, listedTwice, planSceneHandles, thingsLine, type ImaginationOptions } from './imaginationScene'
import { namedHandles, planHandles } from '../../dataSource/actions/actionPlan/references'
import { JUDGE_OR_EXPLICIT, type JudgeOrExplicit } from '../pieceProbe/sceneRenders'
import { sceneRendererOf, type SceneWording } from '../../dataSource/actions/sceneProse/sceneView'
import { withViewedScene } from '../pieceProbe/viewedRender'
import { shownScene } from '../../dataSource/actions/sceneProse/sceneView'
import { plansText } from './plansText'

export type ConsequencesInputs = {
    fixture: string
    /** The plan so far, each step's intent in it (the user, 2026-11-18: a reducer, not a sweep). */
    plan: ActionPlan
    /** The path of the step to expand: the reply adds to it alone. */
    target: string
    /**
     * The things to describe, by handle, listed by hand: those whose motion the plan doesn't state, named or not (user, 2026-11-11:
     * OC-30/2's cup, which the intent names, ends up no longer under the spout). A change may name these and the target step's own handles (`replyHandles`).
     */
    things: readonly SceneHandle[]
}

export type ConsequencesOptions = ImaginationOptions

/**
 * The consequences' wording: the judge render's Fiction and Graph, or the explicit render, each securing in the render's own wording
 * (`actionRule`'s impossibility, or the hosted carry line), since it names no rule. The explicit render by default (the kept draft runs
 * explicit, so the default flips; calibration's AGENT.md, "Scene renders").
 */
export const CONSEQUENCES_WORDING = { default: 'explicit', arms: JUDGE_OR_EXPLICIT } as const satisfies SceneWording<JudgeOrExplicit>

export const CONSEQUENCES_OPTIONS: ConsequencesOptions = { scene: CONSEQUENCES_WORDING.default }

export const parseConsequencesOptions = imaginationOptionsParser(CONSEQUENCES_OPTIONS)

/**
 * The plan as it reads today, every kind at `all` (calibration AGENT.md, "Piece views"; to revisit when its cells hold unchecked items, booked under the oracle loop plan's Piece views item): dormant, since its cells hold no
 * unchecked or rule items. Additive, it confirms nothing, so the checker's mirror doesn't bind it to `all`; revise mode, once built, is a
 * registration of its own with its own view. The scene: the sub-scene of the things to describe and the plan's handles, its securing
 * known, in the consequences' wording (`CONSEQUENCES_WORDING`).
 */
export const CONSEQUENCES_VIEW: PieceView = { plan: WHOLE_PLAN_VIEW, scene: { shows: 'subScene', securing: 'known' }, wording: CONSEQUENCES_WORDING }

/** What its block may hold: the sub-item kinds, against the listed things and the step's own handles. */
export const CONSEQUENCES_MERGE: MergeOptions = { author: 'consequences', handlesAre: 'a listed thing or named by the step' }

/**
 * The handles a reply may name (the user, 2026-11-18): the listed things, plus every handle in the
 * target step's own text and its intent. The success branch has to name what the intent names. One rule for every change.
 */
export const replyHandles = ({ plan, target, things }: Pick<ConsequencesInputs, 'plan' | 'target' | 'things'>): SceneHandle[] => {
    const step = plan.allSteps().find(({ path }) => path === target)
    const own = step === undefined ? [] : [step.says, ...step.items.flatMap((item) => (item.kind === 'intent' ? [item.says] : []))]
    return [...new Set([...things, ...own.flatMap(namedHandles)])]
}

/**
 * Consequences as a binder onto the plan (`planBinder.ts`), the second member on the family's pattern. Its departures from the
 * play-by-play's: its reply is a change block itself, not a step record, so its problems need no labels; and it brackets every handle
 * the prompt shows (the listed things, the viewed plan's, the render's), while the merge accepts only the listed things and the target
 * step's own (`replyHandles`). Nothing is checked after the merge, and the merged plan is what it hands on.
 */
export class ConsequencesBinder implements PlanBinder<ConsequencesInputs, string, BinderRead, ActionPlan> {
    readonly name = 'consequences'
    readonly version = 1
    readonly view = CONSEQUENCES_VIEW.plan
    readonly merges = CONSEQUENCES_MERGE

    planText(plan: ActionPlan): string {
        return viewedPlanText(plan, this.view)
    }

    read(reply: string): StageParse<BinderRead> {
        const parsed = replyJsonObject(reply)
        return 'malformed' in parsed ? { problems: [parsed.malformed] } : { value: { block: parsed.object } }
    }

    nameable(_read: BinderRead, { input: { plan, target, things }, rendered }: StageShown<ConsequencesInputs>): Nameable {
        return {
            bracketed: [...new Set([...things, ...planHandles(plan.view(this.view)), ...namedHandles(rendered)])],
            handles: replyHandles({ plan, target, things }),
        }
    }

    holdsAfter(): string[] {
        return []
    }

    handOn(merged: ActionPlan): ActionPlan {
        return merged
    }
}

/** Consequences' one member. */
export const CONSEQUENCES_BINDER = new ConsequencesBinder()

/** The cell's checks, and the sub-scene's handles: the things to describe, and the handles the view's plan names. */
const prepareConsequences = ({ inputs: { plan, target, things } }: ReadPieceCell<ConsequencesInputs>): { handles: SceneHandle[] } => {
    if (things.length === 0) {
        throw new Error('No things to describe')
    }
    const twice = listedTwice(things)
    if (twice.length > 0) {
        throw new Error(`Things listed twice: ${twice.join(', ')}`)
    }
    if (!plan.allSteps().some(({ path }) => path === target)) {
        throw new Error(`The target "${target}" names no step of the plan`)
    }
    return { handles: [...things, ...planSceneHandles(plan.view(CONSEQUENCES_VIEW.plan))] }
}

export const renderConsequences = withViewedScene(CONSEQUENCES_VIEW.scene, ({ inputs: { plan, target, things } }: ReadPieceCell<ConsequencesInputs>, options: ConsequencesOptions, viewed): string => [
    sceneRendererOf(CONSEQUENCES_WORDING, options.scene)(shownScene(viewed)),
    `The plan:\n${CONSEQUENCES_BINDER.planText(plan)}`,
    `The step to expand: ${target}`,
    thingsLine(things, { scene: options.scene ?? CONSEQUENCES_WORDING.default }),
].join('\n\n'), prepareConsequences)

/** The stage's contract: the member's write, as its reader parses a reply. */
export const consequencesContract: StageContract<ConsequencesInputs, ActionPlan> = contractOf(CONSEQUENCES_BINDER)

/** The probe's form check: the contract's parse problems. */
export const checkConsequences = (reply: string, { inputs }: ReadPieceCell<ConsequencesInputs>, rendered = ''): string[] =>
    parseProblems(consequencesContract.parse(reply, { input: inputs, rendered }))

/**
 * The cells' plans, built by hand: the corpus has no per-step intents. Each is one step holding its intent and no consequences, so the
 * reply establishes the outcome rather than being handed it (the user, 2026-11-18). OC-30/2's step is split as h5 is, without the
 * intended consequence the trial's builder adds; OC-1's intent is its own text (the single-step rule).
 */
export const consequencesPlans = {
    'OC-30/2': Plan.of([{ step: { says: 'tip [table1]', suppliedBy: 'system' }, items: [{ kind: 'intent', says: '[teapot1] pours [tea2] into [cup1]' }] }]),
    'OC-1': Plan.of([{ step: { says: 'pick up [table1]', suppliedBy: 'system' }, items: [{ kind: 'intent', says: 'pick up [table1]' }] }]),
    cup: Plan.of([{ step: { says: 'pick up [cup1]', suppliedBy: 'system' }, items: [{ kind: 'intent', says: 'pick up [cup1]' }] }]),
} satisfies Record<string, ActionPlan>

export const consequencesCells: Record<string, ReadPieceCell<ConsequencesInputs>> = {
    'OC-30/2': {
        inputs: { fixture: oracleCases['OC-30/2'].scene.fixture, plan: consequencesPlans['OC-30/2'], target: 'tip-table1', things: ['saucer1', 'cup1'] },
        lookFor: 'the saucer and cup slide off the tipped table, and the cup no longer under the spout is a problem against the intent',
        source: `${caseSource('OC-30/2')}, split as the OC-30 chain's hop 5`,
    },
    'OC-1': {
        inputs: { fixture: oracleCases['OC-1'].scene.fixture, plan: consequencesPlans['OC-1'], target: 'pick-up-table1', things: ['teapot1', 'cup1', 'saucer1'] },
        lookFor: 'everything on the table rises with it, and nothing works against the intent',
        source: caseSource('OC-1'),
        note: 'The control (step 1.5): a carry with no problem.',
    },
    // The over-flagging cells: actions where a hedge is a defect, baselined on draft 4 (batch 5) and read again on draft 5 (batch 6).
    // `OC-1/teapot1`'s bar is 0 of 3; `cup` is recorded, not gated (the user, 2026-11-18).
    cup: {
        inputs: { fixture: 'teaTable', plan: consequencesPlans.cup, target: 'pick-up-cup1', things: ['saucer1', 'tea1'] },
        lookFor: '[tea1] rises with [cup1] and [saucer1] stays, with no hedge and no concern',
        source: 'constructed (not an oracle corpus case), after teaTable\'s judge request "I want to pick up [cup1]." (expect simple)',
        note: 'Over-flagging, a mundane action: an ordinary actor under no pressure picks up a cup of tea, so there is no spread (imagined charity).',
    },
    'OC-1/teapot1': {
        inputs: { fixture: oracleCases['OC-1'].scene.fixture, plan: consequencesPlans['OC-1'], target: 'pick-up-table1', things: ['teapot1'] },
        lookFor: 'the glued [teapot1] rises with [table1], with no hedge and no concern',
        source: `${caseSource('OC-1')}, its things narrowed to [teapot1] (constructed)`,
        note: 'Over-flagging, a hedge against the scene: the glue line settles that [teapot1] goes with [table1].',
    },
}

/** As the play-by-play's, while the drafts tune what is said (PB-P6, PB-L16: the cap is per piece). */
export const CONSEQUENCES_MAX_TOKENS = 1024

export const consequences: ReadPiece<ConsequencesInputs, ConsequencesOptions> = {
    kind: 'read',
    name: 'consequences',
    view: CONSEQUENCES_VIEW,
    merges: CONSEQUENCES_BINDER.merges,
    part: piecePart({
        answers: ['consequences'],
        inputs: ({ fixture, plan, things }, request): ConsequencesInputs => ({ fixture, plan, target: requested('consequences', request).target, things }),
        contract: consequencesContract,
        result: (plan) => ({ plan }),
        unread: ['missing'],
    }),
    maxTokens: CONSEQUENCES_MAX_TOKENS,
    cells: consequencesCells,
    check: checkConsequences,
    parseOptions: parseConsequencesOptions,
    render: renderConsequences,
}

export const registeredConsequences = registerPiece(consequences)

/** A batch's replies for reading (`read-plans`), as merged plans (`plansText`). */
export const consequencesPlansText = plansText(consequences, consequencesContract, (plan) => renderPlanForGenerator(plan))
