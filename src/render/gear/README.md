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
