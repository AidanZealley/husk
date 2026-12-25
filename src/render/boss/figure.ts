import * as THREE from 'three'
import { type Dye, type Finish, fit, worn } from '../finish'
import { type Ink, mixPaint, type Paint, type Palette } from '../gear/kit'
import { ZERO } from '../foes/kit'
import { additive } from '../materials'
import { lift, skeleton, skin } from '../parts'
import { clamp01, mix, smooth } from '../rig'
import { newLit } from '../temper'
import type { AttackId } from '../../sim/run'

/**
 * What the three looks for the Doorkeeper share. `view.ts` drives whichever is shown. Each look is one file with its shapes, its joints and its key poses, in metres and radians, with +Z ahead and its right at -X.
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
  /** 1 once what it carried is broken and it fights with what is left. `always` alone sets this, from the stage, so no pose has to say it. */
  broken: 0,
}
export type Stance = typeof STILL
/** What every boss can do in a pose, whatever it is shaped like: turn its head after a hero, nod it, roll over, and dim. The rest is its own look's to name. */
export type Posed = { look: number; nod: number; roll: number; heat: number }
export type Beat<P extends Posed = Stance> = [at: number, pose: P, ease?: (k: number) => number]

export const pose = <P extends Posed>(base: P, over: Partial<P>): P => ({ ...base, ...over })

/** Poses at fixed times, in seconds. */
export function playTrack<P extends Posed>(track: Beat<P>[], t: number, out: P) {
  let i = 1
  while (i < track.length - 1 && t > track[i][0]) i++
  const [from, a] = track[i - 1]
  const [to, b, ease = smooth] = track[i]
  const k = ease(clamp01((t - from) / (to - from || 1)))
  for (const n in out) (out as Record<string, number>)[n] = mix((a as Record<string, number>)[n], (b as Record<string, number>)[n], k)
}

export type Joints<N extends string> = Record<N, THREE.Group>
export type Walk = { time: number; cycle: number; amount: number }
export type Look<N extends string = string, P extends Posed = Stance> = {
  name: string
  size: number
  /** Every joint. Limbs run along +Z, as the hero's do, so `forge` builds them hanging down. */
  joints: readonly N[]
  limbs: readonly N[]
  colors: Palette
  finish?: Partial<Record<Ink, Finish>>
  build(j: Joints<N>, p: Paint): void
  /** Puts the joints where a pose says. */
  solve(p: P, j: Joints<N>): void
  rest: P
  /** How it stands in its second stage. */
  rage?: P
  /** Ground covered by one full cycle of steps. */
  stride: number
  walk(p: P, w: Walk): void
  /** The attacks it has poses for, in seconds from the start of each. Without one it only stands. */
  attacks: Partial<Record<AttackId, Beat<P>[]>>
  /** How it goes down, in seconds from the last blow. */
  fall: Beat<P>[]
  /** Changes how it stands while it sleeps, and how it comes to itself. Without `wakes` it is simply awake. */
  sleeps(p: P): void
  wakes?: Beat<P>[]
  /** How far ahead of it what comes down on the floor lands, and how big a show it is. Whatever falls ahead of it lands where it hurts. */
  lands: Partial<Record<AttackId, [ahead: number, size: number]>>
  /** Its legs while it runs at somebody, laid over the pose. `t` is how long it has run. */
  gallop?(p: P, cycle: number, t: number): void
  /** What it is like after it ran into something. */
  dazed?(p: P, time: number): void
  /** What its stage and the time do to whatever pose it is in. `beat` is how strongly its heart beats just now, from 0 to 1, for one that has one. */
  always?(p: P, stage: 1 | 2, beat: number): void
  /** How far its head follows its hero, as a share, when it is at ease and when it is attacking. */
  gaze: [ease: number, attacking: number]
  /** For one with a heart: when it is heard as it dies, in seconds from the last blow. */
  heart?: number[]
  /** A light inside it, by the joint it burns in, and how bare it is in a pose, from 0 to 1. That much of it falls on the floor ahead. */
  shines?: { from: N; bare(p: P): number }
  /** It lies where it fell, and does not burn away. */
  stays?: true
  /** Bits of light come off it all the time in its second stage. */
  seethes?: true
}

