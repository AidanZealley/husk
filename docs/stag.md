# The Iron Stag

The boss of the Overgrown Works. It lies in the last hall and its dungeon is the inside of it. Pictures of the plan are in `sheets/stag-*.png`. It shares everything with [the Doorkeeper](doorkeeper.md) that is not named here.

The Doorkeeper asks **when** to strike. The stag asks **where**.

## The fight

**Stage 1, held by the hill.** Only its head, neck and forelegs are free. It cannot walk, and turns only as far as the hill lets it.

| Attack | The player sees | Answer |
| --- | --- | --- |
| Rake | It lays its antlers on the ground. A wide red band with a bare middle | Back, or in under its chin. Then an antler sticks: strike the head |
| Roots, then sprouts | Both hooves up. Five red lines, and sometimes six more between them | Stand between, and move over once |
| Paw | One hoof up. A small red circle under its chin | Out from under it |
| Call | It bellows. A few hounds or briarlings rise. Never while any are left | Deal with them, or fight on among them |

**Uproot**, once, at half health: a long red ring, everyone near is thrown clear, and it steps out of the hill.

**Stage 2, free.**

| Attack | The player sees | Answer |
| --- | --- | --- |
| Run | Head down. A lane as wide as it is, most of the hall long. Sometimes twice | Aside. If it meets a wall it hangs there with its ribs open |
| Rear | It stands up and its heart is bare. A red ring fills | Strike the heart and get out before it comes down, or stay out |
| Toss | Antlers low. A red fan ahead of it | Back, or round to its side |
| Kick | A red circle behind it | Away from its heels |

**The end.** Its heart slows and stops, its eyes go out, it lies down and stays there, and flowers open on it. Whoever it called goes with it.

## Trying it

- `/?region=works&boss` starts every dive in the middle of its hall, in Hound at 3, and saves nothing. `/?region=works&boss=2` has it tear itself out at once. Add `&everything=5` for other gear.
- `pnpm pace boss quick works` has bots fight it, `pnpm doorkeeper <folder> works` films a fight, and `sheet`, `moves`, `framing` and `pick` take `works` too. `test/stag.test.ts` holds what must always be true.
- `pnpm sounds stag` has a bot fight each half and says whether any warning is hidden, by the stag or by the hero.

## What is heard

Wood, roots and moss over iron, in `ATTACKS`, `MATERIALS` and `SAID` of `src/app/combat/layered/table.ts`. A line for `felled-stag` there is heard instead of the one for `felled`.

- Each warning moves its own way. Rake drags, roots creak and then run, sprouts rustle at once, paw is two clanks, call draws breath, run puffs faster and faster, rear climbs on a chord, toss falls, and kick is a chain running up. They all begin with something loud, because it is the first instant that names them.
- A blow says where it landed: `rich` on whatever counts for more than 1, and `leg` on a foreleg. The body is dull, a foreleg rings, and the heart is a bell with a drum under it.
- Its heart beats slow, then fast, and faster and louder for as long as `isBare`. The light and the sound count the same beats.
- Its shockwaves are a root bear's, so whoever has learned to dash through those knows these.
- The forest falls silent from when it wakes until it is gone, which `main.ts` asks of the run at every frame.

## State model

Problem class: a second boss. Pattern: the same **state machine and tables of data** as the Doorkeeper. What differs from boss to boss is one row of `BOSSES` in `foes.ts`, its rows of `ATTACKS`, and its rows of `MOVES` in `boss.ts`. The simulation never asks which boss it is.

Nothing new is stored. `foe.action`, `foe.stage`, `foe.quarry` and its group mean what they do for the Doorkeeper, with the same writers.

Worked out when asked:

- **Where it can be hit, and what that counts for**: `partsOf(foe)`, circles that follow from its stage and what it is doing. A blow counts by the best part it touches (`struckAt`). Everyone else is one circle that counts for 1. The solid ones are what nobody can walk through.
- **How far it can turn and where home is**: `bound` in its numbers, and `denOf(area)`. While bound no wall moves it, because it lies in one.
- **Whom it called**: whoever else is of its group.
- **That it lies there dead**: its group is clear, and there is no boss.

What must always hold, besides the Doorkeeper's list:

1. What is red is what hurts, so a safe middle (`hole`) and several lines at once (`lanes`) are in the numbers that both the warning and the blow read.
2. The way out opens only when it and everyone it called are gone, because they are one group, and they go when it does.
3. A lost fight takes back whoever it called as well.
4. Only while it rears, or hangs in a wall, does its heart count.

## How it is drawn

`src/render/boss/stag.ts` has its joints, its key poses and one track of poses for each attack, with the times of `ANTLERS`. `drift` says when they part. `BossView` plays them, and asks its `Look` for all that is its own: how it sleeps and wakes, how it gallops, how it hangs in a wall, how far its head follows a hero, and that it stays where it fell.

Its heart keeps the time of the heart under the Works (`kit/heart.ts`), slow while the hill holds it, fast once it is loose and faster still while it is bare. How big and bright it is and when it is heard are read from the same blows. As it dies its last blows are written out in the look (`heart`), further and further apart.

When its heart is bare its light falls on the floor ahead of it (`shines` in the look, drawn by `figure.ts`), so whoever is behind it, with its body between them and the heart, sees that it is bare. `bare` in a pose says how much. It is in the look's `aura`, never red, beats with the heart, and is only a picture of light on the floor, because a real light would recompile every material.

A spell lands on a part of it as a blade or a bullet does, through `struckAt`. Gyre never drags or holds it.

The roots along its lines come out of `growth.ts`, as a root bear's do, worked out from how long ago its blow landed.
