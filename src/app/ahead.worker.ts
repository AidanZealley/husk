import { type Dressing, dressed } from '../render/kit/dressed'
import type { Area } from '../sim/area'
import { areasOf, type Level, type Places } from '../sim/places'

/** One level of a dive, drawn and dressed. It answers once and is then thrown away, so it remembers nothing. */
export type Ask = { level: Level; of: Places }
export type Answer = { area: Area; dressing: Dressing }[]

addEventListener('message', ({ data: { level, of } }: MessageEvent<Ask>) => {
  const answer: Answer = areasOf(level, of).map((area) => ({ area, dressing: dressed(area) }))
  postMessage(answer)
})
