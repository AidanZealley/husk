import { body } from './body'
import { belt, boots, bracers } from './fittings'
import { forge } from './forge'
import { type GearSet, LIMBS, SIDES } from './kit'

/** A young dragon. The mantle is still a row of scales and the horns have only a single bend. */
export const drake: GearSet = {
  colors: { body: '#211521', trim: '#821d32', edge: '#efb05f', alloy: '#501428', cloth: '#450f25', bone: '#100e19', glow: '#f07742', aura: '#b8f4ff' },
  helm({ head }, p) {
    const { loft, sweep } = forge(head, { origin: [0, 18, 25] })
    loft(p.bone, [[-122, 58, 76, 16], [-52, 98, 119], [54, 101, 128], [118, 47, 61]])
    loft(p.trim, [[45, 109, 143, -9, 0, 50, 24], [95, 98, 117, -17, 0, 25, 11], [136, 69, 85, -30], [158, 1, 3, -43]], p.edge, 22)
    loft(p.trim, [[-111, 72, 85, 10, 0, 38, 18], [-53, 104, 114, 0, 0, 8, 34], [9, 106, 131, -5, 0, 35, 25]], p.alloy, 20)
    sweep(p.edge, [[0, -135, 114, 1], [0, -36, 156, 7], [0, 34, 159, 9], [0, 123, 79, 7], [0, 159, -51, 1]])
    for (const s of SIDES) {
      sweep(p.alloy, [[s * 77, 6, 4, 38], [s * 117, 71, -48, 37], [s * 146, 105, -119, 25], [s * 155, 182, -211, 0]])
      sweep(p.edge, [[s * 82, 14, 39, 3], [s * 132, 85, -17, 9], [s * 159, 124, -103, 6], [s * 155, 182, -211, 0]])
    }
  },
  chest(j, p) {
    body(j, p)
    const { loft, scale, sweep } = forge(j.chest)
    loft(p.alloy, [[-24, 171, 135], [90, 154, 118], [336, 207, 151]])
    for (let i = 0; i < 3; i++) {
      const y = 77 + 65 * i
      loft(p.trim, [[y, 163 + 14*i, 136 + 9*i, 0, 0, 42, 15], [y + 93, 177 + 14*i, 141 + 9*i]], p.alloy)
    }
    loft(p.trim, [[289, 210, 164, 0, 0, 104, 24], [380, 242, 188, 0, 0, 37, 22], [471, 230, 146], [539, 101, 98]], p.edge, 24)
    loft(p.alloy, [[472, 156, 149, 0, 0, 39], [532, 121, 116], [562, 136, 130]], p.edge)
    scale(p.edge, [[0, 189, 189, 1, 0], [0, 356, 212, 13, 10], [0, 440, 162, 2, 0]])
    for (const [k, s] of LIMBS) {
      sweep(p.edge, [[0, 306, 213, 8], [s*82, 365, 184, 6], [s*191, 412, 112, 1]])
      for (let i = 0; i < 3; i++) {
        const x = s*(284 + 16*i), h = 312 + i*68
        loft(i === 1 ? p.alloy : p.trim, [[h, 106+i*9, 134+i*8, 0, x, 48], [h+62, 108, 139, -9, x], [h+123, 58, 82, -55, x+s*31], [h+180, 1, 1, -171, x+s*96]], i === 2 ? p.edge : p.alloy)
      }
      const thigh = forge(j[`thigh${k}`])
      thigh.loft(p.alloy, [[-417, 71, 79], [-254, 96, 109], [-38, 113, 127]], p.trim)
      for (let i = 0; i < 2; i++) thigh.loft(p.trim, [[-226+92*i, 107, 132, 0, s*26, 75, 14], [-96+92*i, 107, 136, 0, s*17]], i ? p.edge : p.alloy)
      const calf = forge(j[`shin${k}`])
      calf.loft(p.trim, [[-386, 63, 72, 0, 0, 20, 20], [-157, 82, 97, -13, 0, 0, 24], [-48, 76, 86]], p.alloy)
      calf.scale(p.trim, [[0, -163, 105, 1, 0], [0, -24, 145, 83, 60], [0, 83, 120, 53, 47], [0, 123, 92, 0, 0]], p.edge)
    }
    belt(j, p.alloy, p.edge)
    boots(j, p.alloy, p.bone, 293)
    bracers(j, p.trim, p.edge, 74)
  },
  cloak: { width: .21, flare: .162, length: 1.23, stiff: .1, lean: .04, weave: (u,v) => v > 1 - .23*Math.abs(u) ? null : 'cloth' },
  arms: {
    polearm(j, p) {
      const { loft, sweep } = forge(j, { blade: true })
      loft(p.body, [[-1160, 0, 0], [-1090, 32, 32], [1070, 30, 30], [1190, 54, 50]], p.edge)
      loft(p.trim, [[946, 41, 38], [1120, 75, 52], [1280, 42, 34]], p.edge)
      loft(p.edge, [[1080, 35, 12], [1283, 133, 19, 0, 33], [1530, 123, 17, 0, 58], [1780, 62, 9, 0, 3], [1900, 0, 0, 0, -96]], undefined, 8)
      loft(p.trim, [[1050, 33, 28], [1290, 112, 32, 0, 28], [1540, 94, 27, 0, 47], [1780, 45, 12], [1888, 0, 0, 0, -90]], undefined, 8)
      sweep(p.alloy, [[0, 1030, 0, 33], [-94, 1155, 0, 47], [-157, 1223, 0, 34], [-199, 1390, 0, 0]])
    },
    launcher(j, p) {
      const { sweep } = forge(j)
      sweep(p.body, [[0,-107,-37,42],[0,102,0,48]])
      sweep(p.alloy, [[0,91,-450,86],[0,108,-300,136],[0,114,389,127],[0,114,718,114]], 12)
      for (const z of [-255, -100, 55]) sweep(p.trim, [[0,108,z,149],[0,108,z+74,151],[0,108,z+155,125]], 10)
      sweep(p.trim, [[0,114,318,142],[0,114,646,138],[0,114,763,164]], 12)
      sweep(p.edge, [[0,114,747,165],[0,114,790,167],[0,114,791,123]], 12)
      sweep(p.bone, [[0,114,790,124],[0,114,762,0]], 12)
    },
  },
}
