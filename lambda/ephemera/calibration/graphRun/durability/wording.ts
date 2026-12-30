//
// The durability classifier's wording: one instruction, shared word for word by the fan-out's
// per-leaf call and the sweep, and each one's reply form. Draft 2 is the built-in wording (since the lastingSplit plan's Slice 3c); a
// draft (`<draft>.durability.json` in `oracleLoopDrafts/durability/`) gives a whole wording of its own, draft 1 among them.
//
// The instruction asks whether a line of the plan, a step or a result, asserts a fact the scene record keeps that still holds afterward,
// from the lastingSplit plan's LS-5 and the user's rulings on it (2026-12-28 to 30): where things are, how they are joined, what each thing
// is, and a thing's states are durable; the actor's place and pose, what the actor senses, gestures and moments, and passing motions,
// sounds and sights are transient. A line is judged by what it claims, not every word in it. Its examples are fresh: none is a corpus
// line (pinned by `durability.test.ts`).
//

/** A whole wording: the instruction, the per-leaf reply form, and the sweep's. */
export type DurabilityWording = { instruction: string; leafReply: string; sweepReply: string }

const WORDING_FIELDS = ['instruction', 'leafReply', 'sweepReply'] as const

export const isDurabilityWording = (value: unknown): value is DurabilityWording => (
    typeof value === 'object' && value !== null && !Array.isArray(value)
    && Object.keys(value).length === WORDING_FIELDS.length
    && WORDING_FIELDS.every((field) => typeof (value as Record<string, unknown>)[field] === 'string')
)

