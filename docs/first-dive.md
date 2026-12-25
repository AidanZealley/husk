# The first dive

Status: approved 2026-12-24. The grey version was built twice, as rooms and as an open zone. Aidan chose both: the zone is the delve, and the rooms become challenge dungeons inside it. The table of rooms below describes the grey version. Step 2, finds, is built in both, and the zone has its first challenge dungeon.

The zone a player dives into is drawn from the seed now, with the same fights and finds as the hand-drawn one described here. See `docs/layouts.md`.

## What the zone gives

| Where | Find |
| --- | --- |
| The first fight | A piece of the region's set, always |
| In plain sight up the side passage | 10 ore |
| The big crowd | The region's sword or gun |
| The hard side | Another piece of the set |
| The safer side | 10 ore |
| The doorkeeper | A piece of the set |

Which set that is depends on the region ([upgrades.md](upgrades.md)). So a whole zone gives four pieces of gear, three without the boss. They are dealt from the dive's seed, and no two in one dive are the same thing. Ore and cores come on top of these, from every camp ([upgrades.md](upgrades.md)). A find drops where the last enemy of its fight fell, waits three seconds once the way out is open, and then comes to the hero.

## Challenge dungeons

Settled with Aidan:

- An entrance in the open zone drops you into a small dungeon made of rooms. It is hard, has a special reward at the end, and going in is a risk you choose.
- The entrance shows the *class* of prize, never the prize itself: what kind it is, gear or crafting materials, and its grade, which is how rare or powerful it is. The grade is also how hard the dungeon is, so one sign tells you both. What you get is a surprise.
- Dying in there ends the whole delve. What you have picked up is still yours.

Built in plain grey, for Aidan to judge:

| Grade | Entrance | Rooms | Prize |
| --- | --- | --- | --- |
| Low, in every first dive | One stone, one square of blue light | 3 | A piece of Hound |
| Middle | Two stones, two squares of violet light | 3 | A piece of Hound at temper 2 or 3 |
| High | Three tall stones, three squares and a tall, pale gold light, nearly white in the grey world | 4 | A piece of Drake |

- One table, `src/sim/dungeon.ts`, holds who is in each room and what the prize can be. The rooms borrow the layouts of the grey rooms. No health lies about in them, so what you go in with matters.
- The way down is in a corner of the first crowd's ground. Coming near shows its sign. Going down is held for 0.7 seconds: F, B on a controller, or the sign itself with a mouse or a finger. It is shut while anything is after you, so it is no way out of a fight.
- There is no way out until the last room is beaten. The prize rises in the middle of it, and the exit leads back to the entrance, which is spent.
- The prize is dealt from the dive's seed after everything else, so it is never a piece the zone also gives, and the grade changes nothing above.
- Options has a switch for the grade of the next dive, for trying the others.

### State

Problem class: a place visited from inside another, with saved progress. Pattern: **a saved record that a deterministic run is made again from.** The zone is not kept running underneath and the run is not copied.

| State | Only writer | Readers |
| --- | --- | --- |
| `dive.where`: on the way down, or in a dungeon together with the `above` it returns to | `onward` and `mark` in `dive.ts`, which return a new dive | `enter`, which makes the run; `isMortal` |
| `kept`, inside it: how an area was left. Groups beaten, health and finds on the floor, where the hero stood | The same two | `enter` |
| `dive.grade`, fixed when the dive begins | `begin` | `findsOf`, `enter`, the sign |
| `run.fight`: what the hero had when a fight began, and the least since. Null when nobody is after them | `step` | `mark`, the way down |
| `run.pit`: open, with how long going down has been held, or spent | `step` | The sign, the entrance |
| What was found | `apply` | `enter`, which leaves it off the floor |

Worked out when asked, never stored: the prize, whether the entrance is spent (its prize has been found), whether falling ends the dive, and whether the way down can be taken.

Must always hold:

1. The hero is in the zone or in a dungeon, never both and never neither.
2. Coming back up and opening the page again use the same record and the same code.
3. A group is beaten for good or starts afresh. Nothing in between is saved.
4. In a fight that is not over, the saved health and ammunition only go down, and what the fight dropped is not saved.
5. A sleeping camp stands in the same places every time, because it is placed from numbers of its own.
6. A fall in a dungeon ends the dive in the same moment.

## State model for step 1: rooms and an open zone are one thing

Problem class: level flow in a fixed-step simulation. Pattern: **an area is data, and one director moves each group of enemies through a small state machine.** A room is a small area with one group. A zone is a large area with many. The endless arena is an area with one group that never runs out and no way out. Nothing in the code asks which of the three it is in.

An **area** never changes while it is played. It has a shape (a round hall, or a plan drawn in cells), a start, groups, exits, health lying about, and places where a find would be. An exit names the area behind it and the groups that must be dead before it opens.

