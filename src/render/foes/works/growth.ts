import * as THREE from 'three'
import { landed, leavesOf } from '../../../sim/patches'
import { BAND, inGap, waveOf } from '../../../sim/shocks'
import type { FoeSpec } from '../../../sim/foes'
import type { Patch, Shock } from '../../../sim/run'
import { DANGER } from '../../materials'
import { Puppets } from '../../puppets'
import { part } from '../../parts'
import { type Design, hash, piece } from '../kit'
import { amber, ball, bone_, cone, crook, fern, hull, moss, soot, tin } from './kit'

/**
 * What comes up out of the floor of the Works, or lands on it. It is only how a shockwave or a patch looks: the red under it is what hurts. All of it
 * is worked out afresh every frame from the run, and drawn with what the bodies are, so it costs no shader.
 */

/** A root a metre tall, bent toward +Z. Thorns are the same, small. */
const root = () => piece(true, (g) => {
  crook(g, [[0, -0.2, -0.1], [0.04, 0.34, -0.06], [-0.03, 0.72, 0.1], [0.02, 1, 0.34]], 0.15, 0.03, hull, 4)
  crook(g, [[0.03, 0.3, -0.06], [0.24, 0.5, -0.02], [0.3, 0.72, 0.14]], 0.07, 0.015, soot, 4)
  crook(g, [[-0.08, -0.1, 0.02], [-0.16, 0.24, 0.08], [-0.1, 0.44, 0.2]], 0.08, 0.02, fern, 4)
  crook(g, [[0.02, 0.92, 0.27], [0.03, 1.06, 0.46]], 0.045, 0.008, bone_, 4)
})[0].geometry

const pod = () => piece(true, (g) => {
  part(g, ball(0.2, 1, 1.25, 1), amber)
  for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2; part(g, cone(0.09, 0.5), i % 2 ? hull : tin, Math.sin(a) * 0.17, -0.2, Math.cos(a) * 0.17, [Math.cos(a) * 0.16, 0, -Math.sin(a) * 0.16]) }
})[0].geometry

/** The red of every warning, seen through what drifts over one. */
const angry = new THREE.MeshBasicMaterial({ color: new THREE.Color(DANGER).multiplyScalar(1.6) })
const spore = () => piece(true, (g) => { part(g, ball(0.5, 1, 0.8, 1, 0), moss); part(g, ball(0.36, 1, 1, 1, 0), angry, 0.16, 0.2, 0.14); part(g, ball(0.2, 1, 1, 1, 0), bone_, -0.3, 0.26, 0.1) })[0].geometry

/** How far apart the roots of a wave stand, outward and round, and how far behind the band the last of them are still going down. */
const [OUT, ROUND, BEHIND] = [0.62, 0.85, 0.45]
/** How many thorns or spores there are to a square metre, how long they take to come and to go, and how high a pod flies. */
const [THICK, COMES, GOES, HIGH] = [2.3, 0.14, 0.35, 3.2]
/** How long roots take to run to the end of a boss's lines, and how long each stays. */
const [RUNS, STAYS] = [0.12, 0.8]
/** The turn between one and the next that never lines any of them up. */
const GOLDEN = 2.39996
const UP = new THREE.Vector3(0, 1, 0)
const SIDE = new THREE.Vector3(1, 0, 0)
const [at, size, turn, tip, m] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Quaternion(), new THREE.Quaternion(), new THREE.Matrix4()]

export class Growth {
  private readonly roots: Puppets
  private readonly pods: Puppets
  private readonly spores: Puppets
  private readonly all: Puppets[]

  constructor(scene: THREE.Scene, skin: THREE.Material, heroes: number) {
    const many = (g: THREE.BufferGeometry, n: number) => new Puppets([g], skin, n * heroes).addTo(scene)
    this.all = [(this.roots = many(root(), 320)), (this.pods = many(pod(), 24)), (this.spores = many(spore(), 200))]
  }

  prepare(m: THREE.Matrix4) { for (const p of this.all) p.set(p.add(), 0, m, 0, 1, 0) }
  clear() { for (const p of this.all) p.clear() }
  flush() { for (const p of this.all) p.flush() }

  /** Stands one here, facing this way and leaning. */
  private put(what: Puppets, a: number, lean: number, wide: number, tall: number, heat = 1) {
    const n = what.add()
    if (n < 0) return
    turn.setFromAxisAngle(UP, a).multiply(tip.setFromAxisAngle(SIDE, lean))
    what.set(n, 0, m.compose(at, turn, size.set(wide, tall, wide)), 0, heat, 0)
  }

