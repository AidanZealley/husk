import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { test } from 'node:test'
import { ECONOMY } from '../src/profile/economy.ts'
import { apply, diveOf, everything, having, lent, loadoutOf, newProfile, type Profile, type ProfileEvent, taught } from '../src/profile/profile.ts'
import { levelOf, nextLevel, shownTo, usedIn, worthLearning } from '../src/profile/skills.ts'
import { begin } from '../src/sim/dive.ts'
import { REGION_IDS, REGIONS } from '../src/sim/regions.ts'
import { kindOf, type SkillId, SKILLS, skillOf } from '../src/sim/skills.ts'
import { defaultTune } from '../src/sim/tune.ts'
import { KNOWN_FROM_THE_START } from '../src/sim/weapons.ts'

const from = (p: Profile, ...events: ProfileEvent[]) => events.reduce(apply, p)
const rich = (over: Partial<Profile> = {}): Profile => ({ ...newProfile(), now: { kind: 'camp' }, trophies: 100, splinters: 10, ...over })
const refuses = (p: Profile, e: ProfileEvent, why?: string) => assert.equal(apply(p, e), p, why)

test('a new player has one heavy attack for each kind of sword and no spell, and uses the one for the sword in hand', () => {
  assert.deepEqual(loadoutOf(newProfile()), { weapon: 'sword', gun: 'pistol', signature: { id: 'line', level: 1 }, spell: null })
  assert.deepEqual(loadoutOf(having(['weapon/houndstooth'], 1)).signature, { id: 'upheaval', level: 1 })
  refuses(newProfile(), { type: 'choose', skill: 'lash' })
})

/** Built, and waiting for Aidan to say whether it stays. */
const WAITING: SkillId[] = ['headsman']

test('every skill but the two of the start is taught in exactly one region, and the teacher shows it once that is open', () => {
  const taughtIn = REGION_IDS.flatMap((id) => REGIONS[id].teaches)
  assert.deepEqual([...taughtIn, ...WAITING, ...Object.values(KNOWN_FROM_THE_START)].sort(), [...SKILLS].sort())
  for (const id of REGION_IDS) assert.ok(REGIONS[id].teaches.length)
  const early = shownTo(newProfile())
  assert.ok(early.includes('undertow') && early.includes('lash') && !early.includes('wings') && !early.includes('cinder'))
  refuses(rich(), { type: 'learn', skill: 'wings', to: 1 })
  assert.equal(from(rich({ open: ['crypt', 'works'] }), { type: 'learn', skill: 'wings', to: 1 }).known.wings, 1)
})

test('learning takes the trophies once, at the camp or on a dive, one level at a time and no further than there are', () => {
  const p = rich()
  const one = apply(p, { type: 'learn', skill: 'gyre', to: 1 })
  assert.deepEqual([one.known.gyre, one.trophies, one.chosen.spell], [1, 100 - ECONOMY.skills[1].trophies!, 'gyre'], 'the first spell is in use at once')
  refuses(one, { type: 'learn', skill: 'gyre', to: 1 }, 'the same press again')
  refuses(one, { type: 'learn', skill: 'gyre', to: 3 })
  refuses({ ...one, now: { kind: 'away' } }, { type: 'learn', skill: 'gyre', to: 2 })
  assert.equal(from({ ...one, now: { kind: 'dive', at: begin('delve', 7, defaultTune()), found: [] } }, { type: 'learn', skill: 'gyre', to: 2 }).known.gyre, 2, 'the teacher meets them down there')
  refuses({ ...one, trophies: ECONOMY.skills[2].trophies! - 1 }, { type: 'learn', skill: 'gyre', to: 2 })
  const top = from(one, { type: 'learn', skill: 'gyre', to: 2 }, { type: 'learn', skill: 'gyre', to: 3 })
  assert.deepEqual([top.known.gyre, top.splinters, nextLevel(top, 'gyre')], [3, 10 - ECONOMY.skills[3].splinters!, null])
  // A second spell waits to be chosen, and so does another heavy attack.
  const two = from(top, { type: 'learn', skill: 'lash', to: 1 }, { type: 'learn', skill: 'undertow', to: 1 })
  assert.deepEqual([two.chosen.spell, two.chosen.sword], ['gyre', 'line'])
  assert.deepEqual(loadoutOf(from(two, { type: 'choose', skill: 'lash' }, { type: 'choose', skill: 'undertow' })), { ...loadoutOf(two), signature: { id: 'undertow', level: 1 }, spell: { id: 'lash', level: 1 } })
})

test('a skill is chosen for its own kind of sword, and is there again when that sword is', () => {
  const p = { ...taught(having(['weapon/worn', 'weapon/houndstooth'], 1), 1), now: { kind: 'camp' as const } }
  const used = apply(p, { type: 'choose', skill: 'wings' })
  assert.deepEqual([loadoutOf(used).signature.id, used.chosen.heavy], ['wings', 'upheaval'])
  const heavy = apply(used, { type: 'equip', id: p.carried.find((t) => t.kind === 'weapon/houndstooth')!.id })
  assert.deepEqual([loadoutOf(heavy).weapon, loadoutOf(heavy).signature.id], ['heavy', 'upheaval'])
  refuses(used, { type: 'choose', skill: 'wings' })
})

test('trying one gives it at that level with a sword it can be done with, and changes nothing that is owned', () => {
  const p = newProfile(), was = structuredClone(p)
  for (const id of SKILLS) for (const level of [1, 2, 3] as const) {
    const { weapon, signature, spell } = loadoutOf(lent(p, id, level))
    const kind = kindOf(id)
    assert.deepEqual(kind === 'spell' ? spell : signature, { id, level: Math.min(level, skillOf(id).levels.length) })
    assert.equal(weapon, kind === 'heavy' ? 'heavy' : 'sword')
  }
  assert.deepEqual(p, was)
})

test('what the teacher could do now is a spell first, then something new, and nothing that can not be paid', () => {
  assert.deepEqual(worthLearning(newProfile()), [])
  const some = rich({ trophies: 2, splinters: 0 })
  assert.deepEqual(worthLearning(some).slice(0, 2).map(kindOf), ['spell', 'spell'])
  assert.deepEqual(worthLearning(everything(5)), [])
})

test('trophies come from a dive like any material, and what is not known in this build is left alone', () => {
  const p = from(newProfile(), { type: 'begin', dive: begin('rooms', 7, defaultTune()) }, { type: 'find', find: { id: '7:hall:trophies-0', item: 'trophies', n: 4 } })
  assert.deepEqual([p.trophies, diveOf(p)!.found.length], [4, 1])
  const later = { ...p, known: { ...p.known, shell: 2 }, chosen: { ...p.chosen, sword: 'shell' } } as unknown as Profile
  assert.deepEqual([usedIn(later, 'sword').id, levelOf(later, 'line'), shownTo(later).includes('shell' as never)], ['line', 1, false])
})

test('every skill has a picture for its card, and says what it and each of its levels does', () => {
  for (const id of SKILLS) {
    assert.ok(existsSync(new URL(`../src/app/cards/${id}.png`, import.meta.url)), `${id} has no picture: see docs/cards.md`)
    const { name, does, levels } = skillOf(id)
    assert.ok(name && does.endsWith('.') && levels.every(({ adds }) => adds && !adds.endsWith('.')), id)
  }
})
