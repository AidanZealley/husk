import { body } from './body'
import { belt, boots, points } from './fittings'
import { forge } from './forge'
import { type GearSet, LIMBS, SIDES } from './kit'

/** A young dragon worn whole: its jaws are the helm, its ribs the breastplate and its tail the panel down the front. */
export const drake: GearSet = {
  // `trim` is the plate and `glass` the darker plate under it. `edge` and `alloy` are bone gold, `bone` is shadow and `spark` is horn.
  colors: { body: '#140a0c', trim: '#64101a', edge: '#e3c78c', alloy: '#b3925a', cloth: '#2e0a12', bone: '#060304', glass: '#360910', spark: '#cdb78f', glow: '#ffd48a', aura: '#a06cff' },
  finish: { glass: 'metal', spark: 'matte' },
  helm({ head }, p) {
    const { loft, sweep, scale } = forge(head, { origin: [0, 10, 0] })
    loft(p.bone, [[-124, 54, 62, 18], [-60, 82, 94, 4], [10, 90, 102, 0], [60, 84, 96, -6]], undefined, 20)
    // The upper jaw runs out over the brow, and the lower one juts from the chin. The wearer looks out between them.
    loft(p.trim, [[30, 98, 122, 6, 0, 20, 92], [58, 106, 130, -2, 0, 2, 74], [94, 94, 114, -16, 0, 0, 34], [130, 58, 72, -30], [148, 1, 2, -38]], p.edge, 24)
    loft(p.trim, [[-158, 34, 46, 36, 0, 0, 24], [-132, 78, 94, 20, 0, -8, 52], [-104, 94, 112, 10, 0, -30, 72]], undefined, 22)
    sweep(p.edge, [[-94, -104, 26, 5], [-74, -98, 88, 8], [-34, -84, 142, 10], [0, -74, 188, 9], [34, -84, 142, 10], [74, -98, 88, 8], [94, -104, 26, 5]], 6)
    loft(p.glass, [[-126, 92, 80, -48], [-50, 104, 88, -42], [44, 102, 98, -30]], p.edge, 18)
    // A ridge from the snout to the nape, and nostrils.
    sweep(p.edge, [[0, 22, 214, 3], [0, 52, 206, 10], [0, 98, 142, 11], [0, 142, 36, 12], [0, 150, -62, 9], [0, 104, -124, 2]], 6)
    for (const s of SIDES) {
      // The dragon's own eyes, under heavy brows. The wearer's stay in the dark.
      sweep(p.glow, [[s * 62, 62, 128, 3], [s * 80, 72, 96, 13], [s * 95, 84, 54, 3]], 6)
      sweep(p.edge, [[s * 40, 72, 164, 3], [s * 78, 92, 104, 13], [s * 104, 112, 34, 11], [s * 124, 132, -26, 0]], 6)
      for (const [x, z, long] of [[70, 98, 40], [48, 138, 46], [24, 172, 52]]) sweep(p.edge, [[s * x, 26, z, 11], [s * x, 26 - long * .6, z + 3, 8], [s * x * .96, 26 - long, z - 2, 0]], 5)
      for (const [x, z, long] of [[64, 100, 34], [36, 140, 42]]) sweep(p.edge, [[s * x, -92, z, 10], [s * x, -92 + long * .6, z + 2, 7], [s * x, -92 + long, z - 3, 0]], 5)
      scale(p.trim, [[s * 92, -118, 34, 12, 10], [s * 98, -60, 40, 26, 40], [s * 102, 10, 34, 30, 44], [s * 98, 50, 24, 16, 20]], p.edge)
      // Horns with one bend, and a fin of three spines below them.
      sweep(p.spark, [[s * 66, 92, 26, 32], [s * 106, 132, -30, 32], [s * 138, 158, -112, 24], [s * 148, 206, -196, 12], [s * 138, 268, -248, 0]], 8)
      for (let i = 0; i < 3; i++) sweep(p.edge, [[s * 98, 24 - i * 44, -20, 10], [s * (142 - i * 6), 34 - i * 50, -92, 8], [s * (168 - i * 12), 60 - i * 58, -176 + i * 18, 0]], 5)
      sweep(p.trim, [[s * 96, 6, -30, 28], [s * 128, -8, -84, 24], [s * 140, -16, -126, 0]], 6)
    }
  },
  chest(j, p) {
    body(j, p)
    const { loft, scale, sweep } = forge(j.chest)
    loft(p.glass, [[-40, 176, 138], [70, 166, 130], [200, 196, 150]])
    for (let i = 0; i < 2; i++) loft(p.glass, [[24 + i * 78, 172 + i * 10, 142 + i * 8, 0, 0, 44, 16], [112 + i * 78, 184 + i * 12, 148 + i * 8, 0, 0, 20, 14]], p.alloy, 20)
    loft(p.trim, [[176, 200, 160, 0, 0, 92, 22], [262, 222, 178, 0, 0, 40, 24], [356, 244, 194, 0, 0, 0, 16], [440, 238, 162], [502, 178, 122], [530, 128, 112]], p.edge, 28)
    // Ribs, thick enough to read in play. They rise from the breastbone, round the chest and thin out under the arm.
    for (const s of SIDES)
      for (let i = 0; i < 4; i++) {
        const y = 206 + i * 62, w = 1 - Math.abs(i - 2) * .07
        sweep(p.edge, [[s * 10, y - 14, 208, 12], [s * 66 * w, y + 26, 200, 16], [s * 136 * w, y + 48, 172 - i * 5, 14], [s * 194 * w, y + 44, 122 - i * 10, 10], [s * 232 * w, y + 22, 58, 0]], 6)
      }
    scale(p.edge, [[0, 92, 180, 1, 0], [0, 180, 206, 20, 12], [0, 330, 222, 24, 14], [0, 440, 184, 16, 10], [0, 492, 140, 1, 0]])
    loft(p.glass, [[484, 152, 142, -2, 0, 24], [540, 126, 118, 2], [580, 138, 130, 4]], p.edge, 20)
    // A yoke closes the gap between the neck and the shoulders.
    loft(p.trim, [[448, 268, 152, -14, 0, 0, 10], [520, 240, 136, -14], [566, 176, 126, -8], [584, 140, 122, -2]], p.edge, 22)
    // The tail, folded forward: one panel in five pieces.
    const tail = forge(j.skirt[0])
    for (let i = 0; i < 5; i++) {
      const y = -390 + i * 100, w = 46 + i * 11
      tail.scale(i % 2 ? p.glass : p.trim, [[0, y - 92, 40 + i * 2, 1, 0], [0, y - 34, 52 + i * 2, w * .8, 26], [0, y + 34, 54 + i * 2, w, 34], [0, y + 84, 34 + i * 2, w * .9, 26]], p.edge)
      if (i) sweepRib(tail, p, y, w, 58 + i * 2)
    }
    for (const [k, s] of LIMBS) {
      // Two lames, then a tall fin that stands up beside the helm.
      for (let i = 0; i < 2; i++) loft(i ? p.trim : p.glass, [[290 + i * 64, 98 + i * 10, 126 + i * 8, 0, s * (314 - i * 8), 40], [352 + i * 64, 106 + i * 8, 134 + i * 6, -6, s * (302 - i * 8)], [410 + i * 64, 80, 104, -14, s * 284]], p.edge, 18)
      loft(p.trim, [[424, 120, 150, -4, s * 300, 34, 8], [484, 116, 142, -12, s * 312], [552, 84, 114, -32, s * 338], [628, 46, 74, -60, s * 368], [724, 1, 2, -104, s * 398]], p.edge, 20)
      for (const [z, w] of [[118, 11], [40, 13], [-50, 10]]) sweep(p.edge, [[s * (404 - Math.abs(z) * .25), 440, z * .9, w * .7], [s * (424 - Math.abs(z) * .3), 498, z * .8 - 8, w], [s * 416, 572, z * .5 - 32, w * .9], [s * 398, 724, -104, 0]], 6)
      loft(p.glass, [[400, 54, 92, -8, s * 372, 12], [436, 50, 78, -18, s * 412], [470, 26, 46, -34, s * 452], [508, 1, 2, -56, s * 492]], p.edge, 14)
      const arm = forge(j[`upper${k}`])
      for (let i = 0; i < 2; i++) arm.loft(p.trim, [[-250 + i * 84, 62, 68, 0, 0, 22, 6], [-206 + i * 84, 72, 80], [-150 + i * 84, 70, 78]], p.edge, 16)
      const thigh = forge(j[`thigh${k}`])
      thigh.loft(p.glass, [[-404, 78, 88, 6, 0, 22, 10], [-260, 96, 108, 8], [-40, 112, 126]], p.edge)
      for (let i = 0; i < 3; i++) thigh.loft(p.trim, [[-250 + 84 * i, 106, 126, 2, s * 22, 48, 14], [-196 + 84 * i, 112, 134, 0, s * 20, 20, 12], [-140 + 84 * i, 104, 124, -4, s * 14]], p.edge, 18)
      const shin = forge(j[`shin${k}`])
      shin.loft(p.trim, [[-406, 62, 76, -2, 0, 24, 16], [-290, 68, 84, -6, 0, 0, 22], [-160, 86, 100, -11, 0, 0, 26], [-60, 82, 92]], p.edge)
      shin.sweep(p.edge, [[0, -392, 90, 3], [0, -290, 102, 9], [0, -170, 118, 11], [0, -110, 118, 4]], 6)
      const fore = forge(j[`fore${k}`])
      for (const x of [-22, 22]) fore.sweep(p.edge, [[s * 30 + x, -286, 52, 3], [s * 34 + x, -190, 62, 8], [s * 38 + x, -96, 78, 3]], 5)
      // A spine down the calf.
      for (let i = 0; i < 3; i++) shin.sweep(p.edge, [[0, -150 - i * 84, -96 + i * 8, 13], [0, -146 - i * 84, -138 + i * 8, 9], [0, -112 - i * 84, -182 + i * 14, 0]], 5)
      const foot = forge(j[`foot${k}`])
      for (const x of [-34, 0, 34]) foot.sweep(p.edge, [[x * .7, 104, 90, 4], [x, 70, 172, 10], [x * 1.05, 34, 236, 8], [x * 1.05, 14, 262, 0]], 5)
    }
    boots(j, p.trim, p.bone, 200)
    points(j, p.trim, p.edge, 1.4)
    belt(j, p.glass, p.edge, 200, 58)
  },
  cloak: { width: .22, flare: .17, length: 1.3, stiff: .1, lean: .04, weave: (u, v) => (v > .97 - .15 * Math.abs(Math.sin(u * Math.PI * 1.8)) ? null : 'cloth') },
  arms: {
    polearm(j, p) {
      const { loft, sweep } = forge(j, { blade: true })
      loft(p.body, [[-1096, 0, 0], [-1040, 32, 32], [1070, 30, 30], [1190, 54, 50]], p.edge)
      loft(p.trim, [[946, 41, 38], [1120, 75, 52], [1280, 42, 34]], p.edge)
      loft(p.edge, [[1080, 35, 12], [1283, 133, 19, 0, 33], [1530, 123, 17, 0, 58], [1780, 62, 9, 0, 3], [1900, 0, 0, 0, -96]], undefined, 8)
      loft(p.trim, [[1050, 33, 28], [1290, 112, 32, 0, 28], [1540, 94, 27, 0, 47], [1780, 45, 12], [1888, 0, 0, 0, -90]], undefined, 8)
      sweep(p.alloy, [[0, 1030, 0, 33], [-94, 1155, 0, 47], [-157, 1223, 0, 34], [-199, 1390, 0, 0]])
    },
    // A long throat, no thicker than a forearm, that opens into jaws.
    launcher(j, p) {
      const { sweep } = forge(j)
      sweep(p.body, [[0, -107, -37, 34], [0, 50, 0, 40]])
      sweep(p.glass, [[0, 84, -440, 0], [0, 84, -436, 46], [0, 88, -300, 70], [0, 92, 380, 64], [0, 92, 640, 56]], 12)
      for (const z of [-250, -110, 30]) sweep(p.trim, [[0, 90, z, 82], [0, 90, z + 60, 80], [0, 90, z + 120, 66]], 10)
      sweep(p.trim, [[0, 92, 540, 60], [0, 92, 660, 78], [0, 92, 740, 92], [0, 92, 742, 66]], 12)
      sweep(p.bone, [[0, 92, 741, 68], [0, 92, 700, 0]], 12)
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2, [x, y] = [Math.cos(a), Math.sin(a)]
        sweep(p.edge, [[x * 80, 92 + y * 80, 700, 13], [x * 88, 92 + y * 88, 752, 10], [x * 74, 92 + y * 74, 804, 0]], 5)
      }
      sweep(p.edge, [[0, 170, -200, 2], [0, 182, 0, 10], [0, 164, 420, 8], [0, 150, 600, 2]], 6)
    },
  },
}

/** A gold rib across one piece of the tail, bent down in the middle. */
function sweepRib({ sweep }: ReturnType<typeof forge>, p: Parameters<GearSet['chest']>[1], y: number, w: number, z: number) {
  sweep(p.edge, [[-w * .84, y + 34, z - 18, 2], [-w * .4, y + 18, z - 2, 9], [0, y - 2, z + 6, 11], [w * .4, y + 18, z - 2, 9], [w * .84, y + 34, z - 18, 2]], 6)
}
