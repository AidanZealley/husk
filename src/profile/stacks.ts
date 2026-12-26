import { type Place, PLACES, placeOf } from './items.ts'
import { carriedOf, type Profile, strengthOf, type Thing } from './profile.ts'
import { against } from './words.ts'

/** Things of one kind at one temper, which are all the same to a player. The profile knows only single things: this is how a grid shows them. */
export type Stack = { /** The oldest of them, which stands for all. */ thing: Thing; ids: readonly number[]; /** Nobody has looked at one of them yet. */ fresh: boolean; /** Better, worse or as good as what is worn there, as `against` has it. */ by: number | null }

/** What is carried, or only what goes in one place: first what is stronger than what is worn there, and then from the strongest down. */
export function stacksOf(p: Profile, only: Place | null = null): Stack[] {
  const alike = new Map<string, Thing[]>()
  for (const t of carriedOf(p)) if (!only || placeOf(t.kind) === only) { const like = `${t.kind} ${t.temper}`; alike.set(like, [...(alike.get(like) ?? []), t]) }
  return [...alike.values()].map((all) => ({ thing: all[0], ids: all.map((t) => t.id), fresh: all.some((t) => t.fresh), by: against(p, all[0]) }))
    .sort((a, b) => Number(b.by === 1) - Number(a.by === 1) || strengthOf(b.thing) - strengthOf(a.thing) || PLACES.indexOf(placeOf(a.thing.kind)) - PLACES.indexOf(placeOf(b.thing.kind)) || a.thing.id - b.thing.id)
}
