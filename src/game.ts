import { WEAPONS, type WeaponKind } from './actors'
import type { World } from './worlds'

/**
 * The simulation. `Game` is the only writer of everything below; views read it and drain `events`.
 * Nothing here knows about rendering, so the same step could run headless.
 */
export type Intent = {
  move: { x: number; z: number }
  /** Click mode: walk here until reached. */
  goto: { x: number; z: number } | null
  aim: { x: number; z: number }
  attack: boolean
  shoot: boolean
  dash: boolean
}
type Foe = { id: number; x: number; z: number; vx: number; vz: number; hp: number; flash: number; facing: number; dead: number; phase: number }
type Bolt = { x: number; z: number; vx: number; vz: number; life: number }
type Drop = { x: number; z: number; t: number; weapon: WeaponKind; color: string }
export type GameEvent =
  | { type: 'hit'; x: number; z: number; dx: number; dz: number; kill: boolean }
  | { type: 'swing' | 'dash' | 'shot'; x: number; z: number }
  | { type: 'equip'; x: number; z: number; weapon: WeaponKind; color: string }

export const TUNE = {
  speed: 6.4, accel: 60, dashSpeed: 22, dashTime: 0.15, dashCooldown: 0.42,
  swingTime: [0.26, 0.26, 0.42], swingLunge: [5, 5, 8], reach: 2.7, knock: [7, 7, 15], hitstop: [0.045, 0.045, 0.1],
  boltSpeed: 22, shotGap: 0.16, foeSpeed: 2.1,
}

export class Game {
  hero = { x: 0, z: 0, vx: 0, vz: 0, facing: Math.PI / 4, stride: 0, speed: 0, dash: 0, swing: 1, combo: 2, gun: 0 }
  foes: Foe[] = []
  bolts: Bolt[] = []
  drops: Drop[] = []
  events: GameEvent[] = []
  time = 0
  private freeze = 0
  private dashT = 0
  private dashWait = 0
  private dashDir = { x: 0, z: 1 }
  private shotWait = 0
  private comboWindow = 0
  private struck = new Set<number>()
  private kills = 0

  constructor(private world: World) {
    this.hero.x = this.hero.z = 3.1
    for (let i = 0; i < 7; i++) this.foes.push(this.spawn(i))
  }

  private spawn(id: number): Foe {
    const a = Math.random() * Math.PI * 2
    const r = this.world.radius * (0.65 + Math.random() * 0.3)
    return { id, x: Math.sin(a) * r, z: Math.cos(a) * r, vx: 0, vz: 0, hp: 4, flash: 0, facing: 0, dead: 0, phase: Math.random() * 6 }
  }

