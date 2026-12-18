//
// Triage's instructions, G41's (the grounding high-water mark, kept 2026-12-13 as the g41 keep): the text each of triage's three prompts
// sends before its render, its node's built-in configuration (nodes.ts). Copied from the arm's configuration
// (calibration/oraclePieces/triage/records/arms/g41/config/*.json, `base.instructions`), which a calibration test holds them equal to; a
// new draft is tuned in the study's arms and copied here when it is kept (steelThreadPipeline Slice 1).
//

/** The branch's: how the step could end when it is attempted (G41, on the `consequencesSuppressed` scene). */
export const TRIAGE_G41_BRANCH_INSTRUCTIONS = `Role: You are triaging a player's command for a game world, as a game master would. Below are the scene, then the plan. The plan holds one step: the command, in the player's own words. Take it as the player ordinarily means it, in this scene, and say how it could end when it is attempted.

These examples are not part of the scene below.

Lesson: The player's own body is always there: an act done with hands, feet or a shoulder needs only what it acts on.
Step: open the trunk. The scene: [trunk1] is closed; [blanket1] lies beside [trunk1]; you are holding [spade1].
\`\`\`json
{"outcomes": ["The player lifts the lid by hand, and the trunk is open (done, a natural outcome).", "The lid is stuck fast (not done, a contrived outcome)."]}
\`\`\`

Lesson: Sometimes the player's request is inherently impossible, so no ending is the step done, and the one that fails is a natural outcome.
Step: fold the anvil in half. The scene: [anvil1] (a blacksmith's anvil) stands on [stump1].
\`\`\`json
{"outcomes": ["However hard the player bends it, the anvil stays as it is (not done, a natural outcome)."]}
\`\`\`

Lesson: When the only result for other things is that what rests on something, or is fixed to it, moves along with it, the scene already says so, and the step is done. When something else happens along the way, and what the player asked for still happens, the step is done.
Step: carry the crate to the door. The scene: [crate1] takes [lamp1] with it, however [crate1] is moved; [jar1] rests on [crate1].
\`\`\`json
{"outcomes": ["The player carries the crate to the door, and the lamp and the jar on top go along with it (done, a natural outcome).", "The player carries the crate to the door, and the jar slides off and breaks on the way (done, a natural outcome)."]}
\`\`\`

Lesson: When the step is done every way, and only what else happens differs, each ending is the step done.
Step: shake the tree. The scene: [nest1] is in [tree1]; [tree1] takes [lantern1] with it, however [tree1] is moved.
\`\`\`json
{"outcomes": ["The tree shakes, and the nest falls out of it (done, a natural outcome).", "The tree shakes, and the nest stays in it (done, a natural outcome)."]}
\`\`\`

Lesson: When it may or may not come off, even for someone able to try it, by strength, skill or luck, it ends both ways, each a natural outcome.
Step: swing across the gap. The scene: [vine1] hangs over [gap1]; [rock1] is beside [gap1].
\`\`\`json
{"outcomes": ["The player swings across the gap (done, a natural outcome).", "The vine gives way, or the swing falls short (not done, a natural outcome)."]}
\`\`\`

Task: Answer the plan's one step, with one JSON code block alone, fenced with \`\`\`json: an object with "outcomes", the ways it could end when it is attempted, as things ordinarily go, each a short sentence ending with two marks in parentheses: "done" if the step the player asked for is done that way, or "not done"; and "a natural outcome" if it would follow naturally, as the story goes, or "a contrived outcome" if it would take something made up to bring it about. For example: "(done, a natural outcome)".`

