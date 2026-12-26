// What a whole bar of dust is worth, whichever way it is spent. Usage: pnpm worth
// A full bar is spent as fast as it goes on groups that stand still, by somebody who stands where it is best: all of a quick heavy attack's four, both of a heavy one's, or one spell.
// `one` is harm to somebody great who is alone, `crowd` to all of a camp together, and `kills` how many of an everyday camp of twelve are gone. All of it is in a sword's plain cuts, with the seconds it takes.
import { FOES } from '../src/sim/foes.ts'
import { dist } from '../src/sim/math.ts'
import { newRun, STEP } from '../src/sim/run.ts'
import { spellOf, SPELLS } from '../src/sim/spells.ts'
import { step } from '../src/sim/step.ts'
import { defaultTune } from '../src/sim/tune.ts'
import { SIGNATURES, signatureOf, WEAPONS } from '../src/sim/weapons.ts'
import { OPEN } from '../test/open.ts'

const tune = defaultTune()
const PLACES = {
  // Shoulder to shoulder, as they are once they have come up to somebody. In a wide loose bunch, and in a line on their way.
  close: Array.from({ length: 12 }, (_, i) => [Math.sin(i * 2.4) * (0.9 + i * 0.13), 2.2 + Math.cos(i * 2.4) * (0.9 + i * 0.13)]),
  round: Array.from({ length: 12 }, (_, i) => [Math.sin(i * 0.5236) * (1.8 + (i % 3) * 0.8), Math.cos(i * 0.5236) * (1.8 + (i % 3) * 0.8)]),
  'in a line': Array.from({ length: 12 }, (_, i) => [((i % 3) - 1) * 0.9, 1.6 + Math.floor(i / 3) * 1.4]),
}
const ONE = [[0, 1.9]]
let ids = 1
const foe = (kind, [x, z], hp) => ({ id: ids++, group: 0, kind, x, z, vx: 0, vz: 0, facing: Math.PI, hp, full: hp, flash: 0, held: 0, quarry: 0, wait: 1e9, phase: 0, action: { kind: 'daze', t: 0, time: 1e9 } })
function spend(loadout, places, kind, hp) {
  const run = newRun(OPEN, 1, tune, { weapon: 'sword', gun: 'pistol', spell: null, signature: { id: 'line', level: 1 }, ...loadout })
  for (const g of run.groups) Object.assign(g, { t: 1e9 })
  const [h] = run.heroes
  Object.assign(h, { x: 0, z: 0, facing: 0, dust: 1 })
  run.foes = places.map(([x, z]) => foe(kind, [x, z], hp))
  const all = [...run.foes]
  const { costs } = signatureOf(h.loadout.signature.id)
  let [left, over] = [loadout.spell ? 1 : Math.round(1 / costs), 0]
  for (let i = 0; i < 9 / STEP; i++) {
    const alive = run.foes.filter((f) => f.hp > 0)
    // At whoever stands in the thick of them.
    const at = [...alive].sort((a, b) => alive.reduce((n, f) => n + dist(f, a) - dist(f, b), 0))[0]
    const free = h.action.kind === 'free' && !run.strikes.length
    if (left && free && at) {
      left--
      step(run, [{ move: { x: 0, z: 0 }, goto: null, aim: at, attack: false, shoot: false, dash: false, ...(loadout.spell ? { cast: { way: { x: at.x - h.x, z: at.z - h.z }, lean: 0.2 } } : { heavy: true }) }], tune)
    } else step(run, [{ move: { x: 0, z: 0 }, goto: null, aim: at ?? { x: 0, z: 9 }, attack: false, shoot: false, dash: false }], tune)
    if (!left && !run.strikes.length && h.action.kind === 'free' && !run.patches.length) { over ||= run.time; break }
  }
  return { harm: all.reduce((n, f) => n + f.full - Math.max(0, f.hp), 0) / tune.damage, dead: all.filter((f) => f.hp <= 0).length, time: over || run.time }
}
const cut = WEAPONS.sword.swings[0].damage
const rows = [
  ...Object.entries(SIGNATURES).flatMap(([id, { costs, name, for: weapon, levels }]) => levels.map((_, i) => [`${Math.round(1 / costs)} x ${name} ${i + 1}`, { signature: { id, level: i + 1 }, weapon }])),
  ...Object.keys(SPELLS).flatMap((id) => [1, 2, 3].map((level) => [`${spellOf(id).name} ${level}`, { spell: { id, level } }])),
]
console.log(`${'a whole bar as'.padEnd(18)}${'one'.padStart(6)}${Object.keys(PLACES).map((k) => `${k}, harm`.padStart(18) + 'kills'.padStart(7)).join('')}${'seconds'.padStart(9)}`)
for (const [name, loadout] of rows) {
  const one = spend(loadout, ONE, 'brute', 9999)
  const crowds = Object.values(PLACES).map((p) => [spend(loadout, p, 'husk', 9999), spend(loadout, p, 'husk', FOES.husk.hp)])
  console.log(`${name.padEnd(18)}${(one.harm / cut).toFixed(0).padStart(6)}${crowds.map(([a, b]) => (a.harm / cut).toFixed(0).padStart(18) + String(b.dead).padStart(7)).join('')}${one.time.toFixed(1).padStart(9)}`)
}
