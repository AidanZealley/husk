import * as THREE from 'three'
import type { FoeKind } from '../../sim/run'
import { acolyte } from './acolyte'
import { bloat } from './bloat'
import { brute } from './brute'
import { choir } from './choir'
import { dress, type Outfit } from './dress'
import { husk } from './husk'
import { type Design, type Model, paints } from './kit'
import { mite } from './mite'
import { ram } from './ram'
import { bulwark } from './bulwark'

/** Every kind of enemy: its model and how it moves. */
export const DESIGNS: Record<FoeKind, Design> = { husk, acolyte, brute, mite, ram, bulwark, bloat, choir }

export function buildModels(look: { color: string; glow: string; outfit: Outfit }) {
  const kit = paints(look)
  return Object.fromEntries(Object.entries(DESIGNS).map(([kind, d]) => {
    const { pieces, solve } = d.build(kit)
    const parts = dress(pieces.flat(), d, look.outfit, kit)
    return [kind, { parts, solve, bones: parts.map(() => new THREE.Object3D()) }]
  })) as Record<FoeKind, Model>
}
