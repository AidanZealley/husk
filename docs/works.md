# The Overgrown Works: open country

The Crypt is a line of halls with doorways. Here a dive crosses wide ground with things standing in it, and what is underfoot matters. Everything else is the Crypt's machinery: the same steps draw a zone from its seed, the same parts follow each other, the same finds and dungeons.

## Pattern

**One generator, and a table for each region.** `LANDS` in `layout.ts` says which plans (`CHARTS`) a region has and how large they come out. `linesOf(region)` in `lineups.ts` says who is in the camps, `fightsIn(region, grade)` in `dungeon.ts` who is below, and `regions.ts` what it is called, looks like and gives. A chart with `open: true` is drawn from the wide pieces of `wilds.ts` and gets two steps more, below. Nothing else asks which region it is in. A second generator was the other choice, but every rule about what a good zone is would then be kept twice.

## What is different

| | How it is made | What it asks for |
| --- | --- | --- |
| Ground | Pieces two or three times as wide as the Crypt's, joined by broad openings instead of doorways | There is no doorway to hold. Enemies come from every side |
| Standing stones | `strew` puts small blocks about the open ground, one for every 80 cells of floor | Cover from casters, and something for a ram to run into. They are the only walls near most fights |
| **Mire** | `flood` lays one pool beside most camps, never over the way through | Below |
| The end | A hall with two crowned enemies at once, in the last of three waves | Dealing with two great enemies who have nothing to do with each other |

**Mire** slows whoever walks in it to half, hero and enemy alike (`mire` in the tuning panel). A dash goes over it at full speed, and shots and blows do not care. A charge that enters it sticks as if in a wall, and none begins there. So it is a trap, a shield and a weapon, depending on who is in it.

## State

There is none of its own. Mire is part of the plan (`plan.mire`, one yes or no for each cell), drawn once with the walls. `inMire(area, p)` in `space.ts` is the only thing that reads it for the simulation, and it is asked every step, so nobody can be left slow by having been in it.

| What | Only owner | Readers |
| --- | --- | --- |
| Where mire is | The generator, or `~` in a drawing | `inMire`, the renderer |
| How slow it is | `tune.mire` | `step.ts` for heroes, `horde.ts` for enemies |
| Who is stuck in it after a charge | The enemy's own `action`, as with a wall | `horde.ts` |

What must hold, and is held by `flaws` and `test/layout-rules.ts`:

1. There is always a dry way from the start to every camp, find, way down and way out.
2. The hall at the end has 10 m of bare floor in its middle, with neither stone nor mire.
3. The region's beast lies in from the left or the far side of that hall. `dens` in `layout.ts` makes its ground solid, and whatever it would hide from the camera, and ends the hall there in one line. The drawing marks the edge its head comes out of with `>` or `v`, which `draw` reads as `Area.beast`. The way out never goes into that ground.
4. Everything the Crypt's zones must keep, apart from the size.

## A place for a boss

The hall at the end is already built for one. Give the region's marks a `J` group with `after: 't'` in `IN_THE_OPEN` (`places.ts`), as `IN_ZONES` has, let the way home need `J`, and move the prize to it. The drawings have the `J` already, in the middle of the bare floor. Name them in `regions.ts`. The region counts as beaten when the way home opens, whoever keeps it shut (`isBeaten` in `dive.ts`, `lastOf` in `area.ts`).

## How hard it is

How much harder its enemies are than the Crypt's is one line in `regions.ts`, and what gear is worth is in `docs/upgrades.md`. The two are set so that whoever arrives in Leather tempered to 4 is about where a new character was in the Crypt, and the line-ups are then a little harder. `pnpm survive 48 works` says how that comes out, as the share who beat the whole zone, the last fight too.

Who is in the camps is the Crypt's enemies for now. What creatures of its own have to do in their place is in `docs/layouts.md`, "For whoever gives the Works creatures of its own".

## How it looks

Machines that a forest has swallowed, lit by sun through leaves and by straw-coloured fires, so that it is never taken for the Crypt's amber and violet. The stag lies at the end: a head of blue iron on the ground, antlers like dead trees over the hill behind it, and eyes that open when the last fight begins. It needs solid ground, so it is part of the layout and not only of the scenery. Each other part has one great thing in it: a water wheel, a tree grown through a tank, a glasshouse, a hunters' rack, boilers, a sluice. Its dungeons are the rest of the stag: ribs, veins, spine, lungs and gut, and a heart in the last room that beats faster while its guards fight. The code is `src/render/kit/works*.ts`, and its README says what a region may ask for.

It was chosen from three sketches. The **Cold Foundry**, blue iron and frost with pale fires, was chosen too, for the third region. Its sketch is kept in `tools/region2/foundry.js` until then.
