# The kit

Scenery for any drawn area, worked out from the drawing. Problem class: turning a tile map into scenery. Pattern: **a one-way pipeline**,
where each stage only reads the one before it: the simulation's `Plan` → facts → what each part is → fires → pieces → meshes. Nothing here is ever read by the simulation.

| What | Only owner | Read by |
| --- | --- | --- |
| Where anyone can walk | The drawing in `src/sim/places.ts` | Everything below |
| How tall something may stand anywhere, the way out from every camp, chamber and find, the chambers, and how worn each spot of floor is | `survey.ts`, worked out from the drawing | `kit.ts`, `kinds.ts`, `fires.ts`, `lay.ts`, the stones in `parts.ts`, and the floor's shaders |
| Which kind each chamber is | `kindsOf` in `theme.ts` | `lay.ts` |
| Which theme a world has | `themes.ts` | `lay.ts` |
| What a kind puts in its chamber, and which kinds there are | The region's theme. The Crypt's is `CRYPT` in `kinds.ts` | `lay.ts` |
| Which walls and blocks carry a fire | `fires.ts` | `lay.ts` |
| Whether a piece may stand where a part wants it | `put` in `kit.ts` | Every part goes through it |
| Where a face or a block is, and how to put something on it | `faces.ts` | The parts of every region |
| What the parts look like (wall, ledge, pier, hearth, statue, gate...) | The region's theme. The Crypt's are in `parts.ts` | `lay.ts` |
| Which part goes in which cell, and how deep water stands there | `lay.ts` | `zone.ts` |
| The dungeon entrance: its stone | `pit` in `parts.ts`, the same for every grade | `lay.ts` |
| The dungeon entrance: its light, colour, lanterns, and whether it is spent | `../pit.ts`, from the run | `zone.ts`, and `lamps.ts` through it |
| What has been seen, and the dark over the rest | `../fog.ts`, shared with the grey world | Materials, crowd |
| All of the above for each area, once made, by the page or by a worker ahead of time | `dressed.ts` | `zone.ts` |
| Which pieces are near enough to draw | `patches.ts` | `zone.ts` |
| Meshes and materials | `zone.ts`, the same for every region | The stage |
| Colours, light, and what the floor, slabs and water are made of | The region's `Surface`. The Crypt's is `crypt.ts` | `zone.ts` |
| The moving lights | `lamps.ts` | The renderer |

**Nothing is placed by coordinates.** A new or changed drawing comes out dressed with no other work. The test checks every rule here on the zone, the zone mirrored
and turned, every room, and eight plans made up by dice (`tools/replan.ts`). See one with `pnpm tour <folder> above invented2`.

A drawing may ask for two things, both in `Area`. `kind` is what its largest chamber should be, if not what suits it. `deep` makes it a place under the ground: higher walls, fewer fires, less moonlight.
Otherwise the chamber with the way out is a guarded threshold, the one at the start a plain hall, and the rest are dealt from two lists, one for those along the way on and one for those beside it, so that no two neighbours are alike.

### Regions

A region is two pieces of data, and never a second pipeline. Its **theme** says what stands in it: the parts `lay` asks for by name, its kinds of chamber, and which of them lie on the way or beside it.
Its **surface** says what it looks like: palette, sky, sun, floor, water, flame, enemies. Where things go, how high they may be, where the fires stand, what is drawn and how many lights there are is the same in all of them, so every
rule below and every check holds for a new region without being written again, and it costs about as much to draw. The page makes the world of a region with all its shaders before it is shown (`raiseWorld` in `main.ts`).

What a region may ask for beyond what the Crypt does, all optional, and nothing is made for one that does not ask:

| Asked for | Where | What it does |
| --- | --- | --- |
| `growth` | Surface | Three more layers (`round` for trunks and pipes, `leaf`, `blade` for grass, their shapes in `growth.ts`) and leaning shafts of light with motes in them (`kit.shaft`) |
| `shade` | Surface | A shadow over everything above ground, as of leaves moving far overhead. It is off below |
| `stone`, `floor.head` | Surface | What walls are made of, and functions the floor's own code needs |
| `beyond` | Theme | What stands further out than the walls, for so many cells, so that a forest has depth |
| `place` | Theme | How many cells a chamber may have before it is shared out between several kinds. Open country is one ground from end to end |
| `broad` | A landmark | It wants four cells with rock behind each, and is moved along the wall to find them |
| `gate` | A kind | Its own doorway above ground, in place of the kit's. `hang` puts the leaves in it, which open by themselves (`src/render/doors.ts`) |
| `below` | Theme | What is different in its dungeons: other parts, kinds or surroundings. `themeOf` puts them in place, so nothing else asks how deep an area is |
| `floors` | Theme and surface | What is different on each floor of a delve, from the first: kinds and colours in the theme, sky and sun in the surface. Shaders have the number as `uFloor` |
| `rays.below` | Look | How strongly light slants across the view in a dungeon |
| `beast` | Theme | What lies in front of a wall of the last hall. The layout marks where (`Area.beast`), makes it solid, and keeps a fire at either side. Beams with `when` light once that group is up |

