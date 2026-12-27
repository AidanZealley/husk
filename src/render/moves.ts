import * as THREE from 'three'
import type { Blow, BodyKind, Foe } from '../sim/run'
import { AIR, ROLLED } from '../sim/thrown'
import { crouches, foeOverBy, shakes, tumble } from './tumble'
import { specOf } from '../sim/foes'
import { DESIGNS } from './foes'
import { type Body, hash, KEYS, type Model, play, type Pose, ZERO } from './foes/kit'
import { clamp01, mix, smooth, span } from './rig'

/**
 * How every enemy moves. An attack is a list of key poses at fixed times, so contact lands on the frame the
 * simulation says. Whatever pose came before is carried in as an offset that fades out, so nothing ever snaps
 * and nothing ever lags behind.
 */

export function newBody(f: Foe, kind: BodyKind, parts: number, tier = 0): Body {
  return {
    kind, tier, grown: specOf(f).size / specOf({ kind }).size, x: f.x, z: f.z, facing: f.facing, seed: f.phase, cycle: f.phase / 6.29, now: { ...DESIGNS[kind].rest }, carry: { ...ZERO, heat: 0, aura: 0 },
    fade: 0, fadeTime: 1, doing: null, shock: Array.from({ length: 4 }, () => ({ at: 0, v: 0 })), blow: { ahead: -1, side: 0, spin: 0, power: 1 },
    trail: [], robe: [[0, 0, 0], [0, 0, 0], [0, 0, 0]], spin: f.phase, shell: { on: 0, hit: 0 }, shown: Array.from({ length: parts }, () => new THREE.Matrix4()),
  }
}

/** Any blow not listed lands like a cut. */
const POWER: Partial<Record<Blow, number>> = { cut: 1, back: 1.1, slam: 1.9, heave: 1.7, signature: 2, echo: 1.2, thrust: 1.2, blast: 1.8, bolt: 0.55, burst: 1.9, zap: 0.9, burn: 0.12 }

/** Knocks a body in the direction of a blow. */
export function impact(b: Body, blow: Blow, dx: number, dz: number) {
  const s = Math.sin(b.facing)
  const c = Math.cos(b.facing)
  const ahead = dx * s + dz * c
  const side = dx * c - dz * s
  const spin = blow === 'cut' ? -1 : blow === 'back' ? 1 : blow === 'zap' ? (b.seed > 3 ? 1.2 : -1.2) : blow === 'bolt' ? side * 0.8 + (b.seed > 3 ? 0.5 : -0.5) : 0
  const power = POWER[blow] ?? 1
  b.blow = { ahead, side, spin, power }
  const k = DESIGNS[b.kind].loose * power
  b.shock[0].v += ahead * 15 * k
  b.shock[1].v -= side * 15 * k
  b.shock[2].v += spin * 14 * k
  b.shock[3].v -= blow === 'slam' || blow === 'signature' ? 7 : blow === 'bolt' || blow === 'burn' ? 0 : 1.5
}

const FADE: Record<NonNullable<Body['doing']>, number> = { rise: 0.01, move: 0.22, windup: 0.14, strike: 0.03, recover: 0.05, stagger: 0.035, daze: 0.12, thrown: 0.08, stuck: 0.12, dying: 0.12, throes: 0.08 }
const root = new THREE.Matrix4()
const spun = new THREE.Quaternion()
const sway = new THREE.Quaternion()
const AHEAD = new THREE.Vector3(0, 0, 1)
const at = new THREE.Vector3()
const grown = new THREE.Vector3()
const UP = new THREE.Vector3(0, 1, 0)
const want: Pose = { ...ZERO }

