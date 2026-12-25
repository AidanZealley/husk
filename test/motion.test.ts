import assert from 'node:assert/strict'
import { test } from 'node:test'
import { type SignatureId, SIGNATURES, WEAPONS } from '../src/sim/weapons.ts'
import { type Act, type Case, type Frame, play } from './hero.ts'

const [NORTH, SOUTH, EAST] = [{ x: 0, z: 1 }, { x: 0, z: -1 }, { x: 1, z: 0 }]
/** The knights' own arms and armour, which between them have every weapon in play and the narrowest and widest bodies. */
const KNIGHTS = [
  { set: 'leather', weapon: 'worn', gun: 'old' },
  { set: 'hound', weapon: 'houndstooth', gun: 'scent' },
  { set: 'drake', weapon: 'hookfang', gun: 'firedrake' },
  { set: 'wyrm', weapon: 'oathbreaker', gun: 'spur' },
]
/** A, and B with the blade each way at rest, alone and with an enemy near. */
const WAYS: Pick<Case, 'way' | 'low' | 'near'>[] = [{ way: 'a' }, ...([15, 25, 35] as const).flatMap((low) => [0, 1].map((near) => ({ way: 'b' as const, low, near })))]
const EVERY: Case[] = WAYS.flatMap((how) => KNIGHTS.map((k) => ({ ...how, ...k })))
const named = ({ way, low, near, weapon }: Case) => `${way}${low ?? ''}${near ? ' on guard' : ''} ${weapon}`
const GOING: Record<string, Act[]> = {
  'start and stop': [[1, { move: NORTH }], [1, {}]],
  'a tap': [[.1, { move: NORTH }], [.6, {}]],
  'a turn and back': [[.6, { move: NORTH }], [.5, { move: EAST }], [.5, { move: NORTH }]],
  'right about': [[.6, { move: NORTH }], [.8, { move: SOUTH }]],
}
/** What knocks them about. A keeps its old way of taking these. */
const JOLTS: Record<string, Act[]> = {
  'a dash from a run': [[.5, { move: NORTH }], [.05, { move: NORTH, dash: true }], [.8, { move: NORTH }]],
  'a dash from rest': [[.2, {}], [.05, { move: NORTH, dash: true }], [.8, {}]],
  'a wound at rest': [[.2, {}], [.8, { hurt: true }]],
  'a wound at a run': [[.5, { move: NORTH }], [.8, { move: NORTH, hurt: true }]],
}
const STRAFES: Record<string, Act[]> = {
  sideways: [[.3, { shoot: true, aim: NORTH }], [1.2, { shoot: true, aim: NORTH, move: EAST }]],
  backwards: [[.3, { shoot: true, aim: NORTH }], [1.2, { shoot: true, aim: NORTH, move: SOUTH }]],
}
const CUT: Act[] = [[.7, { move: NORTH }], [.05, { move: NORTH, attack: true }], [1.4, { move: NORTH }]]

const range = (frames: Frame[]) => { const w = frames.map((f) => f.wrist); return Math.max(...w) - Math.min(...w) }
/** The furthest the blade turns in the hand between two frames of a 60 Hz screen. */
const jump = (frames: Frame[]) => Math.max(...frames.slice(1).map((f, i) => Math.abs(f.wrist - frames[i].wrist)))

/**
 * A closed fist on a hilt can only tip the blade so far before the grip has to open and turn it over, which is what looked wrong. A wrist
 * goes about 55 degrees from one side to the other, and 40 of them leave some over. Within that, 15 in one frame is as much as the hero's
 * quickest turn needs, and little enough that the blade is seen to move and not to jump. The first run went 80 degrees, and 17 in a frame.
 */
const [KEEPS, STEADY] = [40, 15]
/** A cut is a throw of the wrist, and is meant to be fast. Past 60 degrees in a frame there is nothing left to see but a flip. */
const [THROWN, SNAP] = [125, 60]

test('setting off, stopping, turning, dashing and being hurt never turn the blade over in the hand', () => {
  for (const who of EVERY) for (const [name, acts] of Object.entries(who.way === 'b' ? { ...GOING, ...JOLTS } : GOING)) {
    const frames = play(who, acts)
    assert.ok(range(frames) <= KEEPS, `${named(who)}, ${name}: ${range(frames).toFixed(0)} degrees in all`)
    assert.ok(jump(frames) <= STEADY, `${named(who)}, ${name}: ${jump(frames).toFixed(0)} degrees in a frame`)
  }
})

