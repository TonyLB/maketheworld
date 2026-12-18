import { fannedResult } from '../../pieceProbe/fannedPiece'
import { registeredTriageGroundingOnParse, type TriageGroundingOnParse } from './groundingOnParse'
import type { NamedEntry } from '../../../dataSource/actions/triage/groundingLines'
import { savedBatchBody } from './suitabilityFixture'
import { readTwoFieldItems, twoFieldItem } from './twoFieldLines'

/** The verdicts an entry counts, by handle, and what it reaches. */
const counted = (read: ReturnType<typeof readTwoFieldItems>) => {
    if ('problems' in read) {
        return read
    }
    const { candidates, improvised, considered } = read as NamedEntry
    return { candidates, improvised, verdicts: Object.fromEntries((considered ?? []).map(({ handle, verdict }) => [handle, verdict])) }
}

describe('a named line, Kind and Description, by the table (Fm3b, Fm3e)', () => {
    it.each([
        ['yes, match by name, it is a lantern', 'yes, match by description, it is brass', 'yes'],
        ['yes, match by kind, a skiff is a boat', 'yes, no describing words', 'yes'],
        ['yes, match by name, it is a lantern', 'n/a.', 'yes'],
        ['yes, match by name, it is a lantern', 'no, not the description, it is tin', 'no'],
        ['yes, match by name, it is a lantern', 'maybe, partial match by description, its colour is not given', 'maybe'],
        ['maybe, borderline kind, a torch might be a lantern', 'yes, match by description, it is brass', 'maybe'],
        ['maybe, partial match by kind, a light of some sort', 'no, not the description, it is tin', 'no'],
        ['maybe, partial match by kind, a light of some sort', 'maybe, partial match by description, colour not given', 'maybe'],
        ['no, related, but distinct, it is the lantern\'s hook', 'yes, match by description, it is brass', 'no'],
        ['no, not the kind, it is a rug', 'maybe, partial match by description, colour not given', 'no'],
    ])('Kind: %s. Description: %s → %s', (kind, description, verdict) => {
        expect(twoFieldItem(`[lamp1] Kind: ${kind}. Description: ${description}`)).toMatch(new RegExp(`^\\[lamp1\\] ${verdict}, Kind `))
    })

    it('reads by the templates, never by the verdict Micro wrote in a field', () => {
        expect(twoFieldItem('[lamp1] Kind: maybe, match by name, it is a lantern. Description: n/a')).toMatch(/^\[lamp1\] yes, /)
    })

    it('reads a bare Kind in the "other" row as "no", and refuses any other bare Kind', () => {
        expect(twoFieldItem('[rug1] Kind: no, not the kind, it is a rug')).toBe('[rug1] no, Kind no, not the kind, it is a rug; no Description')
        expect(twoFieldItem('[lamp1] Kind: yes, match by name, it is a lantern')).toEqual({ problems: [expect.stringContaining('a bare "Kind:"')] })
    })

    it('refuses a template off its list, and a template in the other field\'s list', () => {
        expect(twoFieldItem('[lamp1] Kind: yes, a fine lantern. Description: n/a')).toEqual({ problems: [expect.stringContaining('off its list')] })
        expect(twoFieldItem('[lamp1] Kind: yes, match by description, it is brass. Description: yes, match by name, a lantern'))
            .toEqual({ problems: [expect.stringContaining('off its list')] })
    })
})

describe('a class line, Quality and Use (Fm3h)', () => {
    it.each([
        ['yes, has the quality, it is jagged', 'n/a', 'yes'],
        ['no, lacks the quality, it is smooth', 'n/a.', 'no'],
        ['maybe, quality varies, some are jagged', 'n/a', 'maybe'],
        ['n/a', 'yes, fit for the use, it could prop the gate', 'yes'],
        ['n/a', 'maybe, use depends, some are too light', 'maybe'],
        ['yes, has the quality, it is heavy', 'maybe, use depends, it may slide', 'maybe'],
        ['yes, has the quality, it is heavy', 'no, unfit for the use, it would tear the map', 'no'],
    ])('Quality: %s. Use: %s → %s', (quality, use, verdict) => {
        expect(twoFieldItem(`[stone1] Quality: ${quality}. Use: ${use}`)).toMatch(new RegExp(`^\\[stone1\\] ${verdict}, Quality `))
    })

    it('refuses both fields "n/a", and a template off its list', () => {
        expect(twoFieldItem('[stone1] Quality: n/a. Use: n/a.')).toEqual({ problems: [expect.stringContaining('both fields')] })
        expect(twoFieldItem('[stone1] Quality: yes, it is sharp enough. Use: n/a')).toEqual({ problems: [expect.stringContaining('off its list')] })
    })
})