/** Works out where every part of an enemy is. With no foe it is dying, `throes` of the way through. Returns where a heavy foot just landed. */
export function pose(b: Body, f: Foe | null, model: Model, time: number, dt: number, warning: number, throes = 0, floor = 0) {
  const spec = f ? specOf(f) : specOf({ kind: b.kind })
  const design = DESIGNS[b.kind]
  const doing = f ? f.action.kind : 'throes'
  const t = f ? f.action.t : 0
  let planted: { x: number; z: number } | null = null
  const { rest } = design
  const speed = f ? Math.hypot(f.vx, f.vz) : 0
  if (f) { b.x = f.x; b.z = f.z; b.facing = f.facing }
  const s = Math.sin(b.facing)
  const c = Math.cos(b.facing)

  switch (doing) {
    case 'throes': play(design.throes!.track, throes, want); break
    case 'rise': play(design.rise, clamp01(t / 0.9), want); break
    case 'windup': {
      const k = clamp01(t / (spec.windup * warning))
      play((f!.action as { again?: true }).again ? design.again! : design.windup, k, want)
      // A tremble near the top is the cue to dodge.
      if (k > 0.6 && k < 0.9) want.hipX += Math.sin(time * 90) * 0.03
      break
    }
    case 'strike': play(design.after, t, want); design.charge?.(want, b); break
    case 'recover': play(design.after, spec.strike + t, want); break
    case 'stagger': Object.assign(want, rest); reel(want, b, clamp01(t / 0.32)); break
    case 'daze':
    case 'stuck':
      // Out on its feet: it lolls and sways, with its lights guttering.
      Object.assign(want, design.daze)
      want.roll += Math.sin(time * 4.2 + b.seed) * 0.13
      want.lean += Math.sin(time * 5.7 + b.seed) * 0.07
      want.cock += Math.sin(time * 4.2 + b.seed - 0.8) * 0.4
      want.heat *= 0.7 + 0.5 * hash(Math.floor(time * 11))
      break
    case 'thrown': {
      // Limbs fly while it tumbles. Then it is on its feet, low, and shakes itself like a wet dog: the head first, and the body after it.
      const loose = 1 - span(t, AIR, ROLLED)
      const low = crouches(t)
      const shake = shakes(t)
      for (const n of KEYS) want[n] = mix(rest[n], design.daze[n], low)
      want.twist += Math.sin(time * 17 + b.seed) * 0.5 * loose + Math.sin(t * 34 - 0.9) * 0.6 * shake
      want.roll += Math.sin(time * 13 + b.seed) * 0.35 * loose + Math.sin(t * 34 - 0.5) * 0.24 * shake
      want.cock += Math.sin(time * 19 + b.seed) * 0.5 * loose + Math.sin(t * 34) * 1.1 * shake
      want.hipY -= 0.12 * low * (1 - loose)
      want.heat *= 0.5 + 0.5 * hash(Math.floor(time * 11))
      break
    }
    case 'move': {
      Object.assign(want, rest)
      const along = speed > 0.05 ? (f!.vx * s + f!.vz * c) / speed : 1
      const side = speed > 0.05 ? (f!.vx * c - f!.vz * s) / speed : 0
      design.walk(want, b, { time, amount: Math.min(1, speed / (spec.speed * 0.7)), ahead: along, side })
    }
  }
  if (f?.heat && doing !== 'windup') design.primed?.(want, f.heat.at, time)
  if (doing === 'move' || (doing === 'strike' && design.charge)) {
    const before = Math.floor(b.cycle * 2)
    b.cycle += (speed * dt) / design.stride
    const now = Math.floor(b.cycle * 2)
    if (design.tread && speed > spec.speed * 0.3 && now !== before) {
      const [x, z] = [design.tread[0] * (now % 2 ? 1 : -1), design.tread[1]]
      planted = { x: x * c + z * s, z: -x * s + z * c }
    }
  }

  const { now, carry } = b
  if (doing !== b.doing) {
    if (b.doing) {
      for (const n of KEYS) carry[n] = now[n] - want[n]
      b.fade = b.fadeTime = FADE[doing]
    }
    b.doing = doing
  }
  b.fade = Math.max(0, b.fade - dt)
  const left = smooth(b.fade / b.fadeTime)
  for (const n of KEYS) now[n] = want[n] + carry[n] * left

  for (const k of b.shock) {
    k.v += (-260 * k.at - 15 * k.v) * dt
    k.at += k.v * dt
  }
  // The shock is laid over the pose for solving only, so it never feeds back into the blend above.
  Object.assign(want, now)
  want.lean += b.shock[0].at
  want.roll += b.shock[1].at
  want.twist += b.shock[2].at
  want.hipY += b.shock[3].at
  want.nod -= b.shock[0].at * 0.7
  want.hipZ += b.shock[0].at * 0.35
  want.hipX -= b.shock[1].at * 0.35
  b.spin += dt * (0.8 + (now.aura - 1) * 9)

  if (design.trails) drift(b, want, s, c, time, dt)
  const { bones } = model
  model.solve(want, b, bones)
  root.compose(at.set(b.x, floor, b.z), spun.setFromAxisAngle(UP, b.facing), grown.setScalar(design.size * b.grown))
  if (f?.action.kind === 'thrown') {
    // A new throw is told by its clock having gone back.
    if (!b.thrown || t < b.thrown.t) b.thrown = { t, fast: speed > 6, bowled: t >= AIR }
    b.thrown.t = t
    const { turn, off } = tumble(f.action.way, foeOverBy(t, b.thrown.fast, b.thrown.bowled), rest.hipY * design.size * b.grown, spec.size * 0.55)
    // The whole of it goes from side to side along its spine, legs and all.
    root.compose(at.add(off), spun.premultiply(turn).multiply(sway.setFromAxisAngle(AHEAD, Math.sin(t * 34 - 0.5) * 0.24 * shakes(t))), grown)
  } else b.thrown = undefined
  for (let i = 0; i < b.shown.length; i++) {
    bones[i].updateMatrix()
    b.shown[i].multiplyMatrices(root, bones[i].matrix)
  }
  return planted
}

