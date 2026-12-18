//
// The triage drafts whose texts are records (focusedGrounding Slice 3, the user, 2026-12-09), checked before any run: each draft reads as
// its piece's options; each example's reply reads by the piece's own reader and judges what the piece's contract asks of it; and no
// example uses a word of the corpus's commands or of its fixtures' names and glosses. Every `*.texts.json` in the drafts folder with a
// text given as records is checked, so a new draft needs no change here. A draft whose replies are in a form today's reader doesn't take,
// read only by an offline converter for a what-if (Fm3c's "Kind:"/"Description:" fields, the user, 2026-12-10), says so with
// `"lineForm": "fields"`, and its examples' reading is skipped; every other check still runs. `lineForm` is the draft file's, not the
// piece's: it is left out of what the options are read from, and out of a run's payload. A match draft whose form the pipeline now reads
// names it as the piece's own `form` (`"twoField"`, Fm3h, 2026-12-11), and its examples are read by that reader.
//
import { readdirSync, readFileSync } from 'fs'
import { join } from 'path'
import { fixtureScene } from '../../pieceProbe/viewedRender'
import { triageCorpus } from './corpus'
import { readBraceItems } from '../../../dataSource/actions/triage/groundingLines'
import { parseGroundingOnParseOptions, type MatchExample, type MatchForm } from './groundingOnParse'
import { boundReply, type SuitsForm } from './reasonFirst'
import { isBounded, parseSuitabilityOptions, readSuitsReply, type SuitsExample } from './suitability'
import type { TaughtText } from './taughtText'
import { readTwoFieldItems } from './twoFieldLines'

const DRAFTS = join(__dirname, '../../../../../taskPlanning/lambda/ephemera/dataSource/actions/oracleLoopDrafts/triage')

/** Words a corpus word may share with an example without carrying it: the short words of any sentence. */
const PLAIN = new Set(['a', 'an', 'and', 'as', 'at', 'by', 'for', 'from', 'in', 'into', 'is', 'it', 'its', 'of', 'off', 'on', 'or', 'out', 'over', 'something', 'that', 'the', 'to', 'up', 'way', 'with', 'you'])

const wordsOf = (text: string): string[] => (text.toLowerCase().match(/[a-z]+/g) ?? []).filter((word) => !PLAIN.has(word))

type AnyExample = MatchExample | SuitsExample
type Draft = { file: string; texts: { tags?: Record<string, TaughtText<MatchExample>>; parts?: Record<string, TaughtText<SuitsExample>>; form?: SuitsForm | MatchForm; lineForm?: 'fields' } }

const drafts: Draft[] = readdirSync(DRAFTS).filter((file) => file.endsWith('.texts.json'))
    .map((file) => ({ file, texts: JSON.parse(readFileSync(join(DRAFTS, file), 'utf8')) }))
    .filter(({ texts }) => Object.values({ ...texts.tags, ...texts.parts }).some((text) => typeof text === 'object'))

/** Each example of a draft, by its text's key. */
const examplesOf = ({ texts }: Draft): [string, AnyExample][] => Object.entries({ ...texts.tags, ...texts.parts })
    .flatMap(([key, text]) => (typeof text === 'string' ? [] : (text.examples as readonly AnyExample[]).map((example): [string, AnyExample] => [key, example])))

const handlesOf = (lines: readonly string[]): string[] => lines.flatMap((line) => (line.match(/^\[([^\]]+)\]/) ?? []).slice(1))

const UPSTREAM = { triageParse: { 'T-1': ['x'] } }

describe('the triage drafts given as records (focusedGrounding Slice 3)', () => {
    it('finds the drafts to check', () => {
        expect(drafts.map(({ file }) => file)).toEqual(expect.arrayContaining(['Fm1.texts.json', 'Fs1.texts.json']))
    })

    describe.each(drafts.map((draft) => [draft.file, draft] as const))('%s', (_, draft) => {
        it('reads as its piece\'s options', () => {
            const { lineForm: _lineForm, ...texts } = draft.texts
            const parsed = texts.tags !== undefined
                ? parseGroundingOnParseOptions({ upstream: UPSTREAM, braceTexts: texts })
                : parseSuitabilityOptions({ upstream: { ...UPSTREAM, triageGroundingOnParse: { 'T-1': [{}] } }, texts: draft.texts })
            expect(typeof parsed === 'string' ? parsed : 'read').toBe('read')
        })

        const reads = draft.texts.lineForm === 'fields' ? it.skip.each : it.each
        reads(examplesOf(draft).map(([key, example], index) => [`${key} ${index + 1}`, example] as const))('example %s: its reply reads, and judges what its piece asks', (_, example) => {
            const words = 'phrase' in example ? example.phrase : example.command
            // Each example is read by the form its draft teaches, bounded where the form is (Slice 4's arms); a match draft's, verdict first.
            const read = draft.texts.tags !== undefined
                ? (draft.texts.form === 'twoField' ? readTwoFieldItems : readBraceItems)(example.reply.join('\n'), words)
                : readSuitsReply(draft.texts.form as SuitsForm | undefined, isBounded(draft.texts.form as SuitsForm | undefined) ? boundReply(example.reply) : example.reply.join('\n'), words)
            if ('problems' in read) {
                throw new Error(read.problems.join('; '))
            }
            const judged = (Array.isArray(read) ? read : read.considered ?? []).map(({ handle }) => handle)
            const things = handlesOf(example.things)
            expect(judged.filter((handle) => !things.includes(handle))).toEqual([])
            if ('written' in example) {
                expect([...judged].sort()).toEqual([...example.written].sort())
                expect(example.written.filter((handle) => !things.includes(handle))).toEqual([])
            }
        })

        it('uses no word of the corpus\'s commands, or of its fixtures\' names and glosses', async () => {
            const fixtures = [...new Set(Object.values(triageCorpus).map(({ fixture }) => fixture))]
            const scenes = await Promise.all(fixtures.map(fixtureScene))
            const corpus = new Set([
                ...Object.values(triageCorpus).flatMap(({ command }) => wordsOf(command)),
                ...scenes.flatMap(({ things }) => Object.values(things).flatMap(({ name, gloss }) => wordsOf(`${name ?? ''} ${gloss ?? ''}`))),
            ])
            const shared = examplesOf(draft).flatMap(([key, example]) => {
                const text = [...example.things, 'phrase' in example ? example.phrase : example.command, ...example.reply].join(' ')
                return [...new Set(wordsOf(text).filter((word) => corpus.has(word)))].map((word) => `${key}: ${word}`)
            })
            expect(shared).toEqual([])
        })
    })
})
