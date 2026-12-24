import * as THREE from 'three'
import type { Dye } from '../finish'
import { part } from '../parts'

// Work in millimetres. Build everything upright, including limbs, then turn them onto their bone.
type Point = [x: number, y: number, z: number]
type Section = [height: number, width: number, depth: number, forward?: number, across?: number, drop?: number, keel?: number]
const tau = 2 * Math.PI
/** The house style: nothing round has more flat sides than this. */
const [PLATE_SIDES, HORN_SIDES] = [8, 4]
const vector = (p: Point) => new THREE.Vector3(...p)

/** Connects rings of points. No corner is shared, so every face is lit apart and looks flat. */
function surface(rows: Point[][]) {
  const n = rows[0].length
  const indices: number[] = []
  for (let j = 1; j < rows.length; j++) {
    for (let i = 0; i < n; i++) {
      const a = (j - 1) * n + i
      const b = (j - 1) * n + (i + 1) % n
      indices.push(a, b, b + n, a, b + n, a + n)
    }
  }
  const g = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(rows.flat(2), 3)).setIndex(indices).toNonIndexed()
  g.computeVertexNormals()
  return g
}

/** The origin belongs to this group of pieces only. Never move the joint shared with other slots. */
export function forge(joint: THREE.Group, { blade, origin }: { blade?: boolean; origin?: Point } = {}) {
  /** Fine lines are drawn thicker on a stockier frame, which has fewer pixels for each. */
  const line = (joint.userData.line as number | undefined) ?? 1
  const bold = (r: number) => r * (1 + (line - 1) * Math.max(0, 1 - r / 20))
  /**
   * Weapons and guns were drawn before the house style, with fine lines it has no room for. Until they are cut again, those are left
   * out here: thin sweeps that give no light, and rims on small guns' parts. Armour says for itself what it has. Remove with
   * `fine`, `_sides` and the `wire` of `scale`.
   */
  const held = joint.userData.part === 'hand' || joint.userData.part === 'gun'
  const fine = (d: Dye, thick: number) => held && d.userData.finish !== 'glow' && thick > 4.5 && thick < 12.5
  const put = (d: Dye, g: THREE.BufferGeometry) => {
    if (origin) g.translate(...origin)
    if (blade) g.rotateX(Math.PI / 2).rotateZ(Math.PI / 2)
    if (joint.userData.limb) g.rotateX(-Math.PI / 2)
    return part(joint, g.scale(0.001, 0.001, 0.001), d)
  }

  /** Section radii run from the lower edge up. Drop cuts a chevron, keel raises the ridge down its front. */
  function loft(d: Dye, sections: Section[], rim?: Dye, _sides?: number) {
    const n = PLATE_SIDES
    const rows = sections.map(([y, w, h, z = 0, x = 0, drop = 0, keel = 0]) =>
      Array.from({ length: n }, (_, i): Point => {
        const a = tau * i / n
        const f = Math.max(0, 1 - Math.abs(Math.sin(a))) * Math.max(0, Math.cos(a))
        return [x + w * Math.sin(a), y - f * drop, z + h * Math.cos(a) + f ** 2 * keel]
      }))
    const mesh = put(d, surface(rows))
    if (rim && !(held && !blade && sections[0][1] > 0 && sections[0][1] < 112)) {
      const [, , , z = 0, x = 0] = sections[0]
      const lip = (scale: number, dy: number) => rows[0].map(([u, v, w]): Point => [x + (u - x) * scale, v + dy, z + (w - z) * scale])
      put(rim, surface([lip(.88, -1), lip(1.016, -3), lip(1 + .023 * line, 5 * line ** 2), lip(.97, 8 * line ** 2)]))
    }
    return mesh
  }

  /** A horn or a strand of wire. Carry the section frame along the bend without a twist. */
  function sweep(d: Dye, path: [x: number, y: number, z: number, radius: number][], sides = HORN_SIDES) {
    if (fine(d, Math.max(...path.map((p) => p[3])))) return
    const n = Math.min(sides, HORN_SIDES)
    const centers = path.map(([x, y, z]) => vector([x, y, z]))
    let across = Math.abs(centers[1].clone().sub(centers[0]).normalize().x) > .9 ? vector([0, 0, 1]) : vector([1, 0, 0])
    const rows = centers.map((p, i) => {
      const axis = centers[Math.min(i + 1, centers.length - 1)].clone().sub(centers[Math.max(i - 1, 0)]).normalize()
      const front = across.clone().cross(axis).normalize()
      across = axis.clone().cross(front)
      const r = bold(path[i][3])
      return Array.from({ length: n }, (_, k) => p.clone().addScaledVector(across, Math.sin(tau * k / n) * r).addScaledVector(front, Math.cos(tau * k / n) * r).toArray())
    })
    put(d, surface(rows))
  }
  /** Cross-sections of a leaf-shaped plate. The spine stands proud of the two bevelled edges. */
  function scale(d: Dye, path: [x: number, y: number, z: number, halfWidth: number, crown: number][], wire?: Dye) {
    const rows = path.map(([x, y, z, w, h]): Point[] => [
      [x - w, y, z - h], [x - w * .87, y, z - h * .58], [x - w * .12, y, z - 2],
      [x, y, z + 3], [x + w * .12, y, z - 2], [x + w * .87, y, z - h * .58],
      [x + w, y, z - h], [x, y, z - h - 6],
    ])
    put(d, surface(rows))
    if (wire) sweep(wire, path.map(([x, y, z, w]) => [x, y, z + 3, Math.min(w * .14, 6)]), 5)
  }
  return { loft, sweep, scale }
}