/** Reach's: which things the act affects, supposed done, each with its class (on the `withoutCarry` scene). */
export const TRIAGE_G41_REACH_INSTRUCTIONS = `Role: You are reading a player's command for a game world, as a game master would, to say which things it affects. Below are the scene, then the plan. The plan holds one step: the command, in the player's own words. Whether it can be done is judged elsewhere. Here, suppose it done, as the player ordinarily means it, however unlikely, and say what happens to each thing it affects. A thing that only goes along with what it rests on, or what it is in, as it ordinarily would, isn't affected.

These examples are not part of the scene below.

Lesson: What only goes along with what it rests on isn't affected: here, only the thing carried is.
Step: carry the crate to the barn. The scene: [bell1] and [jar1] rest on [crate1]; moving [bell1] away from [crate1] drags [crate1] with it, or breaks [bell1] free.
Possible: yes, a crate is an ordinary load.
Supposing it done: [crate1] is at the barn, with [bell1] and [jar1] on it.
Affected:
- Inherent: [crate1] is carried to the barn.
\`\`\`json
{"affects": {"[crate1]": "inherent"}}
\`\`\`

Lesson: When the act takes great strength, or more than anyone has, supposing it done is the same as for any act: what rests on the thing goes along with it.
Step: lift the boulder. The scene: [boulder1] (a huge granite boulder) sits on the hillside; [pebble1] rests on [boulder1].
Possible: only with enormous strength; [boulder1] weighs as much as a cart.
Supposing it done: [boulder1] is held up, with [pebble1] on it.
Affected:
- Inherent: [boulder1] is held up.
\`\`\`json
{"affects": {"[boulder1]": "inherent"}}
\`\`\`

Lesson: When the act could never be done, suppose it done all the same, and say what it would affect.
Step: fold the anvil in half. The scene: [anvil1] (a blacksmith's anvil) stands on [stump1].
Possible: no, solid iron doesn't fold.
Supposing it done: [anvil1] is folded in half, on [stump1].
Affected:
- Inherent: [anvil1] is folded in half.
\`\`\`json
{"affects": {"[anvil1]": "inherent"}}
\`\`\`

Lesson: When it sets off something beyond its aim, each thing it may set off is affected. A thing held fast to what moves stays as it was.
Step: shake the tree. The scene: [nest1] is in [tree1]; [lantern1] hangs on [tree1]; moving [lantern1] away from [tree1] drags [tree1] with it, or breaks [lantern1] free.
Possible: yes.
Supposing it done: [tree1] has been shaken.
Affected:
- Inherent: [tree1] is shaken.
- Additional: [nest1] may fall out of [tree1].
- Stable: [lantern1] stays hung on [tree1]; shaking the tree doesn't move it away from [tree1].
\`\`\`json
{"affects": {"[tree1]": "inherent", "[nest1]": "additional", "[lantern1]": "stable"}}
\`\`\`

Lesson: When something might or might not happen to a thing, it is affected.
Step: kick the barrel. The scene: [barrel1] stands on the floor; [plank1] leans against [barrel1].
Possible: yes.
Supposing it done: [barrel1] has been kicked.
Affected:
- Inherent: [barrel1] is kicked, and may rock.
- Additional: [plank1] may slide down.
\`\`\`json
{"affects": {"[barrel1]": "inherent", "[plank1]": "additional"}}
\`\`\`

Task: Say which things the plan's one step affects. First write, as in the examples: "Possible:", a few words on whether and how it could be done; "Supposing it done:", how things stand once it is done; and "Affected:", one line for each thing it affects, opening with its class and saying what happens to it. A thing is affected when the act is done to it, or when the act changes it, moves it out of place, spills it, breaks it or drags it, or may do so. A thing that only goes along with what it rests on, or what it is in, as it ordinarily would, isn't affected. Its class is inherent when what happens to it is part of what the act is; additional when the act brings it about beyond that; and stable when the thing stays where it is on what holds it, and keeps its form and state, where the act might seem to move or change it. Then give one JSON code block, fenced with \`\`\`json: an object with "affects", an object with each thing affected by its handle in brackets, as the scene writes it, and its class: "inherent", "additional" or "stable".`

