import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { CUES, cuesOf } from '../src/app/combat/cues.ts'
import { ATTACKS, BORROWED, MADE_OF, MIXES, notesOf, SAID, TAKEN } from '../src/app/combat/layered/table.ts'
import { gather, isHeard } from '../src/app/combat/gather.ts'
import { acousticsOf, type Floor, type Said } from '../src/app/combat/style.ts'
import { ATTACKS as BLOWN, FOES, specOf } from '../src/sim/foes.ts'
import { CAMP } from '../src/sim/camp.ts'
import { defaultTune } from '../src/sim/tune.ts'
import { DEEP, deepFrom, ZONE, zoneFrom } from '../src/sim/places.ts'
import type { Blow, FoeKind, Part, RunEvent } from '../src/sim/run.ts'
import { type GunId, GUNS, type SignatureId, SIGNATURES, STARTER, type WeaponId, WEAPONS } from '../src/sim/weapons.ts'

const at = { x: 0, z: 0, dx: 0, dz: 1, id: 1, facing: 0, hero: 0, held: 0 }
const blows: Record<Blow, true> = { cut: true, back: true, slam: true, heave: true, thrust: true, signature: true, bolt: true, blast: true, burst: true }
const parts: Record<SignatureId, Part[]> = { line: ['stop', 'open'], undertow: ['pull', 'rip'], wings: ['fly'], upheaval: ['land', 'tooth'] }
const BLOWS = Object.keys(blows) as Blow[]
const KINDS: FoeKind[] = [...(Object.keys(FOES) as FoeKind[]), 'doorkeeper']

test('every swing, shot, blow and death has a sound, so a new weapon or enemy is never silent', () => {
  const events: RunEvent[] = [
    ...(Object.keys(WEAPONS) as WeaponId[]).flatMap((weapon) => WEAPONS[weapon].swings.map((_, n): RunEvent => ({ ...at, type: 'swing', weapon, n }))),
    ...(Object.keys(GUNS) as GunId[]).map((gun): RunEvent => ({ ...at, type: 'shot', gun })),
    ...KINDS.flatMap((foe) => BLOWS.flatMap((blow): RunEvent[] => [{ ...at, type: 'hit', foe, blow }, { ...at, type: 'kill', foe, blow }])),
  ]
  for (const e of events) {
    const cues = cuesOf(e) ?? []
    assert.ok(cues.length && notesOf(e, fighters[0], 'stone')?.length, JSON.stringify(e))
    for (const id of cues) assert.ok(id in CUES, `nothing sounds like ${id}`)
  }
})

test('gathering, letting go and every part of a signature has a sound of its own', () => {
  const events: RunEvent[] = [
    ...(['charge', 'charged', 'uncharge'] as const).map((type): RunEvent => ({ ...at, type })),
    ...(Object.keys(SIGNATURES) as SignatureId[]).flatMap((signature): RunEvent[] => [{ ...at, type: 'signature', signature, power: 1 }, ...parts[signature].map((part): RunEvent => ({ ...at, type: 'part', signature, part, n: 0, power: 1, size: 1 }))]),
  ]
  for (const e of events) {
    const ids = layers(e) ?? []
    assert.ok(ids.length, JSON.stringify(e))
    for (const id of ids) assert.ok(tape.takes[id]?.length, `${id} is not on the tape`)
  }
})

test('a warning and a find are not combat, so they sound as they always did', () => {
  assert.equal(cuesOf({ ...at, type: 'windup', foe: 'brute' }), null)
  assert.equal(cuesOf({ ...at, type: 'drop' }), null)
  assert.equal(cuesOf({ ...at, type: 'heal', hero: 0 }), null)
})

const tape: { takes: Record<string, number[][]> } = JSON.parse(readFileSync(new URL('../src/app/combat/layered/tape.json', import.meta.url), 'utf8'))
const fighters = (Object.keys(WEAPONS) as WeaponId[]).flatMap((weapon) => (Object.keys(GUNS) as GunId[]).map((gun) => ({ x: 0, z: 0, loadout: { ...STARTER, weapon, gun } })))
const layers = (e: Said, hero = fighters[0], floor: Floor = 'stone') => notesOf(e, hero, floor)?.map(({ id }) => id)

