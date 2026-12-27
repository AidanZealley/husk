import { type Area, CELL, cellAt, middle, type Plan } from './area.ts'
import { isBoss, specOf, touches } from './foes.ts'
import { AIR, HERO_UP, isAloft, type Thrown } from './thrown.ts'
import { dist, type Vec } from './math.ts'
import { beginsRound, lullBefore } from './rounds.ts'
import { type Blow, emit, type Foe, type Hero, type Run, type RunEvent } from './run.ts'
import { open, parted, sees, toward } from './space.ts'
import type { Tune } from './tune.ts'
import { SIGNATURES } from './weapons.ts'

/**
 * Ground on two levels. Which level a body is on follows from where it stands, so nobody keeps it: `Plan.level` has 1 for a raised cell,
 * 0.5 for stairs and 0 for the floor. The edge between a raised cell and the floor is a wall to whoever walks, from both sides (`parts` in
 * `space.ts`). It has a brittle barrier until something breaks that, and `run.broken`, which only this file writes, says where.
 * Then whoever is thrown, dashes or charges over it falls to the floor below, and is hurt by it, friend or foe.
 */

/** Treads in the length of a cell, how long every flight of stairs is in cells, and how high each tread is. */
const [TREADS, LONG, RISE] = [4, 3, 0.13]
const STEPS = TREADS * LONG + 1
/** How high the raised ground is. */
export const HIGH = RISE * STEPS

/** The cell on the other side of one of the four edges of a cell. */
const beyond = ({ cols }: Plan, cell: number, side: number) => cell + [1, cols, -1, -cols][side]
/** Which way is out over an edge. */
const OUT: readonly Vec[] = [{ x: 1, z: 0 }, { x: 0, z: 1 }, { x: -1, z: 0 }, { x: 0, z: -1 }]
const edgeOf = (cell: number, side: number) => cell * 4 + side

/** Whether there is a drop over that side of a cell. */
function drops(plan: Plan, cell: number, side: number) {
  const out = beyond(plan, cell, side)
  return plan.level?.[cell] === 1 && !plan.solid[out] && plan.level[out] === 0
}
/** Every edge with a barrier on it, as long as that is whole: the number `run.broken` knows it by, its middle and the way out over it. */
export const edges = (plan: Plan): { id: number; at: Vec; out: Vec }[] => (plan.level ?? []).flatMap((_, cell) => OUT.flatMap((out, side) => {
  if (!drops(plan, cell, side)) return []
  const { x, z } = middle(plan, cell)
  return [{ id: edgeOf(cell, side), at: { x: x + (out.x * CELL) / 2, z: z + (out.z * CELL) / 2 }, out }]
}))

/** The force it takes to break a length of barrier, and something small. `brittleness` multiplies every force that breaks things. */
const [RAIL, SMALL] = [8, 2]
/** How many lengths on either side of the one struck go with it, or less than none if even that one holds. */
const reach = (force: number, cost: number) => Math.floor((force / cost - 1) / 2)

type Impact = { cell: number; side: number; from: Vec; dx: number; dz: number; speed: number; force: number }
function smash(run: Run, plan: Plan, { cell, side, from, dx, dz, speed, force }: Impact, brittle: number) {
  const radius = reach(force * brittle, RAIL)
  const id = edgeOf(cell, side)
  if (radius < 0 || run.broken.includes(id)) return
  run.broken.push(id)
  const along = beyond(plan, 0, (side + 1) % 4)
  for (const step of [along, -along]) for (let i = 1; i <= radius; i++) {
    const next = cell + step * i
    if (!drops(plan, next, side) || OUT.some((_, s) => s !== side && drops(plan, next, s))) break
    const other = edgeOf(next, side)
    if (!run.broken.includes(other)) run.broken.push(other)
  }
  const { x, z } = middle(plan, cell)
  const out = OUT[side]
  emit(run, { type: 'smash', x: out.x ? x + out.x * CELL / 2 : from.x, z: out.z ? z + out.z * CELL / 2 : from.z, dx, dz, speed })
  return id
}

