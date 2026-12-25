import * as THREE from 'three'
import { decal, marked } from './materials'
import { UNREFLECTED } from './pipeline'

/**
 * How everything the player aims is drawn: what they gather for, a line of fire, and where a shell comes down. One look for all of them, so
 * that it says "mine" at a glance, as red says "theirs". A slim edge with dark on both sides goes over everything, and a faint fill, with
 * light running outward through it, lies on the floor under the crowd and under every warning.
 *
 * `inside` is always how far a point is inside the shape, in metres.
 */
const LOOK = `
  vec4 edge(float inside,vec3 c,float line){
    if(abs(inside-line)<line) return vec4(c,1.);
    return inside>-.05&&inside<line*2.+.05?vec4(.02,.015,.05,.55):vec4(0.);
  }
  vec4 fill(float inside,vec3 c,float along,float speed){
    return inside<0.?vec4(0.):vec4(c,.1+.16*smoothstep(.7,1.,fract(along*.45-uTime*speed)));
  }`
/** How thick the edge is, from its middle out. */
export const LINE = 0.06

/** One of the two layers. `main` sets `vec4 o`, and nothing is drawn where it leaves that empty. */
export function layer(g: THREE.BufferGeometry, which: 'edge' | 'fill', main: string, uniforms: Record<string, THREE.IUniform>, head = '') {
  const m = new THREE.Mesh(g, decal(`${LOOK} ${head} void main(){ vec4 o=vec4(0.); ${main} if(o.a<.02) discard; gl_FragColor=o; }`, uniforms))
  m.material.depthTest = which === 'fill'
  // It lies over warnings, and keeps its own colour there.
  if (which === 'edge') marked(m.material, 'mine')
  m.renderOrder = which === 'fill' ? -1 : 3
  m.position.y = which === 'fill' ? 0.09 : 0.19
  m.frustumCulled = false
  m.layers.set(UNREFLECTED)
  return m
}
