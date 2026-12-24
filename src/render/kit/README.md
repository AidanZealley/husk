# The kit

Scenery for any drawn area, worked out from the drawing. Problem class: turning a tile map into scenery. Pattern: **a one-way pipeline**,
where each stage only reads the one before it: the simulation's `Plan` → facts → pieces → meshes. Nothing here is ever read by the simulation.

| What | Only owner | Read by |
| --- | --- | --- |
| Where anyone can walk | The drawing in `src/sim/places.ts` | Everything below |
| How tall something may stand anywhere, and where the road and trails run | `survey.ts`, worked out from the drawing | `kit.ts`, `lay.ts` |
| Whether a piece may stand where a part wants it | `put` in `kit.ts` | Every part goes through it |
| What the parts look like (wall, ledge, pier, hearth, statue, gate...) | `parts.ts` | `lay.ts` |
| Which part goes in which cell, and what is chosen by hand for one area (`PLACES`) | `lay.ts` | `crypt.ts` |
| What has been seen, and the dark over the rest | `../sight.ts`, shared with the grey world | Materials, crowd |
| Which pieces are near enough to draw | `patches.ts` | `crypt.ts` |
| Meshes, materials and colours | `crypt.ts` | The stage |
| The moving lights | `lamps.ts` | The renderer |

Must always hold, and `test/kit.test.ts` checks the first two on the finished pieces:

1. Nothing hides floor. `room(x, z)` is how high something may reach there before the camera loses sight of floor behind it. `put` cuts
   upright stone down to that and refuses anything else, so no part has to think about it.
2. What looks solid is solid, and the reverse. Stone stands on wall cells and may lean at most `SKIRT` out over the floor, which is less than any body's radius. On floor cells there are only flat slabs.
3. The number of lights and materials never changes. Lamps move between fires, and fade to nothing before they do.
4. Red is only for warnings.

The language the player learns: amber fire, a pale road and a lit vein along the wall mean **the way on**. Candles and moonlight mean **something to find**. Blue, violet and gold doors are **dungeons**, with one, two or three lanterns for how hard.