/** How fast something has to go towards an edge to go over it. */
const OVER = 1.5
/** The fastest anyone flies, which is a charge. */
const FASTEST = 13
/** The fastest a hero does. A dash is far quicker, but it ends at the edge, and what is left is a jump down. */
const JUMP = 6
/** Sends a body that is `thrown`, or meant to, over the edge it has come to, with the speed it has, if nothing whole is in the way. A charge goes through what is. */
function goesOver(run: Run, o: Vec & { vx: number; vz: number }, size: number, charging: boolean, fastest = FASTEST, brittle = 1): Thrown | null {
  const { shape } = run.area
  if (shape.kind !== 'plan' || !shape.level) return null
  const cell = cellAt(shape, o)
  if (shape.level[cell] !== 1) return null
  const mid = middle(shape, cell)
  for (const [side, out] of OUT.entries()) {
    const left = CELL / 2 - ((o.x - mid.x) * out.x + (o.z - mid.z) * out.z)
    // A little before it touches, or whoever charges would have run into it already.
    if (left > size + 0.12 || o.vx * out.x + o.vz * out.z < OVER || !drops(shape, cell, side)) continue
    if (charging) {
      const speed = Math.hypot(o.vx, o.vz)
      smash(run, shape, { cell, side, from: o, dx: o.vx / speed, dz: o.vz / speed, speed, force: speed * 2.4 }, brittle)
    }
    if (!run.broken.includes(edgeOf(cell, side))) continue
    const clear = left + size + 0.05
    // Fast enough to be clear of the edge before landing, however slow the push.
    const slows = Math.min(1, fastest / Math.hypot(o.vx, o.vz))
    const speed = Math.max(clear / (AIR * 0.9), (o.vx * out.x + o.vz * out.z) * slows)
    const free = clear / speed
    const aside = { x: out.x ? 0 : o.vx * slows, z: out.z ? 0 : o.vz * slows }
    // Straight out where going aslant would end in a wall.
    const go = [1, 0].map((k) => ({ vx: out.x * speed + aside.x * k, vz: out.z * speed + aside.z * k })).find(({ vx, vz }) => {
      const down = { x: o.x + vx * free, z: o.z + vz * free }
      return open(run.area, down) && shape.level![cellAt(shape, down)] === 0
    })
    if (!go) continue
    Object.assign(o, go)
    return { kind: 'thrown', t: 0, way: Math.atan2(go.vx, go.vz), free }
  }
  return null
}

/** Whoever came to an edge in a way that takes them over it falls. Ask before walls push anyone back, which they do to nobody who is still on the way over. */
export function heroOver(run: Run, h: Hero) {
  const { kind } = h.action
  const thrown = kind === 'dash' || kind === 'hurt' ? goesOver(run, h, 0.4, false, JUMP) : null
  if (thrown) Object.assign(h, { action: thrown, buffer: null, safe: Math.max(h.safe, HERO_UP) })
}
/** Whether somebody is still over the ground they were thrown from. */
export const isLeaving = ({ action }: Hero | Foe) => action.kind === 'thrown' && action.t < action.free
export function foeOver(run: Run, f: Foe, charges: boolean, brittle: number) {
  const { kind } = f.action
  const spec = specOf(f)
  if (spec.flies || spec.bound || isBoss(f) || !(kind === 'stagger' || kind === 'daze' || (kind === 'thrown' && !isAloft(f.action)) || (kind === 'strike' && charges))) return
  const thrown = goesOver(run, f, spec.size, kind === 'strike', FASTEST, brittle)
  if (thrown) f.action = thrown
}
/** Blows that throw people, and so break what is behind them. */
export const STRONG: readonly Blow[] = ['slam', 'heave', 'signature', 'blast', 'burst']
/** How far behind whoever was struck. */
const BEHIND = 2.6
/** How long into the breather before a round everything is mended, so that the last of the fight is over first. */
const SETTLED = 0.8
/** Whether something so wide around `p` lies in the way of a blow, asked as it is of enemies. */
type Meets = (p: Vec, size: number) => boolean
/** Clutter offers no resistance to the blade, shot or body passing through it. */
export function breakClutter(run: Run, from: Vec, meets: Meets, speed: number, brittle: number) {
  const { shape } = run.area
  if (shape.kind !== 'plan' || !shape.clutter || reach(speed * brittle, SMALL) < 0) return
  for (const { id, at, material } of shape.clutter) {
    if (run.broken.includes(id) || !meets(at, 0.32) || parted(run.area, from, at) || !sees(run.area, from, at)) continue
    const dir = toward(from, at) ?? { x: 0, z: 1 }
    run.broken.push(id)
    emit(run, { type: 'smash', ...at, material, speed, dx: dir.x, dz: dir.z })
  }
}

