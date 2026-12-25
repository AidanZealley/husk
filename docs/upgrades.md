# Upgrades

Status: Aidan agreed the materials on 2026-12-24, and asked for progress by region on 2026-12-25. Both are built. Wings are not. Where it disagrees with [gear-ladder.md](gear-ladder.md), [camps.md](camps.md) or [PLAN.md](../PLAN.md), this is newer.

The aim: a reason for one more dive, without a grind. You make the set of the region you are in good enough to beat its boss, which opens the next region, which has the next set. Three materials, no recipes, and no failed upgrades.

## Progress by region

Problem class: progression gates. Pattern: **a table of content, and everything about the player worked out from what they own.** The gate is made of numbers: a boss hits as hard as its region's set, well tempered, is meant to take. No door asks for anything.

| | The Crypt | The second region |
| --- | --- | --- |
| Set found there | Leather | Hound |
| Weapon and gun found there | Copies of the Worn sword and Old pistol | Houndstooth and Long scent |
| Opens | From the start | When the Crypt is beaten, which is when the Doorkeeper falls |

- **A new character has the Worn sword, the Old pistol and no armour.** What shows in a bare place is the arming suit under every set.
- **Only the region's own things turn up in it**, in finds, dungeons, sealed offers and with the trader. Drake and Wyrm are found nowhere yet. Whoever owns some keeps it.
- **A region is beaten when its way home opens**, whoever stood in front of it. So a region needs no boss of its own for the next to open.

### What gear is worth

**Your best piece in each place protects you, and every 15 armour halves how hard you are hit.**

- A piece has 1 armour for each temper. One of the next set starts 3 higher, so Hound at temper 1 is as good as Leather at 4.
- Only the best owned in each place counts in full. Every other piece adds a tenth of its armour, so an old set is a small plus and never a free ride. What shows is still only looks.
- A weapon does a quarter more damage for each temper, and one of the next set starts 3 tempers higher too.
- The enemies of a deeper region multiply their damage and health (`foes` in `regions.ts`), so gear that made the last region easy only just does here.

### State

| State | Only writer | Readers |
| --- | --- | --- |
| What a region is: name, world, how hard its enemies are, its troves, its boss, what opens it | Nobody. `REGIONS` in `src/sim/regions.ts` is a table | Everything below |
| `dive.region`, where this dive is | `begin` in `dive.ts`, once | `placesOf`, `findsOf`, `enter`, the page |
| `run.harder`, what multiplies its enemies | `enter`, once, from the table | `hurtHero`, `spawn` |
| `profile.open`, the regions that can be gone to. It only grows | `apply`, on `beaten` | The camp's gates, the title |
| `profile.stall.region`, whose wares the trader has | `apply`, together with the seed | `offersOf` |

Worked out when asked, never stored: armour, what a weapon multiplies, whether a set is whole, which gift is in use, and how ready the player is for a region's boss (`readyFor`).

Must always hold:

1. No event closes a region or takes away anything owned. Starting over is not an event: `Save.startOver` sets the whole character aside and begins with a new one.
2. A dive finds only things of its own region.
3. Owning more never makes anyone weaker.
4. The simulation never hears what is owned, only the multipliers.

## Materials

| Material | How rare | Where it comes from |
| --- | --- | --- |
| **Ore** | Common | Every camp |
| **Core** | Rare | Elites, the boss, and middle dungeons |
| **Heart**, from a dead machine-god | Very rare | High dungeons, and the boss one time in four |

Six cores can always be made into one heart, so bad luck has an end. The button is beside Temper, on anything that lacks only a heart.

## What each temper costs

| To reach | Look | Cost |
| --- | --- | --- |
| 2 | Polished | 10 ore, or a copy |
| 3 | Shimmering | 20 ore, or a copy |
| 4 | Glowing | 30 ore and 2 cores |
| 5 | Exalted | 150 ore, 3 cores and a heart |

