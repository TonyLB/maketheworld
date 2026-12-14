//
// Hand verdicts (calibration/graphHarness/AGENT.md, "Hand verdicts"; the graph harness plan's 8d1): a `byHand` expectation's verdicts are
// `ungraded` when a measurement is taken, and a person grades them. The sheet lists a measurement's ungraded hand verdicts, each with what
// to look for and the output, shown as its readout presents it; the person fills in each row's outcome and note, and the recorder writes
// them into the measurement. Only an unkept measurement takes them: a keep is a record and doesn't change. A regrade carries a hand verdict
// forward where it grades the same entry against the same expectation version (`carryHandVerdicts`), so a kept measurement graded by
// hand regrades to its own totals.
//
import type { GradedStudy } from './grade'
import { totalsOf } from './grade'
import type { Measurement, Verdict } from './records'
import { recordStore } from './store'

/** One row of a sheet: the verdict it grades, what to look for, the output as lines, and the person's outcome and note. */
export type HandSheetRow = {
    combination: string
    expectation: string
    element?: number
    sample?: number
    lookFor?: string
    given: string[]
    /** `''` until graded; a row left blank is skipped. */
    outcome: '' | 'right' | 'wrong'
    note: string
}

export type HandSheet = { study: string; arm: string; measurement: string; rows: HandSheetRow[] }

/** A verdict's identity within a measurement: its combination, expectation, element and sample. */
const verdictKey = ({ combination, expectation, element, sample }: Pick<Verdict, 'combination' | 'expectation' | 'element' | 'sample'>): string =>
    [combination, expectation, element ?? '', sample ?? ''].join('|')

const isHandRubric = (study: GradedStudy, expectation: string): boolean =>
    study.expectations.find(({ id }) => id === expectation)?.rubric.name === 'byHand'

/** An output as a person reads it: its readout's `present` where it has one, else JSON; as lines, so the sheet stays readable. */
const presented = (study: GradedStudy, expectation: string, given: unknown): string[] => {
    if (given === undefined) {
        return []
    }
    const node = study.expectations.find(({ id }) => id === expectation)?.node
    const present = node === undefined ? undefined : study.readouts?.[node]?.present
    return (present === undefined ? JSON.stringify(given, null, 2) : present(given)).split('\n')
}

const findMeasurement = (study: GradedStudy, arm: string, id: string): Measurement | undefined =>
    recordStore(study.root).listMeasurements(arm).find((measurement) => measurement.id === id)

/** The sheet for a measurement: a row per ungraded verdict of a `byHand` expectation, in the measurement's order. */
export const handSheet = (studyId: string, study: GradedStudy, arm: string, measurementId: string): HandSheet | { refusals: string[] } => {
    const measurement = findMeasurement(study, arm, measurementId)
    if (measurement === undefined) {
        return { refusals: [`no measurement ${measurementId} in arm ${arm}`] }
    }
    const rows = measurement.verdicts
        .filter(({ outcome, expectation }) => outcome === 'ungraded' && isHandRubric(study, expectation))
        .map(({ combination, expectation, element, sample, note, given }): HandSheetRow => ({
            combination,
            expectation,
            ...(element === undefined ? {} : { element }),
            ...(sample === undefined ? {} : { sample }),
            ...(note === undefined ? {} : { lookFor: note }),
            given: presented(study, expectation, given),
            outcome: '',
            note: '',
        }))
    return { study: studyId, arm, measurement: measurementId, rows }
}

export type RecordHandArgs = { study: GradedStudy; studyId: string; arm: string; sheet: HandSheet; now?: () => string }

/**
 * A filled sheet recorded: each graded row's outcome and note set on its verdict, marked as the person's, and the totals recomputed.
 * Refused whole, nothing written, where the sheet names another study, arm or measurement, the measurement is kept, a row's outcome is
 * neither `right` nor `wrong` (nor blank), or a row names no hand verdict of the measurement. A verdict already graded by hand may be
 * graded again.
 */
