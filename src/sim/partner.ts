import { isOpen } from './area.ts'
import { FAINT, heart, holds, makeDodge, makeLastOut, mark as saved, shotCost, still } from './bot.ts'
import { isLit, isWarded, specOf } from './foes.ts'
import { asleep } from './horde.ts'
import { dist, random } from './math.ts'
import { type Foe, type Input, nearest, type Run, stands } from './run.ts'
import { sees, steer, toward } from './space.ts'
import { defaultTune } from './tune.ts'
import { WEAPONS } from './weapons.ts'

/** It fights only what is this near to its friend. */
const LEASH = 9
/** How far off it lets its friend get before it follows, how near it then comes, and what is too near. */
const [STRAY, BESIDE, CROWDING] = [4.6, 3, 1.7]
/** Beyond this it dashes to catch up. */
const LATE = 8
/** How much of what it would miss it catches after all, when it is the last one standing. */
const WARY = 0.4
/** With less health than this it goes and fetches an orb, once there is nobody to fight. */
const HURT = 70
/** How often it looks for something better to fight. */
const GLANCE = 0.3

/**
 * A friend to fight beside. It only gives inputs, so the simulation cannot tell it from a person. It stays near one hero, fights what they
 * are not already fighting, and fights on by itself when they fall, because that is what saves them. `skill` runs from 0 to 1: how many attacks it dodges, and how soon it strikes again.
 */
export function makePartner(seed: number, skill: () => number, me = 1, friend = 0, tune = defaultTune()) {
  const s = { rng: seed }
  /** Nobody else is standing, so it pays more attention. */
  let alone = false
  const care = () => (alone ? skill() + (1 - skill()) * WARY : skill())
  const dodge = makeDodge(s, care)
  const lastOut = makeLastOut(s, care)
  let mark: Foe | null = null
  let glance = 0
  /** When it has its breath back after a chain. */
  let ready = 0
  let following = false

  return (run: Run): Input => {
    const { area, time } = run
    const [h, pal] = [run.heroes[me], run.heroes[friend]]
    const input = still({ x: h.x + Math.sin(h.facing), z: h.z + Math.cos(h.facing) })
    if (!stands(h)) return input
    alone = !stands(pal)
    const foes = run.foes.filter((f) => f.action.kind !== 'rise' && !asleep(run, f))
    const escape = dodge(h, foes, input, run)
    if (escape) return escape
    const { swings } = WEAPONS[h.loadout.weapon]
    /** Strikes whatever is close enough. */
    const strike = (f: Foe | null) => {
      const next = h.action.kind === 'swing' ? h.action.n + 1 : h.combo.t > 0 ? h.combo.next : 0
      if (!f || dist(f, h) > 2.6 * swings[next % swings.length].reach) return false
      Object.assign(input, { aim: f, attack: time >= ready })
      return true
    }
    if (h.action.kind === 'swing' && h.action.n === swings.length - 1 && time >= ready) ready = time + 0.4 + (1 - skill()) * (0.5 + random(s) * 1.5)

    // Brave, but not stupid: nobody is saved if it falls too.
    if (alone && h.hp < FAINT && lastOut(run, h, h, foes, input)) return input

    const holding = holds(run, h, foes)
    if (holding || h.action.kind === 'charge') return Object.assign(input, { aim: heart(run, h, foes) ?? input.aim, hold: holding })

    const to = saved(run, h, tune)
    if (to) return Object.assign(input, { cast: to })

    if (time >= glance || !mark || !run.foes.includes(mark)) {
      glance = time + GLANCE
      // Leaves its friend whatever they already have their hands on, and stays with what it has begun.
      const cost = (f: Foe) => dist(f, h) + (f.quarry === friend && dist(f, pal) < 3 ? 3 : 0) - (f === mark ? 1.5 : 0) - (specOf(f).warn === 'aim' ? 2 : 0)
      // Neither wastes blows on whoever nothing can harm, nor sets anything off beside its friend.
      const worth = (f: Foe) => !isLit(f) && !isWarded(run, f) && (!specOf(f).blast || alone || dist(f, pal) > specOf(f).reach + 1)
      mark = foes.filter((f) => worth(f) && (alone || dist(f, pal) < LEASH) && sees(area, f, h)).reduce<Foe | null>((a, b) => (a && cost(a) <= cost(b) ? a : b), null)
    }
    if (mark) {
      if (strike(mark)) {
        // Gives ground while it waits, instead of standing in the crowd.
        const off = toward(mark, h)
        if (!input.attack && off && dist(mark, h) < 2 + specOf(mark).size) input.move = off
        return input
      }
      const cost = shotCost(h)
      const d = dist(mark, h)
      if (d > 3 && d < 8 && h.ammo >= (h.action.kind === 'shoot' ? cost : Math.max(6, cost))) Object.assign(input, { aim: mark, shoot: true })
      else input.move = steer(h, mark, area, 0.4)
      return input
    }

    // With nobody to follow it only sees to itself.
    if (alone) {
      const orb = h.hp < HURT ? nearest(run.orbs, h) : null
      if (orb && dist(orb, h) < 14) input.move = steer(h, orb, area, 0.4, Infinity)
      return input
    }
    const d = dist(h, pal)
    if (d > STRAY || !sees(area, h, pal)) following = true
    else if (d < BESIDE) following = false
    const exit = area.exits.find((e) => dist(e.at, h) < 2.5 && isOpen(run, e))
    if (following) {
      input.move = steer(h, pal, area, 0.4, Infinity)
      input.dash = d > LATE && h.dashWait <= 0
    // When to leave is for the friend to say.
    } else if (exit) input.move = toward(exit.at, h) ?? input.move
    else if (d < CROWDING) input.move = toward(pal, h) ?? input.move
    return input
  }
}
