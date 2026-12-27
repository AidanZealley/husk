import assert from 'node:assert/strict'
import { test } from 'node:test'
import { arena as hall } from '../src/sim/area.ts'
import { makeBot } from '../src/sim/bot.ts'
import { FOES, laneOf, PLAYS, specOf, threatens } from '../src/sim/foes.ts'
import { hurtFoe } from '../src/sim/harm.ts'
import { kindsIn, playerIn, REGIONS } from '../src/sim/regions.ts'
import { type CommonKind, type Foe, type Input, newRun, type Run, type RunEvent, STEP } from '../src/sim/run.ts'
import { step } from '../src/sim/step.ts'
import { defaultTune } from '../src/sim/tune.ts'

/** What each creature of a region does that nobody else does. */

const tune = defaultTune()
const place = hall('test', 'crypt', 'Test', { radius: 30, front: 30, blockers: [] }, { husk: 1 })
const idle = (o: Partial<Input> = {}): Input => ({ move: { x: 0, z: 0 }, goto: null, aim: { x: 9, z: 0 }, attack: false, shoot: false, dash: false, ...o })
const foe = (kind: CommonKind, x: number, z = 0, more: Partial<Foe> = {}): Foe =>
  ({ id: 99, group: 0, kind, x, z, vx: 0, vz: 0, facing: -Math.PI / 2, hp: 1e6, full: 1e6, flash: 0, held: 0, quarry: 0, wait: 0, phase: 0, action: { kind: 'move', t: 0 }, ...more })
/** The hero stands in the middle, and nobody else is coming. */
function meet(...foes: Foe[]): Run {
  const run = newRun(place, 1, tune)
  Object.assign(run.heroes[0], { x: 0, z: 0 })
  run.groups = run.groups.map(() => ({ kind: 'clear' as const }))
  run.foes = foes
  return run
}
function play(run: Run, seconds: number, input: (run: Run) => Input = () => idle()) {
  const events: RunEvent[] = []
  for (let i = 0; i < seconds / STEP; i++) { step(run, [input(run)], tune); events.push(...run.events) }
  return events
}
const hurt = (run: Run) => run.heroes[0].hp < tune.health

test('a region sends its own creatures for the parts its line-ups name, and the Crypt sends its own kinds', () => {
  assert.equal(playerIn(REGIONS.crypt.world, 'husk'), 'husk')
  for (const c of REGIONS.works.cast) if (c !== 'hound') assert.equal(playerIn(REGIONS.works.world, PLAYS[c]), c)
  assert.deepEqual([playerIn(REGIONS.crypt.world, 'doorkeeper'), playerIn(REGIONS.works.world, 'doorkeeper')], ['doorkeeper', 'stag'])
  assert.ok(REGIONS.works.cast.every((c) => kindsIn(REGIONS.works.world).includes(c)))
  assert.ok(!kindsIn(REGIONS.crypt.world).some((k) => k in PLAYS || k === 'hound'), 'the Crypt builds nobody it never sends')
})

test('a creature costs what the part it plays costs, and comes in the same number', () => {
  for (const [c, role] of Object.entries(PLAYS)) assert.deepEqual([FOES[c as CommonKind].cost, FOES[c as CommonKind].pack], [FOES[role].cost, FOES[role].pack], c)
})

test('a briarling is stepped aside from, and nobody backs out of its whip', () => {
  const during = (move: Input['move']) => {
    const run = meet(foe('briarling', 2.6))
    // They go once it has stopped turning after them, which is the time there is to dodge.
    play(run, 1.6, ({ foes: [f] }) => idle(f.action.kind === 'windup' && f.action.t > FOES.briarling.windup * tune.warning * FOES.briarling.locks ? { move } : {}))
    return hurt(run)
  }
  assert.ok(during({ x: 0, z: 0 }))
  assert.ok(during({ x: -1, z: 0 }), 'it reaches further than they get')
  assert.ok(!during({ x: 0, z: 1 }))
  assert.ok(!during({ x: 0, z: -1 }))
})

test('a whip hurts all along its lane and nowhere else, and is not a charge that stone could stop', () => {
  const f = foe('briarling', 0)
  assert.ok(threatens(f, { x: -0.6, z: 0 }, 0) && threatens(f, { x: -3.6, z: 0 }, 0))
  assert.ok(!threatens(f, { x: -3.8, z: 0 }, 0) && !threatens(f, { x: -2, z: 0.4 }, 0))
  const run = meet(foe('briarling', 2.6))
  const [events, from] = [play(run, 1), run.foes[0].x]
  assert.ok(events.some((e) => e.type === 'strike') && !events.some((e) => e.type === 'crash'))
  assert.ok(from > 2, 'it stays where it is')
})

