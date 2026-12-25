# Fitting gear to the knight

Start with [Wyrm](wyrm.ts). Each set supplies a helm, chest, gloves, legs, boots and cloak, and each slot can come from a different set. `dress` in [index.ts](index.ts) puts the arming suit on once, under all of them, so no mix has a bare hole. The comment on `Limbs` in [kit.ts](kit.ts) says where each piece stops. Run a piece a little past the next joint, so that it overlaps whatever meets it. The helm owns everything above the neck, and the cloak owns its fastenings. Weapons and guns are not part of a set. They live in [../arms/](../arms/), and a set may name a pair that suits it in the catalogue.

1. Add the set to [catalogue.ts](catalogue.ts) or use its planned slot. Register its model in `MODELS` in [index.ts](index.ts).
2. Make it a `KnightSet`, so the compiler asks for all five pieces. Fit them over the arming suit, but never draw it: [body.ts](body.ts) has its measurements.
3. Give each part to `forge(joint)`. [forge.ts](forge.ts) makes flat-sided plates from sections, and adds a separate bevel where a plate has a rim. The mesh builder combines them all when the player equips the set.

## The house style

Aidan chose it: big plates with a few flat sides.

- **One big feature and one accent colour for each set.** Leather has its strap, Hound the wolf's head, Drake the pale belly and Wyrm the golden jaw. Everything else is plain plate.
- **No fine lines.** A stripe under about 13 mm in radius turns into noise in play. Give a rim only to the few plates that carry the accent.
- **Fewer, bigger plates.** One plate for a shin, not four. If two neighbours merge at play size, make them one.
- **The set decides.** Whatever is drawn is in the set's own file. Nothing is dropped behind its back.

### The finer style

Aidan later approved a second way, for Thorn, Kestrel and Rook: plates sculpted closely, with swept cuffs, scallops, straps and separate fingers, and then cut into facets so that they still belong beside the others. Use `forge`, `shape` and `cutMetal` from [platework.ts](platework.ts) for it. The first two rules above still hold at play size. Judge it from behind as well, because that is the side the player sees most, and have mail come out from under the belt.

## Measuring a piece

Work in millimetres, with +X to the knight's left, +Y up and +Z forward. Build a limb hanging down from its own joint. The helper turns it to match the rig. The upper arm ends at −345, the forearm at −375, the thigh at −460 and the shin at −470. Boots start at the floor. The chest origin is 120 above the hips, the shoulders are at (±224, 460, 0) on the chest and the head is at (0, 674, 13).

A fitted plate can start with three elliptical sections from hem to neck.

```ts
const { loft, sweep } = forge(j.chest)
loft(p.trim, [
  [200, 176, 134, 0, 0, 42, 16],
  [390, 240, 184, 0, 0, 14, 25],
  [500, 217, 128],
], p.edge)
sweep(p.alloy, [[0, 162, 151, 2], [0, 376, 209, 9], [0, 488, 141, 1]])
```

- `loft` takes height, half-width and half-depth. Optional numbers shift the centre forward and sideways, drop the front into a point and raise a keel. A rim follows the bottom edge. Bury open ends under neighbouring sections or close them with a tiny section.
- `sweep` takes X, Y, Z and radius at each point. It has four sides. Use it for a horn, tooth or strap. Mirror X with `SIDES` for a pair.
- `scale` takes the spine's X, Y, Z, half-width and the depth of its bevel. Vary the width along the spine. It makes a breastplate, a knee or a belly plate.
- With `{ blade: true }`, `loft` runs forward instead of up, which is how Hound's muzzle is made. Then the numbers are distance ahead, half-height, half-width, and shifts across and up.

Soft sleeves and trousers blend across the elbows and knees. The waist blends into the hips. For a plate that crosses a joint, fit two overlapping pieces, one on each bone. For a cloak, `weave` chooses the fabric or cuts a hole. Use `drape` for folds and a scalloped hem, and `ribs` for raised strips that follow the same cloth bones.

## Colour at play size

