import type { Blow } from './run.ts'

/**
 * One blow of a weapon's chain. `active` is the part of the swing that hurts, `chain` is when the next press may cut it short,
 * and `arc` is how far to each side it reaches. Damage, push, stop and lunge multiply the sliders in `tune.ts`.
 */
export type Swing = { time: number; active: readonly [number, number]; chain: number; arc: number; damage: number; push: number; stop: number; lunge: number; blow: Blow }
export type Weapon = { name: string; /** Multiplies the reach slider. */ reach: number; swings: readonly [Swing, Swing, Swing] }
export type Gun = { name: string }

/** Two wide cuts, then a leaping slam that hits all around. */
const BLADE: Weapon = {
  name: 'Blade',
  reach: 1,
  swings: [
    { time: 0.36, active: [0.22, 0.5], chain: 0.66, arc: 1.75, damage: 1, push: 1, stop: 1, lunge: 1, blow: 'cut' },
    { time: 0.36, active: [0.2, 0.48], chain: 0.66, arc: 1.75, damage: 1.2, push: 1.1, stop: 1.1, lunge: 1, blow: 'back' },
    { time: 0.66, active: [0.46, 0.56], chain: 0.86, arc: Math.PI, damage: 3, push: 2.1, stop: 2.4, lunge: 1.5, blow: 'slam' },
  ],
}

/** How each class of weapon fights. How it looks is in `render/gear.ts`. */
export const WEAPONS = {
  blade: BLADE,
  hammer: { ...BLADE, name: 'Hammer' },
  polearm: { ...BLADE, name: 'Polearm' },
} satisfies Record<string, Weapon>
export const GUNS = {
  sidearm: { name: 'Sidearm' },
  rifle: { name: 'Rifle' },
  launcher: { name: 'Launcher' },
} satisfies Record<string, Gun>

export type WeaponId = keyof typeof WEAPONS
export type GunId = keyof typeof GUNS
/** The parts of the equipment that change how the hero fights. */
export type Loadout = { weapon: WeaponId; gun: GunId }
export const STARTER: Loadout = { weapon: 'blade', gun: 'sidearm' }
