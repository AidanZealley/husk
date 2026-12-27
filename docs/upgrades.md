# Upgrades

Status: Aidan agreed the materials on 2026-12-24, and asked for progress by region on 2026-12-25. Both are built. Wings are not. Where it disagrees with [gear-ladder.md](gear-ladder.md), [camps.md](camps.md) or [PLAN.md](../PLAN.md), this is newer.

The aim: a reason for one more dive, without a grind. You make the set of the region you are in good enough to beat its boss, which opens the next region, which has the next set. Three materials, no recipes, and no failed upgrades.

## Progress by region

Problem class: progression gates. Pattern: **a table of content, and everything about the player worked out from what they own.** The gate is made of numbers: a boss hits as hard as its region's set, well tempered, is meant to take. No door asks for anything.

| | The Crypt | The Overgrown Works |
| --- | --- | --- |
| Set found there | Leather | Hound |
| Weapon and gun found there | Copies of the Worn sword and Old pistol | Houndstooth and Long scent |
| Opens | From the start | When the Crypt is beaten, which is when the Doorkeeper falls |

- **A new character has the Worn sword, the Old pistol and no armour.** What shows in a bare place is the arming suit under every set.
- **Only the region's own things turn up in it**, in finds, dungeons, sealed offers and with the trader. Drake and Wyrm are found nowhere yet. Whoever owns some keeps it.
- **A region is beaten when its way home opens**, whoever stood in front of it. So a region needs no boss of its own for the next to open.

### What gear is worth

**Your best piece in each place protects you, and every 15 armour halves how hard you are hit.**

- A piece has 1 armour for each temper. One of the next set starts 4 higher, so Hound at temper 1 is a step up from Leather at 4, which is what most have when they find it.
- Only the best owned in each place counts in full. Every other piece adds a tenth of its armour, so an old set is a small plus and never a free ride. What shows is still only looks.
- A weapon does a quarter more damage for each temper, and one of the next set starts 3 tempers higher too. It counts while it is in hand.
- Whole Leather takes off 21% at temper 1, half at 3 and 69% at 5.
- The enemies of a deeper region multiply their damage and health (`foes` in `regions.ts`), so gear that made the last region easy only just does here.
- **A whole set lends its gift by itself.** Someone with several whole sets can choose which.

### How a boss asks for a set

`boss.temper` in `regions.ts` says how far the region's set, sword and gun should be tempered. `HEAVY` and the health of `BOSS` in `foes.ts` make that true for the Doorkeeper. `pnpm pace boss quick` measures it, 64 fights each, with nobody standing up again:

| Owned | Careful bot wins | Middling |
| --- | --- | --- |
| Nothing | 3% | 0% |
| The whole set, sword and gun at 1 | 5% | 0% |
| At 2 | 25% | 0% |
| At 3 | 61% | 3% |
| At 4 | 81% | 19% |

The middling column is from a check with slightly weaker blows. A bot that only strikes never wins.

The Iron Stag asks for Hound in the same way, through `WEIGHTY` and the health of `HELD`. `pnpm pace boss quick works`, 64 fights each, with Leather at 4 owned beside the Hound:

| Owned | Careful bot wins | For Aidan |
| --- | --- | --- |
| Hound at 1 | 6% | 2:48 |
| At 3 | 64% | 1:44 |

A bot that only strikes never wins in Hound at 3, and one time in sixteen at 4.

With other arms, all in Hound at 3 with a careful bot, `pnpm pace boss 32 works arms` and `spells`, 32 fights each. Differences under about 12 points are noise:

| In hand | Wins | For Aidan |
| --- | --- | --- |
| Everyday sword and pistol (48 fights) | 67% | 1:43 |
| Heavy sword and piercer | 75% | 1:26 |
| Everyday sword and mortar | 34% | 2:17 |
| Lash at 1, at 5 | 22%, 19% | 2:55, 2:50 |
| Gyre at 1, at 5 | 31%, 41% | 2:38, 2:31 |
| Cinder at 1, at 5 | 19%, 31% | 2:37, 2:26 |

A spell costs a bot about half its wins, and its level hardly matters. Gyre at 1 and 2 does no harm, so those fights are the sword's alone. Bots cast whenever they can and know nothing of what a spell is for, so this is the least a spell is worth, not the most.

`readyFor` in `src/profile/ready.ts` puts that into words: how many of its blows fell you, and what to do next. The gate at the camp, the inventory, the smith and a sign before the boss's hall all say it, and all ask that one function. Whoever is not ready can still go in. Beside the sign, and in the pause menu, is **Go home**, which ends the dive with everything found on it. Without that, a dive that is only for gathering would have no end but a fall.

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
| **Core fragment** | Rare | Elites, the boss, and middle and high dungeons. The boss has six more one time in four |

