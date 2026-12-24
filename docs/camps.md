# Camps: where you are between delves

Status: agreed in outline 2026-12-24. Nothing here is built. The prices, the people and the state model are proposals until Aidan has seen a grey camp.

Every region has a meeting place of its own, right beside its delve. You wake there after a delve, whether you finished it or died, and walk out of its gate into the next one. It takes the place of the menu.

## Settled by Aidan

- Meeting places are local to the delve, and change as you get further: camps first, cities later.
- You trade what you found there.
- Trade is in materials and spare gear. There is no gold. It comes in only if trading without it turns out too limited.
- The pace in [upgrades.md](upgrades.md) sounds right.

## Regions

| Region | Meeting place |
| --- | --- |
| Crypt | A few tents and a fire outside the gate |
| The next ones, from Wilds and Reliquary | Something larger each time, up to a city |

- **Might opens the road to the next region.** Might never falls, because nothing owned is ever lost. It never limits what can be worn.
- You can always travel back. A region's sets are found there and with its trader, so old regions stay useful.

## Who is there

Two or three people with a use, never a street of shops.

- **The smith** tempers gear, at the costs in [upgrades.md](upgrades.md). Seeing a piece start to glow belongs in front of you, not in a menu.
- **The trader** has three offers, new after each delve. One is always a piece of this region's sets that you don't own, while there is one, so bad luck has an end. One is sealed: like a dungeon's sign, it shows the class of prize and not the prize.
- **The gate** shows where you can go and how hard it is.

Later, people rescued on delves can join the camp.

## Trading

- The trader takes ore and cores. A spare copy, one past temper 3, is worth 10 ore, the same as melting it, so there is one rule for spares and not two.
- The last copy of anything can't be given away. The trader never sees it.
- First guesses: a set piece for 60 ore and a core, a sealed find for 40 ore. Buying competes with tempering, so check the pace again once both exist.

## Never a chore

- The end screen has "Go again", which skips the camp.
- The bag opens anywhere.
- Everything is a few steps from where you wake.

## State

| State | Only writer | Readers |
| --- | --- | --- |
| Region you are in | `apply(profile, event)` | Camp, gate, the next delve |
| Ore, cores, hearts | `apply` | Smith, trader, bag |
| Which of the trader's offers are taken | `apply` | Trader |
| Where the hero walks in camp | `sim.step`, as an area with no enemies | Renderer, prompts |

- **In camp or on a delve is not a new flag.** The profile already holds the dive in progress or none. None means you are in the camp of your region.
- **Offers are worked out, never stored:** from the region and the seed of the last delve that beat at least one group of enemies. Reloading or walking in and straight out can't change them.
- **Buying is one event** that checks the price, pays it and hands over the item together.
- **Opened regions are worked out from might.**

## In what order

1. Ore and cores, with tempering behind a button in the bag for now.
2. A grey Crypt camp: gate, smith, trader. The smith takes over that button.
3. Its scenery and people, if it is a nice place to come back to.
4. The second region and its larger meeting place.
