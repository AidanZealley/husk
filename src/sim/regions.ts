/** The parts of the world, in the order they open. */
export const REGION_IDS = ['crypt', 'second'] as const
export type RegionId = (typeof REGION_IDS)[number]
