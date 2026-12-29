//
// The durability classifier's wording (the durabilityFanOut plan, Slice 2): one instruction, shared word for word by the fan-out's
// per-leaf call and the sweep (DF-4), and each one's reply form. Draft 1 is the built-in wording; a draft (`<draft>.durability.json` in
// `oracleLoopDrafts/durability/`) gives a whole wording of its own.
//
// The instruction is what the scene record keeps, from the lastingSplit plan's LS-5 and the user's rulings on it (2026-12-28): where
// things are, how they are joined, what each thing is, and a thing's states are durable; the actor's place and pose, what the actor
// senses, and gestures and moments are transient. A step is judged as written, by the kind of change. Its examples are fresh: none is
// a corpus leaf (pinned by `durability.test.ts`).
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
    'A text game keeps a record of each scene, and describes the scene from that record. You will be given a step of a character\'s action. Decide whether carrying out the step changes the scene\'s record, so that the description of the scene after the step is different from the description before it.',
    'The record keeps four kinds of fact about the things in a scene.',
    'Where each thing is: what it is on, what it is in, and who is holding or carrying it. A step that picks a thing up, puts it down, sets it on or in something, takes it out, hands it to someone, drops it or throws it changes where it is.',
    'How things are joined: whether a thing is tied, chained, locked, glued, nailed, buckled or hooked to another thing, or free of it. A step that ties, fastens, locks, sticks, unties, unlocks or pulls apart changes how things are joined.',
    'What each thing is: a step that breaks, cuts, tears, folds, eats, drinks, burns up, builds, mends or makes a thing changes what things there are, or the shape they are in.',
    'A thing\'s states: whether it is open or shut, lit or dark, its colour, whether it is full or empty, and how hot or cold it is, or what it holds. A step that opens, closes, lights, puts out, paints, dyes, fills, empties, heats or cools a thing changes its state.',
    'The record does not keep what the character does with their own body, or what passes and leaves no mark.',
    'The character\'s place and pose: standing, sitting, kneeling, leaning, turning, stepping closer or walking about the room.',
    'What the character senses: looking, watching, listening, smelling, feeling, or searching with the eyes.',
    'Gestures and moments: waving, bowing, nodding, pointing, smiling, speaking, knocking, tapping, rattling, swirling, tilting, weighing a thing in the hand, or holding a thing still for a while.',
    'Judge the step by the kind of change it makes, as it is written. Answer durable when the step changes one of the four kinds of fact the record keeps. Answer transient when it changes none of them.',
    'Examples of steps that change the record:',
    'Step: put [lantern1] on [shelf2]\nAnswer: durable',
    'Step: pick up [book1]\nAnswer: durable',
    'Step: drop [apple1] into [bucket1]\nAnswer: durable',
    'Step: hand [letter1] to [clerk1]\nAnswer: durable',
    'Step: take [scroll1] out of [chest2]\nAnswer: durable',
    'Step: hang [coat1] on [peg1]\nAnswer: durable',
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
    'Step: leave [kettle1] on [stove1] until [water2] boils\nAnswer: durable',
    'Step: toss [coin3] into [well1]\nAnswer: durable',
    'Step: tuck [knife2] into [belt1]\nAnswer: durable',
    'Step: carry [basket1] out to [cart1]\nAnswer: durable',
    'Step: tie [ribbon1] around [box3]\nAnswer: durable',
    'Step: nail [board1] to [door3]\nAnswer: durable',
    'Step: unchain [dog1] from [post2]\nAnswer: durable',
    'Step: glue [label1] onto [jar1]\nAnswer: durable',
    'Step: tear [map2] in two\nAnswer: durable',
    'Step: burn [letter2] in [fire1]\nAnswer: durable',
    'Step: knit [scarf1] from [yarn1]\nAnswer: durable',
    'Step: empty [sack1] onto [table3]\nAnswer: durable',
    'Step: whitewash [fence1]\nAnswer: durable',
    'Step: light [pipe1]\nAnswer: durable',
    'Step: close [book1]\nAnswer: durable',
    'Step: chill [bottle2] in [stream1]\nAnswer: durable',
    'Examples of steps that change nothing the record keeps:',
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
    'Step: hold [lantern1] steady while [guard1] reads\nAnswer: transient',
    'Step: stand by [fire1]\nAnswer: transient',
    'Step: pace across [hall1]\nAnswer: transient',
    'Step: stretch your arms\nAnswer: transient',
    'Step: glance at [portrait1]\nAnswer: transient',
    'Step: peek behind [curtain1]\nAnswer: transient',
    'Step: sigh at [clock1]\nAnswer: transient',
    'Step: wave [flag1] at [ship1]\nAnswer: transient',
    'Step: jingle [keys1]\nAnswer: transient',
    'Step: wipe your brow\nAnswer: transient',
    'Step: rock [cradle1] gently\nAnswer: transient',
    'Step: twirl [umbrella1]\nAnswer: transient',
    'Step: tap [barrel1] to hear whether it is full\nAnswer: transient',
].join('\n\n')

/** Draft 1: the instruction; a leaf answered by one word after `Answer:`; the sweep's steps answered a line each. */
export const DEFAULT_DURABILITY_WORDING: DurabilityWording = {
    instruction: INSTRUCTION,
    leafReply: 'Answer with one word: durable or transient.',
    sweepReply: 'Answer each numbered step on a line of its own, its number, a colon and one word, durable or transient, such as:\n\n1: durable\n2: transient',
}