  step(dt: number, i: Intent) {
    this.time += dt
    if (this.freeze > 0) {
      this.freeze -= dt
      return
    }
    const h = this.hero
    const aimX = i.aim.x - h.x
    const aimZ = i.aim.z - h.z
    const aimLen = Math.hypot(aimX, aimZ) || 1
    let mx = i.move.x
    let mz = i.move.z
    if (i.goto) {
      const dx = i.goto.x - h.x
      const dz = i.goto.z - h.z
      const d = Math.hypot(dx, dz)
      if (d > 0.15) { mx = dx / d; mz = dz / d }
    }
    const ml = Math.hypot(mx, mz)
    if (ml > 1) { mx /= ml; mz /= ml }

    this.dashWait -= dt
    this.shotWait -= dt
    this.comboWindow -= dt
    h.gun = Math.max(0, h.gun - dt)

    if (i.dash && this.dashWait <= 0) {
      this.dashDir = ml > 0.1 ? { x: mx / Math.min(1, ml), z: mz / Math.min(1, ml) } : { x: aimX / aimLen, z: aimZ / aimLen }
      this.dashT = TUNE.dashTime
      this.dashWait = TUNE.dashCooldown
      h.swing = 1 // dash always cancels a swing
      this.events.push({ type: 'dash', x: h.x, z: h.z })
    }
    const swinging = h.swing < 1
    if (i.attack && !swinging && this.dashT <= 0) {
      h.combo = this.comboWindow > 0 ? (h.combo + 1) % 3 : 0
      h.swing = 0
      h.facing = Math.atan2(aimX, aimZ)
      this.struck.clear()
      const l = TUNE.swingLunge[h.combo]
      h.vx = (aimX / aimLen) * l
      h.vz = (aimZ / aimLen) * l
      this.events.push({ type: 'swing', x: h.x, z: h.z })
    }
    if (i.shoot && this.shotWait <= 0 && this.dashT <= 0 && h.swing >= 1) {
      this.shotWait = TUNE.shotGap
      h.gun = 0.35
      h.facing = Math.atan2(aimX, aimZ)
      const s = (Math.random() - 0.5) * 0.09
      const a = h.facing + s
      this.bolts.push({ x: h.x + Math.sin(a) * 0.7, z: h.z + Math.cos(a) * 0.7, vx: Math.sin(a) * TUNE.boltSpeed, vz: Math.cos(a) * TUNE.boltSpeed, life: 0.8 })
      this.events.push({ type: 'shot', x: h.x + Math.sin(a), z: h.z + Math.cos(a) })
    }

    if (this.dashT > 0) {
      this.dashT -= dt
      h.vx = this.dashDir.x * TUNE.dashSpeed
      h.vz = this.dashDir.z * TUNE.dashSpeed
      h.facing = Math.atan2(h.vx, h.vz)
      if (this.dashT <= 0) { h.vx *= 0.3; h.vz *= 0.3 }
    } else {
      const slow = h.swing < 1 ? 0.25 : h.gun > 0 ? 0.65 : 1
      const k = Math.min(1, (TUNE.accel * dt) / TUNE.speed)
      h.vx += (mx * TUNE.speed * slow - h.vx) * k
      h.vz += (mz * TUNE.speed * slow - h.vz) * k
      if (ml > 0.1 && h.swing >= 1 && h.gun <= 0) h.facing = turn(h.facing, Math.atan2(mx, mz), dt * 16)
    }
    h.dash += ((this.dashT > 0 ? 1 : 0) - h.dash) * Math.min(1, dt * 22)
    h.x += h.vx * dt
    h.z += h.vz * dt
    this.contain(h, 0.4)
    h.speed = Math.hypot(h.vx, h.vz)
    h.stride += h.speed * dt * 1.9

    if (h.swing < 1) {
      h.swing = Math.min(1, h.swing + dt / TUNE.swingTime[h.combo])
      if (h.swing >= 1) this.comboWindow = 0.35
      if (h.swing > 0.12 && h.swing < 0.75)
        for (const f of this.foes) {
          if (f.dead > 0 || this.struck.has(f.id)) continue
          const dx = f.x - h.x
          const dz = f.z - h.z
          const d = Math.hypot(dx, dz)
          const off = Math.abs(wrap(Math.atan2(dx, dz) - h.facing))
          if (d > TUNE.reach + 0.3 || (h.combo !== 2 && d > 0.8 && off > 1.5)) continue
          this.struck.add(f.id)
          this.hurt(f, dx / (d || 1), dz / (d || 1), h.combo === 2 ? 3 : 1, TUNE.knock[h.combo], TUNE.hitstop[h.combo])
        }
    }

    for (const b of this.bolts) {
      b.x += b.vx * dt
      b.z += b.vz * dt
      b.life -= dt
      if (this.world.blockers.some((o) => Math.hypot(o.x - b.x, o.z - b.z) < o.r * 0.8)) {
        b.life = 0
        this.events.push({ type: 'hit', x: b.x, z: b.z, dx: -b.vx / 30, dz: -b.vz / 30, kill: false })
      }
      for (const f of this.foes)
        if (b.life > 0 && !f.dead && Math.hypot(f.x - b.x, f.z - b.z) < 0.65) {
          b.life = 0
          this.hurt(f, b.vx / TUNE.boltSpeed, b.vz / TUNE.boltSpeed, 0.7, 3, 0)
        }
    }
    this.bolts = this.bolts.filter((b) => b.life > 0)

    this.foes = this.foes.map((f) => {
      if (f.dead > 0) {
        f.dead -= dt
        return f.dead <= 0 ? this.spawn(f.id) : f
      }
      const dx = h.x - f.x
      const dz = h.z - f.z
      const d = Math.hypot(dx, dz) || 1
      const want = d > 2 ? TUNE.foeSpeed : d < 1.5 ? -1.5 : 0
      const side = Math.sin(this.time * 0.9 + f.phase) * 1.2
      const k = Math.min(1, dt * 5)
      f.vx += ((dx / d) * want + (dz / d) * side - f.vx) * k
      f.vz += ((dz / d) * want - (dx / d) * side - f.vz) * k
      for (const o of this.foes) {
        const ox = f.x - o.x
        const oz = f.z - o.z
        const q = Math.hypot(ox, oz)
        if (o !== f && !o.dead && q < 1.2 && q > 0) { f.vx += (ox / q) * 12 * dt; f.vz += (oz / q) * 12 * dt }
      }
      f.x += f.vx * dt
      f.z += f.vz * dt
      f.facing = turn(f.facing, Math.atan2(dx, dz), dt * 6)
      f.flash = Math.max(0, f.flash - dt)
      this.contain(f, 0.5)
      return f
    })

    this.drops = this.drops.filter((d) => {
      d.t += dt
      if (d.t < 0.5 || Math.hypot(d.x - h.x, d.z - h.z) > 1) return true
      this.events.push({ type: 'equip', x: d.x, z: d.z, weapon: d.weapon, color: d.color })
      return false
    })
  }

  private hurt(f: Foe, dx: number, dz: number, damage: number, knock: number, stop: number) {
    f.hp -= damage
    f.flash = 0.09
    f.vx = dx * knock
    f.vz = dz * knock
    const kill = f.hp <= 0
    this.freeze = Math.max(this.freeze, kill ? Math.max(stop, 0.06) : stop)
    this.events.push({ type: 'hit', x: f.x, z: f.z, dx, dz, kill })
    if (!kill) return
    f.dead = 2.5
    if (++this.kills % 5 === 2) {
      const n = Math.floor(this.kills / 5)
      this.drops.push({ x: f.x, z: f.z, t: 0, weapon: WEAPONS[(n + 1) % 3], color: this.world.loot[(n + 1) % this.world.loot.length] })
    }
  }

  private contain(o: { x: number; z: number }, r: number) {
    for (const b of this.world.blockers) {
      const dx = o.x - b.x
      const dz = o.z - b.z
      const d = Math.hypot(dx, dz) || 1e-3
      if (d < b.r + r) { o.x = b.x + (dx / d) * (b.r + r); o.z = b.z + (dz / d) * (b.r + r) }
    }
    const d = Math.hypot(o.x, o.z)
    if (d > this.world.radius - r) { o.x *= (this.world.radius - r) / d; o.z *= (this.world.radius - r) / d }
    // The wilds' cliff edge runs across the bottom of the screen.
    const down = (o.x + o.z) * Math.SQRT1_2
    if (down > 7.2) { o.x -= (down - 7.2) * Math.SQRT1_2; o.z -= (down - 7.2) * Math.SQRT1_2 }
  }
}

const wrap = (a: number) => ((((a + Math.PI) % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2)) - Math.PI
const turn = (from: number, to: number, k: number) => from + wrap(to - from) * Math.min(1, k)
