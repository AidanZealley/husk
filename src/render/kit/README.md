# The kit

Scenery for any drawn area, worked out from the drawing. Problem class: turning a tile map into scenery. Pattern: **a one-way pipeline**,
where each stage only reads the one before it: the simulation's `Plan` → facts → pieces → meshes. Nothing here is ever read by the simulation.

| What | Only owner | Read by |
| --- | --- | --- |
| Where anyone can walk | The drawing in `src/sim/places.ts` | Everything below |
| How tall something may stand anywhere, where the way on and trails run, and how worn each spot of floor is | `survey.ts`, worked out from the drawing | `kit.ts`, `lay.ts`, the stones in `parts.ts`, and the floor's shaders |
| Whether a piece may stand where a part wants it | `put` in `kit.ts` | Every part goes through it |
| What the parts look like (wall, ledge, pier, hearth, statue, gate...) | `parts.ts` | `lay.ts` |
| Which part goes in which cell, and what is chosen by hand for one area (`PLACES`) | `lay.ts` | `crypt.ts` |
| The dungeon entrance: its stone | `pit` in `parts.ts`, the same for every grade | `lay.ts` |
| The dungeon entrance: its light, colour, lanterns, and whether it is spent | `../pit.ts`, from the run | `crypt.ts`, and `lamps.ts` through it |
| What has been seen, and the dark over the rest | `../fog.ts`, shared with the grey world | Materials, crowd |
| Which pieces are near enough to draw | `patches.ts` | `crypt.ts` |
| Meshes, materials and colours | `crypt.ts` | The stage |
| The moving lights | `lamps.ts` | The renderer |

Must always hold, and `test/kit.test.ts` checks the first two on the finished pieces:

1. Nothing hides floor. `room(x, z)` is how high something may reach there before the camera loses sight of floor behind it. `put` cuts
   upright stone down to that and refuses anything else, so no part has to think about it.
2. What looks solid is solid, and the reverse. Stone stands on wall cells and may lean at most `SKIRT` out over the floor, which is less than any body's radius. On floor cells there are only flat slabs.
3. The number of lights and materials never changes. Lamps move between fires, and fade to nothing before they do.
4. Red is only for warnings.

The language the player learns: **the next fire is the way on**, and a lit vein along the wall means the same. The test checks that it or its light is always on the screen or just off its edge. Candles and moonlight mean **something to find**. Blue, violet and gold light from the floor is a **dungeon**, with one, two or three lanterns for how hard.

The floor only agrees with the fires. Where many feet have gone its stones are paler and flatter, some are cracked or sunk, and dust, grit and a few bones lie about. It is wear, not a road: it wanders, changes width, and fades out and picks up again. It must never have an edge or a line, or be brighter than the floor beside a fire. `PALER` in `parts.ts` sets how strong it is.
