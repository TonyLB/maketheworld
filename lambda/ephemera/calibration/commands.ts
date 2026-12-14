//
// The table behind `npm run calibration` (cli.ts): each command's one-line description and its CLI's `main`. A CLI does nothing when it
// loads, so importing them all runs only the one named.
// A command's name is the npm script it was before the tools were nested (2026-12-14).
//
import { main as assembleChainMain } from './compositionProbe/assembleChainCli'
import { main as readChainsMain } from './compositionProbe/readChainsCli'
import { main as graphArmMain } from './graphHarness/graphArmCli'
import { main as graphCoverageMain } from './graphHarness/graphCoverageCli'
import { main as graphGradeMain } from './graphHarness/graphGradeCli'
import { main as graphHandMain } from './graphHarness/graphHandCli'
import { main as graphKeepMain } from './graphHarness/graphKeepCli'
import { main as graphPromoteMain } from './graphHarness/graphPromoteCli'
import { main as graphReadMain } from './graphHarness/graphReadCli'
import { main as graphRunMain } from './graphHarness/graphRunCli'
import { main as graphSizeMain } from './graphHarness/graphSizeCli'
import { main as planCensusMain } from './imaginationPieces/planCensusCli'
import { main as readPlansMain } from './imaginationPieces/readPlansCli'
import { main as invokeProbeMain } from './invokeProbeCli'
import { main as graphImportMain } from './oraclePieces/triage/graphImportCli'
import { main as assembleDraftMain } from './pieceProbe/assembleDraftCli'
import { main as readBatchMain } from './pieceProbe/readBatchCli'

export type CalibrationMain = (args: readonly string[]) => number | Promise<number>

export type CalibrationCommand = {
    group: string
    description: string
    main: CalibrationMain
}

export const CALIBRATION_COMMANDS: Record<string, CalibrationCommand> = {
    'graph-run': {
        group: 'graph harness',
        description: 'run a template over an arm on the calibration lambda and record what returns',
        main: graphRunMain,
    },
    'graph-coverage': {
        group: 'graph harness',
        description: 'the coverage report: each slot a run request reaches, and its standing',
        main: graphCoverageMain,
    },
    'graph-grade': {
        group: 'graph harness',
        description: 'grade an arm\'s slots against the study\'s expectations and record a measurement',
        main: graphGradeMain,
    },
    'graph-read': {
        group: 'graph harness',
        description: 'read an arm: ledger, compare, tally, preview, shape',
        main: graphReadMain,
    },
    'graph-hand': {
        group: 'graph harness',
        description: 'grade a measurement\'s hand verdicts: write a sheet, then record it',
        main: graphHandMain,
    },
    'graph-keep': {
        group: 'graph harness',
        description: 'keep, release, regrade or branch from a measurement',
        main: graphKeepMain,
    },
    'graph-promote': {
        group: 'graph harness',
        description: 'promote reviewed entries to goldens or named inputs',
        main: graphPromoteMain,
    },
    'graph-arm': {
        group: 'graph harness',
        description: 'edit an arm: draft, merge, prune',
        main: graphArmMain,
    },
    'graph-size': {
        group: 'graph harness',
        description: 'the records\' size, by study and arm',
        main: graphSizeMain,
    },
    'graph-import': {
        group: 'graph harness',
        description: 'import one of triage\'s committed batch sets into its arm, with no model call',
        main: graphImportMain,
    },
    'invoke-probe': {
        group: 'probes',
        description: 'run one payload on the calibration lambda and save the response',
        main: invokeProbeMain,
    },
    'assemble-draft': {
        group: 'probes',
        description: 'write a PieceProbe payload from an ask and a core',
        main: assembleDraftMain,
    },
    'read-batch': {
        group: 'probes',
        description: 'print a piece\'s saved batches as one markdown page',
        main: readBatchMain,
    },
    'read-plans': {
        group: 'probes',
        description: 'print the plans a playByPlay or consequences batch builds',
        main: readPlansMain,
    },
    'plan-census': {
        group: 'probes',
        description: 'the consequence census of playByPlay batches',
        main: planCensusMain,
    },
    'assemble-chain': {
        group: 'probes',
        description: 'write a CompositionProbe payload from each live piece\'s draft',
        main: assembleChainMain,
    },
    'read-chains': {
        group: 'probes',
        description: 'print a CompositionProbe response\'s chains hop by hop',
        main: readChainsMain,
    },
}

export const commandsText = (commands: Record<string, CalibrationCommand> = CALIBRATION_COMMANDS): string => {
    const width = Math.max(...Object.keys(commands).map((name) => name.length))
    const groups = [...new Set(Object.values(commands).map(({ group }) => group))]
    return groups.map((group) => [
        `${group}:`,
        ...Object.entries(commands)
            .filter(([, command]) => command.group === group)
            .map(([name, { description }]) => `  ${name.padEnd(width)}  ${description}`),
    ].join('\n')).join('\n\n')
}
