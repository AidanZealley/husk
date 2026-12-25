import * as THREE from 'three'
import { toon } from '../materials'
import { R, rng } from '../view'

/**
 * Leaves and grass as pieces of the kit. One piece is a whole clump, a unit across, so a wood of them is a few hundred instances of one mesh.
 * The shapes face the camera, as all leaves in the game do, however a clump is turned.
 */

const CARDS = 46
const LEAF = [[-1, -0.1], [-0.2, 0.55], [1, 0.1], [0.1, -0.5]]

/** A ball of leaves. Each takes its light from where it is on the ball. */
export function leaves(unseen: { fragmentHead: string; after: string }, uniforms: Record<string, THREE.IUniform>): [THREE.BufferGeometry, THREE.Material] {
  const random = rng(36)
  const g = new THREE.BufferGeometry()
  const [at, card, index]: number[][] = [[], [], []]
  for (let i = 0; i < CARDS; i++) {
    const [y, a] = [random() * 2 - 1, random() * Math.PI * 2]
    const out = 0.4 + random() * 0.1
    const c = [Math.cos(a) * Math.sqrt(1 - y * y) * out, y * out, Math.sin(a) * Math.sqrt(1 - y * y) * out]
    const [turn, size] = [random() * 6.28, 0.8 + random() * 0.6]
    for (const [u, v] of LEAF) { at.push(...c); card.push(u * size, v * size, turn) }
    index.push(...[0, 2, 1, 0, 3, 2].map((n) => n + i * 4))
  }
  g.setAttribute('position', new THREE.Float32BufferAttribute(at, 3))
  g.setAttribute('normal', new THREE.Float32BufferAttribute(at, 3))
  g.setAttribute('aCard', new THREE.Float32BufferAttribute(card, 3))
  g.setIndex(index)
  return [g, toon({
    ...unseen, outline: false, double: true, vertexHead: 'attribute vec3 aCard;',
    normal: 'vec3 objectNormal = normalize(position);',
    // A leaf is the same size on any clump, and only a little larger on a great one.
    vertex: `mat3 to=mat3(instanceMatrix); float big=length(to[0]); float q=aCard.z+sin(uTime*1.3+io.x*.8+io.z*.6+position.y*3.)*.2;
      vec2 lp=mat2(cos(q),sin(q),-sin(q),cos(q))*aCard.xy*(.15+.075*big); vec3 w=uR*lp.x+uU*lp.y;
      transformed+=vec3(dot(to[0],w)/dot(to[0],to[0]),dot(to[1],w)/dot(to[1],to[1]),dot(to[2],w)/dot(to[2],to[2]));`,
  }, uniforms)]
}

/** A patch of grass a unit high. It takes the colour of the ground under it, from `albedo`, so that only its outline shows. */
export function blades(albedo: string, unseen: { fragmentHead: string; after: string }, uniforms: Record<string, THREE.IUniform>): [THREE.BufferGeometry, THREE.Material] {
  const random = rng(3)
  const at: number[] = []
  for (let i = 0; i < 22; i++) {
    const [a, r, s] = [random() * 6.28, Math.sqrt(random()) * 0.46, 0.6 + random() * 0.4]
    for (const [x, lean, h] of [[-0.08, -0.12, 0.7], [0, 0.02, 1], [0.08, 0.12, 0.72]]) {
      for (const [u, y] of [[x - 0.028, 0], [x + 0.028, 0], [x + lean, h * s]]) at.push(Math.cos(a) * r + R.x * u, y, Math.sin(a) * r + R.z * u)
    }
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(at, 3))
  g.setAttribute('normal', new THREE.Float32BufferAttribute(at.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3))
  return [g, toon({
    ...unseen, outline: false, double: true,
    vertex: 'transformed.xz+=(sin(uTime*1.6+io.x*.7+io.z*.9+position.x*2.)*.1+sin(uTime*3.1+io.x*2.)*.03)*position.y;',
    albedo: `${albedo} c*=1.+smoothstep(0.,.4,vW.y)*.45;`,
  }, uniforms)]
}