test('a blow out of a run keeps to what a wrist can do, and the blade comes back to where it was', () => {
  for (const who of EVERY) {
    const frames = play(who, CUT)
    const label = `${named(who)}`
    assert.ok(Math.max(...frames.map((f) => f.wrist)) <= THROWN, `${label}: bent ${Math.max(...frames.map((f) => f.wrist)).toFixed(0)} degrees`)
    assert.ok(jump(frames) <= SNAP, `${label}: ${jump(frames).toFixed(0)} degrees in a frame`)
    const last = frames.findLastIndex((f) => f.act === 'swing')
    const [before, after] = [frames.filter((f) => f.t < .7), frames.slice(last).filter((f) => f.t > frames[last].t + .3)]
    assert.ok(range([...before, ...after]) <= KEEPS, `${label}: ${range([...before, ...after]).toFixed(0)} degrees from one run to the next`)
  }
})

test('the heavy sword is in what it strikes at the first instant that hurts, and never slips out of the left hand', () => {
  const ahead = 2.4
  for (const set of ['leather', 'wyrm']) {
    const frames = play({ way: 'b', set, weapon: 'houndstooth' }, [[.2, {}], [2.6, { attack: true }]])
    WEAPONS.heavy.swings.forEach(({ active: [from] }, n) => {
      const f = frames.find((o) => o.blow?.n === n && o.blow.t >= from)!
      const [x, z] = [f.tip.x - f.hand.x, f.tip.z - f.hand.z]
      // How near the blade comes to the middle of someone standing in front, seen from above.
      const k = Math.max(0, Math.min(1, ((f.hero.x - f.hand.x) * x + (f.hero.z + ahead - f.hand.z) * z) / (x * x + z * z)))
      const gap = Math.hypot(f.hand.x + x * k - f.hero.x, f.hand.z + z * k - f.hero.z - ahead)
      assert.ok(gap < .9, `${set}, blow ${n + 1}: ${gap.toFixed(2)} away`)
      if (n === 2) assert.ok(f.tip.y < .25, `${set}: its point is ${f.tip.y.toFixed(2)} off the floor`)
    })
    for (const { blow, slip, t } of frames) if (blow && blow.t > .25) assert.ok(slip < .06, `${set}, blow ${blow.n + 1} at ${t.toFixed(2)}: the left hand is ${slip.toFixed(2)} off the hilt`)
  }
})

test('a shot out of a blow does not throw the weapon home', () => {
  for (const low of [15, 25, 35] as const) for (const weapon of ['worn', 'houndstooth']) {
    const frames = play({ way: 'b', low, weapon }, [[.2, {}], [.05, { attack: true }], [.62, {}], [.8, { shoot: true }]])
    const from = frames.findIndex((f) => f.act === 'shoot')
    assert.ok(from > 0, 'they shoot')
    const way = (f: Frame) => f.tip.clone().sub(f.hand)
    const turned = frames.slice(from).map((f, i) => way(f).angleTo(way(frames[from + i - 1])) * 57.3)
    assert.ok(Math.max(...turned) < 25, `${weapon} at ${low}: the blade turns ${Math.max(...turned).toFixed(0)} degrees in a frame`)
  }
})

test('a foot that is down stays where it is', () => {
  for (const who of EVERY) for (const [name, acts] of Object.entries({ ...GOING, ...STRAFES, cut: CUT })) {
    const frames = play(who, acts)
    const moved = frames.slice(1).flatMap((f, i) => f.feet.flatMap((foot, n) => {
      const was = frames[i].feet[n]
      return foot.down && was.down ? [Math.hypot(foot.ball.x - was.ball.x, foot.ball.z - was.ball.z) * 60] : []
    }))
    const mean = moved.reduce((a, b) => a + b, 0) / moved.length
    // The hero runs at 6.4, and faster in a lunge. What is left is a leg at full stretch, giving a little as it pushes off.
    assert.ok(mean < .15, `${named(who)}, ${name}: slides at ${mean.toFixed(2)}`)
  }
})

test('the point stays off the floor on the move', () => {
  for (const who of EVERY) for (const [name, acts] of Object.entries({ ...GOING, ...STRAFES })) {
    const low = Math.min(...play(who, acts).map((f) => f.tip.y))
    assert.ok(low > .1, `${named(who)}, ${name}: ${low.toFixed(2)}`)
  }
})

