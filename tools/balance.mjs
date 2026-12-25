// Compares weapon and gun classes with bots. Usage: pnpm balance [runs per arena] [weapon/gun[/signature] ...]. In place of a gun it takes a spell and its level, as in `sword/lash3`. A gun with a number is tempered that far, as in `sword/pistol5`.
// "Pace" is seconds of fighting per wave over waves 1 to 8, which is how quickly a class clears. "Hurt" is health lost per wave.
import { availableParallelism } from 'node:os'
import { isMainThread, parentPort, Worker, workerData } from 'node:worker_threads'
import { ARENAS } from '../src/sim/arenas.ts'
import { makeBot } from '../src/sim/bot.ts'
import { newRun, STEP } from '../src/sim/run.ts'
import { step } from '../src/sim/step.ts'
import { defaultTune } from '../src/sim/tune.ts'
import { NO_GEAR } from '../src/sim/strength.ts'
import { SPELLS } from '../src/sim/spells.ts'
import { GUNS, WEAPONS } from '../src/sim/weapons.ts'

const mid = (l) => l.sort((a, b) => a - b)[l.length >> 1]
if (isMainThread) {
  const args = process.argv.slice(2)
  const runs = Number(args.find((a) => /^\d+$/.test(a)) ?? 12)
  const pairs = args.filter((a) => a.includes('/'))
  const names = pairs.length ? pairs : [...Object.keys(WEAPONS).map((w) => `${w}/pistol`), ...Object.keys(GUNS).filter((g) => g !== 'pistol').map((g) => `sword/${g}`)]
  const jobs = names.flatMap((name) => [0.25, 0.9].map((skill) => ({ name, skill, runs })))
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
  const { name, skill, runs } = workerData
  const [weapon, gun, signature = weapon === 'heavy' ? 'upheaval' : 'line'] = name.split('/')
  const tune = defaultTune()
  const [, of, level = 1] = gun.match(/^([a-z]+)(\d)?$/)
  const off = SPELLS[of] ? { kind: 'spell', spell: of, level: Number(level) } : { kind: 'gun', gun: of }
  const strength = { ...NO_GEAR, ...(off.kind === 'gun' && { gun: 1.25 ** (level - 1) }) }
  const out = []
  for (const arena of Object.values(ARENAS))
    for (let i = 0; i < runs; i++) {
      const run = newRun(arena, 100 + i, tune, { weapon, off, signature })
      const bot = makeBot(100 + i, skill)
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
