# Fitting gear to the knight

Start with [Wyrm](wyrm.ts). Each set supplies a helm, chest, cloak, weapon and off-hand. The slots can come from different sets. The chest owns the body and limbs, the helm owns everything above the neck, and the cloak owns its fastenings. Keep the arms on their weapon joints so the same set can fight with any loadout.

1. Add the set to [catalogue.ts](catalogue.ts) or use its planned slot. Register its model in `MODELS` in [index.ts](index.ts).
2. In the chest builder, call `body(j, p)` once, then fit your clothes and armour over it. [body.ts](body.ts) has the measurements. The optional `'open'` hands are for an unarmed model.
3. Give each part to `forge(joint)`. [forge.ts](forge.ts) makes smooth surfaces from sections and adds a separate bevel where a plate ends. The mesh builder combines them all when the player equips the set.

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
- `sweep` takes X, Y, Z and radius at each point. Use it for a curving horn, welt or tapered wire. Mirror X with `SIDES` for a pair.
- `scale` takes the spine's X, Y, Z, half-width and the depth of its bevel. Vary the width along the spine. A narrow lower tip overlaps the next row.
- Use `forge(j.hand, { blade: true })` to build an upright sword with the grip at zero and the point at 1900. The helper turns its long axis onto +Z. Other weapon dimensions are in [kit.ts](kit.ts).

Soft sleeves and trousers blend across the elbows and knees. The waist blends into the hips. For a plate that crosses a joint, fit two overlapping pieces, one on each bone. For a cloak, `weave` chooses the fabric or cuts a hole. Use `drape` for folds and a scalloped hem, and `ribs` for raised strips that follow the same cloth bones.

## Colour at play size

Set `colors` and override the inks' `finish` in the set. The paints are shared. The renderer reads their colour and finish into the mesh once. Wyrm uses the spare glass and spark slots as two lighter shades of metal. Only `edge` marks a temper seam. Keep it off broad panels.

Separate the helm, shoulders, breast and cloak by brightness before adding wire. At 360 rows a pixel spans about 31 mm on a face square to the camera. Small glints soften in play. Keep one broad feature like Wyrm's gold jaw. Check the profile through a swing, when a high shoulder can hide the face.

For **Leather**, keep the body visible, fit linen sleeves and a short boiled-leather vest, and build the uncovered head on the head joint. For **Drake**, echo the split visor, swept horns and overlapping scales. Keep its pauldrons close to the upper arm and save the jaw, wing bones and membrane for Wyrm.

## Check the fit

Build with `pnpm build`, then use an existing output folder. Substitute the new set id for `wyrm`.

```sh
pnpm gear /tmp all sets,fights wyrm
pnpm poses /tmp crypt blade wyrm
pnpm poses /tmp crypt hammer wyrm
pnpm poses /tmp crypt polearm wyrm
pnpm run profile all jitless top set=wyrm
```

The pose sheets report a missed second grip. Check all three weapons because a player can equip any of them with the new chest. Look for zero shader links in play and on gear changes.

## What to measure in a first pass

- **Check the person before the armour.** Standing height is 1965 mm and the head is 261 mm from chin to crown. The shoulders span 448 between joints and the waist is 282 across. From the side, the ear and hip sit over the midpoint of the ankles. Too much bend at rest makes even a straight torso read as a crouch.
- **Cut the visor in two.** Wyrm's brow is 232 across and the cheek plate is 222. Give the front of the brow a deeper drop than the sides. Leave a dark recess between brow and cheek. Carry the keel forward to about 165 from the head centre so the face still projects beyond the collar in profile.
- **Draw the outside curve of a horn first.** Wyrm's horn starts 83 from centre, sweeps out to 176, then returns to 171 at the tip. Its radius falls from 47 to 15 before the point. Drake stops after one bend at a height of 182 above its helm origin. A straight taper looks like a spike. Keep the last section of wire on the outside of the curve or it disappears into the horn.
- **Leave air around the head.** On Wyrm the leading wing starts at (296, 462, 19) on the chest and ends at (521, 701, −424). The first tip reached 857 high and only 246 back. It hid the helm during the run. Inspect the game camera from the side before adding any more edges.
- **Keep a few large shapes.** The jaw is about 60 thick and reads at 360 rows. The 6 mm wires are for the armoury. Inspect the plate under them with the wire hidden. If two adjacent regions merge at play size, separate their base colours first.

[Shared fittings](fittings.ts) take paints and dimensions. Start a new set with the belt, boots and bracers that fit it. Leave a fitting out if its shape would get in the way. Keep the face in Leather's helm slot so changing helmets also takes off the hair.

After a build, `pnpm gear /tmp crypt knight rough` draws the first sets at a common scale, with separate views of the weapons and 540-row game crops. Use `knight fast` for a Wyrm turnaround and `knight motion` for side, front and back action views.

`pnpm gear /tmp crypt block hound` does the same for any one set: four sides, its arms alone, in play at 540 rows, and between its neighbours on the ladder. Add a number of heads, as in `block hound 7.5`, to see it on another body. Start a new set there.

- **An arm is turned half round from a leg**, because elbows bend the other way. On `upper` and `fore`, forward (+Z) is out through the elbow and +X is the hero's right.
- **Give a `scale` enough crown to wrap.** It is a shallow leaf, so on a limb a small crown leaves the edges floating, which only shows from the side. Hound's knee is 66 half-wide with a crown of 74.

## Proportions

Always cut gear on the pattern body, whatever the hero's proportions are. [frame.ts](../frame.ts) holds them in one table, and `grade` stretches every finished piece to fit when it is worn. The skeleton reads the same table, so changing a number moves both. While Aidan chooses, the `build` setting (heads tall, 6 to 7.5) blends between the table's rows, and `frame.ts` says how to remove it. Look at both ends. `userData.line` on a joint is how much thicker line work is drawn. A set can ask it whether there is room for its finest pieces, as Wyrm does.