export const recordHand = (args: RecordHandArgs): { measurement: Measurement; recorded: number; blank: number } | { refusals: string[] } => {
    const { study, studyId, arm, sheet } = args
    if (sheet.study !== studyId || sheet.arm !== arm) {
        return { refusals: [`the sheet is for ${sheet.study} ${sheet.arm}, not ${studyId} ${arm}`] }
    }
    const measurement = findMeasurement(study, arm, sheet.measurement)
    if (measurement === undefined) {
        return { refusals: [`no measurement ${sheet.measurement} in arm ${arm}`] }
    }
    if (measurement.keep !== undefined) {
        return { refusals: [`${measurement.id} is kept, and a keep doesn't change: grade an unkept measurement, then keep it`] }
    }
    const byKey = new Map(measurement.verdicts.map((verdict) => [verdictKey(verdict), verdict]))
    const graded = sheet.rows.filter(({ outcome }) => outcome !== '')
    const refusals = graded.flatMap((row) => {
        const found = byKey.get(verdictKey(row))
        const at = `${row.combination} ${row.expectation}${row.element === undefined ? '' : ` [${row.element}]`}`
        if (row.outcome !== 'right' && row.outcome !== 'wrong') {
            return [`${at}: outcome ${JSON.stringify(row.outcome)} is not right or wrong`]
        }
        if (found === undefined || !isHandRubric(study, found.expectation) || (found.outcome !== 'ungraded' && found.byHand === undefined)) {
            return [`${at}: no hand verdict of ${measurement.id} has that key`]
        }
        return []
    })
    if (refusals.length > 0) {
        return { refusals }
    }
    const recordedAt = (args.now ?? (() => new Date().toISOString()))()
    const rows = new Map(graded.map((row) => [verdictKey(row), row]))
    const verdicts = measurement.verdicts.map((verdict): Verdict => {
        const row = rows.get(verdictKey(verdict))
        if (row === undefined) {
            return verdict
        }
        const note = row.note.trim()
        return { ...verdict, outcome: row.outcome as 'right' | 'wrong', byHand: { reader: 'user', recordedAt, ...(note === '' ? {} : { text: note }) } }
    })
    const updated: Measurement = { ...measurement, verdicts, totals: totalsOf(study, verdicts) }
    recordStore(study.root).writeMeasurement(updated)
    return { measurement: updated, recorded: graded.length, blank: sheet.rows.length - graded.length }
}

/**
 * A regrade's verdicts with the original's hand verdicts carried forward: where the regrade gives the same verdict ungraded, against the
 * same expectation version (a regrade grades the original's own entries, so an ungraded verdict there read the same output). A hand
 * verdict whose expectation changed, or whose entry is gone, is dropped and named.
 */
export const carryHandVerdicts = (original: Measurement, regraded: readonly Verdict[]): { verdicts: Verdict[]; dropped: string[] } => {
    const hand = new Map(original.verdicts.filter(({ byHand }) => byHand !== undefined).map((verdict) => [verdictKey(verdict), verdict]))
    const carried = new Set<string>()
    const verdicts = regraded.map((verdict) => {
        const was = hand.get(verdictKey(verdict))
        if (was === undefined || verdict.outcome !== 'ungraded' || was.version !== verdict.version) {
            return verdict
        }
        carried.add(verdictKey(verdict))
        return { ...verdict, outcome: was.outcome, byHand: was.byHand }
    })
    const regradedByKey = new Map(regraded.map((verdict) => [verdictKey(verdict), verdict]))
    const dropped = [...hand.entries()].filter(([key]) => !carried.has(key)).map(([key, was]) => {
        const now = regradedByKey.get(key)
        const why = now === undefined ? 'no longer graded'
            : now.version !== was.version ? `its expectation is now @${now.version}`
                : `the regrade gives ${now.outcome}`
        return `${was.combination} ${was.expectation}${was.element === undefined ? '' : ` [${was.element}]`}: hand verdict ${was.outcome} dropped (${why})`
    })
    return { verdicts, dropped }
}
