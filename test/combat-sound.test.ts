import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { CUES, cuesOf } from '../src/app/combat/cues.ts'
import { ATTACKS, MADE_OF, MIXES, matterOf, notesOf, SAID } from '../src/app/combat/layered/table.ts'
import { type Handled, handled } from '../src/app/handled.ts'
import { gather, isHeard } from '../src/app/combat/gather.ts'
import { acousticsOf, type Floor, type Said } from '../src/app/combat/style.ts'
import { ATTACKS as BLOWN, ATTACKS_OF, BOSSES, FOES, isBoss, specOf } from '../src/sim/foes.ts'
import { MATERIALS } from '../src/profile/economy.ts'
import { isArm, ITEMS } from '../src/profile/items.ts'
import { apply, newProfile, type Profile, type ProfileEvent } from '../src/profile/profile.ts'
import { heroAt, landsAt } from '../src/render/forging.ts'
import { render } from './render.ts'
import { CAMP } from '../src/sim/camp.ts'
import { defaultTune } from '../src/sim/tune.ts'
import { beatOf, beatsIn, blowsBetween } from '../src/render/kit/heart.ts'
import { DEEP, deepFrom, ZONE, zoneFrom } from '../src/sim/places.ts'
import { BEAT, fallsOf, MARCH } from '../src/sim/casting.ts'
import { hurtHero } from '../src/sim/harm.ts'
import { type AttackId, type Blow, type CommonKind, type FoeKind, type Input, newRun, type Part, type RunEvent, STEP } from '../src/sim/run.ts'
import { cinderAt, gyreAt, SPELL_LEVELS, type SpellId, SPELLS } from '../src/sim/spells.ts'
import { step } from '../src/sim/step.ts'
import { aiming, aimOf } from '../src/render/spells/aiming.ts'
import { OPEN } from './open.ts'
import { gun as gunIn, type GunId, GUNS, type SignatureId, SIGNATURES, STARTER, type WeaponId, WEAPONS } from '../src/sim/weapons.ts'

const { GATHER: DARK } = await render<typeof import('../src/render/temper.ts')>('temper')
const at = { x: 0, z: 0, dx: 0, dz: 1, id: 1, facing: 0, hero: 0, held: 0 }
const blows: Record<Blow, true> = { cut: true, back: true, slam: true, heave: true, thrust: true, signature: true, bolt: true, blast: true, burst: true, zap: true, burn: true }
const parts: Record<SignatureId, Part[]> = { line: ['stop', 'open'], undertow: ['pull', 'rip'], wings: ['fly'], upheaval: ['land', 'tooth'] }
const SPELL_IDS = Object.keys(SPELLS) as SpellId[]
const BLOWS = Object.keys(blows) as Blow[]
const KINDS: FoeKind[] = [...Object.keys(FOES), ...Object.keys(BOSSES)] as FoeKind[]
/** Every attack of every boss, with whose it is. */
const OF_BOSSES = Object.entries(ATTACKS_OF).flatMap(([foe, ids]) => (ids as AttackId[]).map((attack) => ({ foe, attack, ...BLOWN[attack] })))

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

