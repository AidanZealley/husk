// Whether someone who falls beside a friend can be saved, against double the monsters. Usage: pnpm rescue [dives] [slider=value ...]
// Two bots walk through each floor of the Crypt. In every fight one is felled, in the middle of a crowd, late, beside linked elites or the boss, and in a crowd again as the third fall of that fight. The other plays on with 100, 60 and 30 health.
// Whoever is left strikes only half of the time, because bots never hesitate and people do, and wears what is a level below what the floor asks for. The two halves of a row are one who hardly dodges and one who mostly does.
import { availableParallelism } from 'node:os'
import { isMainThread, parentPort, Worker, workerData } from 'node:worker_threads'
import { makeBot, still } from '../src/sim/bot.ts'
import { begin, enter } from '../src/sim/dive.ts'
import { asleep } from '../src/sim/horde.ts'
import { clearSpace, hurtHero } from '../src/sim/harm.ts'
import { isOver, join, stands, STEP } from '../src/sim/run.ts'
import { isBoss } from '../src/sim/foes.ts'
import { step } from '../src/sim/step.ts'
import { makePartner } from '../src/sim/partner.ts'
import { defaultTune, together } from '../src/sim/tune.ts'
import { strengthOf } from './wearing.mjs'
const copyOf = (run) => ({ ...structuredClone({ ...run, area: null }), area: run.area })
const GEAR = ['leather1', 'leather2', 'leather3'], SKILLS = [0.25, 0.7], HP = [100, 60, 30]
if (isMainThread) {
  const args = process.argv.slice(2), dives = Number(args.find((a) => /^\d+$/.test(a)) ?? 6)
  const more = Object.fromEntries(args.filter((a) => a.includes('=')).map((a) => [a.split('=')[0], Number(a.split('=')[1])]))
  const jobs = [0, 1, 2].flatMap((floor) => SKILLS.flatMap((skill) => Array.from({ length: dives }, (_, i) => ({ floor, skill, seed: 700 + i, more })))), out = []
  const t0 = Date.now()
  await Promise.all(Array.from({ length: Math.min(7, availableParallelism()) }, async () => { for (let j; (j = jobs.shift());) out.push(...await new Promise((ok, no) => new Worker(new URL(import.meta.url), { workerData: j }).once('message', ok).once('error', no))) }))
  const pc = (l) => (l.length ? `${Math.round(l.filter((r) => r.saved).length / l.length * 100)}%`.padStart(4) + `(${l.length})` : '-'), at = (l, q) => { const s = l.filter((r) => r.saved).map((r) => r.took).sort((a, b) => a - b); return s.length ? s[Math.floor(s.length * q)].toFixed(1) : '-' }
  for (const floor of [0, 1, 2]) for (const kind of ['crowd', 'late', 'trio', 'boss', 'third']) { const l = out.filter((r) => r.floor === floor && r.kind === kind); if (l.length) console.log(`floor ${floor + 1} ${kind.padEnd(6)}` + SKILLS.map((k) => HP.map((h) => pc(l.filter((r) => r.hp === h && r.skill === k)).padStart(9)).join('')).join('  |') + `   ${at(l, 0.5)}/${at(l, 0.9)}s`) }
  console.log(`${((Date.now() - t0) / 1000).toFixed(0)}s`)
} else {
  const { floor, skill, seed, more } = workerData, tune = { ...together(defaultTune()), ...more }, strength = strengthOf(GEAR[floor]), out = []
  const run = join(enter(begin('delve', seed, tune, 'low', 'crypt', floor), tune), tune, undefined, { gathers: false })
  const inputs = [makeBot(seed, 0.75), makePartner(seed, () => 0.75)]
  const nobody = still({ x: 0, z: 0 }), done = new Set()
  let since = 0
  while (!run.left && run.time < 500 && !isOver(run) && out.length < 60) {
    for (const h of run.heroes) h.hp = Math.max(h.hp, 60)
    step(run, inputs.map((f) => ({ ...f(run), strength })), tune)
    const awake = run.foes.filter((f) => !asleep(run, f) && f.action.kind !== 'rise' && Math.hypot(f.x - run.heroes[1].x, f.z - run.heroes[1].z) < 12)
    const g = awake[0]?.group
    since = awake.length ? since + STEP : 0
    if (g === undefined || since < 1.5 || !run.heroes.every(stands)) continue
    const kind = awake.some((f) => isBoss(f)) ? 'boss' : awake.some((f) => f.tie) ? 'trio' : awake.length > 14 ? 'crowd' : awake.length < 6 ? 'late' : null
    if (!kind || done.has(kind + g)) continue
    done.add(kind + g); since = 0
    for (const falls of kind === 'crowd' ? [0, 2] : [0])
    for (const hp of HP) {
      const r = copyOf(run), plays = makePartner(seed * 7 + out.length, () => skill)
      Object.assign(r.heroes[0], { safe: 0, hp: 1, held: 0, action: { kind: 'free' } })
      if (r.fight) r.fight.falls = falls
      hurtHero(r, r.heroes[0], { x: r.heroes[0].x + 1, z: r.heroes[0].z }, 1e9, tune)
      if (r.heroes[0].action.kind !== 'down') continue
      r.heroes[1].hp = hp; r.heroes[1].action = { kind: 'free' }
      // As `steady` does in a step, which this fall is not part of.
      r.heroes[1].safe = 2; clearSpace(r, r.heroes[1], 3.4, 16)
      const from = r.time; 
      while (!stands(r.heroes[0]) && !isOver(r) && r.time < from + 90) { { const does = plays(r), hesitates = Math.floor(r.time / 0.6) % 2 === 0; step(r, [nobody, { ...does, strength, ...(hesitates && { attack: false, shoot: false, heavy: false, cast: undefined }) }], tune) }; }
      out.push({ floor, skill, hp, saved: stands(r.heroes[0]), took: r.time - from, kind: falls ? 'third' : kind })
    }
  }
  parentPort.postMessage(out)
}
