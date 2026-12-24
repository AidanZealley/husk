import assert from 'node:assert/strict'
import { test } from 'node:test'
import { GUNS, type GunId, STARTER, WEAPONS, type WeaponId } from '../src/sim/weapons.ts'
import { botRun, waveOf } from './bots.ts'

/** Middle wave a careful bot reaches in four minutes, which is mostly how fast the class clears. */
const pace = (weapon: WeaponId, gun: GunId) =>
  Array.from({ length: 9 }, (_, i) => waveOf(botRun(300 + i, 0.9, 'crypt', 4, { weapon, gun }))).sort((a, b) => a - b)[4]

test('every class clears at a similar pace', (t) => {
  const base = pace(STARTER.weapon, STARTER.gun)
  const others: [WeaponId, GunId][] = [
    ...(Object.keys(WEAPONS) as WeaponId[]).filter((w) => w !== STARTER.weapon).map((w): [WeaponId, GunId] => [w, STARTER.gun]),
    ...(Object.keys(GUNS) as GunId[]).filter((g) => g !== STARTER.gun).map((g): [WeaponId, GunId] => [STARTER.weapon, g]),
  ]
  for (const [weapon, gun] of others) {
    const wave = pace(weapon, gun)
    t.diagnostic(`${weapon} and ${gun}: wave ${wave}, against ${base}`)
    assert.ok(wave > base * 0.75 && wave < base * 1.3, `${weapon} and ${gun} reach wave ${wave}, against ${base}`)
  }
})
