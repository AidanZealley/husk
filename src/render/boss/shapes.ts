import * as THREE from 'three'
import type { Dye } from '../finish'
import { facet } from '../gear/kit'
import { box, part } from '../parts'

/** A few big shapes the looks share, in metres. */

/** A flat-sided bar. */
export const bar = (g: THREE.Object3D, d: Dye, [w, h, t]: [number, number, number], x = 0, y = 0, z = 0, turn: [number, number, number] = [0, 0, 0]) =>
  part(g, facet(box(w, h, t)), d, x, y, z, turn)

/** A heavy ring with few sides, standing in the XY plane. */
export const hoop = (g: THREE.Object3D, d: Dye, r: number, thick: number, x = 0, y = 0, z = 0, turn: [number, number, number] = [0, 0, 0], sides = 10, arc = Math.PI * 2) =>
  part(g, facet(new THREE.TorusGeometry(r, thick, 4, sides, arc)), d, x, y, z, turn)

/** A plate cut to an outline in XY, `thick` along Z, with its middle at the origin. */
export function slab(g: THREE.Object3D, d: Dye, outline: [number, number][], thick: number, x = 0, y = 0, z = 0, hole?: [number, number][]) {
  const at = (o: [number, number][]) => o.map(([u, v]) => new THREE.Vector2(u, v))
  const shape = new THREE.Shape(at(outline))
  if (hole) shape.holes.push(new THREE.Path(at(hole)))
  const rim = Math.min(0.04, thick * 0.3)
  const geometry = new THREE.ExtrudeGeometry(shape, { depth: thick - rim * 2, bevelEnabled: true, bevelThickness: rim, bevelSize: rim, bevelSegments: 1 })
  return part(g, facet(geometry.translate(0, 0, rim - thick / 2)), d, x, y, z)
}