**The Overgrown Works** (`works*.ts`): quiet moss, stone and iron plates where people fight, and all that is lush at the edges and overhead. Only mire looks wet there and on the flooded floor of the Crypt, so that it always means ground that slows you. Its floor stays darker and greyer than its leaves, because enemies are pale and the hero is brown.

Its dungeons are the inside of the stag (`works-below.ts`): iron ribs round every room, and veins along the walls. Its rooms are its spine, its lungs and its gut, and the last has its heart, which hangs free and faces the camera on either wall. It beats slowly, and fast while its guards fight (`when: { beats }`).

To add one: its world in `Area` (`src/sim/area.ts`), its theme in `themes.ts`, and `zoneWorld(surface)` in `WORLDS`. Give one of its zones to `test/kit.test.ts`. On its floor, the red of a warning and the white edge of the player's own full charge must both read.

To add a kind: its name in `Kind` (`src/sim/area.ts`), an entry in the theme's `kinds` with its walls, blocks, landmark and floor, and a place in `along` or `aside`.

### What the rules need from a plan

Any plan that `test/areas.test.ts` accepts comes out dressed. These make it come out well:

- **Chambers.** Six by six cells of open floor make one, and blocks of up to nine cells inside do not divide it. Narrower floor belongs to the chamber nearest to it. An area with none is one chamber.
- **Fires.** They stand on blocks of four cells or more, in walls that face the camera (floor to their right or below in the drawing), and as a last resort on low walls. So every way needs one of those within about 11 m. A room more than about 14 cells across with bare floor in the middle wants a block or two.
- **Landmarks.** Each chamber takes one if it has four cells of straight wall facing the camera, with rock behind. The way out wants three such cells, straight behind it and at most five away. A find that lies in the open wants the same, at most four away.
- **Passages** are three cells wide or more. Two will do. One is too narrow for a brute, also between a block and a wall, or two corners.
- **The way down** wants three by three cells, with low blocks at its corners to carry the lanterns.
- **Size.** Up to `MOST_FIRES` fires and what `MOST` in `patches.ts` allows near the view. The zone has 41 of 96.

Give a new plan to the checks in `test/kit.test.ts` by adding it to `AREAS`. The checks themselves are in `test/kit-rules.ts`. A plan can break one of them, with a way that has nowhere for a fire to stand, and `light` in `fires.ts` leaves such a gap dark and says nothing.
The zones drawn from a seed cannot: `unlit` in `src/sim/layout.ts` turns such plans down, and `pnpm layouts` runs every check on hundreds of them.

Must always hold, and `test/kit.test.ts` checks the first two on the finished pieces:

1. Nothing hides floor. `room(x, z)` is how high something may reach there before the camera loses sight of floor behind it. `put` cuts
   upright stone down to that and refuses anything else, so no part has to think about it.
2. What looks solid is solid, and the reverse. Stone stands on wall cells and may lean at most `SKIRT` out over the floor, which is less than any body's radius. On floor cells there are only flat slabs.
3. The number of lights and materials never changes. Lamps move between fires, and fade to nothing before they do.
4. Red is only for warnings.

The language the player learns: **the next fire is the way on**, and a lit vein along the wall means the same. Every camp, chamber and find has a way out that joins the way on. From every cell of all of them, the test checks that the next fire or its light is on the screen or just off its edge. Candles and moonlight mean **something to find**. Blue, violet and gold light from the floor is a **dungeon**, with one, two or three lanterns for how hard.

The floor only agrees with the fires. Where many feet have gone its stones are paler and flatter, some are cracked or sunk, and dust, grit and a few bones lie about. It is wear, not a road: it wanders, changes width, and fades out and picks up again. It must never have an edge or a line, or be brighter than the floor beside a fire. `PALER` in `parts.ts` sets how strong it is.
