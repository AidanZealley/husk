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
6. **Check.** `flaws()` reads the finished area and lists what is wrong. If anything is, the next try goes on with the same stream. If every try fails, the hand-drawn zone is used.

## Who owns what

Nothing here is state. A layout is worked out when asked and never stored.

| What | Only owner | Readers |
| --- | --- | --- |
| Who is in each camp, what each find can be, and what opens the way out | The table of marks in `places.ts`, shared by the hand-drawn zone and all others | `draw()` |
| Order and shape: which place follows which | The charts in `layout.ts` | The steps above |
| The rooms themselves | The pieces in `pieces.ts` | The same |
| What a good zone is | `flaws()` in `layout.ts` | The generator, and the tests |
| Who fights in a dungeon and in what order | `dungeon.ts` | `places.ts` |
| Which areas a dive goes through | `placesOf(dive)` in `places.ts`, worked out from its id, seed and grade. It remembers the latest few so that an area stays one object | `dive.ts` and nobody else |

A dive is either drawn by hand (`zone`, `rooms`) or made from its seed (`delve`). A hand-drawn one has the hand-drawn dungeon too, so dives saved before this carry on, and tests have places that never change.

**A saved dive holds places on the floor, so it must come back to the same floor.** The ids of generated areas carry an edition. When a change to the generator changes what it makes, the edition goes up, and a dive saved under the old one is dropped the way any dive through a place that is gone is. A test compares a few seeds with a stored sum and fails if the edition was forgotten.

## What must always hold

1. The same seed gives the same zone and the same dungeon.
2. Every bit of floor can be reached from the start, and so can every camp, find, way down and way out.
3. Fights come in their order: way in, first crowd, two ways, with the harder and safer sides after the crowd. The hall at the end holds the largest fight.
4. The hero starts, and arrives at the way down, out of sight and hearing of every camp.
5. No two camps wake each other. Every camp has open floor around it to dodge in.
6. There is one dungeon entrance, off the way on but near it. There is one hall, with at least 10 m of open floor in its middle.
7. A zone is about as large, and as far from end to end, as the hand-drawn one.
8. Scenery can follow: a wall for the gate to stand in, walls at least two cells thick, and the three posts round a way down.
