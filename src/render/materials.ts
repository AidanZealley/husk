import * as THREE from 'three'
import { R, U } from './view'

/** Uniforms shared by every material. The pipeline is the only writer. */
export const shared = {
  uTime: { value: 0 },
  uReflect: { value: null as THREE.Texture | null },
  uReflectM: { value: new THREE.Matrix4() },
  uAbyss: { value: new THREE.Color(0) },
  uAbyssY: { value: new THREE.Vector2(-1, -10) },
  uR: { value: R },
  uU: { value: U },
}

export const NOISE = /* glsl */ `
float h21(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
float vn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y); }
float fbm(vec2 p){ return vn(p)*.55+vn(p*2.1+7.)*.3+vn(p*4.3+3.)*.15; }`

const ramp = (() => {
  const t = new THREE.DataTexture(new Uint8Array([40, 105, 180, 255]), 4, 1, THREE.RedFormat)
  t.minFilter = t.magFilter = THREE.NearestFilter
  t.needsUpdate = true
  return t
})()

type Opts = {
  color?: THREE.ColorRepresentation
  emissive?: THREE.ColorRepresentation
  glow?: number
  grime?: number
  /** GLSL run with `c` (albedo) and `vW` (world position). */
  albedo?: string
  /** GLSL run with `o` (lit colour) and `vW`. */
  after?: string
  /** GLSL run on `transformed`, with `io` the instance origin. */
  vertex?: string
  vertexHead?: string
  fragmentHead?: string
  normal?: string
  /** Written to alpha for the pipeline: leaves and grass opt out of outlines with 0, whoever gets their own says so in GLSL, and health bars are shown in exactly their own colours with -1. */
  outline?: false | string
  double?: boolean
}

export function toon(o: Opts = {}, uniforms: Record<string, THREE.IUniform> = {}) {
  const m = new THREE.MeshToonMaterial({
    color: o.color ?? 0xffffff,
    gradientMap: ramp,
    emissive: o.emissive ?? 0,
    emissiveIntensity: o.glow ?? 1,
    side: o.double ? THREE.DoubleSide : THREE.FrontSide,
  })
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, shared, uniforms)
    s.vertexShader = s.vertexShader
      .replace('#include <common>', `#include <common>
        varying vec3 vW; uniform float uTime; uniform vec3 uR, uU; ${o.vertexHead ?? ''}`)
      .replace('#include <beginnormal_vertex>', o.normal ?? '#include <beginnormal_vertex>')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vec3 io = vec3(0.);
        #ifdef USE_INSTANCING
          io = instanceMatrix[3].xyz;
        #endif
        ${o.vertex ?? ''}`)
      .replace('#include <project_vertex>', `#include <project_vertex>
        vec4 wq = vec4(transformed, 1.);
        #ifdef USE_BATCHING
          wq = batchingMatrix * wq;
        #endif
        #ifdef USE_INSTANCING
          wq = instanceMatrix * wq;
        #endif
        vW = (modelMatrix * wq).xyz;`)
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec3 vW; uniform float uTime; uniform sampler2D uReflect; uniform mat4 uReflectM;
        uniform vec3 uAbyss; uniform vec2 uAbyssY; ${NOISE} ${o.fragmentHead ?? ''}
        vec3 mirror(vec2 wobble){ return texture2D(uReflect, (uReflectM*vec4(vW,1.)).xy + wobble).rgb; }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        { vec3 c = diffuseColor.rgb;
          float g = vn(vW.xz*3.1+vW.y*2.3)*.6 + h21(floor((vW.xz+vW.y*.7)*14.))*.4;
          c *= 1. + (g-.5)*${(o.grime ?? 0).toFixed(2)};
          ${o.albedo ?? ''}
          diffuseColor.rgb = c; }`)
      .replace('#include <opaque_fragment>', `#include <opaque_fragment>
        { vec3 o = gl_FragColor.rgb;
          ${o.after ?? ''}
          o = mix(o, uAbyss, smoothstep(uAbyssY.x, uAbyssY.y, vW.y));
          gl_FragColor = vec4(o, ${o.outline === false ? '0.' : o.outline ?? '1.'}); }`)
  }
  // Without this, three would share one compiled program between differently patched materials.
  const key = JSON.stringify([o.albedo, o.after, o.vertex, o.vertexHead, o.fragmentHead, o.normal, o.outline, o.grime])
  m.customProgramCacheKey = () => key
  return m
}

/** Emissive colour above 1 so bloom picks it up. */
export const neon = (color: THREE.ColorRepresentation, power = 2.4) =>
  new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(power) })

/** Every attack warning in every world. Nothing else may glow this colour, or it stops meaning danger. */
export const DANGER = '#ff1f2e'

/** Alpha-blended shader surface lying on the floor, for warnings. */
export function decal(fragment: string, uniforms: Record<string, THREE.IUniform>) {
  const m = additive(fragment, uniforms)
  m.blendDst = THREE.OneMinusSrcAlphaFactor
  return m
}

/**
 * What some decals add to the alpha of whatever they lie on, times their own. The whole number there still says what the thing is, and the
 * fraction says what lies on it. Effects leave alpha alone, so the pipeline still knows a warning under any of them. Five full warnings on
 * top of each other stay below the edge of one of the player's own areas.
 */
export const MARKS = { warning: 0.02, mine: 0.2 }
export function marked<M extends THREE.Material>(m: M, as: keyof typeof MARKS): M {
  m.blendSrcAlpha = THREE.ConstantAlphaFactor
  m.blendAlpha = MARKS[as]
  return m
}

/** Additive shader surface that leaves the outline mask (alpha) untouched. */
export function additive(fragment: string, uniforms: Record<string, THREE.IUniform> = {}, billboard = false) {
  return new THREE.ShaderMaterial({
    uniforms: { ...uniforms, uTime: shared.uTime, uR: shared.uR, uU: shared.uU },
    // Instances carry their own numbers for the shader in their colour, read as `vI`.
    vertexShader: `varying vec2 vUv; varying vec3 vP,vI; uniform vec3 uR,uU;
      void main(){ vUv=uv; vP=position; vI=vec3(0.); vec4 at=vec4(position,1.);
        #ifdef USE_INSTANCING
          at=instanceMatrix*at;
        #endif
        #ifdef USE_INSTANCING_COLOR
          vI=instanceColor;
        #endif
        ${billboard
          ? 'vec4 w=modelMatrix*vec4(0,0,0,1); w.xyz+=uR*position.x+uU*position.y;'
          : 'vec4 w=modelMatrix*at;'}
        #ifdef TREADS
          w.y+=floorAt(w.xz);
        #endif
        gl_Position=projectionMatrix*viewMatrix*w; }`,
    fragmentShader: `varying vec2 vUv; varying vec3 vP,vI; uniform float uTime; ${NOISE}\n${fragment}`,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.CustomBlending,
    blendSrc: THREE.SrcAlphaFactor,
    blendDst: THREE.OneFactor,
    blendSrcAlpha: THREE.ZeroFactor,
    blendDstAlpha: THREE.OneFactor,
  })
}