test('every part of every spell has a sound of its own, and what is timed by ear keeps time', () => {
  const say = (e: Partial<Said> & { type: Said['type'] }) => notesOf({ ...at, ...e } as Said, fighters[0], 'stone')!
  const only = (e: Parameters<typeof say>[0]) => { const all = say(e); for (const { id } of all) assert.ok(tape.takes[id]?.length, `${id} is not on the tape`); return all.map(({ id }) => id) }
  const every = SPELL_IDS.flatMap((spell) => [
    only({ type: 'aim', spell }), ...SPELL_LEVELS.map((level) => only({ type: 'spell', spell, level })),
    ...(spell === 'lash' ? [] : SPELL_LEVELS.map((level) => only({ type: 'blast', spell, level, size: 2 }))),
  ])
  const zaps = [{ n: 3 }, { n: 3, fork: true as const }, { n: 5, back: 3 }].map((more) => say({ type: 'zap', ...more })[0])
  assert.equal(new Set([...zaps.map(({ id }) => id), ...only({ type: 'stun' })]).size, 4, 'its way back, its fork and its stun differ')
  assert.ok(new Set(zaps.map(({ pitch }) => pitch)).size === 1, 'and are the same note at the same place')
  const climb = Array.from({ length: 10 }, (_, n) => say({ type: 'zap', n })[0].pitch!)
  assert.ok(climb.every((pitch, i) => i === 0 || pitch > climb[i - 1]), 'each jump is higher')
  // Nothing of a spell is on the tape, or in the table, that is never heard.
  const said = new Set([...every.flat(), ...zaps.map(({ id }) => id), 'lash-stun'])
  assert.deepEqual(Object.keys(MIXES).filter((id) => /^(lash|gyre|cinder)-/.test(id) && !said.has(id)), [])

  const crests = tape.takes as Record<string, number[][]>
  for (const level of SPELL_LEVELS) {
    const lasts = say({ type: 'spell', spell: 'gyre', level }).map(({ id }) => tape.takes[id].map(([, length]) => length)).flat()
    for (const length of lasts) assert.ok(Math.abs(length - gyreAt(level).lasts) < 0.05, `a Gyre of ${gyreAt(level).lasts} s turns for ${length} s`)
    const falls = fallsOf({ x: 0, z: 0, facing: 0 }, level, OPEN)
    const whistles = say({ type: 'spell', spell: 'cinder', level }).filter(({ crest }) => crest !== undefined)
    assert.ok(Math.abs(whistles[0].crest! - BEAT) < 1e-9 && Math.abs(whistles.at(-1)!.crest! - (BEAT + (cinderAt(level).falls - 1) * MARCH)) < 1e-9)
    assert.equal(falls.length, cinderAt(level).falls)
    for (const { id, crest } of whistles) for (const [, , top] of crests[id]) assert.ok(top <= crest! + 1e-9 && top > (id === 'cinder-march' ? 2 * MARCH : BEAT) - 0.1, `${id} is loudest after ${top} s`)
  }
})

test('a hero who aims is heard to, and stops however it ends', () => {
  const still: Input = { move: { x: 0, z: 0 }, goto: null, aim: { x: 0, z: 5 }, attack: false, shoot: false, dash: false }
  const tune = defaultTune()
  const ends: Record<string, (run: ReturnType<typeof newRun>, i: number) => Partial<Input>> = {
    'letting go': (_, i) => ({ shoot: i < 60 }), dash: (_, i) => ({ dash: i === 60 }), cut: (_, i) => ({ attack: i === 60 }),
    hit: (run, i) => { if (i === 60) hurtHero(run, run.heroes[0], { x: 0, z: 1 }, 5, tune); return {} },
    death: (run, i) => { if (i === 60) hurtHero(run, run.heroes[0], { x: 0, z: 1 }, 9999, tune); return {} },
  }
  for (const spell of SPELL_IDS) for (const [name, end] of Object.entries(ends)) {
    const run = newRun(OPEN, 1, tune, { weapon: 'sword', off: { kind: 'spell', spell, level: 1 }, signature: 'line' })
    for (const g of run.groups) Object.assign(g, { t: 1e9 })
    const told: Said[] = []
    for (let i = 0, aims: SpellId | null = null; i < 240; i++) {
      step(run, [{ ...still, cast: i === 0, shoot: true, ...end(run, i) }], tune)
      const now = aimOf(run.heroes[0])
      told.push(...aiming(aims, now, { hero: 0, x: 0, z: 0 }))
      aims = now
    }
    assert.deepEqual(told.map(({ type }) => type), ['aim', 'unaim'], `${spell}, ${name}`)
    const voices = told.map((e) => notesOf(e, fighters[0], 'stone')![0].voice)
    assert.ok(voices[0] && voices[0] === voices[1], 'the end takes over from the tone')
  }
  assert.ok(new Set(SPELL_IDS.map((spell) => notesOf({ ...at, type: 'aim', spell }, fighters[0], 'stone')![0].id)).size === 3)
})

