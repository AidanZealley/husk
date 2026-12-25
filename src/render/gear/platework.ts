import { type Group, Mesh, Vector3 } from 'three'
import { forge as base } from './forge'

/**
 * Plates sculpted finer than the blocky sets, then cut into facets: curved edges, swept cuffs, scallops, each finger. Aidan picked this look for
 * Thorn, Kestrel and Rook. A set starts here and not in `forge.ts` if it is to look like those.
 */

/** Moves every point of a plate, to give its edge a line of its own. Coordinates are in the upright pattern. */
export function shape(m: Mesh, limb: boolean, deform: (x: number, y: number, z: number) => number[]) {
  const g = m.geometry,
    a = g.attributes.position
  for (let i = 0; i < a.count; i++) {
    const [x, y, z] = deform(a.getX(i) * 1000, (limb ? -a.getZ(i) : a.getY(i)) * 1000, (limb ? a.getY(i) : a.getZ(i)) * 1000)
    a.setXYZ(i, x / 1000, (limb ? z : y) / 1000, (limb ? -y : z) / 1000)
  }
  g.computeVertexNormals()
}

/**
 * Cuts metal into facets. Each strip in `forge` is made of pairs of triangles, and a pair gets nearly one plane of light, with some of the
 * curve left in, so that highlights travel as the hero turns.
 */
export function cutMetal(joint: Group) {
  const a = new Vector3(),
    b = new Vector3(),
    c = new Vector3(),
    n = new Vector3(),
    face = new Vector3()
  for (const m of joint.children) {
    if (!(m instanceof Mesh) || m.material.userData.finish !== 'metal' || m.material.userData.seam || !m.geometry.index) continue
    const g = m.geometry.toNonIndexed()
    const { position, normal } = g.attributes
    for (let i = 0; i < position.count; i += 6) {
      face.setScalar(0)
      for (const j of [i, i + 3]) {
        a.fromBufferAttribute(position, j)
        b.fromBufferAttribute(position, j + 1)
        c.fromBufferAttribute(position, j + 2)
        face.add(b.sub(a).cross(c.sub(a)))
      }
      if (!face.lengthSq()) continue
      face.normalize()
      for (let j = i; j < i + 6; j++) {
        n.fromBufferAttribute(normal, j).lerp(face, 0.72).normalize()
        normal.setXYZ(j, n.x, n.y, n.z)
      }
    }
    m.geometry = g
  }
}

export const forge = (joint: Group, options?: Parameters<typeof base>[1]) => base(joint, { ...options, smooth: true })
