# Floors

Status, 27 December 2026: **built for the Crypt**, with three floors that differ in who is on them and in how they look. The Works has one floor, as before. The numbers are first guesses that bots have played, and wait for Aidan's verdict.

## Settled by Aidan

- A delve goes down through several floors, each noticeably harder than the last. Three to begin with.
- Dungeons stay, one on every floor, optional and harder than the floor around them. The deeper, the better what they hold.
- Every delve starts on the first floor. **A fall ends it, on any floor**, and the hero wakes at home with everything they found. No powers for one delve only, for now.
- **There is no way home between floors.** The teacher waits by the way down instead, to teach, raise and swap skills. Which skills are in use can only change there or at home. There are no dummies down there.
- What is made from the best materials needs what lies deep, so nobody farms the first floor for it.

## How it works

A floor is **one zone and one dungeon, drawn from the seed of the dive and the number of the floor**. Nothing else about it is kept. The table is `floors` in `src/sim/regions.ts`: what multiplies the damage and health of everyone there, how many more of the big ones there are, how many elites come with the last camp of each part, and the grade of the dungeon.

| State | Only writer | Readers |
| --- | --- | --- |
| `dive.floor`, from 0 | `begin` and `onward` | `placesOf`, `findsOf`, `enter`, the words on screen |
| `dive.grade` | `wayTo` in `places.ts`, from the table. The options only count where the table says nothing | The dungeon and its prize |
| Whether the teacher is there: `area.rest` once an exit is open (`teacherIn`) | Nobody, it is worked out | `peopleIn`, the stage, `keepOut` |
| Whether skills are fixed: a dive is on in the profile, and the teacher's screen is not open | Nobody, it is worked out | The inventory |
| How far a fall or a waking has got | The hero's own `action.t`, and `woken` in the stage | `passing.ts`, which draws both |

- **Enemies have tempers of their own** (`src/render/tiers.ts`, the only place that says who has which): plain on the first floor, polished steel on the second, dark with burning seams on the third, and gold for every elite on any floor. It only shows, and the rules never ask. Bosses have none. A tier is worked out from `area.floor` and `elite` when a body is first drawn, and its remains keep it. Gold is marked as bosses are, so it gets the full palette and a lit edge.
- **Elites come in threes further down** (`trios` in the table, and `src/sim/trios.ts`, which has every rule about them). Three small ones of one kind **share their health**: whatever one is dealt is split between those within reach of it, so drawing one away stops that, and striking all three at once loses nothing. They come once on the second floor and twice on the third. Before the hall of the last floor stand three brutes or bulwarks with **burning links**, drawn as lightning, which hurt whoever touches one and let a dash through. They go round to all sides of a hero (`prowl`, as hounds do), so that the links are a wall and not a knot. They are meant to be the hardest camp of a delve: in Leather at 4, bots win it nine times in ten, and in Leather at 3 far less. `spawn` ties three together once, and who is linked is worked out from who lives and where they stand.
- **Each floor has a look of its own**: burial halls, flooded vaults and a burning ossuary. It is one list, `floors`, in two places: the theme (`kinds.ts`, which chambers there are and the colour of their stone) and the surface (`crypt.ts`, sky and sun), and the floor shader has the number as `uFloor`. `water` in the table of the rules lays a few pools of mire on the first and many on the second, as in the Works, and that is all of it the rules know. Cracks that glow on the third never harm, so they are thin and amber, far from the red of a warning.
- **Nothing leads back up.** A floor that was left is gone, so a dive never holds more than one.
- **One gate** opens in the last hall of a floor, down, and on the last floor home, which beats the region. Giving up is in the pause menu.
- `further` in `lineups.ts` makes the line-ups of a floor from those of the first, so that there is one table of them.
- A zone of the Crypt has no side ways any more (`shorter` in `layout.ts`), or three floors would take too long. That leaves thirteen camps, about 400 enemies.
- The next floor is drawn while this one is played.

## What lies deep

| | Floor 1 | Floor 2 | Floor 3 |
| --- | --- | --- | --- |
| From the camps | 58 ore, no crowns | 58 ore, 4 core fragments, 6 to 8 trophies | 62 ore, 5 core fragments, 16 to 19 trophies |
| Prize of the dungeon | A piece, or 40 ore | A piece at temper 2 or 3, or 3 core fragments | A piece at temper 4, or 6 core fragments |
| Beside that prize | | | **3 splinters** |

**Splinters** come from nowhere else: no trader sells them, and nothing is swapped for them. They are for the last step alone, 2 for temper 5 and 1 for level 3 of a skill, so everything up to there can be had without the hardest dungeon. `splinters` in `DUNGEONS` says how many, and `ECONOMY` what they pay for. The Works has one floor, and the options say how hard its dungeon is, so it only has them where that is set to high.

## Measured

`pnpm survive 16 floor=2 leather3 signature=upheaval weapon=heavy`: how many bots live as far as the end of a floor without falling once, in Leather, mashing and dodging carefully.

| | Leather 1 | Leather 3 | Leather 4 |
| --- | --- | --- | --- |
| Floor 1 | 8%, 46% | 92%, 100% | |
| Floor 2 | 0%, 6% | 31%, 69% | |
| Floor 3, before the boss | | 6%, 19% | 13%, 69% |

The Works after that: 0%, 13% in Leather 4, and 25%, 88% in Hound 1.

The dungeon under the third floor, in Leather 4 with a level 1 attack, `pnpm pace 24 dungeon leather4 floor=3`: careless 25% come out of it, middling 42%, careful 83%, in about four minutes of a person's time.

## Next

1. Floors, looks and splinters for the Works.
