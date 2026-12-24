import assert from 'node:assert/strict'
import { test } from 'node:test'
import { CUES, cuesOf } from '../src/app/combat/cues.ts'
import { FOES } from '../src/sim/foes.ts'
import type { Blow, FoeKind, RunEvent } from '../src/sim/run.ts'
import { type GunId, GUNS, type WeaponId, WEAPONS } from '../src/sim/weapons.ts'

test('every swing, shot, blow and death has a sound, so a new weapon or enemy is never silent', () => {
  const at = { x: 0, z: 0, dx: 0, dz: 1, id: 1, facing: 0, hero: 0, held: 0 }
  const blows: Record<Blow, true> = { cut: true, back: true, slam: true, heave: true, thrust: true, bolt: true, blast: true, burst: true }
  const events: RunEvent[] = [
    ...(Object.keys(WEAPONS) as WeaponId[]).flatMap((weapon) => WEAPONS[weapon].swings.map((_, n): RunEvent => ({ ...at, type: 'swing', weapon, n }))),
    ...(Object.keys(GUNS) as GunId[]).map((gun): RunEvent => ({ ...at, type: 'shot', gun })),
    ...(Object.keys(FOES) as FoeKind[]).flatMap((foe) => (Object.keys(blows) as Blow[]).flatMap((blow): RunEvent[] => [{ ...at, type: 'hit', foe, blow }, { ...at, type: 'kill', foe, blow }])),
  ]
  for (const e of events) {
    const cues = cuesOf(e) ?? []
    assert.ok(cues.length, JSON.stringify(e))
    for (const id of cues) assert.ok(id in CUES, `nothing sounds like ${id}`)
  }
})

test('a warning and a find are not combat, so they sound as they always did', () => {
  const at = { x: 0, z: 0 }
  assert.equal(cuesOf({ ...at, type: 'windup', foe: 'brute' }), null)
  assert.equal(cuesOf({ ...at, type: 'drop' }), null)
  assert.equal(cuesOf({ ...at, type: 'heal', hero: 0 }), null)
})
