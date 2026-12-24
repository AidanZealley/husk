# The first dive

Status: approved 2026-12-24. The grey version was built twice, as rooms and as an open zone. Aidan chose both: the zone is the delve, and the rooms become challenge dungeons inside it. The table of rooms below describes the grey version. Step 2, finds, is built in both.

## What the zone gives

| Where | Find |
| --- | --- |
| The first fight | A Hound piece, always |
| In plain sight up the side passage | A copy of something from Leather, or of the first sword or pistol |
| The big crowd | Hound's heavy sword or piercing gun |
| The hard side | Two Hound pieces |
| The safer side | Another copy |
| The doorkeeper | A Drake piece |

So a whole zone gives seven finds, and going straight down gives three or four. They are dealt from the dive's seed, and no two in one dive are the same thing. Ore is left out for now. A find drops where the last enemy of its fight fell, waits three seconds once the way out is open, and then comes to the hero.

## Challenge dungeons

Settled with Aidan:

- An entrance in the open zone drops you into a small dungeon made of rooms. It is hard, has a special reward at the end, and going in is a risk you choose.
- The entrance shows the *class* of prize, never the prize itself: what kind it is, gear or crafting materials, and its grade, which is how rare or powerful it is. The grade is also how hard the dungeon is, so one sign tells you both. What you get is a surprise.
- Dying in there ends the whole delve. What you have picked up is still yours.

Proposed:

- Three grades, told apart by the look of the entrance from a distance, and never by red, which is only for danger.
- For gear, a higher grade can reach the next set up and may come already tempered. For materials, it gives rarer ones, up to the cores for the last temper and the parts of wings. The first version has gear only, because nothing uses materials yet.
- The prize is worked out from the delve's seed when the zone is made, so reloading cannot change it.
- Three to five rooms, with no way out until the end. You go in with the health you have.
- Finishing brings you back up at the entrance with the prize, and the zone as you left it.
- The first delve has one dungeon, of the lowest grade, and it is easy to walk past.

State: the dive, inside the profile, says which place the hero is in: the zone, or a dungeon with the zone it will return to. It is one value, so the hero can never be in both or neither. Each place is still one deterministic `Run`.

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

You start at the surface in **Leather**, with a plain sword and an old pistol.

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
3. **The doorkeeper.**
4. **Dressing:** scenery, sound and the way in.
