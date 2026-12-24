# The first dive

Status: approved 2026-12-24. The grey version was built twice, as rooms and as an open zone. Aidan chose both: the zone is the delve, and the rooms become challenge dungeons inside it. The table of rooms below describes the grey version.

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

The aim is one complete ten-minute dive that shows the whole loop: fight, find, wear, get stronger, come back. It uses the first three knight sets.

## What it plays like

You start at the surface in **Leather**, with a plain sword and an old pistol.

| Room | What happens | What you find |
| --- | --- | --- |
| 1. The way in | A few husks. Teaches moving, striking and dashing by doing it | A piece of **Hound**, always, on the first dive. You put it on there and then |
| 2. First crowd | The first big swarm to carve through | Ore |
| 3. Two doors | Each door shows what waits behind it: one is safer, the other harder with a better find | Another Hound piece, or ore |
| 4. The hard room | An elite with a crowd | A better chance of gear |
| 5. The doorkeeper | A small boss with three readable attacks | A piece of **Drake**, which you are not strong enough to wear yet |

Then you go home with everything. Death ends the dive early and takes nothing you picked up.

The Drake piece is the hook. It sits in the armoury where you can look at it, and finishing the Hound set is what gives you the might to put it on.

## What it leaves out

Relics, skills, staffs and spells, wings, random properties, more than one boss, and new scenery. Rooms use the three existing worlds with new layouts. Temper comes straight after this, once there is ore to spend.

## Shape

Problem class: a sequence of short simulations with saved progress. Pattern: each room stays one deterministic `Run`, and two small reducers sit around it. A reducer takes the old state and one event, and returns the new state.

| State | Only writer | Readers |
| --- | --- | --- |
| Room (hero, enemies, drops on the floor, whether the doors are open) | `sim.step` | Renderer, sound, interface, bots |
| Profile (items owned, what is worn, ore, and the dive in progress or none) | `profile.apply(event)` | Building the next room, armoury, interface |
| Dive, held inside the profile (seed, rooms passed, doors chosen, health carried over) | `profile.apply(event)` | Building the next room |
| Saved copy | Save module, one write after each event | Loaded once at start |

- **A room has one phase:** `fighting`, `cleared` or `left` through a chosen door. Waves become the contents of a room.
- **A dive is a seed and the doors chosen.** Every room's layout, enemies and finds are worked out from those, so there is nothing else to save, and reloading a room gives the same rolls.
- **Picking something up is one event.** It goes to the profile and is saved in one write, so an item can never be lost or doubled.

Must always hold:

1. The same profile and the same inputs give the same dive.
2. An item is on the floor or owned, never both.
3. Dying, closing the tab and finishing all go through the same event, so none of them can lose gear.
4. A second tab cannot write the save.

The endless arena stays as a separate mode for testing and quick fights.

## Built in steps, each one shown before the next

1. **Grey rooms:** five plain rooms joined by doors, playable on a preview link. Judge pace and length.
2. **Finds:** drops, wearing them on the spot, saving.
3. **The doorkeeper.**
4. **Dressing:** scenery, sound and the way in.
