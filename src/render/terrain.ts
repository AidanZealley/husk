import * as THREE from 'three'
import { CELL, type Area } from '../sim/area'

/** Sample the same treads as the masonry once. Effects span many steps, sometimes in one
 * instanced draw. Lift their vertices independently. Flat worlds never build this shader. */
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
    if (o instanceof THREE.Mesh) materials.add(o.material)
  })
  for (const m of materials) {
    const compile = m.onBeforeCompile.bind(m), key = m.customProgramCacheKey()
    m.customProgramCacheKey = () => key + ':treads'
    m.onBeforeCompile = (shader, renderer) => {
      compile(shader, renderer)
      shader.uniforms.treads = { value: map }
      const sample = `uniform sampler2D treads;
        float floorAt(vec2 p){return texture2D(treads,p/vec2(${width},${depth})+.5).r;}\n`
      shader.vertexShader = sample + shader.vertexShader
        .replace('gl_Position=projectionMatrix*viewMatrix*w;', 'w.y+=floorAt(w.xz); gl_Position=projectionMatrix*viewMatrix*w;')
        .replace('gl_Position = projectionMatrix*viewMatrix*vec4(at', 'at.y+=floorAt(at.xz); gl_Position = projectionMatrix*viewMatrix*vec4(at')
        .replace('#include <project_vertex>', `#include <project_vertex>
          gl_Position+=projectionMatrix*viewMatrix*vec4(0.,floorAt(instanceMatrix[3].xz),0.,0.);`)
    }
  }
  return map
}