| State | Only writer | Readers |
| --- | --- | --- |
| `run.area`, fixed when the run is made | `newRun` | Everything that needs walls, groups or exits. Nobody is handed an area separately, so the two cannot disagree |
| `run.groups[i]`, one value each: `waiting`, `asleep`, `awake`, `lull` or `clear` | `moveGroups` in `horde.ts` | Enemies (they stand still while asleep), exits, bots, renderer, interface |
| `run.left`, the exit taken, or null | `step` | The page, which then makes the next run |
| Everything else in a run (hero, enemies, shots, orbs) | `step`, as before | As before |
| Dive: the seed, the areas entered so far, what the hero carries between them | `begin` and `onward` in `dive.ts`, which return a new one | `enter`, which makes the next run from it |
| What the player has seen | The grey world's view, from where the hero stands | Floor, walls, and which enemies are drawn |

Worked out when asked, never stored: whether an exit is open, how many enemies are left, whether an enemy is asleep, which walls stand tall, and the way round a wall. The last is a map of steps to the hero (a flow field). It depends only on the plan and one cell, so keeping the latest few is safe.

How a group moves on:

- `waiting` until the hero is within 20 metres. Then its first wave is placed, `asleep`. So a frame costs what is near, not how big the area is.
- `asleep` until the hero is close and in sight, or a blow lands nearby. Then all of it is `awake`.
- `awake` until that wave is dead, then a `lull`, then the next wave. After the last wave it is `clear`, for good.
- The endless arena's group starts in a `lull` and never becomes `clear`.

Must always hold:

1. The same seed and the same inputs give the same run, and the same dive.
2. A group is asleep or awake as a whole.
3. Once left, a run never changes again.
4. No one is ever inside a wall, and every enemy can reach the hero from anywhere on the floor.
5. A wall that would hide floor is low, so nothing on the floor is ever hidden.
6. Fights in the endless arena are the same as before, step for step.

Checked against PLAN.md: the simulation still knows nothing of the page, `step` is still the only writer of a run, and a room is still one run. What is seen lives in the renderer because nothing in the simulation depends on it. If a map or saving ever needs it, it moves into the run.

The aim is one complete ten-minute dive that shows the whole loop: fight, find, wear, get stronger, come back. It uses the first three knight sets.

## What it plays like

You start at the surface with a plain sword, an old pistol and no armour.

| Room | What happens | What you find |
| --- | --- | --- |
| 1. The way in | A few husks. Teaches moving, striking and dashing by doing it | A piece of **Hound**, always, on the first dive. You put it on there and then |
| 2. First crowd | The first big swarm to carve through | Ore |
| 3. Two doors | Each door shows what waits behind it: one is safer, the other harder with a better find | Another Hound piece, or ore |
| 4. The hard room | An elite with a crowd | A better chance of gear |
| 5. The doorkeeper | A small boss with three readable attacks | A piece of **Drake** |

Then you go home with everything. Death ends the dive early and takes nothing you picked up.

The Drake piece is the hook. It can be shown at once, because nothing kept is ever out of use. What it promises is the rest of its set.

## What it leaves out

Relics, skills, staffs and spells, wings, random properties, more than one boss, and new scenery. Rooms use the three existing worlds with new layouts. Temper comes straight after this, once there is ore to spend.

## Shape of the whole loop

Problem class: a sequence of short simulations with saved progress. Pattern: each room stays one deterministic `Run`, and two small reducers sit around it. A reducer takes the old state and one event, and returns the new state.

| State | Only writer | Readers |
| --- | --- | --- |
| Room (hero, enemies, drops on the floor, whether the doors are open) | `sim.step` | Renderer, sound, interface, bots |
| Profile (temper of everything kept, the bag, what shows, the gift in use, and the dive in progress or none) | `apply(profile, event)` | The next area, bag, interface |
| Dive, held inside the profile (seed, areas entered, health carried over, everything found on it) | `apply(profile, event)` | The next area, the end screen |
| Saved copy | Save module, one write after each event | Loaded once at start |

- **A room has one phase:** `fighting`, `cleared` or `left` through a chosen door. Waves become the contents of a room.
- **A dive is a seed and the doors chosen.** Every room's layout, enemies and finds are worked out from those, so there is nothing else to save, and reloading a room gives the same rolls.
- **Picking something up is one event.** It goes to the profile and is saved in one write, so an item can never be lost or doubled.

Must always hold:

1. The same profile and the same inputs give the same dive.
2. An item is on the floor or owned, never both.
3. A find is saved the moment it is picked up, so dying, closing the tab and finishing have nothing left to lose.
4. A second tab cannot write the save.

The endless arena stays as a separate mode for testing and quick fights.

## Built in steps, each one shown before the next

1. **Grey rooms:** five plain rooms joined by doors, playable on a preview link. Judge pace and length.
2. **Finds:** drops, the bag, saving. *Built.*
   - **The first challenge dungeon**, in grey. *Built, waiting for Aidan.*
3. **The doorkeeper.** *Built, waiting for Aidan: [doorkeeper.md](doorkeeper.md).*
4. **Dressing:** scenery, sound and the way in.