test('a careful bot gets out of the way of every creature more often than not', () => {
  for (const kind of REGIONS.works.cast) {
    const taken = (skill: number) => {
      const run = meet(foe(kind, 3))
      const bot = makeBot(5, skill)
      let n = 0
      play(run, 25, (r) => { if (r.heroes[0].hp < tune.health) { n++; r.heroes[0].hp = tune.health } return { ...bot(r), attack: false, shoot: false } })
      return n
    }
    const [careful, careless] = [taken(1), taken(0)]
    assert.ok(careful < careless * 0.6, `${kind}: ${careful} of ${careless}`)
  }
})

test('a hound leaps soon at a hero who shows their back, and hardly at one who faces it', () => {
  /** How long it circles before it leaps, half the time over many tries. */
  const waits = (facing: (at: number) => number) => {
    const all = Array.from({ length: 21 }, (_, seed) => {
      const run = meet(foe('hound', 4.6, 0, { wait: 1, phase: seed }))
      const [h] = run.heroes
      while (run.foes[0].action.kind === 'move' && run.time < 20) {
        h.facing = facing(Math.atan2(run.foes[0].x - h.x, run.foes[0].z - h.z))
        step(run, [idle()], tune)
      }
      return run.time
    })
    return all.sort((a, b) => a - b)[10]
  }
  const [faced, turned] = [waits((at) => at), waits((at) => at + Math.PI)]
  assert.ok(turned < 1.5 && faced > turned * 3, `${turned} behind, ${faced} in front`)
})

test('a pack of hounds spreads out round the hero, so that one is always behind', () => {
  const run = meet(...[0, 1, 2].map((i) => foe('hound', 8 + i * 0.3, i, { id: i + 1, wait: 1e9, phase: i })))
  play(run, 6)
  const at = run.foes.map((f) => Math.atan2(f.x, f.z)).sort((a, b) => a - b)
  const gaps = at.map((a, i) => (i ? a - at[i - 1] : a - at[2] + Math.PI * 2))
  assert.ok(Math.max(...gaps) < 3.4, gaps.map((g) => g.toFixed(1)).join())
})

test('a boar turns for one more charge if it hits nobody, and ends its charge at whoever it hits', () => {
  /** Every warning it gives before it is open again, and where its hero was each time. */
  const charges = (safe: number) => {
    const run = meet(foe('boar', 5))
    const [f] = run.foes
    const warned: number[] = []
    let ran = 0
    for (let i = 0; i < 6 / STEP && f.action.kind !== 'recover'; i++) {
      run.heroes[0].safe = safe
      step(run, [idle()], tune)
      if (run.events.some((e) => e.type === 'windup')) warned.push(f.x)
      if (f.action.kind === 'strike') ran += STEP
    }
    assert.equal(f.action.kind, 'recover')
    return { warned, ran }
  }
  const [missed, hit] = [charges(1), charges(0)]
  assert.equal(missed.warned.length, 2)
  assert.ok(missed.warned[1] < -2, 'it has run past them')
  assert.equal(hit.warned.length, 1)
  assert.ok(hit.ran < FOES.boar.strike * 0.7, 'it stops at whoever it hits')
})

test('a boar that has turned aims at its hero again, and its warning shows where it will run', () => {
  const run = meet(foe('boar', 5))
  const [f] = run.foes
  const h = run.heroes[0]
  const clear = () => { h.safe = 1; step(run, [idle()], tune) }
  while (!(f.action.kind === 'windup' && f.action.again)) clear()
  while (f.action.kind === 'windup') clear()
  assert.ok(threatens(f, h, 0))
  const [x, z] = [f.x, f.z]
  while (f.action.kind === 'strike') clear()
  assert.ok(Math.hypot(f.x - x, f.z - z) < laneOf(specOf(f)).length)
  assert.equal(f.action.kind, 'recover', 'and never a third time')
})

/** A bear slams where the hero stood, and they are this far off and this many turns round it when its roots set off. */
function rooted(far: number, turns: (first: number) => number) {
  const run = meet(foe('bear', 2))
  const [f] = run.foes
  const h = run.heroes[0]
  while (!run.shocks.length) { h.safe = 1; step(run, [idle()], tune) }
  h.safe = 0
  const [s] = run.shocks
  const a = turns(s.turned)
  Object.assign(h, { x: s.x + Math.sin(a) * far, z: s.z + Math.cos(a) * far, vx: 0, vz: 0 })
  return { run, f, h, s }
}

test('a bear\'s roots roll out from its slam, hurt whoever stands in their way, and leave gaps to stand in', () => {
  const between = Math.PI / FOES.bear.shock!.gaps
  const [inWay, inGap] = [rooted(5, (a) => a + between), rooted(5, (a) => a)]
  play(inWay.run, 2)
  assert.ok(hurt(inWay.run))
  play(inGap.run, 1.2)
  assert.ok(!hurt(inGap.run))
})

test('a bear\'s roots leave time to dash again after dashing out of its slam, and go when it dies', () => {
  const { wait, speed, apart } = FOES.bear.shock!
  assert.ok(wait / speed > (tune.dashTime + tune.dashCooldown - 0.1) * 0.8 && apart / speed > 0.45)
  const { run, f } = rooted(9, (a) => a)
  assert.equal(run.shocks.length, 1)
  run.foes = run.foes.filter((o) => o !== f)
  play(run, 0.1)
  assert.deepEqual(run.shocks, [])
})

