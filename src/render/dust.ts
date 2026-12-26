import * as THREE from 'three'
import type { Run } from '../sim/run'
import { additive } from './materials'
import { Many } from './spells/many'
import { F, R, U } from './view'

/** Dust: what it is everywhere, on the screen as well. Paler than gold, and no enemy or warning is this colour. */
export const DUST = '#f6ecd0'
/** Seconds from leaving whoever let it go to going into the hero. `ARRIVES` in the sound's table is when most of it does. */
const [FIRST, LAST] = [0.34, 0.56]
/** How many grains are in the air at once, and how many the most that one enemy gives is worth, and how many a full bar would be. */
const [MOST, EACH, ALL] = [160, 12, 90]

type Grain = { by: number; from: THREE.Vector3; out: THREE.Vector3; t: number; long: number; size: number }
const [M, P, W] = [new THREE.Matrix4(), new THREE.Vector3(), new THREE.Vector3()]

/**
 * The dust that the dead let go, on its way into the hero. The simulation gives it at once, and this is only how it is seen: grains that are thrown
 * out a little and then drawn in, faster and faster. Only the player's own is drawn, because the other's is for the other.
 */
export class Dust {
  readonly group = new THREE.Group()
  private grains: Grain[] = []
  private many: Many

  constructor() {
    // `vI` is how much of it is left to see.
    this.many = new Many(new THREE.PlaneGeometry(1, 1), additive(`uniform vec3 c; void main(){ float r=length(vUv-.5)*2.; float f=step(r,.5)+max(0.,1.-r)*.5; if(f<.05) discard;
      gl_FragColor=vec4(mix(c*1.3,vec3(2.4),step(r,.4)),min(1.,f)*vI.x); }`, { c: { value: new THREE.Color(DUST) } }), MOST, 6)
    this.group.add(this.many.mesh)
  }

  clear() { this.grains = [] }

  /** Somebody let go of so much. */
  leave(by: number, x: number, z: number, n: number) {
    const many = Math.min(EACH, 1 + Math.ceil(n * ALL))
    for (let i = 0; i < many && this.grains.length < MOST; i++) {
      const [a, out] = [Math.random() * 6.283, 0.5 + Math.random() * 1.1]
      this.grains.push({ by, from: new THREE.Vector3(x + Math.sin(a) * 0.25, 0.5 + Math.random() * 0.9, z + Math.cos(a) * 0.25), out: new THREE.Vector3(Math.sin(a) * out, 0.5 + Math.random() * 1.2, Math.cos(a) * out), t: 0, long: FIRST + Math.random() * (LAST - FIRST), size: 0.16 + Math.random() * 0.16 })
    }
  }

  draw(run: Run, dt: number) {
    for (const g of this.grains) g.t += dt
    this.grains = this.grains.filter((g) => g.t < g.long)
    this.many.begin()
    for (const { by, from, out, t, long, size } of this.grains) {
      const h = run.heroes[by]
      const k = t / long
      // Out at first, and then all the way in.
      const [thrown, drawn] = [1 - (1 - Math.min(1, k * 1.8)) ** 2, k ** 2.6]
      P.copy(from).addScaledVector(out, thrown).lerp(W.set(h.x, 1, h.z), drawn)
      const s = size * (1 - 0.35 * drawn)
      this.many.add(M.makeBasis(R, U, F).scale(W.set(s, s, s)).setPosition(P), Math.min(1, k * 8))
    }
    this.many.end()
  }
}
