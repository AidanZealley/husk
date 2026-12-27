# Layouts from the seed

Every dive gets a zone of its own, and its dungeon gets rooms of its own. Both are made from the dive's seed and nothing else.

## Which pattern

Problem class: laying out a level under rules (a *mission* in a fixed order, and a *space* that must fit it).

| Pattern | What it gives | Why it is or is not used |
| --- | --- | --- |
| **Dead Cells:** a hand-made graph of what follows what, then a hand-made room for each point in it | Pacing is designed, places are drawn by hand | **This one.** The order of fights here is designed, and that is exactly what the graph holds |
| Spelunky: walk one way through a grid of 4 by 4 screens first, then fill in | A way out that always works | Its idea is used: the way on is laid first and everything else hangs from it. Its grid is not, because every place would be the same size |
| Diablo: ready-made chunks on a tile grid | Endless supply | Joins fall on a grid, and nothing holds the order of fights |
| Wave function collapse, caves from noise | Texture | Neither knows what comes before what |

Two things are added to Dead Cells' recipe. A link in the graph says which way it goes, so a chart has a shape of its own and not only an order. And passages are cut last, through whatever rock is left, so a loop closes even though the rooms were not made to meet.

## The steps

A pure pipeline. Each step reads only the ones before it, and all chance comes from one stream begun from the seed.

1. **Chart.** One of a few, made by hand: which places there are, how large, who camps in each, which way each lies from the one before, and which passages close a loop.
2. **Pieces.** Each place takes a hand-drawn piece of its size with room for its camps, turned and mirrored at will, and is set down beside the one it hangs from.
3. **Passages** are cut through the rock between them, never touching a third place.
4. **Marks.** Start, camps, finds, health, the way down and the way out. Within a place, camps are handed out in the order they are come to.
5. **Drawing.** The same text that `draw()` reads for places drawn by hand, with the same table of marks. Everything after that is the same code for both.
6. **Check.** `flaws()` reads the finished area and finds what is wrong. If anything is, the next try goes on with the same stream. If all 300 fail, the hand-drawn zone is used. In 1,200 seeds none needed more than 61. Half need three or fewer, and one in a hundred more than 28.
7. **People.** One line-up for each part is dealt from the seed, with dice of its own, so who is there never changes where anything is.

About a third of the tries stop in steps 2 to 4 because something does not fit. The rule that most often throws away a drawing with nothing else wrong is the one about fires (8 below). It wants to see a fire's light 1.4 m past a corner, a little less than the dressing gives. Allowed 2.2 m, one zone in 600 had a dark spot.

## Who draws, and when

Drawing a zone takes a slow machine up to two seconds, and dressing it (`lay`, in the kit) over half a second more. So neither happens on the page. Problem class: a slow pure function whose answer is needed later. Pattern: **a cache filled ahead of time by a worker**.

| What | Its one writer | Readers |
| --- | --- | --- |
| The areas drawn from a seed, the latest few | The store in `places.ts` (`SEEDED`). It draws what it is asked for and does not have, or takes in what a worker drew (`learnAreas`) | `placesOf` |
| The scenery of each area | The store in `render/kit/dressed.ts`, in the same way (`learnDressing`) | `zone.ts` |
| Which jobs are under way | `src/app/ahead.ts` | Nobody else |
| Which seed is next | `coming` in `main.ts` | `foresee`, `descend` |
| That the player is on the way somewhere that is not ready | `mode`, as `loading`, which only `travel` in `main.ts` begins | The page |

- `foresee` asks for the next dive as soon as its seed is known, which is when the one before begins. A dungeon is a job of its own, so another grade never draws the zone again.
- `ready(dive)` resolves once everything is in both stores. `travel` waits for it, and for the shaders of a world not drawn yet, in the dark. Opening a save waits for it too, because reading a save means knowing the place its dive is in.
- The first answer stays. An area that somebody may be playing in is never replaced, so a worker that is late changes nothing.
- Both stores make what they lack on the spot. So the simulation and the tests know nothing of workers, and a browser without them only stalls as it used to.

`pnpm stall` measures how long the page stands still, on the title and on diving, with the optimiser off.

## Who owns what

Nothing here is state. A layout is worked out when asked and never stored.

| What | Only owner | Readers |
| --- | --- | --- |
| Who can be in each camp | `LINEUPS` in `lineups.ts` | `places.ts`, and `pnpm pace lineups` |
| Which line-ups a dive has | `dealOf(seed)` in `places.ts`, worked out when asked | `zoneFrom` |
| What each find can be, and what opens the way out | The table of marks in `places.ts`, shared by the hand-drawn zone and all others | `draw()` |
| Order and shape: which place follows which | The charts in `layout.ts` | The steps above |
| The rooms themselves | The pieces in `pieces.ts` | The same |
| What a good zone is | `flaws()` in `layout.ts` | The generator, and the tests |
| Who fights in a dungeon and in what order | `dungeon.ts` | `places.ts` |
| Which areas a dive goes through | `placesOf(dive)` in `places.ts`, worked out from its id, seed and grade. It remembers the latest few so that an area stays one object | `dive.ts` and nobody else |