Set `colors` and override the inks' `finish` in the set. The paints are shared. The renderer reads their colour and finish into the mesh once. Wyrm uses the spare glass and spark slots as two lighter shades of metal. Only `edge` marks a temper seam. Keep it off broad panels.

Separate the helm, shoulders, breast and cloak by brightness. At 360 rows a pixel spans about 31 mm on a face square to the camera. Small glints soften in play. Keep one broad feature like Wyrm's gold jaw. Check the profile through a swing, when a high shoulder can hide the face.

## Check the fit

Build with `pnpm build`, then use an existing output folder. Substitute the new set id for `wyrm`. List all the knights for `mixed`, which puts pieces of different sets together.

```sh
pnpm gear /tmp crypt mixed leather,hound,drake,wyrm
node tools/detail.mjs /tmp/line.png '[["leather","LEATHER"],["wyrm","WYRM"]]'
pnpm gear /tmp all sets,fights wyrm
pnpm poses /tmp crypt sword wyrm
pnpm poses /tmp crypt heavy wyrm
pnpm poses /tmp crypt staff wyrm
pnpm run profile all jitless top set=wyrm
```

The pose sheets report a missed second grip. Check every class because a player can equip any of them with the new chest. Look for zero shader links in play and on gear changes.

## What to measure in a first pass

- **Check the person before the armour.** Standing height is 1965 mm and the head is 261 mm from chin to crown. The shoulders span 448 between joints and the waist is 282 across. From the side, the ear and hip sit over the midpoint of the ankles. Too much bend at rest makes even a straight torso read as a crouch.
- **Cut the visor in two.** Wyrm's brow is 232 across and the cheek plate is 222. Give the front of the brow a deeper drop than the sides. Leave a dark recess between brow and cheek. Carry the keel forward to about 165 from the head centre so the face still projects beyond the collar in profile.
- **Draw the outside curve of a horn first.** Wyrm's horn starts 83 from centre, sweeps out to 176, then returns to 171 at the tip. Its radius falls from 47 to 15 before the point. Drake stops after one bend at a height of 182 above its helm origin. A straight taper looks like a spike. Keep the last section of wire on the outside of the curve or it disappears into the horn.
- **Leave air around the head.** On Wyrm the leading wing starts at (296, 462, 19) on the chest and ends at (521, 701, −424). The first tip reached 857 high and only 246 back. It hid the helm during the run. Inspect the game camera from the side before adding any more edges.
- **Keep a few large shapes.** The jaw is about 60 thick and reads at 360 rows. If two adjacent regions merge at play size, separate their base colours first.

[Shared fittings](fittings.ts) take paints and dimensions. Start a new set with the belt, boots, gauntlets and knees that fit it, all of which grow with `size`. Leave a fitting out if its shape would get in the way.

After a build, `pnpm gear /tmp crypt knight rough` draws the first sets at a common scale, with separate views of the weapons and 540-row game crops. Use `knight fast` for a Wyrm turnaround and `knight motion` for side, front and back action views.

`pnpm gear /tmp crypt block hound` does the same for any one set: four sides, its arms alone, in play at 540 rows, and between its neighbours on the ladder. Add a number of heads, as in `block hound 7.5`, to see it on another body. Start a new set there.

- **An arm is turned half round from a leg**, because elbows bend the other way. On `upper` and `fore`, forward (+Z) is out through the elbow and +X is the hero's right.
- **Give a `scale` enough crown to wrap.** It is a shallow leaf, so on a limb a small crown leaves the edges floating, which only shows from the side. Hound's knee is 66 half-wide with a crown of 74.

## Proportions

Always cut gear on the pattern body, whatever the hero's proportions are. [frame.ts](../frame.ts) holds them in one table, and `grade` stretches every finished piece to fit when it is worn. The skeleton reads the same table, so changing a number moves both. While Aidan chooses, the `build` setting (heads tall, 6 to 7.5) blends between the table's rows, and `frame.ts` says how to remove it. Look at both ends.