/** Thrown back by a hit: the body goes with the blow while the head and arms are left behind. */
function reel(p: Pose, b: Body, t: number) {
  const { ahead, side, spin, power } = b.blow
  const k = (1 - t) ** 1.6 * Math.min(1.3, 0.55 + power * 0.5)
  p.lean += ahead * 1.15 * k - 0.35 * k
  p.roll -= side * 0.75 * k
  p.twist += spin * 0.9 * k
  p.hipZ += ahead * 0.24 * k
  p.hipX += side * 0.24 * k
  p.hipY += 0.08 * k
  p.nod -= ahead * 0.5 * k
  p.cock += side * 0.6 * k
  for (const [h, out] of [['r', -1], ['l', 1]] as const) {
    p[`${h}x`] += (out * 0.35 - side * 0.35 - spin * 0.25) * k
    p[`${h}y`] += 0.55 * k
    p[`${h}z`] -= ahead * 0.4 * k
  }
  p.el += 0.9 * k
  p.az -= spin * 0.8 * k
  // One foot is caught behind and skids.
  p.frz += ahead * 0.42 * k
  p.frx += side * 0.3 * k
  p.fry += 0.16 * k
  p.heat = 1 + k
}

const LINK = [0.36, 0.33, 0.3]
/** The robe hangs from the waist in the world, so it trails behind a glide and swings through a stop. */
function drift(b: Body, p: Pose, s: number, c: number, time: number, dt: number) {
  const size = DESIGNS[b.kind].size * b.grown
  let x = b.x + (p.hipX * c + p.hipZ * s) * size
  let y = p.hipY * size
  let z = b.z + (p.hipZ * c - p.hipX * s) * size
  for (let i = 0; i < 3; i++) {
    const n = (b.trail[i] ??= [x, y - LINK[i] * size, z])
    const k = 1 - Math.exp(-dt * [11, 7.5, 5.5][i])
    const sway = time * 1.9 + b.seed - i * 0.9
    n[0] += (x + Math.sin(sway) * 0.07 * (i + 1) - n[0]) * k
    n[1] += (y - LINK[i] * size - n[1]) * k
    n[2] += (z + Math.cos(sway * 0.8) * 0.07 * (i + 1) - n[2]) * k
    // Hanging cloth can swing out but never above the tier that holds it.
    const [dx, dy, dz] = [n[0] - x, Math.min(-0.16, n[1] - y), n[2] - z]
    const l = (LINK[i] * size) / Math.hypot(dx, dy, dz)
    n[0] = x += dx * l
    n[1] = y += dy * l
    n[2] = z += dz * l
    b.robe[i][0] = ((x - b.x) * c - (z - b.z) * s) / size
    b.robe[i][1] = y / size
    b.robe[i][2] = ((x - b.x) * s + (z - b.z) * c) / size
  }
}