There were hearts as well, one more material that only the last temper took. Six core fragments made one, so they were only a dearer fragment, and Aidan dropped them in December 2026. Trophies may be the next rare thing.

## What each temper costs

| To reach | Look | Cost |
| --- | --- | --- |
| 2 | Polished | 10 ore, or a copy |
| 3 | Shimmering | 40 ore |
| 4 | Glowing | 60 ore and a core |
| 5 | Exalted | 150 ore, 6 cores and 2 splinters, which only the hardest dungeon has |

- **Copies carry an item to 2.** That happens by itself when you keep one. After that a copy melts into 10 ore. In the Crypt, half of all finds are copies before long, so they pay for a good part of the third temper.
- **An upgrade never fails.** Luck belongs in dungeons and in making wings.
- Costs are the same for every set. If a region goes by too quickly, raise the ore for 3 and 4 and nothing else.
- **The trader** sells a missing piece for 60 ore and a core, so bad luck with the last piece has an end. A sealed find is 80 ore and comes at temper 3.

## How long it takes

`pnpm climb` has bots begin with nothing, spend what they bring, and go on until Hound is whole. They go home before the boss until they are ready, and home again after falling to it three times. Minutes are for Aidan, taken as 1.9 times a bot's.

The middle one of twelve bots of each sort, with the quickest and the slowest:

| Reacts to | Leather whole | All of it and the sword at 3 | Doorkeeper beaten | Hound whole | Fights lost to the Doorkeeper |
| --- | --- | --- | --- | --- | --- |
| 9 attacks in 10 | Dive 2 (2 to 4), 22 min | Dive 4 (3 to 4), 39 min | Dive 5 (4 to 5), 52 min | Dive 7 (6 to 9), 82 min | 9 of 21 |
| 6 in 10 | Dive 2 (2 to 3), 22 min | Dive 3 (3 to 4), 32 min | Dive 8 (5 to 9), 107 min | Dive 11 (7 to 12), 127 min | 141 of 153 |
| 1 in 4 | Dive 2 (2 to 3), 22 min | Dive 4 (3 to 4), 37 min | 1 of 12 within 16 dives | 1 of 12 | 421 of 422 |

A dive brings about 110 to 140 ore, one core and three pieces, and takes 11 to 13 minutes. One in 12 to 35 ends with a fall in the low dungeon, and everything found on it is kept.

- **Reacting to one attack in four hardly ever beats the Doorkeeper**, however far the gear goes. That is on purpose: mashing has to lose.
- Whoever is not good enough at temper 3 has somewhere to go. Each thing at 4 raises the chance, and the cores for it come from elites and the trader.
- A dive is longer than the 5 to 8 minutes asked for, because these bots clear every camp and go down into the dungeon each time. Going home early is always possible.

How dangerous the camps are, up to the boss's hall, with one life (`pnpm survive`):

| | Only strikes | Dodges nine in ten |
| --- | --- | --- |
| The Crypt, in nothing | 6% live | 69% |
| The Crypt, whole Leather at 3 | About 98% | 100% |
| The second region, in what beat the Crypt | None | 3 in 10 |
| The second region, whole Hound at 1 | A third | 9 in 10 |

**So the Crypt's camps can be mashed once Leather is at 3.** That is what the tempering bought, and only the boss is left there by then. The next region takes it away again.

## What dungeons pay

The sign at the entrance shows the kind of prize and the grade, never the prize. Gear is always of the region's own set.

| Grade | Gear | Materials |
| --- | --- | --- |
| Low | A piece | 40 ore |
| Middle | A piece at temper 2 or 3 | 3 cores |
| High | A piece at temper 4 | 6 cores |

## Wings, later

Wings are made from trophies and feathers. Feathers only come from high dungeons in the deeper stretches, and making wings is the one place where an attempt can fail. A failure uses up the materials, never the lesser wings, and raises the next chance.

## State

The counts `ore`, `scrap` and `cores` are in the profile. `apply` is their only writer. `temper` raises an item, and checks the cost and pays it in the same step. What a beaten group leaves is one table, `PAYS` in `src/sim/spoils.ts`, asked with who was in the group. The boss's prize has an id of its own (`prize-`), so a dive without one counts the rest as before. Whether there is one is up to the dive's seed. What things cost is one table in `src/profile/items.ts`. Materials lie on the floor and are picked up as finds are, with the same ids, so they can't be lost or counted twice.

## In what order

1. Ore and cores drop, and items can be raised to 4.
2. Hearts and temper 5, together with the first dungeons.
3. Wings.