  /** Every root a shockwave has out of the floor. They stand where they stand, and it is their coming up one after another that rolls. */
  wave(s: Shock) {
    const { far } = waveOf(s)
    for (let k = Math.max(0, Math.ceil((s.r - BAND - BEHIND - s.from) / OUT)); s.from + k * OUT < Math.min(s.r, far); k++) {
      const r = s.from + k * OUT
      const n = Math.round((r * Math.PI * 2) / ROUND)
      for (let i = 0; i < n; i++) {
        const seed = hash(k * 31 + i + s.id)
        const a = ((i + (k % 2) / 2 + seed * 0.2) / n) * Math.PI * 2
        at.set(s.x + Math.sin(a) * r, 0, s.z + Math.cos(a) * r)
        if (inGap(s, at)) continue
        const out = Math.sin(Math.PI * Math.min(1, (s.r - r) / (BAND + BEHIND))) ** 0.6
        this.put(this.roots, a + seed * 0.9, 0.25 + seed * 0.2, 1, out * (1 + seed * 0.3))
      }
    }
  }

  /** Roots all along a boss's lines, each out as soon as the blow lands and down again within a moment. `since` is how long ago that was. */
  lines({ x, z, facing }: { x: number; z: number; facing: number }, { lanes, hole, reach, wide }: FoeSpec, since: number) {
    lanes.forEach((lane, n) => {
      const [a, side] = [facing + lane, wide * 0.24]
      for (let r = hole + 0.3, i = 0; r < reach; r += 0.5, i++) {
        const seed = hash(i * 17 + n * 5)
        const t = since - (r / reach) * RUNS
        const out = Math.min(1, t / COMES, (STAYS - t) / GOES)
        if (out <= 0) continue
        const off = (i % 2 ? side : -side) + (seed - 0.5) * 0.3
        at.set(x + Math.sin(a) * r + Math.cos(a) * off, 0, z + Math.cos(a) * r - Math.sin(a) * off)
        this.put(this.roots, a + (seed - 0.5) * 1.6, 0.1 + seed * 0.25, 1.9, out * (1.9 + seed * 0.9), 1.3)
      }
    })
  }

  /** What one protects another by: a line of roots that ripples toward them, and a cage of them round where they stand, `on` how far it has closed. */
  tether(from: { x: number; z: number }, to: { x: number; z: number }, wide: number, on: number, time: number) {
    const [dx, dz] = [to.x - from.x, to.z - from.z]
    const long = Math.hypot(dx, dz) || 1
    const way = Math.atan2(dx, dz)
    for (let k = 0.7; k < long - wide; k += 0.42) {
      const seed = hash(Math.round(k / 0.42))
      const off = Math.sin(k * 1.7) * 0.22 + seed * 0.1
      at.set(from.x + (dx * k + dz * off) / long, 0, from.z + (dz * k - dx * off) / long)
      const beat = Math.max(0, Math.sin(k * 1.5 - time * 6)) ** 2
      this.put(this.roots, way + seed * 0.7, 0.95 - beat * 0.35, 0.62, on * (0.5 + beat * 0.5), 1 + beat)
    }
    const n = Math.round(6 + wide * 4)
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + 0.3
      at.set(to.x + Math.sin(a) * wide * 1.35, 0, to.z + Math.cos(a) * wide * 1.35)
      // They lean in over whoever it is, and breathe with the ripple.
      this.put(this.roots, a + Math.PI + hash(i) * 0.3, 0.12 + Math.sin(time * 3 + i) * 0.05, 1.05, on * (0.95 + wide * 0.8 + hash(i + 9) * 0.25))
    }
  }

  /** A pod on its way, and then what it leaves. */
  patch(p: Patch, what: NonNullable<Design['grows']>, time: number) {
    const { size: wide, flies, lasts } = leavesOf(p)
    const k = landed(p)
    if (k < 1) {
      at.set(p.from.x + (p.x - p.from.x) * k, 1.3 * (1 - k) + Math.sin(Math.PI * k) * HIGH, p.from.z + (p.z - p.from.z) * k)
      return this.put(this.pods, p.id, p.t * 9, 1.25, 1.25, 1.3)
    }
    const since = p.t - flies
    const there = Math.min(1, since / COMES, (lasts - since) / GOES)
    const n = Math.round(wide * wide * Math.PI * THICK)
    for (let i = 0; i < n; i++) {
      const seed = hash(i * 7 + p.id)
      const [r, a] = [wide * 0.94 * Math.sqrt((i + 0.5) / n), i * GOLDEN + p.id]
      if (what === 'spores') {
        // They drift up and round, and each begins again at the floor.
        const up = (time * 0.35 + i * 0.37) % 1
        at.set(p.x + Math.sin(a + time * 0.4) * r, 0.1 + up * 1.5, p.z + Math.cos(a + time * 0.4) * r)
        const s = there * Math.sin(Math.PI * up) * (0.5 + seed * 0.2)
        this.put(this.spores, a, up * 3, s, s)
      } else {
        at.set(p.x + Math.sin(a) * r, 0, p.z + Math.cos(a) * r)
        this.put(this.roots, a + seed * 2, 0.12 + seed * 0.3, 0.66, there * (0.85 + seed * 0.3))
      }
    }
  }
}
