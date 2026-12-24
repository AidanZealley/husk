import * as THREE from 'three'
import type { Dye } from '../finish'
import { facet, type Paint, shaft } from '../gear/kit'
import { part } from '../parts'

/** Joins rings of the same number of points, and closes both ends. Every face is flat. */
function solid(rows: number[][][]) {
  const n = rows[0].length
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

/** A place on a line drawn along a weapon: how far along it, how high, and half its width and thickness there. */
type Stop = [z: number, y: number, wide: number, thick: number]
type Cut = {
  /** How many straight pieces there are between one stop and the next. One keeps the corners. */
  steps?: number
  /** Where the ridge runs, from -1 at the lower edge to 1 at the upper. */
  ridge?: number
  /** How much of the width is flat, as on the sides of a bar. */
  flat?: number
  /** How thick the upper edge is, from 0, sharp, to 1. */
  back?: number
}

/** Steel drawn out along a line: a blade, a horn, a feather, a guard. Sharp along the lower edge, and along the upper one too unless it has a `back`. */
export function drawn(stops: Stop[], { steps = 1, ridge = 0, flat = 0, back = 0 }: Cut = {}) {
  const [line, size] = [stops.map(([z, y]) => new THREE.Vector3(0, y, z)), stops.map(([, , w, t]) => new THREE.Vector3(w, t, 0))].map((p) => new THREE.CatmullRomCurve3(p, false, 'catmullrom', 0.5))
  const n = (stops.length - 1) * steps
  const rows = Array.from({ length: n + 1 }, (_, i) => {
    const { y, z } = line.getPoint(i / n)
    const { x: w, y: t } = size.getPoint(i / n)
    const along = line.getPoint(Math.min(1, (i + 0.5) / n)).sub(line.getPoint(Math.max(0, (i - 0.5) / n))).normalize()
    const [high, low] = [Math.min(1, ridge + flat), Math.max(-1, ridge - flat)]
    const side = [[back, 1], [1, high], [1, low], [0, -1]]
    return [...side, ...side.map(([x, up]) => [-x, up]).reverse()].map(([x, up]) => [x * Math.max(0, t), y + along.z * up * Math.max(0, w), z - along.y * up * Math.max(0, w)])
  })
  return solid(rows)
}

/** A round bar turned on a lathe along +Z: barrels, bands, pommels. */
export const turned = (stops: [z: number, r: number][], y = 0, sides = 8) =>
  solid(stops.map(([z, r]) => Array.from({ length: sides }, (_, i) => { const a = -((i + 0.5) / sides) * Math.PI * 2; return [Math.cos(a) * r, y + Math.sin(a) * r, z] })))

/** A sword's grip: a slim core bound with cord, from the pommel to the guard. */
export function grip(at: THREE.Object3D, p: Paint, from: number, to: number, r = 0.029) {
  part(at, shaft(from, to, r, 8), p.cloth)
  const turns = Math.round((to - from) / 0.055)
  for (let i = 0; i < turns; i++) part(at, shaft(0, 0.02, r * 1.16, 8), p.body, 0, 0, from + 0.018 + (i * (to - from - 0.03)) / turns)
}

/** A sharp edge showing past the face of a blade, by `lip`. */
export function edged(at: THREE.Object3D, face: Dye, edge: Dye, stops: Stop[], cut: Cut, lip = 0.013) {
  part(at, drawn(stops, cut), face)
  part(at, drawn(stops.map(([z, y, w, t], i) => [i === stops.length - 1 ? z + lip : z, y, w + lip, t * 0.5]), { ...cut, flat: 0 }), edge)
}
