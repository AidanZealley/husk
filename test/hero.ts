import { createServer } from 'vite'
import type { Vec } from '../src/sim/math.ts'
import type { Input, Shot } from '../src/sim/run.ts'
import type { SignatureId } from '../src/sim/weapons.ts'
import { OPEN } from './open.ts'

/**
 * Plays the hero through the real simulation with nothing drawn, and reads where their joints are. The renderer's files are written for
 * a bundler, so Vite loads them.
 */
const server = await createServer({ configFile: false, logLevel: 'error', appType: 'custom', server: { middlewareMode: true, hmr: false, ws: false, watch: null }, optimizeDeps: { noDiscovery: true, include: [] } })
const load = <T>(path: string) => server.ssrLoadModule(path) as Promise<T>
const { HeroView } = await load<typeof import('../src/render/hero.ts')>('/src/render/hero.ts')
const { motion } = await load<typeof import('../src/render/motions.ts')>('/src/render/motions.ts')
const { classesOf } = await load<typeof import('../src/render/arms/catalogue.ts')>('/src/render/arms/catalogue.ts')
const { Flights } = await load<typeof import('../src/render/flights.ts')>('/src/render/flights.ts')
export const { barrelOf, ARSENAL, wield } = await load<typeof import('../src/render/arms/index.ts')>('/src/render/arms/index.ts')
export { Flights }
const { outfit } = await load<typeof import('../src/render/gear/index.ts')>('/src/render/gear/index.ts')
const { step } = await load<typeof import('../src/sim/step.ts')>('/src/sim/step.ts')
const { newRun, STEP } = await load<typeof import('../src/sim/run.ts')>('/src/sim/run.ts')
const { defaultTune } = await load<typeof import('../src/sim/tune.ts')>('/src/sim/tune.ts')
const THREE = await import('three')
await server.close()

export const TUNE = defaultTune()
export type Act = [seconds: number, input: Partial<Input> & { move?: Vec; /** Struck as it begins. */ hurt?: boolean }]
export type Case = { way: 'now' | 'a' | 'b'; /** How far down the blade points at rest under B. */ low?: 15 | 25 | 35; weapon?: string; gun?: string; set?: string; heads?: number; near?: number; fps?: number; /** How far ahead an enemy stands that takes a lot of killing. */ foe?: number; /** Another than the weapon's own. */ signature?: SignatureId }
type V = InstanceType<typeof THREE.Vector3>
export type Frame = {
  t: number; act: string; /** Which blow, and how far through it. */ blow?: { n: number; t: number }; /** How many seconds into gathering or a signature. */ held?: number; speed: number; hero: Vec & { facing: number }
  /** Degrees between the blade and the forearm, and the way the blade points from the chest. */
  wrist: number; blade: V
  /** How far the left hand is from the grip it should have. */ slip: number
  tip: V; hand: V; head: V; chest: V; hips: V
  /** The gun: where its grip is, which way it points and its top faces, the left hand and the way ahead of the chest, and how far it is on the hip. */
  gun: { at: V; way: V; top: V; hand: V; ahead: V; holstered: number }
  /** The end of its barrel, the shots as drawn and where they truly are, and the enemy. */
  barrel: V; shots: ReturnType<InstanceType<typeof Flights>['draw']> & { true: Shot[] }; foe?: Vec
  /** `down` says a foot is standing on the floor, by the hero's own account where they have one. */
  feet: { down: boolean; ball: V; ankle: V; knee: V; hip: V }[]
}

