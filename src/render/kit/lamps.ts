import * as THREE from 'three'
import { dist, type Vec } from '../../sim/math'
import type { Area } from '../../sim/area'
import type { Fire } from './kit'

/** Beyond this from the middle of the view a small fire lights nothing the player can see. */
const FAR = 15
const [GREAT, SMALL] = [1, 3]

/**
 * A fixed set of lights that stand in for any number of fires. The nearest fires get them. A light fades out as another fire
 * comes to be as near as its own, so when it moves there is nothing left to see jump. Where each one is depends only on where the view is.
 */
export class Lamps {
  private great: THREE.PointLight[]
  private small: THREE.PointLight[]
  private carried: THREE.PointLight
  private fires: { great: Fire[]; small: Fire[] } = { great: [], small: [] }

  constructor(scene: THREE.Scene, carried: string) {
    const lamp = (reach: number, shadow = false) => {
      const l = new THREE.PointLight('#ffffff', 0, reach, 1.4)
      if (shadow) {
        l.castShadow = true
        l.shadow.mapSize.set(512, 512)
        l.shadow.bias = -0.01
      }
      scene.add(l)
      return l
    }
    this.great = Array.from({ length: GREAT }, () => lamp(22, true))
    this.small = Array.from({ length: SMALL }, () => lamp(10))
    // A little light the hero brings along, so that nobody ever fights in the dark.
    this.carried = lamp(8)
    this.carried.color.set(carried)
  }

  enter(fires: Fire[]) {
    this.fires = { great: fires.filter((f) => f.great), small: fires.filter((f) => !f.great) }
  }

  /** `also` is a small fire that comes and goes with the run, and `gust` how far they are all blown down, from 0 to 1. */
  follow(focus: Vec, heroes: readonly Vec[], time: number, also: Fire[], gust = 0, terrain?: Area['terrain']) {
    this.share(this.great, this.fires.great, focus, FAR + 8, time, 1 - gust * 0.85)
    this.share(this.small, [...this.fires.small, ...also], focus, FAR, time, 1 - gust * 0.85)
    // Whoever the view is with. When two are as near as each other, it does not matter which.
    const hero = heroes.reduce((a, b) => (dist(b, focus) < dist(a, focus) ? b : a))
    this.carried.position.set(hero.x + 0.5, 2.6 + (terrain?.height(hero) ?? 0), hero.z + 0.5)
    this.carried.intensity = 8
  }

  private share(lamps: THREE.PointLight[], fires: Fire[], focus: Vec, far: number, time: number, bright: number) {
    const near: { f: Fire; i: number; d: number }[] = []
    for (let i = 0; i < fires.length; i++) {
      const f = fires[i]
      const [x, z] = [f.x - focus.x, f.z - focus.z]
      if (x * x + z * z < far * far) near.push({ f, i, d: Math.hypot(x, z) })
    }
    near.sort((a, b) => a.d - b.d)
    const next = Math.min(far, near[lamps.length]?.d ?? far)
    lamps.forEach((l, n) => {
      const at = near[n]
      l.intensity = 0
      if (!at || at.d >= next) return
      const { f, i, d } = at
      // Out in front of the flame, so the stone it stands on is not burnt white.
      l.position.set(f.x + f.size * 0.7, f.y + f.size * 1.3, f.z + f.size * 0.7)
      l.color.set(f.color)
      l.intensity = bright * f.power * THREE.MathUtils.smoothstep(next - d, 0, 3) * (0.88 + 0.1 * Math.sin(time * 9 + i * 3) + 0.08 * Math.sin(time * 23 + i))
    })
  }
}
