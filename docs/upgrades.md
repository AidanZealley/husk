# Upgrades

Status: Aidan agreed the pace on 2026-12-24. Nothing here is built. Where it disagrees with [gear-ladder.md](gear-ladder.md), this is newer.

The aim: a reason for one more dive, without a grind. Three materials, no recipes, and no failed upgrades.

## Materials

| Material | How rare | Where it comes from |
| --- | --- | --- |
| **Ore** | Common | Every camp |
| **Core** | Rare | Elites, the boss, and middle dungeons |
| **Heart**, from a dead machine-god | Very rare | High dungeons, and now and then the boss |

Six cores can always be made into one heart, so bad luck has an end.

## What each temper costs

| To reach | Look | Cost |
| --- | --- | --- |
| 2 | Polished | 10 ore, or a copy |
| 3 | Shimmering | 20 ore, or a copy |
| 4 | Glowing | 30 ore and 2 cores |
| 5 | Exalted | 60 ore, 3 cores and a heart |

- **Copies carry an item to 3.** That happens by itself when you keep one, as it does now. After that a copy melts into 10 ore. So the first two steps come from playing, and the glow has to be earned.
- **An upgrade never fails.** It is done by the smith in camp ([camps.md](camps.md)), and in the bag until there is a camp. Luck belongs in dungeons and in making wings.
- Costs are the same for every set at first. If higher sets come too quickly, raise their ore and nothing else.

## How long it takes

A quick calculation, for ten-minute dives with one dungeon in each, entered every time, and no help from copies. A dive gives about 70 ore and 2 or 3 cores. The boss drops a heart one time in four. A low, middle or high dungeon is beaten 85, 70 or 50 times in 100, and pays in materials half the time.

| Goal | Half of players within | Nine in ten within |
| --- | --- | --- |
| One weapon from 1 to 5 | 3 dives | 4 dives |
| A whole set of six from 1 to 5 | 14 dives | 17 dives |

These are guesses to start from. Real dives will change them.

## What dungeons pay

The sign at the entrance shows the kind of prize and the grade, never the prize.

| Grade | Gear | Materials |
| --- | --- | --- |
| Low | A piece of a set found in this zone | 40 ore |
| Middle | The same, already at temper 2 or 3 | 3 cores |
| High | A piece of the next set up, or one of this zone's at temper 4 | A heart |

## Wings, later

Wings are made from hearts and feathers. Feathers only come from high dungeons in the deeper stretches, and making wings is the one place where an attempt can fail. A failure uses up the materials, never the lesser wings, and raises the next chance.

## State

Three counts, `ore`, `cores` and `hearts`, join the profile. `apply` stays their only writer, and gains two events: raise an item, and turn cores into a heart. Each checks the cost and pays it in the same step. Materials lie on the floor and are picked up as finds are, with the same ids, so they can't be lost or counted twice.

## In what order

1. Ore and cores drop, and items can be raised to 4.
2. Hearts and temper 5, together with the first dungeons.
3. Wings.