test('whatever is struck, with whatever, its layers are on the tape', () => {
  assert.deepEqual(Object.keys(MIXES).filter((id) => !tape.takes[id]?.length), [], 'every layer needs a take')
  assert.deepEqual(Object.keys(MIXES).filter((id) => /^(hit|kill|warn|strike)-(?!doorkeeper)|-(air|edge|weight|shot)$/.test(id) && tape.takes[id].length < 2), [], 'what is heard over and over needs two')
  assert.deepEqual(Object.keys(tape.takes).filter((id) => !(id in MIXES)), ['open', 'deep'], 'nothing else is worth downloading')
  for (const hero of fighters) for (const foe of KINDS) for (const blow of BLOWS) {
    const [hit, block, broken] = (['hit', 'block', 'break'] as const).map((type) => layers({ ...at, type, foe, blow }, hero))
    assert.ok(hit!.includes(`hit-${MADE_OF[foe]}`), `${foe} is not heard being hit`)
    assert.ok(block!.includes(foe === 'doorkeeper' ? 'gate' : 'shield') && !block!.some((id) => id.startsWith('hit')), 'a blocked blow never reaches the body')
    const kill = layers({ ...at, type: 'kill', foe, blow }, hero)
    // One that dies by exploding is heard to, and a boss bursts some time after the blow that felled it.
    if (foe === 'doorkeeper') assert.deepEqual(kill, ['kill-doorkeeper'])
    else if (FOES[foe].blast) assert.deepEqual(kill, ['boom', 'gore'])
    else assert.deepEqual(kill, [...hit!, `kill-${MADE_OF[foe]}`])
    for (const id of [...hit!, ...block!, ...broken!, ...(kill ?? [])]) assert.ok(id in MIXES, `nothing sounds like ${id}`)
  }
})

test('every weapon sounds its own way whether it misses or lands', () => {
  for (const weapon of Object.keys(WEAPONS) as WeaponId[]) for (const n of WEAPONS[weapon].swings.keys()) {
    const hero = { x: 0, z: 0, loadout: { ...STARTER, weapon } }
    const { leap, blow } = WEAPONS[weapon].swings[n]
    assert.deepEqual(layers({ ...at, type: 'swing', weapon, n }, hero), [weapon !== 'sword' ? `${weapon}-air` : leap ? 'sword-leap' : blow === 'back' ? 'sword-back' : 'sword-air'])
    assert.ok(layers({ ...at, type: 'hit', foe: 'husk', blow: 'cut' }, hero)!.some((id) => id.startsWith(weapon)))
  }
  for (const gun of Object.keys(GUNS) as GunId[]) assert.deepEqual(layers({ ...at, type: 'shot', gun }), [`${gun}-shot`])
})

test('every attack warns in a voice of its own, and is over before the blow lands', () => {
  const times = [...Object.entries(FOES), ...Object.entries(BLOWN).map(([id, spec]) => [`doorkeeper-${id}`, spec] as const)].map(([by, { windup }]) => [by, windup * defaultTune().warning])
  const lands: Record<string, number> = Object.fromEntries(times)
  // What the Doorkeeper has no sounds for yet borrows them, and those have to fit too.
  const lent = Object.keys(BORROWED).map((id) => `doorkeeper-${id}`)
  assert.deepEqual([...Object.keys(ATTACKS), ...lent].sort(), Object.keys(lands).sort())
  for (const by of Object.keys(ATTACKS)) {
    const [foe, attack] = by.split('-')
    const e = (type: 'windup' | 'strike') => ({ ...at, type, foe, attack }) as unknown as RunEvent
    assert.deepEqual(layers(e('windup')), [`warn-${by}`])
    for (const id of layers(e('strike'))!) assert.ok(id in MIXES, `nothing sounds like ${id}`)
    // Takes are played up to 3% slower.
    for (const [, length] of tape.takes[`warn-${by}`]) assert.ok(length < lands[by] * 0.97, `${by} warns for ${length} s of ${lands[by]}`)
  }
  for (const [attack, { warn, strike }] of Object.entries(BORROWED)) {
    const e = (type: 'windup' | 'strike') => ({ ...at, type, foe: 'doorkeeper', attack }) as unknown as RunEvent
    assert.deepEqual([layers(e('windup')), layers(e('strike'))], [[warn.id], strike.map(({ id }) => id)])
    for (const { id } of [warn, ...strike]) assert.ok(id in MIXES, `nothing sounds like ${id}`)
    for (const [, length] of tape.takes[warn.id]) assert.ok(length / warn.pitch < lands[`doorkeeper-${attack}`] * 0.97, `${attack} warns for ${length / warn.pitch} s of ${lands[`doorkeeper-${attack}`]}`)
  }
  assert.deepEqual(layers({ ...at, type: 'shock', foe: 'doorkeeper', attack: 'quake' } as unknown as RunEvent), SAID.shock!.map(({ id }) => id))
})