const INSTRUCTION = [
    'A text game keeps a record of each scene, and describes the scene from that record. You will be given one line of a character\'s plan, after "Step:". The line is either a step the character takes, or something that happens or holds as a result of one. Decide whether the line asserts a fact that the record keeps, one that still holds once the moment is over.',
    'A line can assert such a fact as a change or as a statement. "put [lamp1] on [desk1]" asserts, as a change, that [lamp1] is on [desk1]. "[lamp1] is on [desk1]" asserts the same fact as a statement, and "[lamp1] stays on [desk1]" asserts it as holding still. All three assert a fact the record keeps. Whether the fact was already true before the line does not matter.',
    'The record keeps four kinds of fact about the things in a scene.',
    'Where each thing is: what it is on, in, under or over, and who is holding or carrying it. A line that puts, picks up, drops, hands, throws, pours or carries a thing, holds it over or against another thing, or says that a thing is in, on or over another, asserts where it is. A thing that falls, drips or scatters onto another is then on it.',
    'How things are joined: whether a thing is tied, chained, locked, glued, nailed, buckled or hooked to another thing, or free of it.',
    'What each thing is: whether it is whole or broken, cut, torn, eaten, burnt, used up, made or mended, and the shape it is in.',
    'A thing\'s states: whether it is open or shut, lit or dark, its colour, whether it is full or empty, and how hot or cold it is.',
    'The record does not keep what passes and leaves no mark.',
    'The character\'s place and pose: standing, sitting, kneeling, leaning, turning, stepping closer or walking about the room.',
    'What the character senses: looking, watching, listening, smelling, feeling, or searching with the eyes.',
    'Gestures and moments: waving, bowing, nodding, pointing, smiling, speaking, knocking, tapping, rattling, shaking, swirling, weighing a thing in the hand, or holding a thing up, out or steady. Holding a thing up to the eye or out at arm\'s length is a gesture; holding it over, on or against another thing says where it is.',
    'Passing motions, sounds and sights: a thing that wobbles, ripples, bobs, sways, bounces, hums, clatters, chimes, flickers, flashes or glints, someone else\'s gesture in reply, and anything that goes slack, bright or still only for a moment. The thing is as it was once the moment is over.',
    'Judge what the line claims, not every word in it. A place word that only says where a motion, a sound or a look happens, such as "ripples in", "bobs in" or "peer under", does not claim where a thing is. A word such as "briefly" or "for a moment" makes a state one that passes.',
    'Answer durable when the line asserts one of the four kinds of fact and that fact still holds afterward. Answer transient when it asserts none of them, or only something that passes.',
    'Examples of steps that assert a fact the record keeps:',
    'Step: put [lantern1] on [shelf2]\nAnswer: durable',
    'Step: pick up [book1]\nAnswer: durable',
    'Step: drop [apple1] into [bucket1]\nAnswer: durable',
    'Step: hand [letter1] to [clerk1]\nAnswer: durable',
    'Step: take [scroll1] out of [chest2]\nAnswer: durable',
    'Step: hang [coat1] on [peg1]\nAnswer: durable',
    'Step: hold [pan1] over [fire2]\nAnswer: durable',
    'Step: lean [ladder1] against [barn1]\nAnswer: durable',
    'Step: lock [chest1] with [key1]\nAnswer: durable',
    'Step: buckle [strap1] to [saddle1]\nAnswer: durable',
    'Step: pull [nail1] out of [plank1]\nAnswer: durable',
    'Step: unhook [bucket1] from [chain2]\nAnswer: durable',
    'Step: snap [stick1] in half\nAnswer: durable',
    'Step: fold [blanket1]\nAnswer: durable',
    'Step: drink [wine1]\nAnswer: durable',
    'Step: crumple [note1] into a ball\nAnswer: durable',
    'Step: open [drawer1]\nAnswer: durable',
    'Step: shut [window1]\nAnswer: durable',
    'Step: blow out [candle2]\nAnswer: durable',
    'Step: pour [milk1] into [bowl1]\nAnswer: durable',
    'Step: dye [cloth1] blue\nAnswer: durable',
    'Step: toss [coin3] into [well1]\nAnswer: durable',
    'Step: tie [ribbon1] around [box3]\nAnswer: durable',
    'Step: nail [board1] to [door3]\nAnswer: durable',
    'Step: glue [label1] onto [jar1]\nAnswer: durable',
    'Step: tear [map2] in two\nAnswer: durable',
    'Step: burn [letter2] in [fire1]\nAnswer: durable',
    'Step: empty [sack1] onto [table3]\nAnswer: durable',
    'Step: light [pipe1]\nAnswer: durable',
    'Step: chill [bottle2] in [stream1]\nAnswer: durable',
    'Examples of results that assert a fact the record keeps:',
    'Step: [soup1] is hot\nAnswer: durable',
    'Step: [oil1] is in [lamp2]\nAnswer: durable',
    'Step: [vase1] lies in pieces\nAnswer: durable',
    'Step: [wax1] drips onto [table2]\nAnswer: durable',
    'Step: [rope2] is tied to [ring2]\nAnswer: durable',
    'Step: [door4] swings shut\nAnswer: durable',
    'Step: [torch1] burns out\nAnswer: durable',
    'Step: [bread2] stays in [basket2]\nAnswer: durable',
    'Step: [lid1] stays on [pot1]\nAnswer: durable',
    'Step: [log1] burns to ash\nAnswer: durable',
    'Step: [beans1] scatter across [floor2]\nAnswer: durable',
    'Step: [bucket3] is full\nAnswer: durable',
    'Examples of steps that assert nothing the record keeps:',
    'Step: sit down on [stool1]\nAnswer: transient',
    'Step: kneel beside [hearth1]\nAnswer: transient',
    'Step: walk over to [counter1]\nAnswer: transient',
    'Step: turn to face [door2]\nAnswer: transient',
    'Step: look out of [window1]\nAnswer: transient',
    'Step: listen to [clock1]\nAnswer: transient',
    'Step: smell [rose1]\nAnswer: transient',
    'Step: run a finger along [shelf2]\nAnswer: transient',
    'Step: nod to [innkeeper1]\nAnswer: transient',
    'Step: point at [map1]\nAnswer: transient',
    'Step: knock on [door2]\nAnswer: transient',
    'Step: swirl [wine1] in [glass1]\nAnswer: transient',
    'Step: tilt [bottle1] toward the light\nAnswer: transient',
    'Step: weigh [purse1] in your hand\nAnswer: transient',
    'Step: hold [shell1] up to your ear\nAnswer: transient',
    'Step: hold [lantern1] steady while [guard1] reads\nAnswer: transient',
    'Step: peer under [bed1]\nAnswer: transient',
    'Step: glance at [portrait1]\nAnswer: transient',
    'Step: wave [flag1] at [ship1]\nAnswer: transient',
    'Step: jingle [keys1]\nAnswer: transient',
    'Step: rock [cradle1] gently\nAnswer: transient',
    'Step: tap [barrel1] to hear whether it is full\nAnswer: transient',
    'Examples of results that assert nothing the record keeps:',
    'Step: [oil1] ripples in [lamp2]\nAnswer: transient',
    'Step: [pot1] hums\nAnswer: transient',
    'Step: [shelf3] wobbles\nAnswer: transient',
    'Step: [dog2] wags its tail\nAnswer: transient',
    'Step: [clerk1] smiles back\nAnswer: transient',
    'Step: [lamp2] flickers\nAnswer: transient',
    'Step: [chain2] goes briefly slack\nAnswer: transient',
    'Step: [bucket2] sways on [rope3]\nAnswer: transient',
    'Step: dust rises from [rug1]\nAnswer: transient',
    'Step: [coin4] glints in the light\nAnswer: transient',
    'Step: [apple2] bobs in [bucket1]\nAnswer: transient',
    'Step: [pan1] clatters\nAnswer: transient',
].join('\n\n')

/**
 * Draft 2 (the lastingSplit plan, Slice 3b, kept by the user 2026-12-30): the instruction; a leaf answered by one word after `Answer:`; the
 * sweep's steps answered a line each. Draft 1, the built-in wording until Slice 3c, is `1.durability.json`.
 */
export const DEFAULT_DURABILITY_WORDING: DurabilityWording = {
    instruction: INSTRUCTION,
    leafReply: 'Answer with one word: durable or transient.',
    sweepReply: 'Answer each numbered step on a line of its own, its number, a colon and one word, durable or transient, such as:\n\n1: durable\n2: transient',
}