- **Copies carry an item to 3.** That happens by itself when you keep one, as it does now. After that a copy melts into 10 ore. So the first two steps come from playing, and the glow has to be earned.
- **An upgrade never fails.** It is done by the smith in camp ([camps.md](camps.md)), and in the bag until there is a camp. Luck belongs in dungeons and in making wings.
- Costs are the same for every set at first. If higher sets come too quickly, raise their ore and nothing else.
- **Temper 5 was agreed at 60 ore.** At that price bots had it after 6 to 8 dives and 4900 ore lay idle after 40, so it is 150 until Aidan has played it.

## How long it takes

A quick calculation, for ten-minute dives with one dungeon in each, entered every time, and no help from copies. A dive gives about 70 ore and 2 or 3 cores. The boss drops a heart one time in four. A low, middle or high dungeon is beaten 85, 70 or 50 times in 100, and pays in materials half the time.

| Goal | Half of players within | Nine in ten within |
| --- | --- | --- |
| One weapon from 1 to 5 | 3 dives | 4 dives |
| A whole set of six from 1 to 5 | 14 dives | 17 dives |

These are guesses to start from. Real dives will change them.

### What bots measured

`pnpm income` plays 40 dives each for some players and spends what they bring. In a zone every camp leaves 3 ore and one more for each of its waves. A camp with an elite leaves a core, and the Doorkeeper a core and one time in four a heart. A partner changes nothing: all of it is the player's, and it is as much as alone. The bots go down whenever they pass a dungeon: a low one until all they wear is at 3, then a middle one, and a high one once it is at 4. They temper what they wear evenly, then everything else they own, because all of it counts.

The middle one of six middling bots:

| After | Ore brought | Cores | Hearts found | Things at 5 | Average temper worn | Ore left over |
| --- | --- | --- | --- | --- | --- | --- |
| 1 dive | 132 | 2 | 0 | 0 | 2.4 | 2 |
| 5 dives | 540 | 12 | 2 | 0 | 3.5 | 10 |
| 10 dives | 1000 | 26 | 5 | 1 | 4.1 | 390 |
| 20 dives | 1920 | 46 | 12 | 8 | 5 | 740 |
| 30 dives | 2840 | 66 | 21 | 12 | 5 | 1420 |
| 40 dives | 3731 | 86 | 27 | 21 | 5 | 1370 |

| | First temper 5 | All they wear at 5 | Everything they own at 5 |
| --- | --- | --- | --- |
| Middling | 11 dives (9 to 12) | 22 | 40 |
| Careless | 9 dives (8 to 11) | 22 | More than 40 |
| Middling, everything into the sword first | 3 dives (3 or 4) | 16 | 40 |
| Careless, everything into the sword first | 3 dives (3 or 4) | 17 | More than 40 |

- **Whoever saves up for one sword has it in 3 or 4 dives**, as the table above this one says. The hero's whole look only turns once the rest has caught up, because it is the average of all that shows.
- **A dive that ends early always pays for one first upgrade.** The least that any fall brought was 17 ore, and a first upgrade is 10. Falling is no way to earn: in the low grade, with a core counted as the 25 ore the trader gives for it, a dive with a fall pays 22 ore a minute and one without 33, and two more pieces of gear. In the high grade it is 8 against 37.
- Middling bots never fall and careless ones rarely do, except in the low dungeon in their first gear (32 times in 100). Aidan will fall more in the high one, so hearts will come more slowly than this.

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

The counts `ore`, `cores` and `hearts` are in the profile. `apply` is their only writer. `temper` raises an item, and `heart` turns cores into one. Each checks the cost and pays it in the same step. What a beaten group leaves is one table, `PAYS` in `src/sim/spoils.ts`, asked with who was in the group. Hearts come last in an area's list, so a dive without one counts the rest as before. Whether the boss has one is up to the dive's seed. What things cost is one table in `src/profile/items.ts`. Materials lie on the floor and are picked up as finds are, with the same ids, so they can't be lost or counted twice.

## In what order

1. Ore and cores drop, and items can be raised to 4.
2. Hearts and temper 5, together with the first dungeons.
3. Wings.