test('whatever else happens has its layers, and finds and health keep their notes', () => {
  for (const [name, notes] of Object.entries({ ...SAID, ...TAKEN })) for (const { id } of notes!) assert.ok(id in MIXES, `${name} needs ${id}`)
  for (const e of [{ x: 0, z: 0, type: 'heal', hero: 0 }, { x: 0, z: 0, type: 'drop', prize: true }, { x: 0, z: 0, type: 'find', id: '', item: '', hero: 0 }, { x: 0, z: 0, type: 'find', id: '', item: 'cores', prize: true, hero: 0 }] as const) assert.equal(layers(e), undefined)
  const tread = { type: 'tread', hero: 0, x: 0, z: 0 } as const
  assert.deepEqual((['stone', 'grit', 'earth'] as const).map((floor) => layers(tread, undefined, floor)), [['tread-stone'], ['tread-stone', 'tread-grit'], ['tread-grit']])
})

test('the open zone is open with grit underfoot, and every dungeon is deep stone', () => {
  assert.deepEqual(acousticsOf(ZONE), { hall: 'open', floor: 'grit', bed: 'open' })
  assert.deepEqual(acousticsOf(zoneFrom(1).zone), acousticsOf(ZONE))
  assert.deepEqual(acousticsOf(deepFrom(1, 'low')[0]), acousticsOf(DEEP.low[0]))
  assert.equal(acousticsOf(CAMP).bed, 'camp')
  for (const area of Object.values(DEEP).flat()) assert.deepEqual(acousticsOf(area), { hall: 'deep', floor: 'stone', bed: 'deep' })
})

test("a partner's blow sounds like the partner's weapon, apart from the player's own", () => {
  const heroes = [{ x: 0, z: 0, loadout: STARTER }, { x: 3, z: 0, loadout: { weapon: 'heavy', gun: 'mortar', signature: 'upheaval' } }] as const
  const blow = (hero?: number) => ({ ...at, type: 'hit', foe: 'husk', blow: hero === undefined ? 'burst' : 'cut', hero }) as const
  const heard = (ears: number, ...events: RunEvent[]) => gather(events, { heroes: [...heroes], ears }, { notes: notesOf, mixes: MIXES }, 'stone').heard.map(({ note, theirs }) => `${note.id}${theirs ? ' theirs' : ''}`)
  assert.deepEqual(heard(0, blow(0)), ['sword-edge', 'sword-weight', 'hit-flesh'])
  assert.deepEqual(heard(0, blow(1)), ['heavy-edge theirs', 'heavy-weight theirs', 'hit-flesh theirs'])
  assert.deepEqual(heard(0, blow(0), blow(1)).length, 6, 'both are heard when they strike at once')
  assert.deepEqual(heard(1, blow(1))[0], 'heavy-edge', 'whoever is heard from is heard in full')
  assert.deepEqual(heard(0, blow()), ['hit-flesh'], 'nobody did this')
})

test('of what a partner does, only what comes of it is heard', () => {
  const by = (type: 'swing' | 'dash' | 'hurt' | 'down' | 'up', hero: number) => ({ ...at, type, hero, weapon: 'sword', n: 0 }) as RunEvent
  assert.deepEqual((['swing', 'dash', 'hurt', 'down', 'up'] as const).filter((type) => isHeard(by(type, 1), 0)), ['down', 'up'])
  assert.ok(isHeard(by('swing', 1), 1), 'someone who has fallen hears whoever they watch')
})

test('whatever is held is let go by whatever its voice does next', () => {
  const heroes = [{ x: 0, z: 0, loadout: STARTER }]
  const hear = (...events: Said[]) => gather(events, { heroes, ears: 0 }, { notes: notesOf, mixes: MIXES }, 'stone').heard
  const holds = (e: Said) => hear(e).filter(({ note }) => MIXES[note.id].held).map(({ note }) => note.voice)
  const mine = (type: string) => ({ ...at, type, weapon: 'sword', n: 0 }) as unknown as Said
  assert.deepEqual([holds(mine('charge')), holds(mine('charged'))], [['blade 0'], ['blade 0']])
  // Every way a gathering can end.
  for (const type of ['charge', 'charged', 'uncharge', 'swing', 'down', 'dead', 'lost']) assert.ok(hear(mine(type)).some(({ voices }) => voices.includes('blade 0')), `${type} leaves the hum on`)
  const bloat = (type: string, id: number) => ({ ...at, type, id, foe: 'bloat', blow: 'cut', heat: 0.5 }) as Said
  for (const type of ['prime', 'cool', 'windup']) assert.deepEqual(holds(bloat(type, 7)), ['foe 7'])
  assert.deepEqual(hear(bloat('prime', 1), bloat('prime', 2)).map(({ voices }) => voices), [['foe 1'], ['foe 2']], 'each can cool by itself')
  assert.deepEqual(hear(bloat('kill', 1), bloat('kill', 2))[0].voices, ['foe 1', 'foe 2'], 'one blast ends both fuses')
  for (const [id, mix] of Object.entries(MIXES)) if (mix.loop) assert.ok(mix.held, `${id} would never end`)
})
