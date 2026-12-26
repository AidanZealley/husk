# Camps: where you are between delves

Status: agreed in outline 2026-12-24. The Crypt's camp is built as steps 1 and 2 below, with its gate, smith and trader. It is dressed by the Crypt's own rules, so it came out finished rather than grey, but the people are plain blocks. The prices and the people are proposals until Aidan has played it.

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

- **Beating a region opens the next one**, and the camp gets a gate to it ([upgrades.md](upgrades.md)). Each gate names its region and says how ready you are for its boss.
- You can always travel back. A region's sets are found there and with its trader, so old regions stay useful.

## Who is there

Two or three people with a use, never a street of shops.

- **The smith** tempers gear, at the costs in [upgrades.md](upgrades.md). Seeing a piece start to glow belongs in front of you, not in a menu.
- **The teacher** stands in the open beside three dummies, and teaches heavy attacks and spells: [skills.md](skills.md).
- **The trader** has three offers, new after each delve. One is always a piece of this region's sets that you don't own, while there is one, so bad luck has an end. One is sealed: like a dungeon's sign, it shows the class of prize and not the prize.
- **The gate** shows where you can go and how hard it is.

Later, people rescued on delves can join the camp.

## Trading

- The trader takes ore and cores. A spare copy, one past temper 2, is worth 10 ore, the same as melting it, so there is one rule for spares and not two.
- The last copy of anything can't be given away. The trader never sees it.
- The third offer turns one material into the other: 40 ore for a core, or a core for 25 ore, so going round always loses. A sealed find comes at temper 3.
- First guesses: a set piece for 60 ore and a core, a sealed find for 80 ore. Buying competes with tempering, so check the pace again once both exist.

## Never a chore

- The end screen has "Go again", which skips the camp.
- The inventory opens anywhere, and dismantles anywhere.
- Everything is a few steps from where you wake.

## State

Problem class: a hub between runs, with a shop. Patterns: the camp is **one more area for the simulation that already exists**, and everything bought or tempered is **one event to the profile's reducer**, which checks, pays and hands over in the same step. Nothing new keeps score.

| State | Only writer | Readers |
| --- | --- | --- |
| `profile.now`: `away`, `camp`, or the `dive` in progress | `apply(profile, event)` | The title, the camp, whether the smith and the trader will deal |
| `profile.ore`, `scrap`, `cores`, `trophies` | `apply` | Crafting, the trader, the inventory, the words in the corner |
| `profile.owned`, the temper of everything kept | `apply` | As before |
| `profile.stall`: `seed`, of the last dive that brought back any ore or cores, which every beaten camp gives, and `taken`, which of that seed's offers are gone. One value, so a new seed can't come with old marks | `apply`: `end` and `begin` close the dive before them and set it, `buy` adds to `taken` | `offersOf` |
| Where the hero walks: a run of the area `CAMP`, with no groups and one exit | `step` | Renderer, signs, prompt |
| Which screen is open: `mode` in the page, now with `trade` | `setMode` in `main.ts` | Everything drawn or stepped |
| What is being looked at in a screen | That screen (`Inventory`, `Crafting`, `Trade`) | The hero shown beside it, who tries it on |

Worked out when asked, never stored: the three offers (`offersOf(profile)`, from the seed), whether something can be paid for, which copies are spare, what a temper would change, who the hero stands beside, and whether this run is the camp (`run.area`).

What runs at the same time: nothing. The page steps the run or shows a screen, never both, and a screen changes the profile only through `record`.

Must always hold:

1. **In camp there is no dive in progress.** Going to camp ends one that was left half way, and leaving by the gate begins one. `temper` and `buy` are refused while there is a dive, by `apply` itself and not only by the page.
2. **Paying and getting are one event.** One that can't be paid, or was already taken, changes nothing.
3. **An offer never changes while it is on the table.** An event names the seed, the place on the counter and what is in it, so a press meant for something else does nothing. Reloading, or walking out and straight back, gives the same three. The one exception helps the player: once they have the piece on offer from elsewhere, another they lack takes its place.
4. **No event lowers a temper or makes anything owned disappear.** Only a loose copy of something already at temper 3 or more can be handed over, never one of a kind that is worn. `sparesOf` in `profile.ts` is the one place that says what may be offered. If players can save sets one day, what is in one is left out there.
5. **The camp is never saved.** Opening the page again starts at the title, and the camp is made afresh. There is nothing in it to lose.

## In what order

1. Ore and cores, with tempering behind a button.
2. A Crypt camp: gate, smith, trader. The smith opens a screen of their own: [forge.md](forge.md).
3. Its scenery and people, if it is a nice place to come back to.
4. The second region and its larger meeting place.
