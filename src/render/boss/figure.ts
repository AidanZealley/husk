import * as THREE from 'three'
import { type Dye, fit, worn } from '../finish'
import { mixPaint, type Paint, type Palette } from '../gear/kit'
import type { Finish } from '../finish'
import type { Ink } from '../gear/kit'
import { ZERO } from '../foes/kit'
import { lift, skeleton, skin } from '../parts'
import { clamp01, mix, smooth } from '../rig'
import type { Pipeline } from '../pipeline'

/**
 * What the three looks for the Doorkeeper share. A prototype: the boss is not in the simulation, and `tools/doorkeeper.mjs` is all that
 * drives it. Each look is one file with its shapes, its joints and its key poses, in metres and radians, with +Z ahead and its right at -X.
 */

/** An enemy's pose, and what a boss carries on top of it. */
export const STILL = {
  ...ZERO,
  /** Where what it carries is held, then its long side: turned about the body, tipped ahead from upright, and spun about itself. */
  dx: 0, dy: 0, dz: 0, dyaw: 0, dpitch: 0, dspin: 0,
  /** From 0, held by the middle like a shield, to 1, held by its foot like an axe. */
  haft: 0,
  /** How far the right hand is on it too. */
  grip: 0,
}
export type Stance = typeof STILL
const KEYS = Object.keys(STILL) as (keyof Stance)[]
export type Beat = [at: number, pose: Stance, ease?: (k: number) => number]

export const pose = (base: Stance, over: Partial<Stance>): Stance => ({ ...base, ...over })

/** Poses at fixed times, in seconds. */
export function playTrack(track: Beat[], t: number, out: Stance) {
  let i = 1
  while (i < track.length - 1 && t > track[i][0]) i++
  const [from, a] = track[i - 1]
  const [to, b, ease = smooth] = track[i]
  const k = ease(clamp01((t - from) / (to - from || 1)))
  for (const n of KEYS) out[n] = mix(a[n], b[n], k)
}
export function blend(from: Stance, to: Stance, k: number, out: Stance) {
  for (const n of KEYS) out[n] = mix(from[n], to[n], k)
}

export type Joints<N extends string> = Record<N, THREE.Group>
export type Walk = { time: number; cycle: number; amount: number }
export type Look<N extends string = string> = {
  name: string
  size: number
  /** Every joint. Limbs run along +Z, as the hero's do, so `forge` builds them hanging down. */
  joints: readonly N[]
  limbs: readonly N[]
  colors: Palette
  finish?: Partial<Record<Ink, Finish>>
  build(j: Joints<N>, p: Paint): void
  /** Puts the joints where a pose says. */
  solve(p: Stance, j: Joints<N>): void
  rest: Stance
  /** Ground covered by one full cycle of steps. */
  stride: number
  walk(p: Stance, w: Walk): void
  /** The three attacks, in seconds from the start of each. */
  attacks: Record<AttackId, Beat[]>
}

export type AttackId = 'knock' | 'charge' | 'wedge'

/** One boss in one skinned mesh, painted with the armour's own materials. */
export class Figure {
  readonly mesh: THREE.SkinnedMesh
  readonly root = new THREE.Group()
  private joints: Joints<string>
  readonly now: Stance
  /** Its own, because the hero's temper must not polish the boss. */
  readonly lights = {
    uPolish: { value: 0 }, uBright: { value: 0.95 }, uGlow: { value: 1 }, uShimmer: { value: 0 }, uBurn: { value: 0 },
    uTint: { value: new THREE.Color() }, uSeam: { value: new THREE.Color() },
  }

  constructor(readonly look: Look) {
    this.now = { ...look.rest }
    this.joints = Object.fromEntries(look.joints.map((n) => [n, new THREE.Group()]))
    for (const n of look.limbs) this.joints[n].userData.limb = true
    const all = Object.values(this.joints)
    this.root.add(...all)
    look.build(this.joints, mixPaint(look.colors, look.finish))
    const bones = skeleton(all)
    let own = 0
    const pieces = lift(this.root, (piece, m) => fit(piece, (m as Dye).userData, (own = (own + 0.618) % 1)))
    this.mesh = new THREE.SkinnedMesh(skin(pieces, all, bones.boneInverses), this.material())
    this.mesh.bind(bones, new THREE.Matrix4())
    this.mesh.frustumCulled = false
    this.mesh.castShadow = this.mesh.receiveShadow = true
  }

  /** The armour's material with lights of its own, marked 3 in alpha so the picture can tell it from the hero. */
  private material() {
    const m = worn()
    const patch = m.onBeforeCompile
    m.onBeforeCompile = (s, r) => {
      patch.call(m, s, r)
      Object.assign(s.uniforms, this.lights)
      s.fragmentShader = swap(s.fragmentShader, 'vec4(o, 2.)', 'vec4(o, 3.)')
    }
    m.customProgramCacheKey = () => 'boss'
    return m
  }

  addTo(scene: THREE.Scene) {
    scene.add(this.root, this.mesh)
    return this
  }

  place(x: number, z: number, facing: number) {
    this.root.position.set(x, 0, z)
    this.root.rotation.y = facing
    this.root.scale.setScalar(this.look.size)
    this.look.solve(this.now, this.joints)
    this.lights.uGlow.value = this.now.heat
  }

  joint = (name: string) => this.joints[name]

  /** Where a point on a joint is in the world. */
  spot(joint: string, x = 0, y = 0, z = 0) {
    this.root.updateMatrixWorld(true)
    return new THREE.Vector3(x, y, z).applyMatrix4(this.joints[joint].matrixWorld)
  }
}

function swap(from: string, a: string, b: string) {
  if (!from.includes(a)) throw new Error(`The shader no longer has: ${a}`)
  return from.replace(a, b)
}

/**
 * Gives the boss an outline and a lit edge like the hero's, but dimmer, and keeps the hero's own edge where they stand in front of it.
 * Call it before anything is drawn. If a look is chosen, this belongs in `pipeline.ts` itself.
 */
export function outline(pipe: Pipeline) {
  const { grade, bright } = pipe as unknown as Record<'grade' | 'bright', THREE.ShaderMaterial>
  let f = grade.fragmentShader
  f = swap(f, 'own=step(1.5,vec4(', 'mark=vec4(')
  f = swap(f, 'vec2(0,px.y)).a));', 'vec2(0,px.y)).a), big=step(2.5,mark), own=step(1.5,mark)-big;')
  f = swap(f, 'bool hero=s.a>1.5;', 'bool boss=s.a>2.5, hero=s.a>1.5&&!boss;')
  f = swap(f, '>0.) c*=.1;', `>0.) c*=.1;
       else if(boss){
         vec4 bare=(1.-big)*step(d,near);
         float lit=max(bare.z,max(bare.y*.5,bare.x*.25))*(1.-smoothstep(1.,1.3,max(c.r,max(c.g,c.b))));
         vec4 fold=big*step(near+.16,vec4(d));
         c*=1.-.55*max(max(fold.x,fold.y),max(fold.z,fold.w));
         c=mix(c,rim*.3+c*1.9,lit*.85);
       } else if(dot(big,step(near+.03,vec4(d)))>0.) c*=.1;`)
  f = swap(f, '(hero?.3/', '(boss?.45:hero?.3/')
  f = swap(f, 'int n=hero?', 'int n=hero||boss?')
  f = swap(f, 'dither*(hero?', 'dither*(hero||boss?')
  grade.fragmentShader = f
  bright.fragmentShader = swap(bright.fragmentShader, 'step(1.5,s.a)', 'step(1.5,s.a)*step(s.a,2.5)')
}
