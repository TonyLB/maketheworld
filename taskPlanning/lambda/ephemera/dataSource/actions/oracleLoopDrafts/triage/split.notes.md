# Parse, then grounding: the case for splitting the call

The evidence and the decisions behind [the parse and grounding plan](../../AGENT.triageParseGrounding.planning.md). Written 2026-12-07.

## Why

`In full:` has no business reading the scene (the user, 2026-12-06), yet it keeps leaning on it whatever it is told:
- G60 adds "where it is" to takes (T-17, T-18, T-37 in every run);
- G61's `Implicit:` line, an outlet for that place, is never filled (180 of 180 "none");
- G62's line is filled 5 of 90, but never for a take, and only with holders the render states.

An instruction can't make a model ignore what it is shown; leaving the scene out of the prompt can. So the user weighed splitting the call into two prompts run in sequence (the talk booked after G62, held 2026-12-06).

**Feasibility, checked (2026-12-06):** every command repeated across fixtures expects one bracketing, the handles aside, and the kind/which rule (a place is added because the act depends on what *kind* of place it is, never *which*; the user) needs no scene. Settling what words refer to (a pronoun, a part) is grounding's job, not parse's (the user).

## G60's misses, by the step that made them

G60's three runs (G60, G60c2, G60c3), joined with B17d and R6 under today's rows: 37 grounding misses of 126 (13, 12, 12 of 42). Each reply read by hand and sorted by the line at fault: the bracketing (`Mentions:` and `In full:`, parse's) or the verdicts and the entries' form (`Considered:`, grounding's).

| Cause | Misses | Cells |
| --- | --- | --- |
| **Parse only** | 15 | T-17 ×3, T-18 ×3, T-37 ×3 (a "from where it is" place added to a take); T-33 ×1 ("from" added to a toss); T-11 ×3 (a destination added); T-29 ×2 (the player's cup dropped for an added destination) |
| **Grounding only** | 12 | T-10 ×1, T-25 ×3, T-31 ×2 (both teas "maybe … not tea in general", so the tea goes improvised); T-40 ×3 (the knife "maybe sharp", the fork "maybe"); T-28 ×3 (the stirring tool's entry lists no candidates, so the spoon is never judged) |
| **Both** | 10 | T-36 ×3 (a tool for picking up added; the candle never considered); T-38 ×3 (a sip source added; the drinks "maybe"; two refused for writing `[nothing else here]` in brackets); T-39 ×3 (the pour's source missing; the cup and mug judged "empty"; the teapot never considered; one reply writes "the cup" over "the coffee"); T-31 ×1 (a pouring tool added; tea1 "maybe") |

**What the split fixes by its design:** the scene-driven parse misses, 10 of 37 (T-17, T-18, T-37 in every run, T-33 once). They are G60's most reliable misses. If only they are fixed, G60's 29, 30, 30 becomes about 33, just over the high-water mark of 32 (G41, G61b). That estimate is mine.

**What it may help, untested:**
- The other parse misses (15) are rule and copying faults, not scene reading. A shorter prompt with one kind of instruction may help them.
- The grounding misses (22 involved) are verdicts: a specific thing judged against a general word ("tea in a cup, not tea in general"), and holders' contents never swept. A prompt holding only verdict instructions may help them.

## Corpus questions the tally raised

These are the user's rows. Raised 2026-12-07, not decided:
1. **T-31 against T-10 and T-11.** T-10 and T-11 accept `tea1 | tea2` (GR-6). T-31 ("pour tea from the teapot into the cup") accepts `tea2` alone, so G60's run 1, which joined both, is graded wrong.
2. **T-38 against the kind rule.** The user named the sip's source among those added for their kind. T-38 expects no source.
3. **T-11's destination.** G60's send rule asks for an added destination on "pour tea from the teapot". T-11 accepts none, so the prompt and the row disagree on all three of T-11's misses.

## Decided in the talk (2026-12-06 and 2026-12-07)

The user's decisions, except where marked mine:
- **`parse`:** `Mentions:` and `In full:` from the player's words and the plan alone. No scene, and none of `Considered:`'s instructions.
- **`grounding`:** gets parse's sentence and the scene, and none of the instructions on choosing `named`, `class` or `added`.
  - **`class` and `added` merged in what grounding sees.** They differ only in provenance, which code keeps for evaluation (the user's proposal).
  - **The sentence stays in grounding's prompt** (the user: it informs which things make sense in context). Keeping it out would shut off later work, such as judging suitability by putting one candidate in its place ("pour {named(target): tea} from [teapot1]").
- **Suitability is judged in grounding's step** (the user, 2026-12-06). Splitting it into its own call waits until a run shows it leaking into the description verdicts; the user's reason was to stop the habit of splitting each piece in three when it frustrates. Each candidate gets a description verdict and, on its own labelled line, a suitability verdict. The deterministic check reads only the description verdict; suitability is recorded, and what reads it is undecided.
- **Headings written by code** (mine, agreed): the reply never copies an entry's heading, so copy-mismatch refusals go. They keep tag and part, `"class(tool): for cutting the wick":`. The sentence with its tags stripped was dropped ("trim {the wick} of {the candle} with {for cutting the wick}" reads as nonsense; the user).
- **`Implicit:` never reaches grounding** (mine).
- **The GR-6 line in the sentence's presence** (mine, for the user's check): the sentence may inform what the words mean ("the wick" beside "of the candle"), but a description verdict never turns on whether the act would work with the thing. Suitability judges kind ("a sensible thing to pour tea from"), never feasibility, which stays the branch's ("the cup is too small to hold the table", T-5, T-8).
- **The reader plan blocks on this prototype and its results** (the user, 2026-12-07).
