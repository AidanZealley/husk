/**
 * What the hero's gear does for them, as plain multipliers. Worked out from the profile (`src/profile/items.ts` has the numbers), so the
 * simulation never hears what is owned.
 */
export type Strength = {
  /** Share of a blow that gets through. */
  taken: number
  /** Damage of the weapon and of the gun. */
  weapon: number
  gun: number
  /** Time before the hero can dash again. */
  dashWait: number
  /** Damage of the gun to an enemy that is already hurt. */
  gunOnHurt: number
}
export const NO_GEAR: Strength = { taken: 1, weapon: 1, gun: 1, dashWait: 1, gunOnHurt: 1 }
