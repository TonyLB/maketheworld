//
// The hand-written layers' versions (calibration/graphHarness/AGENT.md, "Versions"): a corpus element's or an expectation's version is a
// hash of what it says, as prompt entries and shapes are judged by hash (the user, 2026-12-13). The harness compares these versions only
// for equality (an entry's consumed element, a verdict's expectation), so a counter's order would buy nothing, and a hash can't be left
// unbumped. A study writes its records without versions; the harness versions them as the study is registered (`studies.ts`).
//
// What is hashed is what the version stands for: an element's kind and content; an expectation's node, combination, matcher and rubric.
// An expectation's `note` and `from` are for reading, not grading, so editing them changes no version (and re-grades nothing). Goldens
// keep their numbered versions: they are written by tools, and their history is kept as files.
//
import { canonicalJson, shortHash } from '../../llm/graph'
import type { Corpus, CorpusElement, Expectation } from './records'

/** An element as a study writes it, before the harness versions it. */
export type AuthoredElement = Omit<CorpusElement, 'version'>

/** An expectation as a study writes it, before the harness versions it. */
export type AuthoredExpectation = Omit<Expectation, 'version'>

/** A corpus as a study writes it. */
export type AuthoredCorpus = { elements: Readonly<Record<string, AuthoredElement>>; combinations: Corpus['combinations'] }

export const elementVersion = ({ kind, content }: AuthoredElement): string => shortHash(canonicalJson({ kind, content }))

export const expectationVersion = ({ node, combination, matcher, rubric }: AuthoredExpectation): string =>
    shortHash(canonicalJson({ node: node ?? null, combination, matcher: matcher ?? null, rubric }))

/**
 * Why a combination id can't be used: a slot's id joins node, combination and shape with `|` (`slotId`), and the store files an entry in
 * a folder named by its combination, so `|` and `/` are refused (the graph harness plan's 8d1: `OC-20/proposed` would nest a folder).
 */
export const combinationIdProblems = (ids: readonly string[]): string[] => ids
    .filter((id) => /[|/\\]/.test(id) || id.trim() === '' || id.startsWith('.'))
    .map((id) => `combination id ${JSON.stringify(id)} can't name a slot or a folder: use no |, / or \\, and no leading dot`)

/** A corpus versioned by hash; a combination id `combinationIdProblems` refuses throws, as a study's authoring error. */
export const versionedCorpus = (corpus: AuthoredCorpus): Corpus => {
    const problems = combinationIdProblems(Object.keys(corpus.combinations))
    if (problems.length > 0) {
        throw new Error(problems.join('\n'))
    }
    return {
        elements: Object.fromEntries(Object.entries(corpus.elements).map(([id, element]) => [id, { ...element, version: elementVersion(element) }])),
        combinations: corpus.combinations,
    }
}

export const versionedExpectations = (expectations: readonly AuthoredExpectation[]): Expectation[] =>
    expectations.map((expectation) => ({ ...expectation, version: expectationVersion(expectation) }))

/** A study's hand-written records, versioned by hash. */
export const versioned = (authored: { corpus: AuthoredCorpus; expectations: readonly AuthoredExpectation[] }): { corpus: Corpus; expectations: Expectation[] } => ({
    corpus: versionedCorpus(authored.corpus),
    expectations: versionedExpectations(authored.expectations),
})