/** On its knees, then down, for a look that has no fall of its own yet. */
export const slump = (rest: Stance): Beat[] => [
  [0, rest],
  [0.8, pose(rest, { hipY: rest.hipY * 0.6, lean: rest.lean + 0.3, nod: rest.nod + 0.4 })],
  [1.7, pose(rest, { hipY: rest.hipY * 0.4, lean: rest.lean + 0.8, nod: rest.nod + 0.8, heat: 0.1 })],
]

/** How far from under it the light of a bare heart reaches, in metres, and how far ahead of it the middle of that is. */
const SHINES = { reach: 12, ahead: 3.2 }
/**
 * What a bare heart throws on the floor. Whoever it has its back to cannot see the heart past its body, but sees the floor on either side of it lit.
 * It is only a picture of light: another light in a scene recompiles every material. A warning under it stays red, as under any effect.
 */
const shine = (color: string) => {
  const uniforms = { uC: { value: new THREE.Color(color) }, uK: { value: 0 } }
  const mesh = new THREE.Mesh(new THREE.CircleGeometry(1, 40).rotateX(-Math.PI / 2), additive(`uniform vec3 uC; uniform float uK;
    void main(){ float r=length(vP.xz), a=atan(vP.x,vP.z+.27);
      // Its ribs stand between the heart and the floor, and its back between the heart and what is behind it.
      float bars=mix(1.,smoothstep(-.35,.25,cos(a*11.)),smoothstep(.12,.4,r)*.5);
      float k=pow(1.-min(r,1.),1.2)*bars*mix(.3,1.,smoothstep(-.9,.2,cos(a)))*uK; if(k<.01) discard;
      gl_FragColor=vec4(uC*1.4,k); }`, uniforms))
  mesh.frustumCulled = false
  return { mesh, strength: uniforms.uK }
}

/** One boss in one skinned mesh, painted with the armour's own materials. */
export class Figure<P extends Posed = Stance> {
  readonly mesh: THREE.SkinnedMesh
  readonly root = new THREE.Group()
  private joints: Joints<string>
  readonly now: P
  /** Its own row of the hero's material, so it needs no shader of its own. 4 marks its pixels, for the outline in `pipeline.ts`. */
  readonly lights = newLit(4)
  private shine: ReturnType<typeof shine> | null = null

  constructor(readonly look: Look<string, P>) {
    this.now = { ...look.rest }
    this.lights.uSeam.value.set(look.colors.glow)
    this.joints = Object.fromEntries(look.joints.map((n) => [n, new THREE.Group()]))
    for (const n of look.limbs) this.joints[n].userData.limb = true
    const all = Object.values(this.joints)
    this.root.add(...all)
    look.build(this.joints, mixPaint(look.colors, look.finish))
    const bones = skeleton(all)
    let own = 0
    const pieces = lift(this.root, (piece, m) => fit(piece, (m as Dye).userData, (own = (own + 0.618) % 1)))
    this.mesh = new THREE.SkinnedMesh(skin(pieces, all, bones.boneInverses), worn(this.lights))
    this.mesh.bind(bones, new THREE.Matrix4())
    this.mesh.frustumCulled = false
    this.mesh.castShadow = this.mesh.receiveShadow = true
    if (look.shines) {
      this.shine = shine(look.colors.aura ?? look.colors.glow)
      this.root.add(this.shine.mesh)
    }
  }

  addTo(scene: THREE.Scene) {
    scene.add(this.root, this.mesh)
    return this
  }

  show(on: boolean) {
    this.mesh.visible = this.root.visible = on
  }

  place(x: number, z: number, facing: number) {
    this.root.position.set(x, 0, z)
    this.root.rotation.y = facing
    this.root.scale.setScalar(this.look.size)
    this.look.solve(this.now, this.joints)
    this.lights.uGlow.value = this.now.heat
    if (this.shine) {
      const { from, bare } = this.look.shines!
      const { mesh, strength } = this.shine
      const { size } = this.look
      mesh.position.set(0, 0.12 / size, this.root.worldToLocal(this.spot(from)).z + SHINES.ahead / size)
      mesh.scale.setScalar(SHINES.reach / size)
      strength.value = bare(this.now) * this.now.heat * 0.5
    }
  }

  joint = (name: string) => this.joints[name]

  /** Where a point on a joint is in the world. */
  spot(joint: string, x = 0, y = 0, z = 0) {
    this.root.updateMatrixWorld(true)
    return new THREE.Vector3(x, y, z).applyMatrix4(this.joints[joint].matrixWorld)
  }
}