A dive is either drawn by hand (`zone`, `rooms`) or made from its seed (`delve`). A hand-drawn one has the hand-drawn dungeon too, so dives saved before this carry on, and tests have places that never change.

**A saved dive holds places on the floor, so it must come back to the same floor.** The ids of generated areas carry an edition. When a change to the generator changes what it makes, the edition goes up. A dive saved under the old one is then over, just as if the player had gone home: everything found is kept, the trader has new offers, and the title says why. That is `read` in `save.ts`. A test compares a few seeds with a stored sum and fails if the edition was forgotten.

## What must always hold

1. The same seed gives the same zone and the same dungeon.
2. Every bit of floor can be reached from the start, and so can every camp, find, way down and way out.
3. Fights come in their order: way in, first crowd, two ways, with the harder and safer sides after the crowd. The hall at the end holds the largest fight.
4. The hero starts, and arrives at the way down, out of sight and hearing of every camp.
5. No two camps wake each other. Every camp has open floor around it to dodge in.
6. There is one dungeon entrance, off the way on, and on the screen from a few steps around the way or a camp on it. There is one hall at the end, with at least 10 m of open floor in its middle for the boss, his crowd in it, and the way out opening when he falls. His hall is a dead end: one passage leads there and the ways meet before it, so nobody comes across him on the way to something else. The charts say so (one link to `K`), passages keep off the one to the hall, and `ends` turns down the odd drawing where tidying opened the rock beside it.
7. A zone is about as large, and as far from end to end, as the hand-drawn one.
8. Scenery can follow: a wall for the gate to stand in, walls at least two cells thick, a low wall round the back of a way down, and somewhere for a fire to stand further on along every way.
9. Nothing is narrower than two cells, so a brute never sticks. That goes for drawings made by hand too.

`test/layout-rules.ts` asks all of this again, where it can in another way than the generator does. `pnpm test` asks it of 200 seeds and `pnpm layouts` of thousands.

## Who fights where

The order of fights is designed, and so is everyone in them. What a seed chooses is one of three or four **line-ups** for each part, made by hand in `lineups.ts`. Each asks for something: reach the casters past their shields, cut wide, stand in front of something hard and step aside.

- **Line-ups of a part are equals.** They have as many camps with as many waves and the same elites, so they pay the same, and a test holds that. `pnpm pace lineups` has bots play the same zones with each of them, and says what each costs the hero.
- **The first of each part mixes everything.** The places drawn by hand have those, so tests play the same enemies every time.
- **The last camp of a part is the hardest and is come to last.** The easiest camp of the way in is always the first of a dive.
- **A choir has somebody to keep.** There are never more choirs in a wave than big ones (a brute, ram, bulwark or elite), and bombs come among at least a dozen husks or mites. Neither is in the first two camps. A test holds all three.
- **How hard it should be:** in starting gear about two thirds of careful bots reach the boss, nearly no mashers do, and nobody falls in the first two camps. `pnpm survive` says. What each enemy does to that is not what it costs. Bombs catch whoever mashes and help whoever shoots them. Rams catch both, whoever mashes far more often. More brutes mostly feed a masher, because each leaves health behind.
- **Rams get the camps with most to run into** (`among: 'pillars'`), counted in the drawing by `coverOf`. That is why several pieces have small blocks of stone in them. About four in five have one within 8 m.

## For whoever gives the Works creatures of its own

The Works' line-ups (`OPEN` in `lineups.ts` and in `dungeon.ts`) are written with the Crypt's enemies, standing in for creatures of its own in the same **roles**. Swap one kind for another and the line-up still works if the new one does this. The numbers are for one wave of a zone. Dungeons go higher for everyone but the crowd, up to 8 chargers and 3 keepers.

| Role | Now | What the line-ups count on |
| --- | --- | --- |
| Crowd | `husk` | In every wave, 6 to 18 of them. Weak and slow enough to be cut down in number, and what bombs go off among |
| Swarm | `mite` | 5 to 30, never more, because no more are drawn. Quick and nearly harmless alone, so a wide swing is the answer |
| Caster | `acolyte` | 1 to 4. Harmless once reached, so somebody has to be got past. The harder ones each stand behind another role |
| Charger | `ram` | The Works' own mark: 1 to 5, in two camps out of three. Goes in a straight line, and stone and mire both stop it helpless. That is what the standing stones and pools are for |
| Heavy | `brute` | 1 to 3. Slow, great blows, and always leaves health, so more of them mostly feed a masher |
| Shield | `bulwark` | 2 to 4. Has to be got round, and buys time for the casters behind it |
| Bomb | `bloat` | 2 to 4 among at least 12 of the crowd or swarm. Lit by any blow, never put out |
| Keeper | `choir` | 1. Only means anything beside a great one (crowned, or `cost` of 2.5 and up, `isGreat`), so never more keepers than those |

