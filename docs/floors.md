# Floors

Status, 27 December 2026: **built for the Crypt**, with three floors that look alike. The Works has one floor, as before. The numbers are first guesses that bots have played, and wait for Aidan's verdict.

## Settled by Aidan

- A delve goes down through several floors, each noticeably harder than the last. Three to begin with.
- Dungeons stay, one on every floor, optional and harder than the floor around them. The deeper, the better what they hold.
- Every delve starts on the first floor. Falling deep down costs nothing extra until it proves too easy or farmy. No powers for one delve only, for now.
- What is made from the best materials needs what lies deep, so nobody farms the first floor for it.

## How it works

A floor is **one zone and one dungeon, drawn from the seed of the dive and the number of the floor**. Nothing else about it is kept. The table is `floors` in `src/sim/regions.ts`: what multiplies the damage and health of everyone there, how many more of the big ones there are, how many elites come with the last camp of each part, and the grade of the dungeon.

| State | Only writer | Readers |
| --- | --- | --- |
| `dive.floor`, from 0 | `begin` and `onward` | `placesOf`, `findsOf`, `enter`, the words on screen |
| `dive.grade` | `wayTo` in `places.ts`, from the table. The options only count where the table says nothing | The dungeon and its prize |
| Which gate was taken: `run.left`, an exit with `deeper` or without | `step` | `onward`, `leave` in `main.ts` |

- **Nothing leads back up.** A floor that was left is gone, so a dive never holds more than one.
- **Two gates** open together in the last hall of every floor but the last: deeper, and home. Home beats nothing. A region is beaten by the way home from its last floor.
- `further` in `lineups.ts` makes the line-ups of a floor from those of the first, so that there is one table of them.
- A zone of the Crypt has no side ways any more (`shorter` in `layout.ts`), or three floors would take too long. That leaves thirteen camps, about 400 enemies.
- The next floor is drawn while this one is played.

## Measured

`pnpm survive 16 floor=2 leather3 signature=upheaval weapon=heavy`: how many bots live as far as the end of a floor without falling once, in Leather, mashing and dodging carefully.

| | Leather 1 | Leather 3 | Leather 4 |
| --- | --- | --- | --- |
| Floor 1 | 8%, 46% | 92%, 100% | |
| Floor 2 | 0%, 6% | 31%, 69% | |
| Floor 3, before the boss | | 6%, 19% | 13%, 69% |

The Works after that: 0%, 13% in Leather 4, and 25%, 88% in Hound 1.

## Next

1. The best materials only from the deepest dungeon, and what needs them.
2. What is taken along is chosen at the door, and changed only between floors.
3. A look of its own for each floor: burial halls, flooded vaults, a burning ossuary.
4. The same for the Works.