/** Everything that moves the gun, and going from each to the next. The heavy sword puts it on the hip for its blows. */
const HANDLED: Record<string, Act[]> = {
  ...GOING, ...STRAFES,
  dash: [[.4, { move: NORTH }], [.05, { move: NORTH, dash: true }], [.8, {}]],
  'cuts, standing and running': [[1.6, { attack: true }], [.6, {}], [.5, { move: NORTH }], [1, { move: NORTH, attack: true }], [.5, { move: NORTH }]],
  'between cuts and shots': [[.4, { attack: true }], [.5, { shoot: true }], [1.2, { attack: true }], [.5, { shoot: true }], [.4, {}]],
  'a wound, then a shot': [[.2, {}], [.6, { hurt: true }], [.5, { shoot: true }], [.1, { hurt: true }], [.5, { move: EAST }]],
}
test('a gun is the right way up in every hand, and never leaves it but for the hip', () => {
  for (const who of [...KNIGHTS.map((k) => ({ way: 'now' as const, ...k })), ...EVERY]) for (const [name, acts] of Object.entries(HANDLED)) for (const { t, gun } of play(who, acts)) {
    const label = `${named(who)}, ${name} at ${t.toFixed(2)}`
    assert.ok(gun.top.y > -.02, `${label}: its top faces down, ${gun.top.y.toFixed(2)}`)
    if (gun.way.y < -.95 && !gun.holstered) assert.ok(gun.top.dot(gun.ahead) > .5, `${label}: points at the floor with its top turned away`)
    // Half a fist, which is what a fully folded arm falls short by.
    if (gun.holstered < .001) assert.ok(gun.at.distanceTo(gun.hand) < .06, `${label}: out of the hand by ${gun.at.distanceTo(gun.hand).toFixed(2)}`)
  }
})

/** Cuts, gathers on the move until it is full and lets go. */
const HELD: Act[] = [[.3, { move: NORTH }], [1 / 120, { move: NORTH, attack: true, hold: true }], [1.6, { move: EAST, hold: true, aim: NORTH }], [2, {}]]
const SIGNED: Case[] = (['now', 'b'] as const).flatMap((way) => KNIGHTS.flatMap((k) => (Object.keys(SIGNATURES) as SignatureId[]).map((signature) => ({ way, ...k, signature }))))

test('every signature is one a wrist can do, with any sword, and gathering never slides a foot', () => {
  for (const who of SIGNED) {
    const label = `${named(who)}, ${who.signature}`
    const frames = play(who, HELD)
    const from = frames.findIndex((f) => f.act === 'charge')
    const mine = frames.slice(from, frames.findLastIndex((f) => f.act === 'signature') + 20)
    assert.ok(from > 0 && mine.some((f) => f.act === 'signature'), label)
    const worst = mine.reduce((a, b) => (b.wrist > a.wrist ? b : a))
    assert.ok(worst.wrist <= THROWN, `${label}: bent ${worst.wrist.toFixed(0)} degrees in ${worst.act} at ${worst.held?.toFixed(2)}`)
    const jumps = mine.slice(1).map((f, i) => ({ by: Math.abs(f.wrist - mine[i].wrist), f }))
    const most = jumps.reduce((a, b) => (b.by > a.by ? b : a))
    assert.ok(most.by <= SNAP, `${label}: ${most.by.toFixed(0)} degrees in a frame in ${most.f.act} at ${most.f.held?.toFixed(2)}`)
    // The left hand holds on to the great sword from when it has got there.
    if (who.weapon === 'houndstooth') for (const f of mine) if ((f.act === 'charge' && f.held! > .3) || (f.act === 'signature')) assert.ok(f.slip < .12, `${label}: the left hand is ${f.slip.toFixed(2)} off the hilt in ${f.act} at ${f.held!.toFixed(2)}`)
    if (who.way === 'now') continue
    const waits = mine.filter((f) => f.act === 'charge')
    const moved = waits.slice(1).flatMap((f, i) => f.feet.flatMap((foot, n) => (foot.down && waits[i].feet[n].down ? [Math.hypot(foot.ball.x - waits[i].feet[n].ball.x, foot.ball.z - waits[i].feet[n].ball.z) * 60] : [])))
    assert.ok(moved.reduce((a, b) => a + b, 0) / moved.length < .15, `${label}: slides at ${(moved.reduce((a, b) => a + b, 0) / moved.length).toFixed(2)}`)
    assert.ok(Math.min(...waits.map((f) => f.tip.y)) > .1, `${label}: its point is ${Math.min(...waits.map((f) => f.tip.y)).toFixed(2)} off the floor`)
  }
})

test('Upheaval drives the great sword into the floor as the first stone comes up', () => {
  const frames = play({ way: 'b', set: 'hound', weapon: 'houndstooth' }, HELD)
  const f = frames.find((o) => o.act === 'signature' && o.held! >= SIGNATURES.upheaval.at)!
  assert.ok(f.tip.y < .1 && f.tip.y > -1.1, `its point is ${f.tip.y.toFixed(2)} off the floor`)
})