/** Every whole length of barrier a blow meets, the nearest first, each at the point of it that is nearest. */
function met(run: Run, plan: Plan, from: Vec, meets: Meets) {
  return edges(plan).flatMap(({ id, at, out }) => {
    if (run.broken.includes(id)) return []
    const along = Math.max(-CELL / 2, Math.min(CELL / 2, (from.x - at.x) * out.z + (from.z - at.z) * out.x))
    const p = { x: at.x + out.z * along, z: at.z + out.x * along }
    // On the raised side of it, where it stands.
    const foot = { x: p.x - out.x * 0.3, z: p.z - out.z * 0.3 }
    return meets(p, 0.15) && sees(run.area, from, foot) ? [{ id, out, p, foot, far: dist(from, p) }] : []
  }).sort((a, b) => a.far - b.far)
}
const isLevelled = (area: Area): area is Area & { shape: Plan & { level: number[] } } => area.shape.kind === 'plan' && !!area.shape.level

/** A heavy blow strikes the barrier itself, whether or not it catches anybody: one gap, where it is nearest. No hand reaches up from the floor below. */
export function breakBarrier(run: Run, from: Vec, meets: Meets, force: number, brittle: number) {
  if (!isLevelled(run.area)) return
  const at = met(run, run.area.shape, from, meets).find(({ foot }) => !parted(run.area, from, foot))
  const dir = at && (toward(from, at.p) ?? at.out)
  if (at) smash(run, run.area.shape, { cell: at.id >> 2, side: at.id & 3, from: at.p, dx: dir!.x, dz: dir!.z, speed: force, force }, brittle)
}
/** What goes out along the floor takes every length that stands across its way, and none that it only runs along. */
export function breakAcross(run: Run, from: Vec, meets: Meets, facing: number, force: number, brittle: number) {
  if (!isLevelled(run.area)) return
  const [dx, dz] = [Math.sin(facing), Math.cos(facing)]
  for (const { id, out, p, foot } of met(run, run.area.shape, from, meets))
    if (dx * out.x + dz * out.z > 0.5 && !parted(run.area, from, foot)) smash(run, run.area.shape, { cell: id >> 2, side: id & 3, from: p, dx, dz, speed: force, force }, brittle)
}
/** The force of the fists of whoever is too heavy to be pushed about. */
const FISTS = 16
/** The force of an explosion at its middle. Half of it is left at the rim. */
const BLAST = 22
/** An explosion takes every length it is strong enough for, from above or below. */
export function blowUp(run: Run, at: Vec, size: number, brittle: number) {
  if (!isLevelled(run.area)) return
  const meets: Meets = (p, wide) => dist(at, p) < size + wide
  breakClutter(run, at, meets, BLAST / 2, brittle)
  const broken = met(run, run.area.shape, at, meets).filter(({ far }) => BLAST * (1 - far / size / 2) * brittle >= RAIL)
  if (!broken.length) return
  const [{ p, out }] = broken
  const dir = toward(at, p) ?? out
  run.broken.push(...broken.map(({ id }) => id))
  emit(run, { type: 'smash', ...p, dx: dir.x, dz: dir.z, speed: BLAST })
}

