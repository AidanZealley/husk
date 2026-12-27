/** Local Workshop controls, sampled when a piece starts moving. `weight` is how fast it falls. */
export const DEBRIS = {
  force: [1, 0, 3, 'How hard pieces are thrown when something breaks, and when a blow or an explosion stirs them up again.'],
  weight: [1, 0.25, 4, 'How fast pieces fall. Lower makes them float further.'],
  bounce: [0.38, 0, 1, 'How much pieces bounce off the floor and each other.'],
  spin: [1, 0, 3, 'How much pieces tumble as they fly.'],
  scatter: [1, 0, 3, 'How widely pieces spread to the sides.'],
} as const
export const debrisDefaults = Object.fromEntries(Object.entries(DEBRIS).map(([k, [v]]) => [k, v])) as Record<keyof typeof DEBRIS, number>
export const debris = { ...debrisDefaults }
