import { LEVELS } from '../render/gear/look.ts'
import { isArm, placeOf, plainly, worthOf } from './items.ts'
import { carriedOf, type Profile, strengthOf, type Thing, wornIn, wornOf } from './profile.ts'
import { against, classOf, fightsAs } from './words.ts'

/**
 * What of all that is carried is worth keeping, and why. There is one rule: a thing is spare when something else that is owned does its job, which
 * is to say that it goes in the same place, fights in the same way, is at least as good now, and would be at least as good with every temper on both.
 * So taking all that is spare apart always leaves something for each that is no worse, today or later.
 */
export type Verdict = { spare: boolean; /** Why, in one line. */ why: string }

const later = (t: Thing) => worthOf(t.kind, LEVELS.at(-1)!)
const does = (a: Thing, b: Thing) => placeOf(a.kind) === placeOf(b.kind) && (!isArm(a.kind) || classOf(a.kind) === classOf(b.kind)) && strengthOf(a) >= strengthOf(b) && later(a) >= later(b)
/** What is worn, and then what is carried, oldest first. Of two that are just as good, the one that comes first stays. */
const owned = (p: Profile) => [...wornOf(p).filter((t) => t.id >= 0), ...carriedOf(p)]
const replaces = (all: readonly Thing[], thing: Thing) => {
  const n = all.findIndex((t) => t.id === thing.id)
  return (t: Thing, i: number) => i !== n && does(t, thing) && (i < n || !does(thing, t))
}

/** Everything carried that is spare. */
export function spareOf(p: Profile): Thing[] {
  const all = owned(p)
  return carriedOf(p).filter((t) => all.some(replaces(all, t)))
}
/** Whether one carried thing is spare, and why. `gone` are things that are about to go, so that nothing is called spare because of one of them. */
export function verdictOn(p: Profile, thing: Thing, gone: ReadonlySet<number> = new Set()): Verdict {
  const all = owned(p).filter((t) => t.id === thing.id || !gone.has(t.id))
  // The one that is worn, or else the best there is, because one that is only good enough may be spare itself.
  const others = all.filter(replaces(all, thing)).sort((a, b) => strengthOf(b) - strengthOf(a) || later(b) - later(a))
  const worn = wornIn(p, placeOf(thing.kind))
  const other = others.find((t) => t.id === worn?.id) ?? others[0]
  return other ? { spare: true, why: spared(p, thing, other) } : { spare: false, why: kept(p, thing) }
}
function spared(p: Profile, thing: Thing, other: Thing) {
  const on = wornIn(p, placeOf(thing.kind))?.id === other.id
  const have = on ? `you ${isArm(thing.kind) ? 'hold' : 'wear'}` : 'you keep'
  if (other.kind === thing.kind) return other.temper > thing.temper ? `The one ${have} is at temper ${other.temper}.` : on ? `Same as the one ${have}.` : 'You keep another just like it.'
  const [now, then] = [strengthOf(other) > strengthOf(thing), later(other) > later(thing)]
  return `Your ${plainly(other.kind)} is ${now && then ? 'better, now and later' : then ? 'as good, and can get better' : now ? 'better' : 'just as good'}.`
}
function kept(p: Profile, thing: Thing) {
  const worn = wornIn(p, placeOf(thing.kind))
  if (!worn) return 'You wear nothing there.'
  const by = against(p, thing)
  if (by === null) return `Your best ${fightsAs(thing.kind)}.`
  const yours = isArm(thing.kind) ? 'the one you hold' : 'the one you wear'
  return by > 0 ? `Stronger than ${yours}.` : `${by ? 'Weaker' : 'As good'} today, stronger than ${yours} once tempered.`
}