/** What the blow of a heavy attack meets as it lands, by the part of it that is told. Whatever goes out along the floor breaks things on its way instead. */
function meetsOf(e: Extract<RunEvent, { type: 'part' }>): Meets | null {
  const spec = SIGNATURES[e.signature]
  const [x, z] = [Math.sin(e.facing), Math.cos(e.facing)]
  const round = (at: Vec, size: number): Meets => (p, wide) => dist(at, p) < size + wide
  if (e.part === 'open') return lineOf(e, e.facing, spec.far, e.size)
  if (e.part === 'land' && spec.kind === 'leap') return round({ x: e.x + x * spec.ahead, z: e.z + z * spec.ahead }, spec.shakes)
  // Until its last turn a Millstone only jostles.
  if (e.part === 'rip' || e.part === 'ring' || (e.part === 'turn' && spec.kind === 'turns' && e.n >= spec.turns.length - 1)) return round(e, e.size)
  return null
}
/** The line a hero has just run, `far` long, to where they stand now. */
export const lineOf = (end: Vec, facing: number, far: number, wide: number): Meets => (p, size) => {
  const [x, z] = [Math.sin(facing), Math.cos(facing)]
  const along = (p.x - end.x) * x + (p.z - end.z) * z
  return along > -far - size && along < 1 + size && Math.abs((p.x - end.x) * z - (p.z - end.z) * x) < wide + size
}

/** Barriers break where a strong blow strikes them or throws somebody at them, also if that was the end of them, and stand again before every round. */
export function moveBarriers(run: Run, tune: Tune) {
  if (!isLevelled(run.area)) return
  const { shape } = run.area
  const { brittleness: brittle } = tune
  const [now] = run.groups
  if (run.broken.length && now?.kind === 'lull' && beginsRound(now.wave + 1) && now.t < lullBefore(now.wave + 1) - SETTLED) {
    run.broken = []
    emit(run, { type: 'mend', ...run.area.groups[0].at })
  }
  for (const f of run.foes) if (f.action.kind === 'strike' && specOf(f).reach)
    breakClutter(run, f, p => touches(f, p), Math.max(7, specOf(f).lunge), brittle)
  for (const body of [...run.heroes, ...run.foes]) if (body.action.kind === 'thrown')
    breakClutter(run, body, (p, size) => dist(body, p) < size + ('quarry' in body ? specOf(body).size : 0.4), 9, brittle)
  for (const e of [...run.events]) {
    if (e.type === 'blast') blowUp(run, e, e.size, brittle)
    if (e.type === 'slam' || (e.type === 'part' && ['turn', 'rip', 'ring', 'land'].includes(e.part))) breakClutter(run, e, (p, size) => dist(e, p) < e.size + size, 12, brittle)
    if (e.type === 'hit' || e.type === 'kill') breakClutter(run, e, (p, size) => dist(e, p) < size + 0.45, 8, brittle)
  }
  const contacts = new Map<string, Impact & { hero?: number; target: number }>()
  for (const e of run.events) {
    if ((e.type !== 'hit' && e.type !== 'kill') || !STRONG.includes(e.blow)) continue
    const speed = e.push ?? 0
    const key = e.hero + '/' + e.blow
    function offer(cell: number, side: number, from: Vec, dx: number, dz: number) {
      if (run.broken.includes(edgeOf(cell, side))) return
      const old = contacts.get(key)
      if (!old || speed > old.force) contacts.set(key, { cell, side, from, dx, dz, speed, force: speed, hero, target })
    }
    const hero = e.hero, target = e.id
    // A glancing blow against the rail carries the body out as well as along it.
    // Keep the sideways part, and leave a blow aimed back inland alone.
    const here = cellAt(shape, e)
    // Use the whole cell along the drop. At a corner prefer the face the blow points through.
    let side = -1, best = -0.25
    for (const [i, out] of OUT.entries()) {
      const dot = e.dx * out.x + e.dz * out.z
      if (dot > best && drops(shape, here, i)) { side = i; best = dot }
    }
    if (side >= 0) {
      const out = OUT[side]
      const f = run.foes.find(f => f.id === e.id)
      const dx = out.x || e.dx * 0.55, dz = out.z || e.dz * 0.55
      const length = Math.hypot(dx, dz)
      if (f && (f.action.kind === 'stagger' || f.action.kind === 'daze')) {
        const thrown = Math.min(FASTEST, Math.max(8, Math.hypot(f.vx, f.vz)))
        f.vx = dx * thrown / length
        f.vz = dz * thrown / length
      }
      offer(here, side, e, dx / length, dz / length)
      continue
    }
    for (let far = 0; far < BEHIND; far += 0.3) {
      const cell = cellAt(shape, { x: e.x + e.dx * far, z: e.z + e.dz * far })
      if (shape.level[cell] !== 1) break
      const next = cellAt(shape, { x: e.x + e.dx * (far + 0.3), z: e.z + e.dz * (far + 0.3) })
      const side = [0, 1, 2, 3].find((s) => beyond(shape, cell, s) === next && drops(shape, cell, s))
      if (side !== undefined) {
        offer(cell, side, { x: e.x + e.dx * far, z: e.z + e.dz * far }, e.dx, e.dz)
        break
      }
    }
  }
  for (const impact of contacts.values()) {
    const action = impact.hero === undefined ? undefined : run.heroes[impact.hero].action
    const swing = action?.kind === 'swing' && action.hit.includes(impact.target) ? action : undefined
    if (swing?.breach !== undefined) continue
    const id = smash(run, shape, impact, brittle)
    if (id === undefined) continue
    if (swing) swing.breach = id
    // A glancing hit can carry its victim past a narrow opening before reaching it.
    const f = run.foes.find(f => f.id === impact.target)
    if (f && (f.action.kind === 'stagger' || f.action.kind === 'daze')) {
      const out = OUT[impact.side]
      const speed = Math.hypot(f.vx, f.vz)
      f.vx = out.x * speed
      f.vz = out.z * speed
    }
  }  // After those, because a blow makes one gap, and it had better be where it sends somebody.
  for (const e of [...run.events]) {
    if (e.type === 'part' && !run.events.some((o) => o.type === 'smash' && !o.material)) {
      const meets = meetsOf(e)
      if (meets) breakBarrier(run, e, meets, SIGNATURES[e.signature].push * tune.knockback, brittle)
    }
    if (e.type === 'strike' && !isBoss({ kind: e.foe })) {
      const { give, warn, reach } = specOf({ kind: e.foe })
      if (give < 0.3 && warn === 'zone') breakBarrier(run, e, (p, size) => dist(e, p) < reach + size, FISTS, brittle)
    }
  }
}