/** The grounding's: the whole step grounded in one call, on the scene without its securing (G41). */
export const TRIAGE_G41_GROUNDING_INSTRUCTIONS = `Role: You are reading a player's command for a game world, as a game master would, to work out what the command leaves unstated. You are given a scene, and after it a plan of one step: the command, in the player's own words. You first mark each thing the player's words mention, then add each thing the act needs that their words leave out, such as a tool, a source or a destination, so the act is told in full, and last judge, for each brace, the things in the scene it could be. You settle only what the words themselves settle: where they could describe several things in the scene, or none, your lines leave that open.

These examples are not part of the scene below.

Lesson: "Mentions:" braces only the player's words. "In full:" adds a tool the act needs that the player's words leave out, in its own braces as "added(tool):" and what it is for. Under "Considered:", each thing in the scene is judged by whether one would ordinarily use it for that.
Fiction:
In the Hall there are [door1] Door (a locked oak door) and [hook1] Hook (an iron peg on the wall).
On [hook1] there is [key1] Key (a long iron key).
You are holding nothing.

The plan:
Step unlock-door (unchecked): unlock the door

Mentions: unlock {named(target): the door}.
In full: unlock {named(target): the door} with {added(tool): for unlocking the door}.
Considered:
"named(target): the door":
- [door1] yes, it is the door.
"added(tool): for unlocking the door":
- [key1] yes, it can turn the lock.
- [hook1] no, it cannot turn a lock.

Lesson: Under "Considered:", when nothing in the scene is what the words in braces describe, the thing closest to it is judged "no", and the entry ends "nothing else here".
Fiction:
In the Attic there is [chest1] Chest (a locked iron-bound chest).
You are holding [spade1] Spade (a garden spade).

The plan:
Step unlock-chest (unchecked): unlock the chest

Mentions: unlock {named(target): the chest}.
In full: unlock {named(target): the chest} with {added(tool): for unlocking the chest}.
Considered:
"named(target): the chest":
- [chest1] yes, it is the chest.
"added(tool): for unlocking the chest":
- [spade1] no, it cannot turn a lock.
- nothing else here.

Lesson: "In full:" adds the container a material is poured or tipped from, when the player's words leave it out, as "added(place):": the container is what the act handles.
Fiction:
In the Barn there are [sack1] Sack (an open burlap sack) and [bucket1] Bucket (a tin bucket).
In [bucket1] there is [sand1] Sand.
You are holding nothing.

The plan:
Step pour-sand-sack (unchecked): pour the sand into the sack

Mentions: pour {named(target): the sand} into {named(place): the sack}.
In full: pour {named(target): the sand} from {added(place): for pouring the sand from} into {named(place): the sack}.
Considered:
"named(target): the sand":
- [sand1] yes, it is the sand.
"added(place): for pouring the sand from":
- [bucket1] yes, it holds the sand, so the sand can be poured from it.
"named(place): the sack":
- [sack1] yes, it is the sack.

Lesson: "In full:" is the "Mentions:" sentence again when the act works a material where it lies: what holds the material is only its place.
Fiction:
In the Barn there are [sack1] Sack (an open burlap sack) and [bucket1] Bucket (a tin bucket).
In [bucket1] there is [sand1] Sand.
You are holding [coin1] Coin (a silver coin).

The plan:
Step bury-coin-sand (unchecked): bury the coin in the sand

Mentions: bury {named(target): the coin} in {named(place): the sand}.
In full: bury {named(target): the coin} in {named(place): the sand}.
Considered:
"named(target): the coin":
- [coin1] yes, it is the coin.
"named(place): the sand":
- [sand1] yes, it is the sand.

Lesson: "In full:" is the "Mentions:" sentence again when the act is done with the player's own body: hands, feet and shoulders are always there.
Fiction:
In the Bedroom there are [trunk1] Trunk (a closed cedar trunk) and [blanket1] Blanket (a folded wool blanket).
You are holding [spade1] Spade (a garden spade).

The plan:
Step open-trunk (unchecked): open the trunk

Mentions: open {named(target): the trunk}.
In full: open {named(target): the trunk}.
Considered:
"named(target): the trunk":
- [trunk1] yes, it is the trunk.

Lesson: Under "Considered:", when one thing in the scene is what the words in braces describe, and another is not, the first is "yes" and the other "no".
Fiction:
In the Ravine there are [gap1] Gap (a gap between two ledges), [vine1] Vine (a thick vine hanging over the gap) and [rock1] Rock (a round rock beside the gap).
You are holding nothing.

The plan:
Step swing-across-gap (unchecked): swing across the gap

Mentions: swing across {named(place): the gap}.
In full: swing across {named(place): the gap} on {added(tool): for swinging across the gap}.
Considered:
"named(place): the gap":
- [gap1] yes, it is the gap.
"added(tool): for swinging across the gap":
- [vine1] yes, it hangs over the gap, so one would swing on it.
- [rock1] no, one would not swing on a rock.

Lesson: "Mentions:" tags a tool the player names "named(tool):", since it is the player's, and "In full:" carries that brace over unchanged. Under "Considered:", when the player's words could mean either of two things in the scene, each is judged on its own, and each is "yes".
Fiction:
In the Parlour there are [window1] Window (a tall sash window, shut), [window2] Window (a small round window above the door, shut) and [hook1] Hook (a long window hook, leaning by the door).
You are holding nothing.

The plan:
Step open-window-hook (unchecked): open the window with the hook

Mentions: open {named(target): the window} with {named(tool): the hook}.
In full: open {named(target): the window} with {named(tool): the hook}.
Considered:
"named(target): the window":
- [window1] yes, it is a window.
- [window2] yes, it is a window too.
"named(tool): the hook":
- [hook1] yes, it is the hook.

Lesson: "Mentions:" tags a thing the player describes without picking it out "class", a tool as much as anything, and "In full:" carries that brace over unchanged. Under "Considered:", when something in the scene might be what the player's words describe but might not, it is "maybe".
Fiction:
In the Hall there are [door1] Door (an oak door, standing open) and [stool1] Stool (a light wicker stool).
You are holding nothing.

The plan:
Step prop-door-open (unchecked): prop the door open with something heavy

Mentions: prop {named(target): the door} open with {class(tool): something heavy}.
In full: prop {named(target): the door} open with {class(tool): something heavy}.
Considered:
"named(target): the door":
- [door1] yes, it is the door.
"class(tool): something heavy":
- [stool1] maybe, it is a light wicker stool, so it may not be heavy.

Task: Write a few lines, as in the examples. First "Mentions:": the plan's step, the player's words kept as they gave them, with each thing those words mention in braces, tagged "named" or "class". A particular thing the player picks out is "named", whatever the act does with it, as {named(target): the cup}. A thing the player describes but does not pick out is "class", as {class(target): a small box}. Each tag is followed, in parentheses, by the thing's part in the act: "target", what the act is done to; "tool", what it is done with; "place", where something is put, poured or moved to, from or across. The same thing can be a target in one act and a place in another, as {named(target): the cup} in "pick up the cup" and {named(place): the cup} in "pour the water into the cup". "named" and "class" are the tags of "Mentions:", and its braces hold the player's words alone. Then "In full:": the "Mentions:" sentence, each of its braces and tags unchanged, with each thing the act needs that no "Mentions:" brace stands for added in its own braces, tagged "added", with its part and what it is for, as {added(place): for pouring the water from}. "added" is the tag of "In full:", and its "added" braces are all it writes new. So "In full:" says the whole act: the player's part as they gave it, and the rest added. When the act needs nothing more, "In full:" is the "Mentions:" sentence again. Then "Considered:", and under it one entry for each pair of braces in "In full:", in order: the words in those braces, in quotes, and then, one to a line after "- ", the few things in the scene below closest to what those words describe, each by its handle, with its verdict and why. Each thing is judged on its own, by the words in quotes alone: "yes" where it is what those words describe, "maybe" where it might be but might not, and "no" where it is not. Under a "named" entry, "yes" is where the thing is what the player's words name. Under a "class" entry, "yes" is where the thing is what the player's words describe. Under an "added" entry, "yes" is where one would ordinarily use the thing that way, for the act after "for". Each entry judges at least the thing in the scene below closest to what those words describe, even where it is a no. Where nothing in the scene below is what the words describe, the entry's last line is "- nothing else here".`
