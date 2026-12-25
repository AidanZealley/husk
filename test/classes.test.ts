import assert from 'node:assert/strict'
import { test } from 'node:test'
import { gun as gunIn, GUNS, type GunId, STARTER, WEAPONS, type WeaponId } from '../src/sim/weapons.ts'
import { middleWave } from './bots.ts'

/** Middle wave a careful bot reaches in four minutes when nothing can hurt it, so only how fast the class clears counts. How well each keeps a bot alive is for `pnpm balance`. */
const pace = (weapon: WeaponId, gun: GunId) =>
  middleWave(9, { skill: 0.9, id: 'crypt', minutes: 4, loadout: { ...STARTER, weapon, off: gunIn(gun) }, moved: { enemyDamage: 0 } })

test('every class clears at a similar pace', async (t) => {
  const pistol = 'pistol'
  const others: [WeaponId, GunId][] = [
    ...(Object.keys(WEAPONS) as WeaponId[]).filter((w) => w !== STARTER.weapon).map((w): [WeaponId, GunId] => [w, pistol]),
    ...(Object.keys(GUNS) as GunId[]).filter((g) => g !== pistol).map((g): [WeaponId, GunId] => [STARTER.weapon, g]),
  ]
  const [base, ...reached] = await Promise.all([pace(STARTER.weapon, pistol), ...others.map((o) => pace(...o))])
  for (const [i, [weapon, gun]] of others.entries()) {
    const wave = reached[i]
    t.diagnostic(`${weapon} and ${gun}: wave ${wave}, against ${base}`)
    assert.ok(wave > base * 0.75 && wave < base * 1.3, `${weapon} and ${gun} reach wave ${wave}, against ${base}`)
  }
})
