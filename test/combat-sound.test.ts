import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { CUES, cuesOf } from '../src/app/combat/cues.ts'
import { ARMS, MADE_OF, MIXES, notesOf } from '../src/app/combat/layered/table.ts'
import { gather } from '../src/app/combat/gather.ts'
import { echoOf } from '../src/app/combat/style.ts'
import { FOES } from '../src/sim/foes.ts'
import { DEEP, ZONE } from '../src/sim/places.ts'
import type { Blow, FoeKind, RunEvent } from '../src/sim/run.ts'
import { type GunId, GUNS, STARTER, type WeaponId, WEAPONS } from '../src/sim/weapons.ts'

const at = { x: 0, z: 0, dx: 0, dz: 1, id: 1, facing: 0, hero: 0, held: 0 }
const blows: Record<Blow, true> = { cut: true, back: true, slam: true, heave: true, thrust: true, bolt: true, blast: true, burst: true }
const BLOWS = Object.keys(blows) as Blow[]
const KINDS = Object.keys(FOES) as FoeKind[]

test('every swing, shot, blow and death has a sound, so a new weapon or enemy is never silent', () => {
  const events: RunEvent[] = [
    ...(Object.keys(WEAPONS) as WeaponId[]).flatMap((weapon) => WEAPONS[weapon].swings.map((_, n): RunEvent => ({ ...at, type: 'swing', weapon, n }))),
    ...(Object.keys(GUNS) as GunId[]).map((gun): RunEvent => ({ ...at, type: 'shot', gun })),
    ...KINDS.flatMap((foe) => BLOWS.flatMap((blow): RunEvent[] => [{ ...at, type: 'hit', foe, blow }, { ...at, type: 'kill', foe, blow }])),
  ]
  for (const e of events) {
    const cues = cuesOf(e) ?? []
    assert.ok(cues.length, JSON.stringify(e))
    for (const id of cues) assert.ok(id in CUES, `nothing sounds like ${id}`)
  }
})

test('a warning and a find are not combat, so they sound as they always did', () => {
  assert.equal(cuesOf({ ...at, type: 'windup', foe: 'brute' }), null)
  assert.equal(cuesOf({ ...at, type: 'drop' }), null)
  assert.equal(cuesOf({ ...at, type: 'heal', hero: 0 }), null)
})

const tape: { takes: Record<string, number[][]> } = JSON.parse(readFileSync(new URL('../src/app/combat/layered/tape.json', import.meta.url), 'utf8'))
const fighters = (Object.keys(WEAPONS) as WeaponId[]).flatMap((weapon) => (Object.keys(GUNS) as GunId[]).map((gun) => ({ x: 0, z: 0, loadout: { weapon, gun } })))
const layers = (e: RunEvent, hero = fighters[0]) => notesOf(e, hero)?.map(({ id }) => id)

test('whatever is struck, with whatever, its layers are on the tape', () => {
  assert.deepEqual(Object.keys(MIXES).filter((id) => !((tape.takes[id]?.length ?? 0) > 1)), [], 'every layer needs at least two takes')
  for (const hero of fighters) for (const foe of KINDS) for (const blow of BLOWS) {
    const [hit, block, broken] = (['hit', 'block', 'break'] as const).map((type) => layers({ ...at, type, foe, blow }, hero))
    assert.ok(hit!.includes(`hit-${MADE_OF[foe]}`), `${foe} is not heard being hit`)
    assert.ok(block!.includes('shield') && !block!.some((id) => id.startsWith('hit')), 'a blocked blow never reaches the body')
    const kill = layers({ ...at, type: 'kill', foe, blow }, hero)
    // One that dies by exploding sounds as it did.
    if (FOES[foe].blast) assert.equal(kill, undefined)
    else assert.deepEqual(kill, [...hit!, `kill-${MADE_OF[foe]}`])
    for (const id of [...hit!, ...block!, ...broken!, ...(kill ?? [])]) assert.ok(id in MIXES, `nothing sounds like ${id}`)
  }
})

test('a weapon with layers sounds its own way whether it misses or lands, and one without keeps its old sound', () => {
  for (const weapon of Object.keys(WEAPONS) as WeaponId[]) for (const n of WEAPONS[weapon].swings.keys()) {
    const hero = { x: 0, z: 0, loadout: { ...STARTER, weapon } }
    assert.deepEqual(layers({ ...at, type: 'swing', weapon, n }, hero), ARMS[weapon] && [`${weapon}-air`])
    assert.equal(layers({ ...at, type: 'hit', foe: 'husk', blow: 'cut' }, hero)!.some((id) => id.startsWith(weapon)), weapon in ARMS)
  }
  for (const gun of Object.keys(GUNS) as GunId[]) assert.deepEqual(layers({ ...at, type: 'shot', gun }), ARMS[gun] && [`${gun}-shot`])
})

test('layered combat leaves warnings and finds alone', () => {
  for (const e of [{ x: 0, z: 0, type: 'windup', foe: 'brute' }, { x: 0, z: 0, type: 'drop' }, { x: 0, z: 0, type: 'heal', hero: 0 }] as const) assert.equal(layers(e), undefined)
})

test('the open zone is open, and every dungeon is deep', () => {
  assert.equal(echoOf(ZONE), 'open')
  for (const area of Object.values(DEEP).flat()) assert.equal(echoOf(area), 'deep')
})

test("a partner's blow sounds like the partner's weapon, apart from the player's own", () => {
  const heroes = [{ x: 0, z: 0, loadout: STARTER }, { x: 3, z: 0, loadout: { weapon: 'heavy', gun: 'mortar' } }] as const
  const blow = (hero?: number) => ({ ...at, type: 'hit', foe: 'husk', blow: hero === undefined ? 'burst' : 'cut', hero }) as const
  const heard = (ears: number, ...events: RunEvent[]) => gather(events, { heroes: [...heroes], ears }, { notes: notesOf }).heard.map(({ note, theirs }) => `${note.id}${theirs ? ' theirs' : ''}`)
  assert.deepEqual(heard(0, blow(0)), ['sword-edge', 'sword-weight', 'hit-flesh'])
  assert.deepEqual(heard(0, blow(1)), ['heavy-edge theirs', 'heavy-weight theirs', 'hit-flesh theirs'])
  assert.deepEqual(heard(0, blow(0), blow(1)).length, 6, 'both are heard when they strike at once')
  assert.deepEqual(heard(1, blow(1))[0], 'heavy-edge', 'whoever is heard from is heard in full')
  assert.deepEqual(heard(0, blow()), ['hit-flesh'], 'nobody did this')
})
