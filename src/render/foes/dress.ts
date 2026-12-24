import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { box, cyl, part } from '../parts'
import { type Design, type Kit, type Part, piece } from './kit'

/**
 * What each world has left on its enemies. A design says where things can stand and hang, and a world says what they are.
 * It is all joined into the enemy's own model, so it costs nothing extra to draw.
 */
export type Outfit = Record<'stand' | 'hang', (g: THREE.Group, k: Kit) => void>

const FLAME = new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffb347').multiplyScalar(2.6) })
const cone = (r: number, h: number) => new THREE.ConeGeometry(r, h, 4).translate(0, h / 2, 0)

/** Candles burnt down where someone knelt, and what is left of a shroud. */
export const candles: Outfit = {
  stand(g, { pale, skin }) {
    part(g, cyl(0.17, 0.22, 0.07, 6), pale, 0, 0.02, 0)
    for (const [x, z, h] of [[-0.1, 0.03, 0.2], [0.03, -0.06, 0.34], [0.12, 0.06, 0.15]] as const) {
      part(g, cyl(0.05, 0.06, h, 5), x > 0.1 ? skin : pale, x, h / 2, z)
      part(g, cone(0.045, 0.15), FLAME, x, h + 0.01, z)
    }
  },
  hang(g, { skin, dark }) {
    for (const [x, l, m] of [[-0.12, 0.52, skin], [0.02, 0.68, dark], [0.14, 0.42, skin]] as const) part(g, box(0.13, l, 0.035), m, x, -l / 2, x * 0.2, [0.08, 0, x * 0.6])
  },
}

/** Aerials still listening for the god, and the cables that tied it to them. */
export const aerials: Outfit = {
  stand(g, { pale, dark, hot }) {
    part(g, box(0.16, 0.1, 0.16), dark, 0, 0.04, 0)
    for (const [x, h, tilt] of [[-0.05, 0.72, 0.12], [0.06, 0.46, -0.28]] as const) {
      part(g, box(0.045, h, 0.045).translate(0, h / 2, 0), pale, x, 0, 0, [0, 0, tilt])
      for (const y of [0.55, 0.78]) part(g, box(0.26 - y * 0.14, 0.035, 0.035).translate(0, h * y, 0), pale, x, 0, 0, [0, 0, tilt])
      part(g, box(0.08, 0.08, 0.08).translate(0, h, 0), hot, x, 0, 0, [0, 0, tilt])
    }
  },
  hang(g, { dark, hot }) {
    for (const [x, l] of [[-0.1, 0.5], [0, 0.72], [0.09, 0.4]] as const) {
      part(g, box(0.05, l, 0.05), dark, x, -l / 2, 0, [x * 1.4, 0, x])
      part(g, box(0.075, 0.09, 0.075), hot, x + x * l * 0.5, -l, 0)
    }
  },
}

/** The wood has started to take them back. */
export const roots: Outfit = {
  stand(g, { pale, dark, hot }) {
    part(g, new THREE.IcosahedronGeometry(0.17, 0).scale(1.2, 0.5, 1), dark, 0, 0.02, 0)
    part(g, cone(0.05, 0.62), dark, 0, 0, 0, [0, 0, 0.25])
    part(g, cone(0.035, 0.36), dark, -0.07, 0.26, 0, [0.5, 0, 0.95])
    part(g, cone(0.035, 0.32), dark, -0.09, 0.36, 0, [-0.5, 0, -0.55])
    // Caps that glow, on short stems.
    for (const [x, z, h] of [[0.12, 0.05, 0.13], [0.02, 0.12, 0.08]] as const) {
      part(g, box(0.035, h, 0.035), pale, x, h / 2 + 0.03, z)
      part(g, cyl(0.02, 0.085, 0.07, 5), hot, x, h + 0.05, z)
    }
  },
  hang(g, { dark, skin }) {
    part(g, new THREE.IcosahedronGeometry(0.15, 0).scale(1.3, 0.6, 0.7), dark, 0, -0.02, 0)
    for (const [x, l] of [[-0.13, 0.42], [-0.02, 0.66], [0.1, 0.5]] as const) part(g, cone(0.045, l), x > 0 ? skin : dark, x, 0, 0, [Math.PI + x, 0, x * 1.5])
  },
}

/** Adds the outfit to a model's parts. Where each part balances and lands is left as it was. */
export function dress(parts: Part[], design: Design, outfit: Outfit, kit: Kit) {
  const worn = [...parts]
  for (const way of ['stand', 'hang'] as const)
    for (const [i, x, y, z, size = 1] of design[way] ?? []) {
      const [extra] = piece(true, (g) => {
        outfit[way](g, kit)
        for (const m of g.children) { m.position.multiplyScalar(size); m.scale.multiplyScalar(size); m.position.add({ x, y, z } as THREE.Vector3) }
      })
      worn[i] = { ...worn[i], geometry: mergeGeometries([worn[i].geometry, extra.geometry]) }
    }
  return worn
}