/** Plays what the player does, one act after another, and returns each drawn frame. */
export function play({ way, low = 25, weapon = 'worn', gun = 'old', set = 'leather', heads = 6.24, near = 0, fps = 60, foe, signature }: Case, acts: Act[]) {
  Object.assign(motion, { way, low })
  const arms = { weapon, gun } as Parameters<typeof classesOf>[0]
  const hero = new HeroView(new THREE.Scene())
  hero.wear(outfit(set as Parameters<typeof outfit>[0]).look, arms, heads)
  const run = newRun(OPEN, 3, TUNE, { ...classesOf(arms), ...(signature && { signature }) })
  run.groups.forEach((g) => Object.assign(g, { t: 1e9 }))
  Object.assign(run.heroes[0], { x: 0, z: 0, facing: 0, hp: 1e6, safe: 0 })
  if (foe !== undefined) run.foes = [{ id: 900, group: 0, kind: 'husk', x: 0, z: foe, vx: 0, vz: 0, facing: Math.PI, hp: 1e6, full: 1e6, flash: 0, held: 0, quarry: 0, wait: 1e9, phase: 0, action: { kind: 'daze', t: 0, time: 1e9 } }]
  const flights = new Flights()
  const joints = (hero as unknown as { joints: Record<string, InstanceType<typeof THREE.Group>>; root: InstanceType<typeof THREE.Group>; size: { f: { foot: number }; ankle: number; fore: number }; shown: { both: number; draw: number }; pose_: { both: number; draw: number }; stride: { places: { planted?: boolean }[] } })
  const long = classesOf(arms).weapon === 'heavy' ? 2.15 : 1.9
  const frames: Frame[] = []
  let [t, due] = [0, 0]
  const everyStep = [[1.5, {}] as Act, ...acts]
  for (const [seconds, input] of everyStep)
    for (let i = 0; i < Math.round(seconds / STEP); i++) {
      const h = run.heroes[0]
      if (input.hurt && !i) h.action = { kind: 'hurt', t: 0 }
      step(run, [{ move: { x: 0, z: 0 }, goto: null, aim: { x: h.x + Math.sin(h.facing) * 9, z: h.z + Math.cos(h.facing) * 9 }, attack: false, shoot: false, dash: false, ...input, ...(input.aim && { aim: { x: h.x + input.aim.x * 90, z: h.z + input.aim.z * 90 } }) } as Input], TUNE)
      h.ammo = 8
      flights.hear(run.events)
      t += STEP
      if ((due += STEP) < 1 / fps - 1e-9) continue
      hero.pose(h, t, h.held > 0 ? 0 : due, TUNE.reach, { near, at: null })
      const shots = flights.draw(run, due, () => hero.barrel(new THREE.Vector3()))
      due = 0
      joints.root.updateMatrixWorld(true)
      const at = (n: string, x = 0, y = 0, z = 0) => joints.joints[n as never] && new THREE.Vector3(x, y, z).applyMatrix4((joints.joints as Record<string, InstanceType<typeof THREE.Group>>)[n].matrixWorld)
      const way_ = (a: V, b: V) => b.clone().sub(a).normalize()
      const [hand, tip] = [at('hand'), at('hand', 0, 0, long)]
      const chest = (joints.joints as Record<string, InstanceType<typeof THREE.Group>>).chest
      frames.push({
        t: t - 1.5, act: h.action.kind, blow: h.action.kind === 'swing' ? { n: h.action.n, t: h.action.t } : undefined, held: h.action.kind === 'charge' || h.action.kind === 'signature' ? h.action.t : undefined, speed: Math.hypot(h.vx, h.vz), hero: { x: h.x, z: h.z, facing: h.facing },
        wrist: THREE.MathUtils.radToDeg(way_(hand, tip).angleTo(way_(at('foreR'), at('foreR', 0, 0, 1)))),
        blade: way_(hand, tip).applyQuaternion(chest.getWorldQuaternion(new THREE.Quaternion()).invert()),
        gun: { at: at('gun'), way: way_(at('gun'), at('gun', 0, 0, 1)), top: way_(at('gun'), at('gun', 0, 1, 0)), hand: at('foreL', 0, 0, joints.size.fore), ahead: way_(at('chest').setY(0), at('chest', 0, 0, 1).setY(0)), holstered: (({ both, draw }) => both * (1 - draw))(way === 'now' ? joints.pose_ : joints.shown) },
        barrel: hero.barrel(new THREE.Vector3()), shots: { ...shots, true: run.shots.map((s) => ({ ...s })) }, foe: run.foes[0] && { x: run.foes[0].x, z: run.foes[0].z },
        slip: hero.slip, tip, hand, head: at('head'), chest: at('chest'), hips: at('hips'),
        feet: ['L', 'R'].map((s, i) => ({ down: way === 'now' ? at(`foot${s}`).y < .006 : !!joints.stride.places[i].planted, ball: at(`foot${s}`, 0, 0, .13 * joints.size.f.foot), ankle: at(`foot${s}`, 0, joints.size.ankle, 0), knee: at(`shin${s}`), hip: at(`thigh${s}`) })),
      })
    }
  return frames.filter((f) => f.t >= 0)
}
