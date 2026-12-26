import * as THREE from 'three'
import type { BodyKind } from '../../sim/run'
import { acolyte } from './acolyte'
import { bloat } from './bloat'
import { brute } from './brute'
import { choir } from './choir'
import { dummy } from './dummy'
import { dress, type Outfit } from './dress'
import { husk } from './husk'
import { type Design, type Model, paints } from './kit'
import { mite } from './mite'
import { ram } from './ram'
import { bulwark } from './bulwark'
import { WORKS } from './works'

/** Every kind of enemy, and the dummy of a camp: its model and how it moves. Bosses are in `render/boss/`. */
export const DESIGNS: Record<BodyKind, Design> = { dummy, husk, acolyte, brute, mite, ram, bulwark, bloat, choir, ...WORKS }

export function buildModels(look: { color: string; glow: string; outfit: Outfit }, kinds: BodyKind[]) {
  const kit = paints(look)
  return Object.fromEntries(kinds.map((kind) => {
    const d = DESIGNS[kind]
    const { pieces, solve } = d.build(kit)
    const parts = dress(pieces.flat(), d, look.outfit, kit)
    return [kind, { parts, solve, bones: parts.map(() => new THREE.Object3D()) }]
  })) as Record<BodyKind, Model>
}