test('whoever a signature catches is heard under it, without a sword of their own', () => {
  const loud = (blow: Blow) => notesOf({ ...at, type: 'hit', foe: 'husk', blow }, fighters[0], 'stone')!
  assert.deepEqual(loud('signature').map(({ id }) => id), ['hit-flesh'])
  assert.ok(loud('signature')[0].loud! < loud('cut').at(-1)!.loud!)
})

test('a warning and a find are not combat, so they sound as they always did', () => {
  assert.equal(cuesOf({ ...at, type: 'windup', foe: 'brute' }), null)
  assert.equal(cuesOf({ ...at, type: 'drop' }), null)
  assert.equal(cuesOf({ ...at, type: 'heal', hero: 0 }), null)
})

const tape: { takes: Record<string, number[][]> } = JSON.parse(readFileSync(new URL('../src/app/combat/layered/tape.json', import.meta.url), 'utf8'))
const fighters = (Object.keys(WEAPONS) as WeaponId[]).flatMap((weapon) => (Object.keys(GUNS) as GunId[]).map((gun) => ({ x: 0, z: 0, loadout: { ...STARTER, weapon, off: gunIn(gun) } })))
const layers = (e: Said, hero = fighters[0], floor: Floor = 'stone') => notesOf(e, hero, floor)?.map(({ id }) => id)