describe('a two-field reply, read into its entry', () => {
    it('counts its lines, an added one-verdict line among them, and ends at the marker', () => {
        const reply = [
            '- [lamp1] Kind: yes, match by name, it is a lantern. Description: n/a.',
            '- [rug1] Kind: no, not the kind, it is a rug. Description: n/a.',
            '- [stool1] yes, fit for the use, it could hold the lamp.',
            '- nothing else here.',
        ].join('\n')
        expect(counted(readTwoFieldItems(reply, 'the lantern'))).toEqual({ candidates: ['lamp1', 'stool1'], improvised: false, verdicts: { lamp1: 'yes', rug1: 'no', stool1: 'yes' } })
    })

    it.each(['- [nothing else here]', '- - nothing else here.', '**Nothing else here.**', 'nothing else here.', '- NOTHING HERE'])('takes %s as the end marker', (marker) => {
        expect(counted(readTwoFieldItems(`- [stone1] Quality: no, lacks the quality, it is smooth. Use: n/a.\n${marker}`, 'something sharp')))
            .toEqual({ candidates: [], improvised: true, verdicts: { stone1: 'no' } })
    })

    it('refuses a reply with any line it can\'t read, and one judging nothing', () => {
        expect(readTwoFieldItems('- [stone1] Quality: n/a. Use: n/a.\n- [rock1] Quality: yes, has the quality, it is jagged. Use: n/a.', 'something sharp'))
            .toEqual({ problems: [expect.stringContaining('both fields')] })
        expect(readTwoFieldItems('I cannot tell.', 'something sharp')).toEqual({ problems: ['no thing judged for "something sharp"'] })
    })
})

/** Fm3h's match batches: the replies as Micro wrote them, and as the offline converter rewrote them (focusedGrounding, Fm3h). */
const FM3H = [1, 2, 3, 4].map((n) => ({ raw: `triage-Fm3h-${n}-results.json`, converted: `triage-Fm3h-${n}-converted-bn-results.json` }))

type SavedRow = { cell: string; repeat: number; calls: { key: string; answer?: string; error?: string }[] }
type SavedBody = { options: { braceTexts?: object }; read: SavedRow[] }

/** A row's result, its verdicts reduced to handle and verdict (the reasons' punctuation differs by who wrote the line). */
const resultOf = (result: Awaited<ReturnType<typeof fannedResult>>) => {
    if ('problems' in result) {
        return result
    }
    const { verdicts, ...rest } = result.value as TriageGroundingOnParse
    return { ...rest, verdicts: verdicts.map(({ handle, verdict }) => `${handle} ${verdict}`) }
}

describe('Fm3h\'s saved replies through the two-field reader (the converter retired, 2026-12-11)', () => {
    const valued: number[] = []
    beforeEach(() => {
        jest.spyOn(console, 'log').mockImplementation(() => {})
        jest.spyOn(console, 'info').mockImplementation(() => {})
    })
    afterEach(() => jest.restoreAllMocks())

    it.each(FM3H)('$raw reads as the converter\'s rewrite did, row for row', async ({ raw, converted }) => {
        const rawBody = savedBatchBody(raw) as unknown as SavedBody
        const convertedBody = savedBatchBody(converted) as unknown as SavedBody
        const twoField = { ...rawBody.options, braceTexts: { ...rawBody.options.braceTexts, form: 'twoField' } }
        expect(rawBody.read.length).toBeGreaterThan(0)
        const differing = (await Promise.all(rawBody.read.map(async ({ cell, repeat, calls }) => {
            const before = convertedBody.read.find((row) => row.cell === cell && row.repeat === repeat)
            const now = resultOf(await fannedResult(registeredTriageGroundingOnParse, cell, twoField, repeat, calls))
            const then = resultOf(await fannedResult(registeredTriageGroundingOnParse, cell, convertedBody.options, repeat, before?.calls ?? []))
            return JSON.stringify(now) === JSON.stringify(then) ? [] : [`${cell} r${repeat}: converter ${JSON.stringify(then)}, reader ${JSON.stringify(now)}`]
        }))).flat()
        expect(differing).toEqual([])
        valued.push(...(await Promise.all(rawBody.read.map(async ({ cell, repeat, calls }) => ('value' in await fannedResult(registeredTriageGroundingOnParse, cell, twoField, repeat, calls) ? 1 : 0)))))
    })

    it('read a grounding on every row but the few the match refuses, so the agreement isn\'t two refusals', () => {
        expect(valued.length).toBe(42)
        expect(valued.filter((each) => each === 1).length).toBeGreaterThanOrEqual(40)
    })
})
