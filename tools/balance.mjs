// Compares weapon and gun classes with bots. Usage: pnpm balance [runs per arena] [weapon/gun[/signature] ...] [spends=both|heavy|spell|none]. A spell and its level go after a gun, as in `sword/pistol+lash3`. A gun with a number is tempered that far, as in `sword/pistol5`.
// "Pace" is seconds of fighting per wave over waves 1 to 8, which is how quickly a class clears. "Hurt" is health lost per wave.
import { availableParallelism } from 'node:os'
import { isMainThread, parentPort, Worker, workerData } from 'node:worker_threads'
import { ARENAS } from '../src/sim/arenas.ts'
import { makeBot } from '../src/sim/bot.ts'
import { newRun, STEP } from '../src/sim/run.ts'
import { step } from '../src/sim/step.ts'
import { defaultTune } from '../src/sim/tune.ts'
import { NO_GEAR } from '../src/sim/strength.ts'
import { GUNS, WEAPONS } from '../src/sim/weapons.ts'
import { levelled } from './wearing.mjs'

const mid = (l) => l.sort((a, b) => a - b)[l.length >> 1]
if (isMainThread) {
  const args = process.argv.slice(2)
  const runs = Number(args.find((a) => /^\d+$/.test(a)) ?? 12)
  const spends = args.find((a) => a.startsWith('spends='))?.slice(7)
  const pairs = args.filter((a) => a.includes('/'))
  const names = pairs.length ? pairs : [...Object.keys(WEAPONS).map((w) => `${w}/pistol`), ...Object.keys(GUNS).filter((g) => g !== 'pistol').map((g) => `sword/${g}`)]
  const jobs = names.flatMap((name) => [0.25, 0.9].map((skill) => ({ name, skill, runs, spends })))
  console.log('class'.padEnd(24), 'bot       median wave   pace   hurt')
  const rows = []
  const work = async () => {
    for (let job = jobs.shift(); job; job = jobs.shift()) {
      const r = await new Promise((ok, no) => new Worker(new URL(import.meta.url), { workerData: job }).once('message', ok).once('error', no))
      rows.push(`${job.name.padEnd(24)} ${(job.skill > 0.5 ? 'careful' : 'careless').padEnd(9)} ${String(r.wave).padStart(6)} ${r.pace.toFixed(1).padStart(12)} ${r.hurt.toFixed(0).padStart(6)}`)
    }
  }
  await Promise.all(Array.from({ length: Math.min(6, availableParallelism()) }, work))
  console.log(rows.sort().join('\n'))
} else {
  const { name, skill, runs, spends } = workerData
  const [weapon, gun, signature = weapon === 'heavy' ? 'upheaval' : 'line'] = name.split('/')
  const tune = defaultTune()
  const [, of, level = 1, , spell, at] = gun.match(/^([a-z]+)(\d)?(\+([a-z]+)(\d))?$/)
  const strength = { ...NO_GEAR, gun: 1.25 ** (level - 1) }
  const out = []
  for (const arena of Object.values(ARENAS))
    for (let i = 0; i < runs; i++) {
      const run = newRun(arena, 100 + i, tune, { weapon, gun: of, signature: levelled(signature), spell: spell ? { id: spell, level: Number(at) } : null })
      const bot = makeBot(100 + i, skill, { spends })
      let hurt = 0
      let early = 0
      for (let n = 0; n < (8 * 60) / STEP && run.heroes[0].action.kind !== 'dead'; n++) {
        const { hp } = run.heroes[0]
        step(run, [{ ...bot(run), strength }], tune)
        hurt += Math.max(0, hp - run.heroes[0].hp)
        if (run.groups[0].wave <= 8) early = run.time
      }
      const { wave } = run.groups[0]
      out.push({ wave, pace: early / Math.min(8, wave), hurt: hurt / wave })
    }
  parentPort.postMessage({ wave: mid(out.map((o) => o.wave)), pace: mid(out.map((o) => o.pace)), hurt: mid(out.map((o) => o.hurt)) })
}
