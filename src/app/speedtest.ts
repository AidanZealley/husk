import type { Pipeline } from '../render/pipeline'
import type { ArenaId } from '../sim/arenas'

type Setup = { name: string; arena: ArenaId; rows: number; off?: keyof Pipeline['enabled'] }
const SETUPS: Setup[] = [
  { name: 'crypt', arena: 'crypt', rows: 540 },
  { name: 'crypt, no reflections', arena: 'crypt', rows: 540, off: 'mirror' },
  { name: 'crypt, no lamp shadows', arena: 'crypt', rows: 540, off: 'lampShadow' },
  { name: 'crypt, no bloom', arena: 'crypt', rows: 540, off: 'bloom' },
  { name: 'crypt, medium', arena: 'crypt', rows: 360 },
  { name: 'crypt, chunky', arena: 'crypt', rows: 216 },
  { name: 'reliquary', arena: 'reliquary', rows: 540 },
  { name: 'wilds', arena: 'wilds', rows: 540 },
]
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms))
export const middle = (list: number[], q = 0.5) => Math.round(([...list].sort((a, b) => a - b)[Math.floor(list.length * q)] ?? 0) * 10) / 10

/** Frame gaps and script time since the last `take`. */
export class FrameLog {
  private gaps: number[] = []
  private work: number[] = []
  add(gap: number, work: number) {
    this.gaps.push(gap)
    this.work.push(work)
    if (this.gaps.length > 5000) { this.gaps.shift(); this.work.shift() }
  }
  take() {
    const r = { frames: this.gaps.length, gap: middle(this.gaps), gap95: middle(this.gaps, 0.95), gap99: middle(this.gaps, 0.99), script: middle(this.work), script95: middle(this.work, 0.95) }
    this.gaps = []
    this.work = []
    return r
  }
}

export function machine(pipe: Pipeline) {
  const gl = pipe.renderer.getContext()
  const info = gl.getExtension('WEBGL_debug_renderer_info')
  return { gpu: gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER), browser: navigator.userAgent, width: innerWidth, height: innerHeight, ratio: devicePixelRatio }
}

/** Milliseconds for a million rounds of plain arithmetic. Shows whether the browser optimises scripts, whatever the game does. */
export function arithmetic() {
  let best = Infinity
  let x = 1
  for (let round = 0; round < 5; round++) {
    const began = performance.now()
    for (let i = 0; i < 1e6; i++) x = (x * 1.0000001 + (i % 7)) % 1000
    best = Math.min(best, performance.now() - began)
  }
  // Reading x keeps the loop from being optimised away.
  return x < 0 ? 0 : Math.round(best * 10) / 10
}

/** Plays the same busy fight under each setup, switching one feature off at a time to show what costs the most. */
export async function speedTest(pipe: Pipeline, log: FrameLog, fight: (arena: ArenaId, rows: number) => void, progress: (text: string) => void) {
  const results = []
  for (const [i, s] of SETUPS.entries()) {
    progress(`Speed test ${i + 1} of ${SETUPS.length}`)
    if (s.off) pipe.enabled[s.off] = false
    fight(s.arena, s.rows)
    await wait(900)
    log.take()
    await wait(2000)
    results.push({ name: s.name, ...log.take() })
    if (s.off) pipe.enabled[s.off] = true
  }
  return results
}