test('whatever is struck, with whatever, its layers are on the tape', () => {
  assert.deepEqual(Object.keys(MIXES).filter((id) => !tape.takes[id]?.length), [], 'every layer needs a take')
  assert.deepEqual(Object.keys(MIXES).filter((id) => /^(hit|kill|warn|strike)-(?!doorkeeper|stag$|stag-uproot)|-(air|edge|weight|shot)$/.test(id) && tape.takes[id].length < 2), [], 'what is heard over and over needs two')
  assert.deepEqual(Object.keys(tape.takes).filter((id) => !(id in MIXES)), ['open', 'deep'], 'nothing else is worth downloading')
  for (const hero of fighters) for (const foe of KINDS) for (const blow of BLOWS) {
    const [hit, block, broken] = (['hit', 'block', 'break'] as const).map((type) => layers({ ...at, type, foe, blow } as RunEvent, hero))
    assert.ok(hit!.includes(`hit-${MADE_OF[foe]}`), `${foe} is not heard being hit`)
    assert.ok(block!.includes(foe === 'doorkeeper' ? 'gate' : foe === 'tortoise' ? 'shell' : 'shield') && !block!.some((id) => id.startsWith('hit')), 'a blocked blow never reaches the body')
    const kill = layers({ ...at, type: 'kill', foe, blow }, hero)
    // One that dies by exploding is heard to, and a boss bursts some time after the blow that felled it.
    if (isBoss({ kind: foe })) assert.deepEqual(kill, [`kill-${foe}`])
    else if (specOf({ kind: foe }).blast) assert.deepEqual(kill, foe === 'toad' ? ['kill-toad'] : ['boom', 'gore'])
    else assert.deepEqual(kill, [...hit!, `kill-${MADE_OF[foe]}`])
    // A stag hides behind nothing that could break.
    for (const id of [...hit!, ...block!, ...(foe === 'stag' ? [] : broken!), ...(kill ?? [])]) assert.ok(id in MIXES, `nothing sounds like ${id}`)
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
  const lands: Record<string, number> = {}
  for (const [by, { windup }] of [...Object.entries(FOES), ...OF_BOSSES.map((spec) => [`${spec.foe}-${spec.attack}`, spec] as const)]) lands[by] = windup * defaultTune().warning
  assert.deepEqual(Object.keys(ATTACKS).sort(), Object.keys(lands).sort())
  for (const by of Object.keys(ATTACKS)) {
    const [foe, attack] = by.split('-')
    const e = (type: 'windup' | 'strike') => ({ ...at, type, foe, attack }) as unknown as RunEvent
    const { warn } = ATTACKS[by as keyof typeof ATTACKS]
    const said = notesOf(e('windup'), fighters[0], 'stone')!
    if (!Array.isArray(warn)) assert.deepEqual(said.map(({ id }) => id), [`warn-${by}`])
    for (const id of layers(e('strike'))!) assert.ok(id in MIXES, `nothing sounds like ${id}`)
    // Takes are played up to 3% slower.
    for (const { id, pitch = 1 } of said) for (const [, length] of tape.takes[id]) assert.ok(length / pitch < lands[by] * 0.97, `${by} warns for ${length / pitch} s of ${lands[by]}`)
    // One that comes round again says so.
    const returns = FOES[foe as CommonKind]?.returns
    if (returns) assert.deepEqual(layers({ ...e('windup'), again: true } as RunEvent), [`warn-${by}-again`])
    if (returns) for (const [, length] of tape.takes[`warn-${by}-again`]) assert.ok(length < returns.windup * defaultTune().warning * 0.97, `${by} warns again for ${length} s`)
  }
})

test('a shockwave is loudest as it reaches whoever hears it', () => {
  const all = [...Object.entries(FOES).map(([foe, spec]) => ({ foe, attack: undefined, ...spec })), ...OF_BOSSES]
  for (const { foe, attack, shock, reach } of all) if (shock) {
    const crests = (tape.takes as Record<string, number[][]>)[`roll-${foe === 'stag' ? 'doorkeeper' : foe}`].map(([, , crest]) => crest)
    const heard = (d: number) => notesOf({ ...at, x: 0, z: 0, type: 'shock', foe, attack, from: reach } as unknown as RunEvent, { ...fighters[0], x: d, z: 0 }, 'stone')!.find(({ id }) => id.startsWith('roll'))!
    assert.ok(Math.abs(heard(reach + 2).crest! - 2 / shock.speed) < 1e-9)
    assert.equal(heard(reach - 1).crest, 0, 'it has gone by already')
    // It builds up for long enough to be heard from the instant it sets off, however far away they are.
    for (const crest of crests) assert.ok(heard(99).crest! < crest * 0.97, `${foe} ${attack} rolls for ${heard(99).crest} s`)
  }
})

test('whatever else happens has its layers, and finds and health keep their notes', () => {
  for (const [name, notes] of Object.entries(SAID)) for (const { id } of notes!) assert.ok(id in MIXES, `${name} needs ${id}`)
  for (const e of [{ x: 0, z: 0, type: 'heal', hero: 0 }, { x: 0, z: 0, type: 'drop', prize: true }, { x: 0, z: 0, type: 'find', id: '', item: 'cores', prize: true, hero: 0 }] as const) assert.equal(layers(e), undefined)
  // Whatever heats up is heard to, and whatever a blow leaves on the floor.
  for (const [foe, { blast, leaves }] of Object.entries(FOES)) for (const type of [...(blast ? ['prime', 'cool'] : []), ...(leaves ? ['sprout'] : [])])
    for (const id of layers({ ...at, type, id: 1, foe, heat: 0.5, size: 1 } as unknown as RunEvent)!) assert.ok(id in MIXES, `nothing sounds like ${id}`)
  const tread = (mire: boolean) => ({ type: 'tread', hero: 0, x: 0, z: 0, mire }) as const
  assert.deepEqual((['stone', 'grit', 'moss'] as const).map((floor) => layers(tread(false), undefined, floor)), [['tread-stone'], ['tread-stone', 'tread-grit'], ['tread-moss']])
  assert.deepEqual(layers(tread(true), undefined, 'moss'), ['tread-bog'])
})

test('whatever can be found is heard landing and being taken, as what it is', () => {
  const [falls, takes] = (['falls', 'find'] as const).map((type) => (item: string) => notesOf({ x: 0, z: 0, type, id: '', item, hero: 0 } as Said, fighters[0], 'stone')!)
  for (const item of [...ITEMS, ...MATERIALS]) for (const say of [falls, takes]) assert.ok(say(item).every(({ id }) => tape.takes[id]?.length), item)
  assert.deepEqual(['chest/leather', 'cloak/hound', 'chest/hound', 'weapon/worn', 'gun/old', 'ore', 'scrap', 'cores', 'hearts'].map(matterOf), ['leather', 'leather', 'metal', 'metal', 'gun', 'ore', 'scrap', 'core', 'heart'])
  // However much comes in, only so many ring: the next of a sort takes over from the last, and what is rare is not cut off by ore.
  const voices = [...ITEMS, ...MATERIALS].map((item) => takes(item)[0].voice)
  assert.ok(voices.every(Boolean) && new Set(voices).size === 3)
  assert.notEqual(takes('hearts')[0].voice, takes('ore')[0].voice)
})

test('a press is heard as what came of it, and one that did nothing only when something was asked of the smith or the trader', () => {
  const p: Profile = { ...newProfile(), carried: [{ id: 90, kind: 'chest/leather', temper: 1 }, { id: 91, kind: 'gun/old', temper: 1 }, { id: 92, kind: 'weapon/worn', temper: 1 }] }
  const after = (e: ProfileEvent) => handled(e, p, apply(p, e))
  assert.deepEqual(after({ type: 'equip', id: 90 }), { type: 'don', item: 'chest/leather' })
  assert.deepEqual(after({ type: 'dismantle', ids: [90, 91] }), { type: 'apart', items: ['chest/leather', 'gun/old'] })
  assert.deepEqual([after({ type: 'heart' }), after({ type: 'dismantle', ids: [12345] }), after({ type: 'equip', id: 12345 })], [{ type: 'short' }, null, null])
  const ids = (e: Handled) => layers({ ...e, x: 0, z: 0 })
  assert.deepEqual(ids({ type: 'apart', items: Array.from({ length: 20 }, (_, i) => (i % 2 ? 'gun/old' : 'chest/hound')) }), ['heap-metal', 'heap-gun'], 'many are one sound of each kind')
  for (const item of ITEMS) for (const type of ['don', ...(isArm(item) ? [] : ['doff'])] as ('don' | 'doff')[]) assert.ok(tape.takes[ids({ type, item })![0]]?.length, `${type} ${item}`)
})

test('the show at the smith is one voice, so nothing of it is left once it is over', () => {
  const at = { x: 0, z: 0 }
  const voice = (e: Handled) => notesOf({ ...e, ...at }, fighters[0], 'stone')!.map(({ id, voice }) => { assert.ok(MIXES[id].held && tape.takes[id].length, id); return voice })
  const all: Handled[] = [{ type: 'pour' }, { type: 'blow', n: 0 }, { type: 'light' }, ...[2, 3, 4, 5, null].flatMap((temper): Handled[] => [{ type: 'made', temper }, { type: 'made', temper, cut: true }])]
  assert.deepEqual([...new Set(all.flatMap(voice))], ['smith'])
  assert.deepEqual([2, 3, 4, 5].map((temper) => layers({ type: 'made', temper, cut: true, ...at })![0]), ['made-2', 'made-3', 'made-4', 'light'])
  const long = (id: string) => tape.takes[id][0][1]
  assert.ok(long('made-2') < long('made-3') && long('made-3') < long('made-4') && long('made-4') < long('light'), 'it grows with the temper')
  // The materials are in their moulds before the first blow, and the dark of the last temper lasts until its light.
  assert.ok(long('pour') < landsAt(0))
  assert.ok(Math.abs(long('made-5') - (heroAt({ blows: 4, worn: true, t: 0 }) + DARK - landsAt(3))) < 0.08)
})

test('every place has its own echo, floor and bed', () => {
  assert.deepEqual(acousticsOf(ZONE), { hall: 'open', floor: 'grit', bed: 'open' })
  assert.deepEqual(acousticsOf(zoneFrom(1).zone), acousticsOf(ZONE))
  assert.deepEqual(acousticsOf(deepFrom(1, 'low')[0]), acousticsOf(DEEP.low[0]))
  assert.equal(acousticsOf(CAMP).bed, 'camp')
  assert.deepEqual(acousticsOf(zoneFrom(1, 'works').zone), { hall: 'open', floor: 'moss', bed: 'forest' })
  assert.deepEqual(acousticsOf(deepFrom(1, 'low', 'works')[0]), { hall: 'deep', floor: 'stone', bed: 'belly' })
  for (const area of Object.values(DEEP).flat()) assert.deepEqual(acousticsOf(area), { hall: 'deep', floor: 'stone', bed: 'deep' })
})

test("a partner's blow sounds like the partner's weapon, apart from the player's own", () => {
  const heroes = [{ x: 0, z: 0, loadout: STARTER }, { x: 3, z: 0, loadout: { weapon: 'heavy', off: { kind: 'gun', gun: 'mortar' }, signature: 'upheaval' } }] as const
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

test('a heart is heard at the instants it is brightest, however fast it beats', () => {
  for (const [pace, count] of [['slow', 16], ['fast', 38], ['bare', 52]] as const) {
    let [heard, last] = [0, -1]
    for (let t = 1 / 60; t < 10; t += 1 / 60) {
      const now = beatsIn(t, pace)
      const blows = blowsBetween(beatsIn(t - 1 / 60, pace), now)
      heard += blows.length
      for (const power of blows) { assert.ok(beatOf(now) > power * 0.75, `it is dark at ${t}`); assert.ok(t - last > 0.08, 'one blow at a time'); last = t }
    }
    assert.equal(heard, count)
  }
  const from = (x: number) => notesOf({ type: 'beat', x: 0, z: 0, power: 1 }, { ...fighters[0], x }, 'stone')![0].loud!
  assert.ok(from(2) > from(6) && from(6) > from(14), 'louder for whoever comes near')
})

test('the stag is heard to be struck where it is, and its heart most of all', () => {
  const on = (blow: Blow, more: { rich?: true; leg?: true } = {}) => notesOf({ ...at, type: 'hit', foe: 'stag', blow, ...more } as RunEvent, fighters[0], 'stone')!
  const body = (notes: ReturnType<typeof on>) => notes.find(({ id }) => id.startsWith('hit-'))!
  assert.deepEqual([{}, { leg: true }, { rich: true }].map((more) => body(on('cut', more as object)).id), ['hit-grown', 'hit-shank', 'hit-heart'])
  const loud = (blow: Blow, more?: object) => { const { id, loud = 1 } = body(on(blow, more)); return loud * MIXES[id].gain }
  for (const blow of BLOWS) assert.ok(loud(blow, { rich: true }) > loud(blow) * 1.3, `the heart is no more than its body to a ${blow}`)
  // Bare, it is louder, and heard by those who hear nothing low.
  const beat = (bare?: true) => notesOf({ type: 'beat', x: 0, z: 0, power: 1, bare }, fighters[0], 'stone')!
  assert.ok(beat(true)[0].loud! > beat()[0].loud! && beat(true).length > beat().length)
  // Nothing it does is borrowed from another boss.
  for (const type of ['stirs', 'felled', 'loosed', 'step', 'crash']) assert.notDeepEqual(layers({ ...at, type, foe: 'stag' } as unknown as Said), layers({ ...at, type, foe: 'doorkeeper' } as unknown as Said), type)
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
