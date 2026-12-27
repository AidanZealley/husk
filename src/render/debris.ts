/** Local Workshop controls, sampled when a piece starts moving. `weight` is how fast it falls. */
export const DEBRIS = {
  force: [1, 0, 3],
  weight: [1, 0.25, 4],
  bounce: [0.38, 0, 1],
  spin: [1, 0, 3],
  scatter: [1, 0, 3],
} as const
export const debrisDefaults = Object.fromEntries(Object.entries(DEBRIS).map(([k, [v]]) => [k, v])) as Record<keyof typeof DEBRIS, number>
export const debris = { ...debrisDefaults }
