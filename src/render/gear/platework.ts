import { forge } from './forge'
import { type Joints, type Paint, LIMBS, THIGH, SHIN, UPPER, FORE } from './kit'
import { Mesh, Vector3, type Group } from 'three'
export { forge }

// Shape the edge around the circumference of a plate. Coordinates are in the upright pattern.
export function shape(m: Mesh, limb: boolean, deform: (x: number, y: number, z: number) => number[]) {
  const g = m.geometry,
    a = g.attributes.position
  for (let i = 0; i < a.count; i++) {
    const [x, y, z] = deform(a.getX(i) * 1000, (limb ? -a.getZ(i) : a.getY(i)) * 1000, (limb ? a.getY(i) : a.getZ(i)) * 1000)
    a.setXYZ(i, x / 1000, (limb ? z : y) / 1000, (limb ? -y : z) / 1000)
  }
  g.computeVertexNormals()
}
// Each strip in forge is made from pairs of triangles. Give the pair one plane
// of light, keeping some of the curve across it so highlights travel as the hero turns.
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

/** Close the gaps between plates with a fitted suit on the hero's fixed joints. */
export function armingSuit(j: Joints, p: Paint) {
  forge(j.chest).loft(p.body, [
    [-90, 164, 126],
    [40, 149, 115],
    [216, 175, 134],
    [412, 223, 132],
    [499, 212, 104],
    [568, 83, 75],
    [696, 72, 70],
  ])
  forge(j.hips).loft(p.body, [
    [-120, 87, 80],
    [-56, 184, 136],
    [48, 178, 136],
    [120, 148, 111],
  ])
  for (const [k] of LIMBS) {
    forge(j[`thigh${k}`]).loft(p.body, [
      [-THIGH * 1000 - 36, 58, 67],
      [-360, 74, 83],
      [-140, 100, 112],
      [24, 91, 97],
    ])
    forge(j[`shin${k}`]).loft(p.body, [
      [-SHIN * 1000, 43, 51],
      [-202, 63, 71],
      [28, 61, 68],
    ])
    forge(j[`upper${k}`]).loft(p.body, [
      [-UPPER * 1000 - 42, 49, 52],
      [-205, 62, 70],
      [-58, 84, 94],
      [51, 67, 78],
    ])
    forge(j[`fore${k}`]).loft(p.body, [
      [-FORE * 1000 - 60, 35, 45],
      [-311, 37, 39],
      [-126, 64, 62],
      [38, 48, 53],
    ])
  }
}
