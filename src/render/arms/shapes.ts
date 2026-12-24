import * as THREE from 'three'
import type { Dye } from '../finish'
import { facet } from '../gear/kit'
import { part } from '../parts'

/** A slice across a weapon: how far along it, its upper and lower edge, and half its thickness. */
type Slice = [z: number, top: number, bottom: number, half: number]

/**
 * A solid with a few flat sides through slices along +Z. With no `blunt` both edges are sharp, which is a blade. With some, it is a
 * bar with its corners cut off. `flat` is how much of its height keeps the full thickness.
 */
export function slab(slices: Slice[], blunt = 0, flat = 0.3) {
  const rows = slices.map(([z, top, bottom, half]) => {
    const [y, h] = [(top + bottom) / 2, ((top - bottom) / 2) * flat]
    const side = [[half * blunt, top], [half, y + h], [half, y - h], [half * blunt, bottom]]
    return [...side, ...side.map(([x, y]) => [-x, y]).reverse()].map(([x, y]) => [x, y, z])
  })
  const n = 8
  const out: number[] = []
  const tri = (...points: number[][]) => out.push(...points.flat())
  for (let r = 1; r < rows.length; r++)
    for (let i = 0; i < n; i++) {
      const [a, b, j] = [rows[r - 1], rows[r], (i + 1) % n]
      tri(a[i], b[i], b[j])
      tri(a[i], b[j], a[j])
    }
  const end = rows[rows.length - 1]
  for (let i = 1; i < n - 1; i++) { tri(rows[0][0], rows[0][i], rows[0][i + 1]); tri(end[0], end[i + 1], end[i]) }
  return facet(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(out, 3)).setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((out.length / 3) * 2), 2)))
}

/** A blade with a bright edge standing out past it, by `lip` on the top and on the bottom. */
export function blade(at: THREE.Object3D, face: Dye, edge: Dye, slices: Slice[], [top, bottom]: [number, number]) {
  part(at, slab(slices), face)
  part(at, slab(slices.map(([z, up, down, half], i) => [i === slices.length - 1 ? z + 0.012 : z, up + top, down - bottom, half * 0.45])), edge)
}
