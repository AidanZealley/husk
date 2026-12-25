import assert from 'node:assert/strict'
import { test } from 'node:test'
import { GUNS, type GunId, STARTER, WEAPONS, type WeaponId } from '../src/sim/weapons.ts'
import { middleWave } from './bots.ts'

/** Middle wave a careful bot reaches in four minutes, which is mostly how fast the class clears. */
const pace = (weapon: WeaponId, gun: GunId) =>
  middleWave(9, { skill: 0.9, id: 'crypt', minutes: 4, loadout: { ...STARTER, weapon, gun } })

test('every class clears at a similar pace', async (t) => {
  const others: [WeaponId, GunId][] = [
    ...(Object.keys(WEAPONS) as WeaponId[]).filter((w) => w !== STARTER.weapon).map((w): [WeaponId, GunId] => [w, STARTER.gun]),
    ...(Object.keys(GUNS) as GunId[]).filter((g) => g !== STARTER.gun).map((g): [WeaponId, GunId] => [STARTER.weapon, g]),
  ]
  const [base, ...reached] = await Promise.all([pace(STARTER.weapon, STARTER.gun), ...others.map((o) => pace(...o))])
  for (const [i, [weapon, gun]] of others.entries()) {
    const wave = reached[i]
    t.diagnostic(`${weapon} and ${gun}: wave ${wave}, against ${base}`)
    // Wide, because a bot now sometimes falls before its time is up, which moves the middle by a few waves.
    assert.ok(wave > base * 0.75 && wave < base * 1.4, `${weapon} and ${gun} reach wave ${wave}, against ${base}`)
  }
})