test('a tortoise is covered all round until it bites, then only its head is open, and a heavy blow turns it over', () => {
  /** What a blow does that comes from this way round it, measured from where it faces. */
  const struck = (action: Foe['action'], way: number, blow: 'cut' | 'slam' = 'cut') => {
    const run = meet(foe('tortoise', 0, 9, { facing: 0, action }))
    const [f] = run.foes
    hurtFoe(run, f, { x: -Math.sin(way), z: -Math.cos(way) }, 1, 0, 0, blow, tune)
    return { landed: f.hp < 1e6, now: f.action.kind }
  }
  for (const way of [0, 1.5, 3]) {
    assert.ok(!struck({ kind: 'move', t: 0 }, way).landed && !struck({ kind: 'windup', t: 0.1 }, way).landed)
    assert.equal(struck({ kind: 'move', t: 0 }, way, 'slam').now, 'daze')
    assert.ok(struck({ kind: 'daze', t: 0, time: 1 }, way).landed)
    assert.equal(struck({ kind: 'recover', t: 0.2 }, way).landed, way === 0)
  }
})

test('an owl\'s pod lands where the hero stood, so standing still hurts and walking does not', () => {
  const during = (move: Input['move']) => {
    const run = meet(foe('owl', 6))
    let landed = 0
    play(run, 2.2, () => { landed ||= run.events.some((e) => e.type === 'sprout') ? run.time : 0; return idle({ move }) })
    return { hurt: hurt(run), landed, run }
  }
  const [stood, walked] = [during({ x: 0, z: 0 }), during({ x: 0, z: 1 })]
  assert.ok(stood.hurt && !walked.hurt)
  assert.ok(stood.landed > FOES.owl.leaves!.flies + FOES.owl.windup * tune.warning - 0.05, 'and there is time to see it coming')
})

test('thorns hurt whoever is in them for as long as they are there, and then they are gone', () => {
  const { flies, lasts, size } = FOES.owl.leaves!
  const run = meet()
  const [h] = run.heroes
  run.patches = [{ x: 0, z: 0, id: 1, kind: 'owl', from: { x: 5, z: 0 }, t: 0 }]
  play(run, flies - 0.05)
  assert.ok(!hurt(run), 'nothing hurts while it is in the air')
  h.x = size + 0.3
  play(run, 1)
  assert.ok(!hurt(run), 'nor outside the red')
  h.x = size - 0.1
  play(run, 0.1)
  assert.ok(hurt(run))
  play(run, lasts)
  assert.deepEqual(run.patches, [])
})

test('a toad leaves a cloud where it bursts, and it hurts everyone who walks into it', () => {
  const run = meet(foe('toad', 0), foe('briarling', 9, 0, { id: 98, wait: 1e9 }))
  const [t, b] = run.foes
  Object.assign(run.heroes[0], { x: 20, z: 0 })
  t.action = { kind: 'windup', t: 0 }
  play(run, 1.3)
  assert.ok(!run.foes.includes(t) && run.patches.length === 1)
  assert.ok(!hurt(run) && b.hp === 1e6, 'neither was near it')
  Object.assign(run.heroes[0], { x: 1, z: 0 })
  Object.assign(b, { x: -1, z: 0 })
  play(run, 0.7)
  assert.ok(hurt(run) && b.hp < 1e6)
  play(run, 3)
  assert.equal(run.patches.length, 0)
})

test('of many chargers no more than three come at one hero at once, and there is a pause before the next', () => {
  for (const kind of ['ram', 'boar'] as const) {
    const run = meet(...[0, 1, 2, 3, 4, 5].map((i) => foe(kind, Math.cos(i) * 6, Math.sin(i) * 6, { id: i + 1 })))
    let most = 0
    play(run, 30, () => {
      run.heroes[0].hp = tune.health
      most = Math.max(most, run.foes.filter((f) => f.action.kind === 'windup' || f.action.kind === 'strike').length)
      return idle()
    })
    assert.equal(most, 3, kind)
  }
  assert.ok(FOES.ram.rest * 0.6 + FOES.ram.recover > 2)
})

test('rustwasps dive one after another, and bog neither slows nor stops them', () => {
  const run = meet(...[0, 1, 2, 3, 4].map((i) => foe('wasp', 3, i * 0.4 - 0.8, { id: i + 1 })))
  const began: number[] = []
  play(run, 3, () => { if (run.events.some((e) => e.type === 'windup')) began.push(run.time); return idle() })
  assert.ok(began.length > 4)
  assert.ok(began.every((t, i) => !i || t - began[i - 1] > FOES.wasp.apart - STEP * 1.5), began.map((t) => t.toFixed(2)).join())
  assert.ok(Object.values(FOES).every((s) => !s.flies || s.warn !== 'lane' || laneOf(s).length > s.hold + 1), 'it comes out on the far side')
})
