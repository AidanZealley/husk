# The Doorkeeper

A prototype of the first boss: three looks and three attacks to choose from. Nothing in the game uses it yet.

- Looks: `src/render/boss/`, one file each. A is the Gatebull, B the Knocker, C the Turnkey. Only A has finished attack poses.
- `pnpm doorkeeper <folder> sheet` draws the three side by side. `knock`, `charge` and `wedge` film an attack, and `strip-knock` and so on lay one out as a sheet of moments.
- The fights are scripted in `tools/doorkeeper.js`. The hero is the real simulation. The boss is not: its body is a moved obstacle, and blows on it are only shown.

## The attacks

Times are in seconds from the start of the warning.

| Attack | The player sees | Lands at | Answer |
| --- | --- | --- | --- |
| Knock | It lifts the door overhead. A red ring, 4.6 m round it | 1.2 | Dash out |
| Charge | It squares up behind the door and rakes the floor. A red lane, 10 m by 3 m, that stops turning at 0.84 | 1.14 | Step sideways, then hit it from behind |
| Wedge | It swings the door up like an axe. A red circle, 2.1 m, that follows until 0.8 | 1.36 | Step out, then hit it while the door is stuck, until about 3.6 |

## What the boss needs from the simulation

- One enemy with several attacks and a way to choose between them, by distance and by what it did last.
- A warning circle ahead of it that follows the hero and then stops, and a lane that does the same.
- A guard at the front that takes blows, and drops while the door is stuck.
- A stuck state, with extra harm taken.
- A body that blocks movement and is not pushed about, and a stuck door that blocks too.
- A health bar, and the way out opening when it dies.
- A hall with about 10 m of open floor. The clips clear the Crypt's fire basin away to get it.

And from the picture: its own outline in `pipeline.ts`. The prototype marks its pixels with 3 in alpha and patches the shaders from outside (`outline` in `figure.ts`).
