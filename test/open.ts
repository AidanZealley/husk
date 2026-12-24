import type { Area } from '../src/sim/area.ts'

/** A wide, empty floor with nobody on it, for looking at how the hero moves. */
const SIDE = 40
export const OPEN: Area = {
  id: 'open', name: 'Open floor', world: 'grey', start: { x: 0, z: 0 },
  shape: { kind: 'plan', cols: SIDE, rows: SIDE, solid: Array.from({ length: SIDE * SIDE }, (_, i) => [0, SIDE - 1].includes(i % SIDE) || [0, SIDE - 1].includes(Math.floor(i / SIDE))) },
  groups: [{ at: { x: 0, z: 0 }, room: 20, waves: { endless: { husk: 1 } } }], exits: [], finds: [], orbs: [],
}