/** Marks in a drawing: `=` is raised ground and `/` stairs, which lead from the floor straight to it. The hero begins on it. */
export function levelled(area: Area, drawing: string): Area {
  const plan = area.shape as Plan
  const marks = [...drawing.replace(/\s/g, '')]
  // Lowercase stands on the gallery. IDs follow the four possible edges of every cell.
  const materials = { u: 'clay', c: 'wood', b: 'bone' } as const
  const clutter = marks.flatMap((c, cell) => {
    const material = materials[c.toLowerCase() as keyof typeof materials]
    return material ? [{ id: marks.length * 4 + cell, at: middle(plan, cell), material }] : []
  })
  const level = marks.map((c) => (('=S'.includes(c) || c in materials) ? 1 : c === '/' ? 0.5 : 0))
  /** For a cell of stairs: which side is up, and how many cells it is from there. */
  const flights = new Map(marks.flatMap((c, cell) => {
    if (c !== '/') return []
    for (const side of [0, 1, 2, 3]) for (let at = beyond(plan, cell, side), up = 1; up <= LONG; at = beyond(plan, at, side), up++) {
      if (level[at] === 1) return [[cell, { side, up }] as const]
      if (level[at] !== 0.5) break
    }
    throw new Error(`${area.id}: stairs that lead nowhere`)
  }))
  return {
    ...area, shape: { ...plan, level, ...(clutter.length && { clutter }) },
    terrain: {
      tread: CELL / TREADS, rise: RISE, steps: STEPS,
      height(p) {
        const cell = cellAt(plan, p)
        const flight = flights.get(cell)
        if (!flight) return (level[cell] ?? 0) * HIGH
        const { side, up } = flight
        const [u, v] = [p.x / CELL + plan.cols / 2 - (cell % plan.cols) - 0.5, p.z / CELL + plan.rows / 2 - Math.floor(cell / plan.cols) - 0.5]
        // How far it is to the top, in treads.
        const below = Math.floor((up - 0.5 - (u * OUT[side].x + v * OUT[side].z)) * TREADS)
        return (STEPS - 1 - Math.min(LONG * TREADS - 1, Math.max(0, below))) * RISE
      },
    },
  }
}