What each line-up asks for, which its creatures have to keep true:

- **husks** and **vermin** (way in, safer): crowd, or swarm, with one new role at a time. The first two camps have no keeper and no bomb.
- **the outriders** (way in, safer), **the herd** (first crowd) and **the stampede** (two ways, harder): chargers. Stand in front of something hard and step aside.
- **the swarm**: never stand still, cut wide. **the shield wall**: whoever is behind the shields goes first. **the choir**: keeper beside heavies and chargers.
- **a bit of all**: as many roles as that part can take. Keep it first, because the first of each part is the mixed one.
- **the last fight**: the Iron Stag alone ([stag.md](stag.md)). It calls hounds or briarlings when it wants them.

**Some code asks for a kind by name, so a new one is passed over without an error:** `cast` in `horde.ts` (only `acolyte` throws), who always drops health in `harm.ts` (`brute`), whom the bot goes for first in `bot.ts`, `ELITE_KINDS` in `tools/pace.mjs`, and the lists of big ones and crowd in `test/layouts.test.ts`. Better to ask for the role there than to add names.

**How hard it is now** (`pnpm survive 48 works`, the share who beat the whole zone, when it still ended with two crowned enemies. Now it counts who comes as far as the stag: 54% of careful bots in Leather at 4 and 96% in Hound at 1, from 24 dives): careful bots 19% in Leather at 3, 69% in Leather at 4, 85% in Hound at 1 and 94% at 2, and mashers 0, 4, 25 and 94%. The aim is about half in Leather at 4 and three quarters in Hound at 1, so there is room for the new creatures to be a little harder. Measure again before touching the numbers in `regions.ts`.

### The pack hunter

**Turning your back is the mistake.** Three to seven circle at about 4.6 m, spread out so that one is always behind, and leap along a red lane. A creature of its own role, not a charger: weaker (4.5 health), quicker to go again, and dangerous only in number. It suits the Hound set found here.

It is built and plays, on the branch **`proto/works-stalker`**: the model, numbers, movement, two tests, and line-ups and dungeon fights with it in them. Take what is of use, and do not merge it whole. What was learned:

- Its patience for a leap runs only within range, and at a fifth of the speed while the hero faces it (`stalks` and `faces` in `foes.ts`). A hero's `facing` changes by moving, striking or shooting, never by aiming alone, so facing one takes a deed.
- `prowl` in `horde.ts` works out its way round from where the others are, every step, and keeps nothing. Pulling hard to the hero's back bunches them up there, and a weak pull with a strong spread does not.
- The leap is an ordinary lane charge, so stone and mire stop it for nothing extra.
- Against bots, 95% of leaps come from behind a hero who stands still and 57% against a careful one, who kills four in about 4 seconds (`node tools/pack.mjs` there). With it in the line-ups the Works came out easier than with rams, by 12 dives for each gear, so it needs more of them or company.
- **Not done:** its sounds, which are placeholders, so three sound tests fail there, and so does the one that asks for `EDITION` to be raised (528 of 532 pass). It has not been balanced, drawn in a crowd in a browser, or tried online.

### Ground that turns dangerous

**It moves the fight, where mire only shapes it.** Nothing is built. The idea is a sower: an old plough or drill, grown over, that stands off like a caster. It warns with a red lane about 10 m long, then a row of thorns comes up along it and stays for about 5 seconds, red for as long as it hurts, once every half second. A dash goes over, as with mire, and a row stops nobody.

- **Its rows wither when it dies**, so reaching it is the way to win ground back. That should be worked out from the sower being alive, not kept as a flag.
- `run.rows` would have one owner, a file of its own on the pattern of `shocks.ts`, which hurts through `hurtHero`. It is new in `Run`, so `wire.ts` has to carry it, and it must be drawn from a fixed pool.
- Bots have to step out of a row and keep off it, or `survive` measures only how blind they are.
- To start from: health 5, stands 7 m off, warns for 1 second, no more than 2 in a wave. Rows must never close the only dry way through a camp, or there is nowhere left to fight.

## The dungeon

Each room takes the shape of a large piece, never the same twice (the last may be larger still, a field), because every fight down here is a full one and needs somewhere to run. It has at least 232 cells of floor, about 520 m², and one of the two fights `dungeon.ts` has for it. The kinds of room come in any order. The grades and the order of the rooms stay as designed, so it still gets harder towards the prize.
