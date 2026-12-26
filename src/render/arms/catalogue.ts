import { type GunId, KNOWN_FROM_THE_START, type Loadout, swordKindOf, type WeaponId } from '../../sim/weapons.ts'

/**
 * Every weapon and gun, kept apart from armour: any of them goes with any set. This is plain data. How each is drawn is in `index.ts`,
 * and how it fights is its class, in `sim/weapons.ts`. Temper will belong to each one, once they are owned.
 */
export type Arm<Class> = {
  name: string
  class: Class
  idea: string
  /** Made for one of the earlier themes, before the house style. */
  early?: true
}
const early = <C>(of: string, kind: C, name = of): Arm<C> => ({ name, class: kind, idea: `Made for the ${of} look.`, early: true })
const sword = (of: string, name?: string) => early<WeaponId>(of, 'sword', name)
const pistol = (of: string, name?: string) => early<GunId>(of, 'pistol', name)

export const ARSENAL = {
  weapon: {
    worn: { name: 'Worn sword', class: 'sword', idea: "A soldier's sword. Plain, straight and well looked after." },
    houndstooth: { name: 'Houndstooth', class: 'heavy', idea: 'A great cleaver of dark iron, notched into barbs along its back.' },
    hookfang: { name: 'Hookfang', class: 'sword', idea: "One curved tooth from something that has not finished growing." },
    oathbreaker: { name: 'Oathbreaker', class: 'sword', idea: "A dragon-god's wings, folded round a blade edged in gold." },
    rod: { name: 'Plain staff', class: 'staff', idea: 'It waits for the first spells.' },
    cinder: sword('Cinder'), reliquary: sword('Reliquary'), verdant: sword('Verdant'), null: sword('Null'), vesper: sword('Vesper'), fathom: sword('Fathom'),
    paradox: sword('Paradox', 'Both edges'), warden: sword('Warden'), courier: sword('Courier'), pilgrim: sword('Pilgrim'),
  } satisfies Record<string, Arm<WeaponId>>,
  gun: {
    old: { name: 'Old pistol', class: 'pistol', idea: 'It has been mended more often than it has been cleaned.' },
    scent: { name: 'Long scent', class: 'piercer', idea: 'A long muzzle with its ears laid back. What it smells, it goes through.' },
    firedrake: { name: 'Firedrake', class: 'mortar', idea: 'A short, wide barrel in red scales, with fangs round its mouth.' },
    spur: { name: 'Spur', class: 'pistol', idea: 'Six chambers under a golden crest.' },
    cinder: pistol('Cinder'), reliquary: pistol('Reliquary'), verdant: pistol('Verdant'), null: pistol('Null'), vesper: pistol('Vesper'), fathom: pistol('Fathom'),
    paradox: pistol('Paradox', 'The counterpart'), warden: pistol('Warden'), courier: pistol('Courier'), pilgrim: pistol('Pilgrim'),
  } satisfies Record<string, Arm<GunId>>,
}
export type Hand = keyof typeof ARSENAL
export const HANDS = Object.keys(ARSENAL) as Hand[]
/** What the hero carries. The only place that says so: the loadout is worked out from it. */
export type Arms = { [H in Hand]: keyof (typeof ARSENAL)[H] }
export const FIRST_ARMS: Arms = { weapon: 'worn', gun: 'old' }

/** All the simulation needs to know about them, for someone who has learned nothing. What a player knows is in their profile, and `loadoutOf` there adds it. */
export function classesOf({ weapon, gun }: Arms): Loadout {
  const kind = ARSENAL.weapon[weapon].class
  return { weapon: kind, gun: ARSENAL.gun[gun].class, signature: { id: KNOWN_FROM_THE_START[swordKindOf(kind)], level: 1 }, spell: null }
}
/** The same data, for code that only knows it has some weapon or gun. */
export const armsIn = (hand: Hand) => Object.entries(ARSENAL[hand] as Record<string, Arm<WeaponId | GunId>>)
/** What the player may pick. Staffs wait for something to cast. */
const offered = (a: Arm<WeaponId | GunId>) => a.class !== 'staff' && !(a.early && import.meta.env?.MODE === 'preview')
export const armsOffered = (hand: Hand) => armsIn(hand).filter(([, a]) => offered(a))
