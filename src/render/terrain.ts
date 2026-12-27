import * as THREE from 'three'
import { CELL, type Area } from '../sim/area'
import type { Vec } from '../sim/math'

/** Sample the same treads as the masonry once. Effects span many steps, sometimes in one
 * instanced draw. Lift their vertices independently. Flat worlds never build this shader.
 * What a body carries (`userData.carried`) has the height of that body already, so the ground under it is not asked. */
export function drape(area: Area, effects: THREE.Object3D[]) {
  const { shape, terrain } = area
  if (!terrain || shape.kind !== 'plan') return
  const width = shape.cols * CELL, depth = shape.rows * CELL
  const w = width / terrain.tread, h = depth / terrain.tread
  const data = Float32Array.from({ length: w * h }, (_, i) => terrain.height({
    x: (i % w + 0.5) * terrain.tread - width / 2,
    z: (Math.floor(i / w) + 0.5) * terrain.tread - depth / 2,
  }))
  const map = new THREE.DataTexture(data, w, h, THREE.RedFormat, THREE.FloatType)
  map.needsUpdate = true
  const materials = new Set<THREE.Material>()
  for (const effect of effects) effect.traverse(o => {
    if (o instanceof THREE.Mesh && !o.userData.carried) materials.add(o.material)
  })
  for (const m of materials) {
    const compile = m.onBeforeCompile.bind(m), key = m.customProgramCacheKey()
    m.customProgramCacheKey = () => key + ':treads'
    m.onBeforeCompile = (shader, renderer) => {
      compile(shader, renderer)
      shader.uniforms.treads = { value: map }
      const sample = `#define TREADS
        uniform sampler2D treads;
        float floorAt(vec2 p){return texture2D(treads,p/vec2(${width},${depth})+.5).r;}\n`
      shader.vertexShader = sample + shader.vertexShader
        .replace('#include <project_vertex>', `#include <project_vertex>
          gl_Position+=projectionMatrix*viewMatrix*vec4(0.,floorAt(instanceMatrix[3].xz),0.,0.);`)
    }
  }
  return map
}

/** How far above the ground a mark lies, more or less. */
const LIES = 0.14
/**
 * Flat marks that lie on ground of several heights, as if painted on it. A mark is drawn once for every height there is under it, and each
 * time only where the ground is that high. So it is whole on the floor, on the terrace and on every tread between, and never hangs over a drop.
 */
export class Paint {
  private readonly heights: number[]
  constructor(private area: Area, map: THREE.Texture, materials: THREE.Material[]) {
    const { shape, terrain } = area
    if (shape.kind !== 'plan' || !terrain) throw new Error(`${area.id} has no terrain`)
    const all = new Set<number>()
    for (let z = (terrain.tread - shape.rows * CELL) / 2; z < (shape.rows * CELL) / 2; z += terrain.tread)
      for (let x = (terrain.tread - shape.cols * CELL) / 2; x < (shape.cols * CELL) / 2; x += terrain.tread) all.add(terrain.height({ x, z }))
    this.heights = [...all].sort((a, b) => a - b)
    for (const m of materials as THREE.ShaderMaterial[]) {
      m.uniforms.treads = { value: map }
      m.vertexShader = `varying vec3 vAt; ${m.vertexShader.replace('gl_Position=', 'vAt=w.xyz; gl_Position=')}`
      m.fragmentShader = `varying vec3 vAt; uniform sampler2D treads; ${m.fragmentShader.replace('void main(){', `void main(){
        if(abs(texture2D(treads,vAt.xz/vec2(${shape.cols * CELL},${shape.rows * CELL})+.5).r+${LIES}-vAt.y)>.06) discard;`)}`
    }
  }
  /** Every height there is within `far` of a place. With `from`, only those that a blow struck there can reach, because no hand reaches across a drop. */
  under(at: Vec, far: number, from?: Vec) {
    const terrain = this.area.terrain!
    const { tread } = terrain
    const found = new Set<number>()
    for (let x = -far; x <= far; x += tread) for (let z = -far; z <= far; z += tread) if (x * x + z * z <= (far + tread) ** 2) found.add(terrain.height({ x: at.x + x, z: at.z + z }))
    found.add(terrain.height(at))
    const [low, high] = [this.heights[0], this.heights.at(-1)!]
    const own = from && terrain.height(from)
    return [...found].filter((h) => !(own === low && h === high) && !(own === high && h === low))
  }
}
/** How fast anyone falls, in metres a second. Stairs are gentler than this, so on them everyone keeps to the treads. */
const FALLS = 11
/** How high a body stands a moment later, over ground this high: down there at once if it climbs, and never faster than it would fall. */
export const settle = (y: number | undefined, ground: number, dt: number) => (y === undefined ? ground : Math.max(ground, y - FALLS * dt))
