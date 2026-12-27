import { isDressed, learnDressing } from '../render/kit/dressed'
import { knownOf, learnAreas, type Level, LEVELS, type Places } from '../sim/places'
import type { Answer, Ask } from './ahead.worker'

/**
 * Has the places of a dive drawn and dressed before anyone goes there, in a worker, because a slow machine takes seconds. This owns only
 * what is under way. `places.ts` keeps the areas and `dressed.ts` their scenery, and both make whatever they are asked for and do not have.
 * So nothing depends on this for being right, only for being quick: with no worker, or a broken one, the page draws for itself.
 */
const underway = new Map<string, Promise<void>>()

const isReady = ({ level, of }: Ask) => !!knownOf(level, of)?.every(isDressed)

function draw(ask: Ask) {
  return new Promise<void>((done) => {
    const worker = new Worker(new URL('./ahead.worker.ts', import.meta.url), { type: 'module' })
    worker.onmessage = ({ data }: MessageEvent<Answer>) => {
      const areas = learnAreas(ask.level, ask.of, data.map((a) => a.area))
      areas.forEach((area, i) => learnDressing(area, data[i].dressing))
      worker.terminate()
      done()
    }
    worker.onerror = () => { worker.terminate(); done() }
    worker.postMessage(ask)
  })
}

function prepare(level: Level, { id, seed, grade, region, floor }: Places): Promise<void> {
  const ask: Ask = { level, of: { id, seed, grade, region, floor } }
  if (isReady(ask)) return Promise.resolve()
  // The grade only changes the dungeon.
  const key = [level, id, region, seed, floor, level === 'deep' && grade].join()
  const now = underway.get(key) ?? draw(ask).catch(() => {}).finally(() => underway.delete(key))
  underway.set(key, now)
  return now
}

/** Resolves once every place of a dive is ready to walk into. Asking again for the same costs nothing. */
export const ready = (of: Places): Promise<unknown> => Promise.all(LEVELS.map((level) => prepare(level, of)))
